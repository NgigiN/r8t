/**
 * The periods a review covers: ISO weeks (Monday to Sunday), calendar months
 * and calendar years, named in URLs as 2026-W50, 2026-12 and 2026. Dates are
 * YYYY-MM-DD strings read as UTC midnight, as in days/dates.ts. Pure, so
 * browser tests can import it.
 */
import { addDays } from "@/server/days/dates";

export type PeriodKind = "week" | "month" | "year";
/** `end` is included. */
export type Period = { kind: PeriodKind; slug: string; start: string; end: string };

const FIRST_YEAR = 1900;
const LAST_YEAR = 9999;
const DAY_MS = 86_400_000;

const pad = (value: number, width = 2) => String(value).padStart(width, "0");
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** The date, or null when it falls outside the years r8t knows. */
function inRange(date: Date): string | null {
  const year = date.getUTCFullYear();
  return year >= FIRST_YEAR && year <= LAST_YEAR
    ? `${pad(year, 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
    : null;
}

/** Monday on or before `date`. */
function mondayOf(date: string): string {
  const weekday = utc(date).getUTCDay() || 7;
  return addDays(date, 1 - weekday);
}

/** A week belongs to the ISO year of its Thursday; week 1 holds 4 January. */
function isoWeek(date: string): { year: number; week: number } {
  const thursday = addDays(mondayOf(date), 3);
  const year = Number(thursday.slice(0, 4));
  const firstThursday = addDays(mondayOf(`${pad(year, 4)}-01-04`), 3);
  return { year, week: (utc(thursday).getTime() - utc(firstThursday).getTime()) / (7 * DAY_MS) + 1 };
}

/** 28 December always falls in its year's last week. */
function weeksIn(year: number): number {
  return isoWeek(`${pad(year, 4)}-12-28`).week;
}

function week(year: number, number: number): Period | null {
  const start = addDays(mondayOf(`${pad(year, 4)}-01-04`), (number - 1) * 7);
  const end = inRange(new Date(utc(start).getTime() + 6 * DAY_MS));
  if (start < `${FIRST_YEAR}-01-01` || end === null) return null;
  return { kind: "week", slug: `${pad(year, 4)}-W${pad(number)}`, start, end };
}

function month(year: number, number: number): Period | null {
  if (year < FIRST_YEAR || year > LAST_YEAR) return null;
  const start = `${pad(year, 4)}-${pad(number)}-01`;
  // Day 0 of the next month is this month's last day.
  const end = inRange(new Date(Date.UTC(year, number, 0)))!;
  return { kind: "month", slug: start.slice(0, 7), start, end };
}

function year(value: number): Period | null {
  if (value < FIRST_YEAR || value > LAST_YEAR) return null;
  const slug = pad(value, 4);
  return { kind: "year", slug, start: `${slug}-01-01`, end: `${slug}-12-31` };
}

/** `2026`, `2026-12` or `2026-W50` as its period; anything else is null. */
export function parsePeriod(slug: string): Period | null {
  let match = /^([0-9]{4})$/.exec(slug);
  if (match) return year(Number(match[1]));
  match = /^([0-9]{4})-(0[1-9]|1[0-2])$/.exec(slug);
  if (match) return month(Number(match[1]), Number(match[2]));
  match = /^([0-9]{4})-W(0[1-9]|[1-4][0-9]|5[0-3])$/.exec(slug);
  if (match) {
    const value = Number(match[1]);
    const number = Number(match[2]);
    if (value < FIRST_YEAR || value > LAST_YEAR || number > weeksIn(value)) return null;
    return week(value, number);
  }
  return null;
}

/** The week, month or year that holds `date`. */
export function periodContaining(kind: PeriodKind, date: string): Period {
  const found =
    kind === "week"
      ? week(isoWeek(date).year, isoWeek(date).week)
      : kind === "month"
        ? month(Number(date.slice(0, 4)), Number(date.slice(5, 7)))
        : year(Number(date.slice(0, 4)));
  if (!found) throw new RangeError(`No ${kind} holds ${date}`);
  return found;
}

/** The period before (-1) or after (1), or null past the years r8t knows. */
export function shiftPeriod(period: Period, by: -1 | 1): Period | null {
  const startYear = Number(period.start.slice(0, 4));
  switch (period.kind) {
    case "week": {
      const start = inRange(new Date(utc(period.start).getTime() + by * 7 * DAY_MS));
      return start === null || start < `${FIRST_YEAR}-01-01` ? null : periodContaining("week", start);
    }
    case "month": {
      const index = startYear * 12 + Number(period.start.slice(5, 7)) - 1 + by;
      return month(Math.floor(index / 12), (index % 12) + 1);
    }
    case "year":
      return year(startYear + by);
  }
}

/** "Week of 7 December", "December 2026", "2026"; a week names its year when it is not today's. */
export function periodTitle(period: Period, today: string): string {
  const start = utc(period.start);
  switch (period.kind) {
    case "week": {
      const sameYear = period.start.slice(0, 4) === today.slice(0, 4);
      const day = new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        ...(sameYear ? {} : { year: "numeric" }),
        timeZone: "UTC",
      }).format(start);
      return `Week of ${day}`;
    }
    case "month":
      return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        start,
      );
    case "year":
      return period.slug;
  }
}

/** Days from the period's start up to today or its end, whichever is first; 0 before it starts. */
export function daysSoFar(period: Period, today: string): number {
  if (today < period.start) return 0;
  const last = today < period.end ? today : period.end;
  return (utc(last).getTime() - utc(period.start).getTime()) / DAY_MS + 1;
}

export function isCurrent(period: Period, today: string): boolean {
  return period.start <= today && today <= period.end;
}
