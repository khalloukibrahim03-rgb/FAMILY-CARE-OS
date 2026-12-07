import {
  medicationIsInDateRange,
  medicationSchema,
  parseScheduleTimes,
  scheduleOccursOnDate,
} from "./schemas";

describe("medicationSchema", () => {
  const valid = {
    name: "Daily medication",
    dosage: "1 tablet",
    instructions: "Use the care-team instructions.",
    startDate: "2026-12-07",
    endDate: null,
    responsibleMemberId: "a0230000-0000-4000-8000-000000000001",
    scheduleTimes: "08:00, 20:00",
  };

  it("accepts a valid family-entered medication plan", () => {
    expect(medicationSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects impossible calendar dates", () => {
    expect(medicationSchema.safeParse({ ...valid, startDate: "2026-02-30" }).success).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    const result = medicationSchema.safeParse({ ...valid, endDate: "2026-12-01" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("medications.error.endBeforeStart");
  });

  it("rejects invalid 24-hour schedule times", () => {
    expect(medicationSchema.safeParse({ ...valid, scheduleTimes: "25:00" }).success).toBe(false);
  });
});

describe("parseScheduleTimes", () => {
  it("normalizes, sorts and removes duplicate times", () => {
    expect(parseScheduleTimes("20:00, 08:00, 08:00")).toEqual(["08:00:00", "20:00:00"]);
  });

  it("allows a medication with no fixed schedule", () => {
    expect(parseScheduleTimes("")).toEqual([]);
  });
});


describe("medication schedule calendar rules", () => {
  it("includes the start and end dates in a medication's active date range", () => {
    expect(medicationIsInDateRange("2026-12-07", "2026-12-10", "2026-12-07")).toBe(true);
    expect(medicationIsInDateRange("2026-12-07", "2026-12-10", "2026-12-10")).toBe(true);
    expect(medicationIsInDateRange("2026-12-07", "2026-12-10", "2026-12-11")).toBe(false);
    expect(medicationIsInDateRange("2026-12-07", null, "2026-12-06")).toBe(false);
  });

  it("uses ISO weekdays (Monday=1, Sunday=7) for family-local calendar dates", () => {
    expect(scheduleOccursOnDate("1,3,5", "2026-12-07")).toBe(true);
    expect(scheduleOccursOnDate("1,3,5", "2026-12-08")).toBe(false);
    expect(scheduleOccursOnDate("7", "2026-12-13")).toBe(true);
    expect(scheduleOccursOnDate("", "2026-12-07")).toBe(false);
    expect(scheduleOccursOnDate("1,3,5", "2026-02-30")).toBe(false);
  });
});
