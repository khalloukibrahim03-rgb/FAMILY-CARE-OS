// Family feature: validation schemas.
import { z } from "zod";

export const FAMILY_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "UTC",
] as const;

export const familyNameSchema = z
  .string()
  .trim()
  .min(2, "family.error.nameLength")
  .max(80, "family.error.nameLength");

export const timezoneSchema = z.enum(FAMILY_TIMEZONES);

export const inviteRoleSchema = z.enum(["admin", "parent", "member"]);

export const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "auth.error.required")
    .email("auth.error.invalidEmail")
    .max(254),
  role: inviteRoleSchema,
});

// Invitation tokens are 64 hex chars; accept anything in a sane envelope so
// users can paste with whitespace or from shortened copies.
export const joinSchema = z.object({
  token: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{32,128}$/i, "family.error.invalidToken"),
});

export const memberPermissionsSchema = z.object({
  viewCheckins: z.boolean(),
  viewRequests: z.boolean(),
  manageMedications: z.boolean(),
  manageAppointments: z.boolean(),
});

export const notificationPrefsSchema = z.object({
  push: z.boolean(),
  email: z.boolean(),
  quietHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "family.error.timeFormat"),
  quietHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "family.error.timeFormat"),
}).passthrough();

export type InviteRole = z.infer<typeof inviteRoleSchema>;
export type InviteInput = z.infer<typeof inviteSchema>;
export type JoinInput = z.infer<typeof joinSchema>;
export type MemberPermissions = z.infer<typeof memberPermissionsSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

// Permission flags arrive as a jsonb column that older clients may have
// written partially — always read through this normalizer (deny by default).
export function normalizeMemberPermissions(value: unknown): MemberPermissions {
  const v = (value ?? {}) as Record<string, unknown>;
  return {
    viewCheckins: v.viewCheckins === true,
    viewRequests: v.viewRequests === true,
    manageMedications: v.manageMedications === true,
    manageAppointments: v.manageAppointments === true,
  };
}
