import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "medications.error.invalidDate")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "medications.error.invalidDate");

const timeList = z
  .string()
  .trim()
  .max(64, "medications.error.invalidTimes")
  .refine(
    (value) =>
      value === "" ||
      value
        .split(",")
        .every((item) => /^([01]\d|2[0-3]):[0-5]\d$/.test(item.trim())),
    "medications.error.invalidTimes",
  );

export const medicationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "auth.error.required")
      .max(120, "medications.error.nameLength"),
    dosage: z.string().trim().max(200, "medications.error.dosageLength"),
    instructions: z
      .string()
      .trim()
      .max(1000, "medications.error.instructionsLength"),
    startDate: isoDate,
    endDate: isoDate.nullable(),
    responsibleMemberId: z.string().uuid().nullable(),
    scheduleTimes: timeList,
  })
  .superRefine((value, context) => {
    if (value.endDate && value.endDate < value.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "medications.error.endBeforeStart",
      });
    }
  });

export type MedicationInput = z.infer<typeof medicationSchema>;

export function parseScheduleTimes(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))]
    .sort()
    .map((time) => `${time}:00`);
}


export function medicationIsInDateRange(
  startDate: string,
  endDate: string | null,
  today: string,
): boolean {
  return today >= startDate && (endDate === null || today <= endDate);
}

export function scheduleOccursOnDate(daysOfWeek: string, date: string): boolean {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(date);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) return false;

  const weekday = calendarDate.getUTCDay();
  const isoWeekday = weekday === 0 ? 7 : weekday;
  return daysOfWeek.split(",").includes(String(isoWeekday));
}
