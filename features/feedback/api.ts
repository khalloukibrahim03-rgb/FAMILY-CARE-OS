import { supabase } from "@/services/supabase/client";

export async function submitAnonymousFeedback(input:
  | { kind: "general"; message: string }
  | { kind: "feature" | "bug"; title: string; description: string }
): Promise<void> {
  const { data, error } = await supabase.functions.invoke("submit-anonymous-feedback", {
    body: input,
  });
  if (error) {
    const response = (error as { context?: Response }).context;
    if (response) {
      const payload = await response.clone().json().catch(() => null) as { error?: string } | null;
      if (payload?.error) throw new Error(payload.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(String(data.error));
}

export async function submitGeneralFeedback(input: {
  userId: string;
  message: string;
}): Promise<void> {
  const { error } = await supabase.from("feedback").insert({
    user_id: input.userId,
    message: input.message,
    wants_reply: false,
    reply_email: null,
  });
  if (error) throw error;
}

export async function submitFeatureRequest(input: {
  userId: string;
  title: string;
  description: string;
}): Promise<void> {
  const { error } = await supabase.from("feature_requests").insert({
    user_id: input.userId,
    title: input.title,
    description: input.description,
    category: "other",
  });
  if (error) throw error;
}

export async function submitBugReport(input: {
  userId: string;
  title: string;
  description: string;
}): Promise<void> {
  const { error } = await supabase.from("bug_reports").insert({
    user_id: input.userId,
    title: input.title,
    description: input.description,
    device_type: "",
    os_version: "",
    app_version: "",
  });
  if (error) throw error;
}

export async function submitAppRating(input: {
  userId: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const { error } = await supabase.from("app_ratings").insert({
    user_id: input.userId,
    rating: input.rating,
    comment: input.comment || null,
  });
  if (error) throw error;
}

export type MyFeedbackSubmission = {
  id: string;
  kind: "general" | "feature" | "bug";
  title: string;
  createdAt: string;
  status: string | null;
};

export async function fetchMyFeedbackSubmissions(userId: string): Promise<MyFeedbackSubmission[]> {
  const [general, features, bugs] = await Promise.all([
    supabase.from("feedback").select("id,message,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
    supabase.from("feature_requests").select("id,title,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
    supabase.from("bug_reports").select("id,title,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
  ]);

  if (general.error) throw general.error;
  if (features.error) throw features.error;
  if (bugs.error) throw bugs.error;

  return [
    ...(general.data ?? []).map((row) => ({
      id: row.id,
      kind: "general" as const,
      title: row.message,
      createdAt: row.created_at,
      status: null,
    })),
    ...(features.data ?? []).map((row) => ({
      id: row.id,
      kind: "feature" as const,
      title: row.title,
      createdAt: row.created_at,
      status: row.status,
    })),
    ...(bugs.data ?? []).map((row) => ({
      id: row.id,
      kind: "bug" as const,
      title: row.title,
      createdAt: row.created_at,
      status: row.status,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function mapFeedbackError(error: unknown): "feedback.error.rateLimited" | "feedback.error.submit" {
  const message = (error as { message?: string } | null)?.message ?? "";
  return message.includes("feedback_rate_limit_exceeded") || message.includes("anonymous_feedback_rate_limit_exceeded")
    ? "feedback.error.rateLimited"
    : "feedback.error.submit";
}
