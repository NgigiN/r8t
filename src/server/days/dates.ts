/**
 * Calendar dates as YYYY-MM-DD strings. Arithmetic and formatting read a
 * date as UTC midnight, so the host's own time zone never shifts it; only
 * todayIn looks at a real clock, in the zone r8t is configured for.
 */

/** The earliest date r8t accepts. */
export const FIRST_DATE = "1900-01-01";

/** Today's date where the owner lives. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats a date as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

/** `value` when it is a real calendar date from 1900 on, written YYYY-MM-DD; else null. */
export function parseDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < FIRST_DATE) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/** The same date a month earlier, or null when that month is too short to have it. */
export function monthBefore(date: string): string | null {
  const [year, month] = date.split("-").map(Number) as [number, number];
  const previous = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  return parseDate(`${previous}${date.slice(7)}`);
}

/** The same date a year earlier, or null for 29 February. */
export function yearBefore(date: string): string | null {
  return parseDate(`${Number(date.slice(0, 4)) - 1}${date.slice(4)}`);
}

/** "22:41", where the owner lives. */
export function formatTime(moment: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(moment);
}

/** "Sunday 7 December", with the year when it is not today's year. */
export function formatDay(date: string, today: string): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
}

/** "23 Dec", with the year when it is not today's year. */
export function formatShortDay(date: string, today: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "Wednesday". */
export function formatWeekday(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** "December 2026". */
export function formatMonth(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
