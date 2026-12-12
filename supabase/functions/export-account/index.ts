// export-account — return only records visible to the authenticated caller.
// All reads use the caller JWT (never service_role), so database grants and RLS
// remain the authorization boundary for every exported family record.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "method_not_allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization) return response({ error: "missing_authorization" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!url || !anonKey) return response({ error: "export_unavailable" }, 503);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // PostgREST commonly caps a response at 1,000 rows. Export in stable,
  // ordered pages so larger family workspaces are not silently truncated.
  // A hard ceiling fails explicitly rather than returning an incomplete file.
  const exportPageSize = 500;
  const exportMaxRowsPerTable = 20_000;
  const exportOrder: Record<string, string[]> = {
    family_members: ["family_id", "user_id"],
    post_reactions: ["post_id", "user_id", "reaction"],
    notification_preferences: ["family_id", "user_id"],
  };

  async function readAllVisibleRows(table: string): Promise<unknown[]> {
    const rows: unknown[] = [];
    const orderColumns = exportOrder[table] ?? ["id"];

    for (let offset = 0; offset <= exportMaxRowsPerTable; offset += exportPageSize) {
      let query = caller.from(table).select("*");
      for (const column of orderColumns) {
        query = query.order(column, { ascending: true });
      }
      const { data, error } = await query.range(offset, offset + exportPageSize - 1);
      if (error) {
        console.error("account export query failed", { table, code: error.code });
        throw new Error("export_query_failed");
      }

      const page = data ?? [];
      if (offset === exportMaxRowsPerTable && page.length > 0) {
        throw new Error("export_table_limit_exceeded");
      }
      rows.push(...page);
      if (page.length < exportPageSize) return rows;
    }

    throw new Error("export_table_limit_exceeded");
  }
  const { data: { user }, error: authError } = await caller.auth.getUser();
  if (authError || !user) return response({ error: "unauthorized" }, 401);

  try {
    const { data: account, error: profileError } = await caller
      .from("profiles")
      .select("id, email, full_name, avatar_path, locale, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;

    // These tables are intentionally limited to user-visible family workspace
    // data. RLS scopes each query to the caller's current memberships and
    // permissions. Invitation token hashes, audit internals, reminder queue
    // payloads, billing provider events, and admin-only records are excluded.
    const tableNames = [
      "family_members",
      "families",
      "family_posts",
      "post_comments",
      "post_media",
      "post_reactions",
      "family_albums",
      "family_memories",
      "care_tasks",
      "task_assignments",
      "care_requests",
      "daily_checkins",
      "family_events",
      "medications",
      "medication_schedules",
      "medication_logs",
      "appointments",
      "notifications",
      "notification_preferences",
    ] as const;

    const familyData: Record<string, unknown[]> = {};
    for (const table of tableNames) {
      familyData[table] = await readAllVisibleRows(table);
    }

    // User-authored feedback and subscription metadata are private to the
    // account. They are queried with explicit user_id filters and RLS too.
    for (const table of ["feedback", "feature_requests", "bug_reports", "app_ratings", "subscriptions"] as const) {
      const rows: unknown[] = [];
      for (let offset = 0; offset <= exportMaxRowsPerTable; offset += exportPageSize) {
        const { data, error } = await caller
          .from(table)
          .select("*")
          .eq("user_id", user.id)
          .order("id", { ascending: true })
          .range(offset, offset + exportPageSize - 1);
        if (error) {
          console.error("account export query failed", { table, code: error.code });
          throw new Error("export_query_failed");
        }
        const page = data ?? [];
        if (offset === exportMaxRowsPerTable && page.length > 0) {
          throw new Error("export_table_limit_exceeded");
        }
        rows.push(...page);
        if (page.length < exportPageSize) break;
      }
      familyData[table] = rows;
    }

    // Build a media manifest from rows already returned under the caller's RLS.
    // All buckets are private; URLs are signed with the caller-scoped client,
    // never with service_role, and expire after one hour.
    type MediaReference = {
      bucket: "avatars" | "family-media";
      path: string;
      source: string;
      record_id: string | null;
      media_type?: string | null;
      mime_type?: string | null;
    };
    const mediaReferences: MediaReference[] = [];
    const addMediaReference = (
      bucket: MediaReference["bucket"],
      pathValue: unknown,
      source: string,
      recordId: unknown,
      metadata: { media_type?: unknown; mime_type?: unknown } = {},
    ) => {
      if (typeof pathValue !== "string" || pathValue.trim().length === 0) return;
      mediaReferences.push({
        bucket,
        path: pathValue,
        source,
        record_id: typeof recordId === "string" ? recordId : null,
        media_type: typeof metadata.media_type === "string" ? metadata.media_type : null,
        mime_type: typeof metadata.mime_type === "string" ? metadata.mime_type : null,
      });
    };

    addMediaReference("avatars", account?.avatar_path, "profile_avatar", user.id);
    for (const row of familyData.post_media as Array<Record<string, unknown>>) {
      addMediaReference("family-media", row.storage_path, "post_media", row.id, {
        media_type: row.media_type,
        mime_type: row.mime_type,
      });
    }
    for (const row of familyData.family_memories as Array<Record<string, unknown>>) {
      addMediaReference("family-media", row.storage_path, "family_memory", row.id, {
        media_type: row.media_type,
      });
    }
    for (const row of familyData.family_albums as Array<Record<string, unknown>>) {
      addMediaReference("family-media", row.cover_path, "album_cover", row.id, {
        media_type: "image",
      });
    }

    const mediaUrlExpiresIn = 60 * 60;
    const maxMediaFiles = 2_000;
    if (mediaReferences.length > maxMediaFiles) {
      return response({ error: "export_media_limit_exceeded", max_media_files: maxMediaFiles }, 413);
    }

    const mediaFiles: Array<Record<string, unknown>> = [];
    for (const bucket of ["avatars", "family-media"] as const) {
      const bucketReferences = mediaReferences.filter((item) => item.bucket === bucket);
      const uniquePaths = [...new Set(bucketReferences.map((item) => item.path))];
      for (let offset = 0; offset < uniquePaths.length; offset += 50) {
        const paths = uniquePaths.slice(offset, offset + 50);
        const { data: signedResults, error: signingError } = await caller.storage
          .from(bucket)
          .createSignedUrls(paths, mediaUrlExpiresIn);
        const signedByPath = new Map(
          (signedResults ?? []).map((item) => [item.path, item]),
        );

        for (const reference of bucketReferences.filter((item) => paths.includes(item.path))) {
          const signed = signedByPath.get(reference.path);
          const signedUrl = !signingError && signed?.signedUrl ? signed.signedUrl : null;
          mediaFiles.push({
            bucket: reference.bucket,
            path: reference.path,
            source: reference.source,
            record_id: reference.record_id,
            media_type: reference.media_type,
            mime_type: reference.mime_type,
            signed_url: signedUrl,
            availability: signedUrl ? "available" : "unavailable",
            expires_at: signedUrl
              ? new Date(Date.now() + mediaUrlExpiresIn * 1000).toISOString()
              : null,
          });
        }
      }
    }

    return response({
      schema_version: 1,
      exported_at: new Date().toISOString(),
      account,
      family_data: familyData,
      media_files: mediaFiles,
      media_export: {
        signed_url_expires_in_seconds: mediaUrlExpiresIn,
        note: "Private media links are temporary. Download the files before the links expire.",
      },
      privacy: {
        scope: "Records visible to the authenticated account under current database permissions and row-level security",
        excluded: ["invitation token hashes", "audit internals", "server reminder queue", "admin-only records", "payment provider events"],
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "export_table_limit_exceeded") {
      return response({ error: "export_table_limit_exceeded", max_rows_per_table: exportMaxRowsPerTable }, 413);
    }
    console.error("account export failed", error);
    return response({ error: "export_failed" }, 500);
  }
});
