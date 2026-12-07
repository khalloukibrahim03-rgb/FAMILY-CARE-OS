function partsFor(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
}

export function dateInTimeZone(iso: string, timeZone: string): string {
  const parts = partsFor(new Date(iso), timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  return dateInTimeZone(now.toISOString(), timeZone);
}

export function zonedDateTimeToIso(date: string, time: string, timeZone: string): string {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!dateMatch || !timeMatch) throw new RangeError("Invalid local date or time");

  const [, yearText, monthText, dayText] = dateMatch;
  const [, hourText, minuteText] = timeMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    throw new RangeError("Invalid calendar date");
  }

  const desiredAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let instantMs = desiredAsUtc;

  // Iterate because the first UTC guess can fall on the other side of a
  // daylight-saving transition from the intended family-local time.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const localParts = partsFor(new Date(instantMs), timeZone);
    const representedAsUtc = Date.UTC(
      Number(localParts.year),
      Number(localParts.month) - 1,
      Number(localParts.day),
      Number(localParts.hour),
      Number(localParts.minute),
      Number(localParts.second),
    );
    const difference = representedAsUtc - desiredAsUtc;
    if (difference === 0) break;
    instantMs -= difference;
  }

  const instant = new Date(instantMs);
  const verified = partsFor(instant, timeZone);

  if (
    Number(verified.year) !== year ||
    Number(verified.month) !== month ||
    Number(verified.day) !== day ||
    Number(verified.hour) !== hour ||
    Number(verified.minute) !== minute
  ) {
    throw new RangeError("That local time does not exist in the family time zone");
  }

  return instant.toISOString();
}

export function formatDateTimeInTimeZone(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
