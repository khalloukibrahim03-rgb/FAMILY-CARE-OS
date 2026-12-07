import { dateInTimeZone, todayInTimeZone, zonedDateTimeToIso } from "./timezone";

describe("family time-zone helpers", () => {
  it("uses the family calendar date rather than UTC", () => {
    expect(todayInTimeZone("America/New_York", new Date("2026-12-07T02:00:00.000Z"))).toBe("2026-12-06");
    expect(dateInTimeZone("2026-12-07T02:00:00.000Z", "America/New_York")).toBe("2026-12-06");
  });

  it("assigns appointment instants to the correct family-local calendar day", () => {
    expect(dateInTimeZone("2026-12-07T02:00:00.000Z", "America/New_York")).toBe("2026-12-06");
    expect(dateInTimeZone("2026-12-07T02:00:00.000Z", "Asia/Tokyo")).toBe("2026-12-07");
  });

  it("converts a winter family-local appointment time to UTC", () => {
    expect(zonedDateTimeToIso("2026-12-08", "09:30", "America/New_York")).toBe("2026-12-08T14:30:00.000Z");
  });

  it("accounts for daylight saving time", () => {
    expect(zonedDateTimeToIso("2026-07-08", "09:30", "America/New_York")).toBe("2026-07-08T13:30:00.000Z");
  });

  it("converts valid times immediately after the spring-forward gap", () => {
    expect(zonedDateTimeToIso("2026-03-08", "03:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
  });

  it("chooses the earlier occurrence for an ambiguous fall-back time", () => {
    expect(zonedDateTimeToIso("2026-11-01", "01:30", "America/New_York")).toBe("2026-11-01T05:30:00.000Z");
  });

  it("rejects local times skipped by a daylight-saving transition", () => {
    expect(() => zonedDateTimeToIso("2026-03-08", "02:30", "America/New_York")).toThrow(RangeError);
  });
});
