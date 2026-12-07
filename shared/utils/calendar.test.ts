import { filterCalendarItems } from "./calendar";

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
