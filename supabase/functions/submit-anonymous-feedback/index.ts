import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { readJsonBody } from "../_shared/request-body.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textField(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

async function hashClientIp(req: Request, secret: string): Promise<string> {
  const cloudflareIp = req.headers.get("cf-connecting-ip");
  const realIp = req.headers.get("x-real-ip");
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = cloudflareIp?.trim() || realIp?.trim() ||
    forwarded?.split(",").at(-1)?.trim() || "";
  if (!ip) throw new Error("client_ip_unavailable");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("submit-anonymous-feedback is missing Supabase server configuration");
    return json({ error: "feedback_unavailable" }, 503);
  }

  const parsedBody = await readJsonBody(req);
  if (!parsedBody.ok) return json({ error: parsedBody.error }, parsedBody.status);
  const body = parsedBody.value;
  if (!isRecord(body)) return json({ error: "invalid_payload" }, 400);

  const kind = body.kind;
  if (kind !== "general" && kind !== "feature" && kind !== "bug") {
    return json({ error: "invalid_feedback_kind" }, 400);
  }

  const message = kind === "general" ? textField(body.message, 10, 4000) : null;
  const title = kind !== "general" ? textField(body.title, 5, 140) : null;
  const description = kind !== "general" ? textField(body.description, 20, 4000) : null;
  if ((kind === "general" && !message) || (kind !== "general" && (!title || !description))) {
    return json({ error: "invalid_message" }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const ipHash = await hashClientIp(req, serviceRoleKey);
    // This public PostgREST bridge delegates to app.consume... and is executable
    // only by service_role; the underlying implementation remains private.
    const { error: limitError } = await admin.rpc("consume_anonymous_feedback_rate_limit", {
      p_ip_hash: ipHash,
    });
    if (limitError) {
      if (limitError.message.includes("anonymous_feedback_rate_limit_exceeded")) {
        return json({ error: "anonymous_feedback_rate_limit_exceeded" }, 429);
      }
      console.error("Anonymous feedback rate-limit check failed", limitError);
      return json({ error: "feedback_unavailable" }, 503);
    }

    let insertError: { message: string } | null = null;
    if (kind === "general") {
      ({ error: insertError } = await admin.from("feedback").insert({
        user_id: null,
        message: message as string,
        wants_reply: false,
        reply_email: null,
      }));
    } else {
      if (kind === "feature") {
        ({ error: insertError } = await admin.from("feature_requests").insert({
          user_id: null,
          title: title as string,
          description: description as string,
          category: "other",
        }));
      } else {
        ({ error: insertError } = await admin.from("bug_reports").insert({
          user_id: null,
          title: title as string,
          description: description as string,
          device_type: "",
          os_version: "",
          app_version: "",
        }));
      }
    }

    if (insertError) {
      console.error("Anonymous feedback insert failed", insertError);
      return json({ error: "feedback_unavailable" }, 503);
    }
    return json({ success: true }, 201);
  } catch (error) {
    console.error("Anonymous feedback submission failed", error);
    return json({ error: "feedback_unavailable" }, 503);
  }
});
