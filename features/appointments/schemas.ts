import { z } from "zod";

import { zonedDateTimeToIso } from "@/shared/utils/timezone";

export const APPOINTMENT_CATEGORIES = [
  "medical",
  "personal",
  "family",
  "other",
] as const;

export type AppointmentCategory = (typeof APPOINTMENT_CATEGORIES)[number];

export const APPOINTMENT_STATUSES = [
  "scheduled",
  "completed",
  "cancelled",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const appointmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "auth.error.required")
    .max(200, "appointments.error.titleLength"),
  category: z.enum(APPOINTMENT_CATEGORIES),
  location: z
    .string()
    .trim()
    .max(300, "appointments.error.locationLength"),
  date: z.string().refine(isValidDate, "appointments.error.invalidDate"),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "appointments.error.invalidTime"),
  durationMinutes: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d+$/.test(value),
      "appointments.error.invalidDuration",
    )
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (value >= 5 && value <= 1440),
      "appointments.error.invalidDuration",
    ),
  notes: z.string().trim().max(1000, "appointments.error.notesLength"),
  transportAssignedTo: z.string().uuid().nullable(),
});

export type AppointmentInput = z.infer<typeof appointmentSchema>;

export function localAppointmentIso(
  date: string,
  time: string,
  timeZone: string,
): string {
  return zonedDateTimeToIso(date, time, timeZone);
}
