// Task schemas + error mapping.
import { mapTaskError } from "./errors";
import {
  RECURRENCES,
  TASK_PRIORITIES,
  duePresetDays,
  taskSchema,
  taskTitleSchema,
} from "./schemas";
import { addDaysIso, nextDueDate, utcToday } from "@/shared/utils/time";

describe("taskSchema", () => {
  it("accepts a complete task", () => {
    expect(
      taskSchema.safeParse({
        title: "Pick up meds",
        notes: "Pharmacy on 5th",
        priority: "high",
        dueDate: "2026-12-07",
        recurrence: null,
      }).success,
    ).toBe(true);
  });

  it("rejects empty titles and over-long notes", () => {
    expect(
      taskSchema.safeParse({
        title: "   ",
        notes: "",
        priority: "low",
        dueDate: null,
        recurrence: null,
      }).success,
    ).toBe(false);
    expect(
      taskSchema.safeParse({
        title: "ok",
        notes: "x".repeat(2001),
        priority: "low",
        dueDate: null,
        recurrence: null,
      }).success,
    ).toBe(false);
  });

  it("rejects malformed due dates and unknown priorities", () => {
    expect(
      taskSchema.safeParse({ title: "a", notes: "", priority: "urgent", dueDate: null, recurrence: null }).success,
    ).toBe(false);
    expect(
      taskSchema.safeParse({ title: "a", notes: "", priority: "low", dueDate: "07-12-2026", recurrence: null }).success,
    ).toBe(false);
  });
});

describe("taskTitleSchema", () => {
  it("trims and enforces 1–200 chars with mapped error keys", () => {
    const ok = taskTitleSchema.safeParse("  Water the plants  ");
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data).toBe("Water the plants");
    const long = taskTitleSchema.safeParse("x".repeat(201));
    expect(long.success).toBe(false);
    if (!long.success) expect(long.error.issues[0]?.message).toBe("tasks.error.titleLength");
  });
});

describe("mapTaskError", () => {
  it("maps length violations and invalid assignees", () => {
    expect(mapTaskError({ message: 'check "care_tasks_title_check"' })).toBe(
      "tasks.error.titleLength",
    );
    expect(mapTaskError({ message: "task_assignments_validate fired" })).toBe(
      "tasks.error.assigneeInvalid",
    );
  });

  it("maps unique violations (already claimed)", () => {
    expect(mapTaskError({ code: "23505", message: "duplicate key" })).toBe(
      "tasks.error.alreadyClaimed",
    );
  });

  it("falls back to a generic error", () => {
    expect(mapTaskError({ message: "boom" })).toBe("common.error");
    expect(mapTaskError(null)).toBe("common.error");
  });
});

describe("due presets and recurrence math", () => {
  it("maps presets to day offsets", () => {
    expect(duePresetDays.today).toBe(0);
    expect(duePresetDays.nextWeek).toBe(7);
    expect(duePresetDays.none).toBeNull();
  });

  it("advances daily and weekly due dates in UTC", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(nextDueDate("2026-12-07", "weekly")).toBe("2026-12-14");
  });

  it("clamps monthly recurrence (Jan 31 → Feb 28)", () => {
    expect(nextDueDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextDueDate("2026-03-15", "monthly")).toBe("2026-04-15");
  });

  it("uses today as base when no due date is set", () => {
    const today = utcToday();
    expect(nextDueDate(null, "daily")).toBe(addDaysIso(today, 1));
    expect(nextDueDate("2026-12-07", null)).toBeNull();
  });
});

it("exposes exactly three priorities and three recurrences", () => {
  expect(TASK_PRIORITIES).toEqual(["low", "medium", "high"]);
  expect(RECURRENCES).toEqual(["daily", "weekly", "monthly"]);
});
