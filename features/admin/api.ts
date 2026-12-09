import { supabase } from "@/services/supabase/client";
import type { Enums, Tables } from "@/services/supabase/database.types";

export type AdminFeedback = Pick<Tables<"feedback">, "id" | "message" | "created_at" | "user_id">;
export type AdminFeatureRequest = Pick<Tables<"feature_requests">, "id" | "title" | "description" | "status" | "created_at" | "user_id" | "admin_notes">;
export type AdminBugReport = Pick<Tables<"bug_reports">, "id" | "title" | "description" | "status" | "created_at" | "user_id" | "admin_notes">;
export type AdminAppRating = Pick<Tables<"app_ratings">, "id" | "rating" | "comment" | "created_at">;

export type AdminMetrics = {
  total_users: number;
  total_families: number;
  active_subscriptions: number;
  paid_subscriptions: number;
};

export type AdminOverview = {
  isAdmin: boolean;
  metrics: AdminMetrics;
  feedback: AdminFeedback[];
  featureRequests: AdminFeatureRequest[];
  bugReports: AdminBugReport[];
  ratings: AdminAppRating[];
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function checkPlatformAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_platform_admin");
  throwIfError(error);
  return data ?? false;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const { data: isAdmin, error: authError } = await supabase.rpc("is_platform_admin");
  throwIfError(authError);

  if (!isAdmin) {
    return {
      isAdmin: false,
      metrics: { total_users: 0, total_families: 0, active_subscriptions: 0, paid_subscriptions: 0 },
      feedback: [],
      featureRequests: [],
      bugReports: [],
      ratings: [],
    };
  }

  const [metrics, feedback, features, bugs, ratings] = await Promise.all([
    supabase.rpc("get_admin_metrics"),
    supabase.from("feedback").select("id,message,created_at,user_id").order("created_at", { ascending: false }).limit(100),
    supabase.from("feature_requests").select("id,title,description,status,created_at,user_id,admin_notes").order("created_at", { ascending: false }).limit(100),
    supabase.from("bug_reports").select("id,title,description,status,created_at,user_id,admin_notes").order("created_at", { ascending: false }).limit(100),
    supabase.from("app_ratings").select("id,rating,comment,created_at").order("created_at", { ascending: false }).limit(100),
  ]);

  throwIfError(metrics.error);
  throwIfError(feedback.error);
  throwIfError(features.error);
  throwIfError(bugs.error);
  throwIfError(ratings.error);

  const metricRow = metrics.data?.[0];
  if (!metricRow) throw new Error("Admin metrics RPC returned no summary row.");

  return {
    isAdmin: true,
    metrics: metricRow,
    feedback: feedback.data ?? [],
    featureRequests: features.data ?? [],
    bugReports: bugs.data ?? [],
    ratings: ratings.data ?? [],
  };
}

export async function setFeatureRequestStatus(input: {
  id: string;
  status: Enums<"feedback_status">;
}): Promise<void> {
  const { data, error } = await supabase
    .from("feature_requests")
    .update({ status: input.status })
    .eq("id", input.id)
    .select("id")
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error("not_allowed");
}

export async function setBugReportStatus(input: {
  id: string;
  status: "received" | "under_review" | "fixed" | "wont_fix";
}): Promise<void> {
  const { data, error } = await supabase
    .from("bug_reports")
    .update({ status: input.status })
    .eq("id", input.id)
    .select("id")
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error("not_allowed");
}

/** Internal notes are protected by the platform-admin table policies. */
export async function saveFeatureRequestAdminNote(input: { id: string; note: string }): Promise<void> {
  const { data, error } = await supabase
    .from("feature_requests")
    .update({ admin_notes: input.note.trim() || null })
    .eq("id", input.id)
    .select("id")
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error("not_allowed");
}

export async function saveBugReportAdminNote(input: { id: string; note: string }): Promise<void> {
  const { data, error } = await supabase
    .from("bug_reports")
    .update({ admin_notes: input.note.trim() || null })
    .eq("id", input.id)
    .select("id")
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error("not_allowed");
}
