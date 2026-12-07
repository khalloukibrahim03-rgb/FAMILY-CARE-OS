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
