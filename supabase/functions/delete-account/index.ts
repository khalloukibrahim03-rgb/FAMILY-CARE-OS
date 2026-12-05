// delete-account — per §3 (account deletion) and docs/SECURITY-PRIVACY.md.
// Caller must be signed in; the user's JWT is verified server-side and the
// deletion runs with the service-role key (never exposed to clients).
//
// Deploy:  npx supabase functions deploy delete-account
// Secrets: npx supabase secrets set SERVICE_ROLE_KEY=...
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { json, preflight } from "../_shared/cors.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return preflight();
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "missing_authorization" }, 401);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return json({ error: "unauthorized" }, 401);
  }

  // Service role: anonymize the profile, then delete the auth user. Cascades
  // remove memberships, sessions, preferences; feedback keeps anonymous rows.
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SERVICE_ROLE_KEY") ?? "",
  );

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: "",
      avatar_path: null,
      email: `deleted-${user.id}@deleted.invalid`,
    })
    .eq("id", user.id);
  if (profileError) {
    console.error("profile anonymization failed", profileError);
    return json({ error: "deletion_failed" }, 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("auth user deletion failed", deleteError);
    return json({ error: "deletion_failed" }, 500);
  }

  return json({ ok: true });
});
