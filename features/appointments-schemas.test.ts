import { appointmentSchema, localAppointmentIso } from "./appointments-schemas";

describe("appointmentSchema", () => {
  const valid = {
    title: "Family appointment",
    category: "medical" as const,
    location: "Clinic",
    date: "2026-12-08",
    time: "09:30",
    durationMinutes: "45",
    notes: "",
    transportAssignedTo: null,
  };

  it("accepts a valid appointment", () => {
    const result = appointmentSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.durationMinutes).toBe(45);
  });

  it("rejects invalid dates and times", () => {
    expect(appointmentSchema.safeParse({ ...valid, date: "2026-02-30" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...valid, time: "25:00" }).success).toBe(false);
  });

  it("rejects durations outside the database range", () => {
    expect(appointmentSchema.safeParse({ ...valid, durationMinutes: "3" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...valid, durationMinutes: "1441" }).success).toBe(false);
  });

  it("allows an omitted duration", () => {
    const result = appointmentSchema.safeParse({ ...valid, durationMinutes: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.durationMinutes).toBeNull();
  });
});

describe("localAppointmentIso", () => {
  it("returns a valid ISO timestamp from the entered local date and time", () => {
    expect(Number.isNaN(Date.parse(localAppointmentIso("2026-12-08", "09:30", "America/New_York")))).toBe(false);
  });
});
