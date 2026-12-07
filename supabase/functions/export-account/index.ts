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
      const { data, error } = await caller.from(table).select("*");
      if (error) {
        console.error("account export query failed", { table, code: error.code });
        throw new Error("export_query_failed");
      }
      familyData[table] = data ?? [];
    }

    // User-authored feedback and subscription metadata are private to the
    // account. They are queried with explicit user_id filters and RLS too.
    for (const table of ["feedback", "feature_requests", "bug_reports", "app_ratings", "subscriptions"] as const) {
      const { data, error } = await caller.from(table).select("*").eq("user_id", user.id);
      if (error) {
        console.error("account export query failed", { table, code: error.code });
        throw new Error("export_query_failed");
      }
      familyData[table] = data ?? [];
    }

    return response({
      schema_version: 1,
      exported_at: new Date().toISOString(),
      account,
      family_data: familyData,
      privacy: {
        scope: "Records visible to the authenticated account under current database permissions and row-level security",
        excluded: ["invitation token hashes", "audit internals", "server reminder queue", "admin-only records", "payment provider events"],
      },
    });
  } catch (error) {
    console.error("account export failed", error);
    return response({ error: "export_failed" }, 500);
  }
});
