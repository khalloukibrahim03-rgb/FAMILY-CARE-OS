// Family tasks: validation schemas.
import { z } from "zod";

export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["open", "in_progress", "done", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const RECURRENCES = ["daily", "weekly", "monthly"] as const;
export type TaskRecurrence = (typeof RECURRENCES)[number];

export const ASSIGNMENT_STATUSES = [
  "assigned",
  "accepted",
  "completed",
  "declined",
] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const taskTitleSchema = z
  .string()
  .trim()
  .min(1, "auth.error.required")
  .max(200, "tasks.error.titleLength");

export const taskNotesSchema = z.string().max(2000, "tasks.error.notesLength");

export const taskSchema = z.object({
  title: taskTitleSchema,
  notes: taskNotesSchema,
  priority: z.enum(TASK_PRIORITIES),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "family.error.timeFormat")
    .nullable(),
  recurrence: z.enum(RECURRENCES).nullable(),
});

// Preset chips on the composer → offset from today (UTC).
export const DUE_PRESETS = ["today", "tomorrow", "nextWeek", "none"] as const;
export type DuePreset = (typeof DUE_PRESETS)[number];

export const duePresetDays: Record<DuePreset, number | null> = {
  today: 0,
  tomorrow: 1,
  nextWeek: 7,
  none: null,
};
