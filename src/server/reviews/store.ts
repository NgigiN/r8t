import "server-only";
import { sql } from "kysely";
import { KIND_KEYS } from "@/kinds";
import { getDb } from "@/server/db";
import type { ThingSummary } from "@/server/things/store";
import { GOOD, type MonthAverage, type ReviewRows } from "./figures";
import { type Period, type PeriodKind, periodContaining } from "./periods";

const FAVOURITES_A_KIND = 3;
/** A favourite's line shows this much of its why at most. */
const LINE_MAX = 200;

/** `line` is the first line of its why; `more` counts tied ones left out. */
export type Favourites = { things: (ThingSummary & { line: string | null })[]; more: number };
export type GoodThing = { position: number; what: string; why: string | null };
export type ReviewNotes = { notes: string | null; version: number | null };
export type PeriodAverage = { slug: string; average: number | null; logged: number };
export type ReviewYear = { year: string; average: number; logged: number; months: MonthAverage[] };

/** The last day of the period that has happened. */
const lastDay = (period: Period, today: string) => (today < period.end ? today : period.end);

/** A period's days, workouts and tags up to today, oldest first, in three queries. */
export async function reviewRows(period: Period, today: string): Promise<ReviewRows> {
  const db = getDb();
  const to = lastDay(period, today);
  const [days, workouts, tags] = await Promise.all([
    db
      .selectFrom("days")
      .select([
        "date",
        "stars",
        "energy",
        "sleep_minutes",
        "screen_minutes",
        "weight_kg",
        "work_progress",
        "work_setback",
        "best_moment",
      ])
      .where("date", ">=", period.start)
      .where("date", "<=", to)
      .orderBy("date")
      .execute(),
    db
      .selectFrom("workouts")
      .innerJoin("days", "days.id", "workouts.day_id")
      .select(["days.date", "workouts.kind", "workouts.minutes"])
      .where("days.date", ">=", period.start)
      .where("days.date", "<=", to)
      .orderBy("days.date")
      .orderBy("workouts.position")
      .execute(),
    db
      .selectFrom("day_tags")
      .innerJoin("days", "days.id", "day_tags.day_id")
      .innerJoin("tags", "tags.id", "day_tags.tag_id")
      .select(["days.date", "tags.name"])
      .where("days.date", ">=", period.start)
      .where("days.date", "<=", to)
      .orderBy("days.date")
      .execute(),
  ]);
  return {
    days: days.map((row) => ({
      date: row.date,
      stars: row.stars,
      energy: row.energy,
      sleepMinutes: row.sleep_minutes,
      screenMinutes: row.screen_minutes,
      weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
      workProgress: row.work_progress,
      workSetback: row.work_setback,
      bestMoment: row.best_moment,
    })),
    workouts,
    tags,
  };
}

/**
 * Each known kind's top-rated things between the dates, 4 stars or more, at
 * most 3 a kind, as one list: highest first, then newest. One query.
 */
export async function favouritesBetween(from: string, to: string): Promise<Favourites> {
  const rows = await getDb()
    .selectFrom((eb) =>
      eb
        .selectFrom("things")
        .select([
          "id",
          "kind",
          "name",
          "date",
          "stars",
          sql<string | null>`nullif(left(split_part(why, chr(10), 1), ${LINE_MAX}), '')`.as("line"),
          sql<string>`rank() over (partition by kind order by stars desc)`.as("rank"),
          sql<string>`row_number() over (partition by kind order by stars desc, date desc, created_at desc, id)`.as(
            "n",
          ),
          sql<number>`(count(*) over (partition by kind, stars))::int`.as("ties"),
        ])
        .where("kind", "in", KIND_KEYS)
        .where("stars", ">=", GOOD)
        .where("date", ">=", from)
        .where("date", "<=", to)
        .as("ranked"),
    )
    .select([
      "ranked.id",
      "ranked.kind",
      "ranked.name",
      "ranked.date",
      "ranked.stars",
      "ranked.line",
      "ranked.ties",
      "ranked.n",
    ])
    .where(sql<boolean>`ranked.rank = 1`)
    .where(sql<boolean>`ranked.n <= ${FAVOURITES_A_KIND}`)
    .orderBy("ranked.stars", "desc")
    .orderBy("ranked.date", "desc")
    .orderBy("ranked.id")
    .execute();
  return {
    things: rows.map(({ id, kind, name, date, stars, line }) => ({ id, kind, name, date, stars, line })),
    // Each kind counts its ties once, on its first row.
    more: rows
      .filter((row) => Number(row.n) === 1)
      .reduce((sum, row) => sum + Math.max(0, row.ties - FAVOURITES_A_KIND), 0),
  };
}

/** The good things of each day asked for, by date, in their order. No query for none. */
export async function goodThingsOn(dates: string[]): Promise<Record<string, GoodThing[]>> {
  if (dates.length === 0) return {};
  const rows = await getDb()
    .selectFrom("good_things")
    .innerJoin("days", "days.id", "good_things.day_id")
    .select(["days.date", "good_things.position", "good_things.what", "good_things.why"])
    .where("days.date", "in", dates)
    .orderBy("days.date")
    .orderBy("good_things.position")
    .execute();
  const byDate: Record<string, GoodThing[]> = {};
  for (const { date, ...thing } of rows) (byDate[date] ??= []).push(thing);
  return byDate;
}

export async function getReviewNotes(period: Period): Promise<ReviewNotes> {
  const row = await getDb()
    .selectFrom("reviews")
    .select(["notes", "version"])
    .where("period", "=", period.kind)
    .where("starts_on", "=", period.start)
    .executeTakeFirst();
  return row ?? { notes: null, version: null };
}

/**
 * Saves a period's notes over the version the form was opened at (null: no
 * notes saved yet). False when someone saved first, so nothing is overwritten.
 */
export async function saveReviewNotes(
  period: Period,
  notes: string | null,
  version: number | null,
): Promise<boolean> {
  const db = getDb();
  if (version === null) {
    const inserted = await db
      .insertInto("reviews")
      .values({ period: period.kind, starts_on: period.start, notes })
      .onConflict((oc) => oc.columns(["period", "starts_on"]).doNothing())
      .returning("id")
      .executeTakeFirst();
    return inserted !== undefined;
  }
  const result = await db
    .updateTable("reviews")
    .set({ notes, version: sql`version + 1`, updated_at: sql`now()` })
    .where("period", "=", period.kind)
    .where("starts_on", "=", period.start)
    .where("version", "=", version)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

/** The average and logged days of the week, month and year holding today. One query. */
export async function currentAverages(today: string): Promise<Record<PeriodKind, PeriodAverage>> {
  const week = periodContaining("week", today);
  const month = periodContaining("month", today);
  const year = periodContaining("year", today);
  const row = await getDb()
    .selectFrom("days")
    .select([
      sql<number>`(coalesce(sum(stars) filter (where date >= ${week.start}), 0))::int`.as("week_total"),
      sql<number>`(count(*) filter (where date >= ${week.start}))::int`.as("week_logged"),
      sql<number>`(coalesce(sum(stars) filter (where date >= ${month.start}), 0))::int`.as("month_total"),
      sql<number>`(count(*) filter (where date >= ${month.start}))::int`.as("month_logged"),
      sql<number>`(coalesce(sum(stars) filter (where date >= ${year.start}), 0))::int`.as("year_total"),
      sql<number>`(count(*) filter (where date >= ${year.start}))::int`.as("year_logged"),
    ])
    // A week can begin in the year before.
    .where("date", ">=", week.start < year.start ? week.start : year.start)
    .where("date", "<=", today)
    .executeTakeFirstOrThrow();
  const average = (slug: string, total: number, logged: number): PeriodAverage => ({
    slug,
    average: logged === 0 ? null : total / logged / 2,
    logged,
  });
  return {
    week: average(week.slug, row.week_total, row.week_logged),
    month: average(month.slug, row.month_total, row.month_logged),
    year: average(year.slug, row.year_total, row.year_logged),
  };
}

/**
 * Years with logged days, newest first, `limit` a page, each with its months
 * (oldest first). Two queries: the page of years, then their months.
 */
export async function listReviewYears({
  before,
  limit = 5,
}: {
  before?: string;
  limit?: number;
}): Promise<{ years: ReviewYear[]; nextBefore: string | null }> {
  const db = getDb();
  let years = db
    .selectFrom("days")
    .select(sql<string>`to_char(date, 'YYYY')`.as("year"))
    .distinct();
  if (before) years = years.where("date", "<", `${before}-01-01`);
  const page = (
    await years
      .orderBy("year", "desc")
      .limit(limit + 1)
      .execute()
  ).map((row) => row.year);
  const shown = page.slice(0, limit);
  if (shown.length === 0) return { years: [], nextBefore: null };

  const months = await db
    .selectFrom("days")
    .select([
      sql<string>`to_char(date, 'YYYY-MM')`.as("slug"),
      sql<number>`sum(stars)::int`.as("total"),
      sql<number>`count(*)::int`.as("logged"),
    ])
    .where("date", ">=", `${shown.at(-1)}-01-01`)
    .where("date", "<=", `${shown[0]}-12-31`)
    .groupBy("slug")
    .orderBy("slug")
    .execute();

  return {
    years: shown.map((year) => {
      const own = months.filter((month) => month.slug.startsWith(`${year}-`));
      const total = own.reduce((sum, month) => sum + month.total, 0);
      const logged = own.reduce((sum, month) => sum + month.logged, 0);
      return {
        year,
        average: total / logged / 2,
        logged,
        months: own.map((month) => ({
          slug: month.slug,
          average: month.total / month.logged / 2,
          logged: month.logged,
        })),
      };
    }),
    nextBefore: page.length > limit ? shown.at(-1)! : null,
  };
}
