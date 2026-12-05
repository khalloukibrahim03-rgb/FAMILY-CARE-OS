import { FAMILY_TIMEZONES, familyNameSchema, joinSchema, inviteSchema, notificationPrefsSchema } from "./schemas";

describe("familyNameSchema", () => {
  it("accepts a normal family name", () => {
    expect(familyNameSchema.safeParse("The Hartley Family").success).toBe(true);
  });

  it("rejects names shorter than 2 characters", () => {
    const result = familyNameSchema.safeParse("A");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("family.error.nameLength");
    }
  });

  it("rejects names longer than 80 characters", () => {
    expect(familyNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });
});

describe("inviteSchema", () => {
  it("accepts a valid invitation", () => {
    expect(
      inviteSchema.safeParse({ email: "mom@example.com", role: "parent" }).success,
    ).toBe(true);
  });

  it("rejects unknown roles", () => {
    const result = inviteSchema.safeParse({ email: "mom@example.com", role: "owner" });
    expect(result.success).toBe(false);
  });
});

describe("joinSchema", () => {
  it("accepts a 64-hex-char token and lowercases it", () => {
    const token = "A".repeat(64);
    const result = joinSchema.safeParse({ token });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.token).toBe(token.toLowerCase());
    }
  });

  it("rejects short or non-hex tokens", () => {
    expect(joinSchema.safeParse({ token: "abc" }).success).toBe(false);
    expect(joinSchema.safeParse({ token: "z".repeat(64) }).success).toBe(false);
  });
});

describe("notificationPrefsSchema", () => {
  it("accepts valid prefs", () => {
    expect(
      notificationPrefsSchema.safeParse({
        push: true,
        email: false,
        quietHoursStart: "22:00",
        quietHoursEnd: "08:00",
      }).success,
    ).toBe(true);
  });

  it("rejects malformed quiet-hours times", () => {
    const result = notificationPrefsSchema.safeParse({
      push: true,
      email: false,
      quietHoursStart: "25:00",
      quietHoursEnd: "08:00",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("family.error.timeFormat");
    }
  });
});

describe("FAMILY_TIMEZONES", () => {
  it("covers US zones first with UTC last", () => {
    expect(FAMILY_TIMEZONES[0]).toBe("America/New_York");
    expect(FAMILY_TIMEZONES[FAMILY_TIMEZONES.length - 1]).toBe("UTC");
  });
});
