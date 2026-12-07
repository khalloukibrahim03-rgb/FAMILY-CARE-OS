import { medicationSchema, parseScheduleTimes } from "./medications-schemas";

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
