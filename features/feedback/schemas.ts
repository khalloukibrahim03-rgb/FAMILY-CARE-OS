import { z } from "zod";

export const feedbackKinds = ["general", "feature", "bug", "rating"] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

export const generalFeedbackSchema = z.object({
  message: z.string().trim().min(10, "feedback.error.messageShort").max(4000, "feedback.error.messageLong"),
});

export const featureRequestSchema = z.object({
  title: z.string().trim().min(5, "feedback.error.titleShort").max(140, "feedback.error.titleLong"),
  description: z.string().trim().min(20, "feedback.error.descriptionShort").max(4000, "feedback.error.descriptionLong"),
});

export const bugReportSchema = z.object({
  title: z.string().trim().min(5, "feedback.error.titleShort").max(140, "feedback.error.titleLong"),
  description: z.string().trim().min(20, "feedback.error.descriptionShort").max(4000, "feedback.error.descriptionLong"),
});

export const ratingSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000, "feedback.error.commentLong"),
});
