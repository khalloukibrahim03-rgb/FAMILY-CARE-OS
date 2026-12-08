import { isValidDateString } from "./time";

export type CalendarRange = "all" | "today" | "week" | "month";

type DatedCalendarItem = { date: string };

function addCalendarDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function startOfCalendarWeek(date: string): string {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return addCalendarDays(date, -((weekday + 6) % 7));
}

export function filterCalendarItems<T extends DatedCalendarItem>(
  items: T[],
  range: CalendarRange,
  today: string,
): T[] {
  if (range === "all") return items;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return [];
  const weekStart = startOfCalendarWeek(today);
  const weekEnd = addCalendarDays(weekStart, 7);
  const monthPrefix = today.slice(0, 7);

  return items.filter(item => {
    const date = item.date.slice(0, 10);
    if (range === "today") return date === today;
    if (range === "week") return date >= weekStart && date < weekEnd;
    return date.startsWith(monthPrefix);
  });
}


export type CalendarView = "agenda" | "day" | "week" | "month";
export type CalendarNavigationUnit = "day" | "week" | "month";

export function getCalendarWeekRange(date: string): [string, string] {
  if (!isValidDateString(date)) return ["", ""];
  const start = startOfCalendarWeek(date);
  return [start, addCalendarDays(start, 6)];
}

export function getCalendarMonthGrid(date: string): string[] {
  if (!isValidDateString(date)) return [];
  const firstOfMonth = date.slice(0, 7) + "-01";
  const weekday = new Date(firstOfMonth + "T00:00:00.000Z").getUTCDay();
  const offset = (weekday + 6) % 7;
  const start = addCalendarDays(firstOfMonth, -offset);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => addCalendarDays(start, index));
}

export function shiftCalendarDate(
  date: string,
  unit: CalendarNavigationUnit,
  amount: number,
): string {
  if (!isValidDateString(date) || !Number.isInteger(amount)) return "";
  const value = new Date(date + "T00:00:00.000Z");
  if (Number.isNaN(value.getTime())) return "";
  if (unit === "day") value.setUTCDate(value.getUTCDate() + amount);
  if (unit === "week") value.setUTCDate(value.getUTCDate() + amount * 7);
  if (unit === "month") {
    const originalDay = value.getUTCDate();
    value.setUTCDate(1);
    value.setUTCMonth(value.getUTCMonth() + amount);
    const daysInTargetMonth = new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0),
    ).getUTCDate();
    value.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  }
  return value.toISOString().slice(0, 10);
}

export function filterCalendarViewItems<T extends DatedCalendarItem>(
  items: T[],
  view: CalendarView,
  selectedDate: string,
): T[] {
  if (view === "agenda") return items;
  if (view === "week") {
    const [start, end] = getCalendarWeekRange(selectedDate);
    if (!start || !end) return [];
    return items.filter(item => {
      const date = item.date.slice(0, 10);
      return date >= start && date <= end;
    });
  }
  return items.filter(item => item.date.slice(0, 10) === selectedDate);
}
