import { supabase } from "@/services/supabase/client";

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
