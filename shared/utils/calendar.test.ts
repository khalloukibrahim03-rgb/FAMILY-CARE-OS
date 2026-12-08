import { filterCalendarItems, filterCalendarViewItems, getCalendarMonthGrid, getCalendarWeekRange, shiftCalendarDate } from "./calendar";

const items = [
  { id: "prev", date: "2026-12-06" },
  { id: "today", date: "2026-12-07T09:30:00.000Z" },
  { id: "week-end", date: "2026-12-13" },
  { id: "next", date: "2026-12-14" },
  { id: "next-month", date: "2027-01-01" },
];

describe("filterCalendarItems", () => {
  it("returns all items without changing their order", () => {
    expect(filterCalendarItems(items, "all", "2026-12-07")).toEqual(items);
  });

  it("matches today's date for date-only and timestamp values", () => {
    expect(filterCalendarItems(items, "today", "2026-12-07").map(x => x.id)).toEqual(["today"]);
  });

  it("uses Monday through Sunday as the week range", () => {
    expect(filterCalendarItems(items, "week", "2026-12-07").map(x => x.id)).toEqual(["today", "week-end"]);
  });

  it("filters by calendar month", () => {
    expect(filterCalendarItems(items, "month", "2026-12-07").map(x => x.id)).toEqual(["prev", "today", "week-end", "next"]);
  });

  it("returns no matches for an invalid current date", () => {
    expect(filterCalendarItems(items, "month", "not-a-date")).toEqual([]);
  });
});


describe("calendar view helpers", () => {
  it("builds a Monday-first month grid spanning complete weeks", () => {
    const days = getCalendarMonthGrid("2026-12-15");
    expect(days).toHaveLength(35);
    expect(days[0]).toBe("2026-11-30");
    expect(days[34]).toBe("2027-01-03");
  });

  it("includes leap day in February month grids", () => {
    const days = getCalendarMonthGrid("2028-02-01");
    expect(days).toContain("2028-02-29");
    expect(days).toHaveLength(35);
  });

  it("returns an empty grid for an invalid date", () => {
    expect(getCalendarMonthGrid("not-a-date")).toEqual([]);
  });

  it("returns Monday through Sunday for the selected week", () => {
    expect(getCalendarWeekRange("2026-12-09")).toEqual(["2026-12-07", "2026-12-13"]);
  });

  it("navigates by day and week", () => {
    expect(shiftCalendarDate("2026-12-31", "day", 1)).toBe("2027-01-01");
    expect(shiftCalendarDate("2026-12-31", "week", 1)).toBe("2027-01-07");
  });

  it("clamps month navigation at the end of shorter months", () => {
    expect(shiftCalendarDate("2027-01-31", "month", 1)).toBe("2027-02-28");
    expect(shiftCalendarDate("2028-01-31", "month", 1)).toBe("2028-02-29");
  });

  it("filters day, week and agenda views", () => {
    const sample = [
      { id: "before", date: "2026-12-06" },
      { id: "monday", date: "2026-12-07" },
      { id: "wednesday", date: "2026-12-09" },
      { id: "sunday", date: "2026-12-13" },
      { id: "next", date: "2026-12-14" },
    ];
    expect(filterCalendarViewItems(sample, "day", "2026-12-09").map(x => x.id)).toEqual(["wednesday"]);
    expect(filterCalendarViewItems(sample, "week", "2026-12-09").map(x => x.id)).toEqual(["monday", "wednesday", "sunday"]);
    expect(filterCalendarViewItems(sample, "agenda", "2026-12-09")).toEqual(sample);
  });
  it("rejects impossible calendar dates", () => {
    expect(getCalendarMonthGrid("2026-02-31")).toEqual([]);
    expect(getCalendarWeekRange("2026-02-31")).toEqual(["", ""]);
    expect(shiftCalendarDate("2026-02-31", "day", 1)).toBe("");
  });

});
