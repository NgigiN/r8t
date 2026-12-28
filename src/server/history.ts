import "server-only";
import { sql } from "kysely";
import { KIND_KEYS } from "@/kinds";
import { getDb } from "@/server/db";
import type { DaySummary } from "@/server/days/store";
import { dayFound, dayHas, thingFound, thingHas } from "@/server/search";
import type { ThingSummary } from "@/server/things/store";

/** The line a searched word was found in, when words were searched and it is not in the name alone. */
type Found = { found: string | null };

/** A thing as the library lists it, with the first line of its why. */
export type HistoryThing = ThingSummary & { line: string | null } & Found;

export type HistoryEntry = { date: string; day: (DaySummary & Found) | null; things: HistoryThing[] };

/** Days alone, or the things of one kind by its key. */
export type HistoryFilter = "days" | (string & {});

const THINGS_A_DATE = 50;
/** More of a line than a row can show. */
const LINE_MAX = 200;

/** The dates of the days and things that a filter keeps and that hold every word, one row for each. */
function datesShown(show: HistoryFilter | null, words: string[]) {
  const db = getDb();
  const kinds = show === null ? KIND_KEYS : KIND_KEYS.filter((key) => key === show);
  const withDays = show === null || show === "days";
  return {
    kinds,
    withDays,
    days: db.selectFrom("days").select("date").where(sql.lit(withDays), "=", true).where(dayHas(words)),
    things: db
      .selectFrom("things")
      .select("date")
      .where("kind", "=", sql<string>`any(${kinds})`)
      .where(thingHas(words)),
  };
}

/** How many days are rated, and how many things of each kind, counting only those that hold every word. */
export async function countRated(
  words: string[] = [],
): Promise<{ days: number; kinds: Record<string, number> }> {
  const db = getDb();
  const [days, things] = await Promise.all([
    db
      .selectFrom("days")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where(dayHas(words))
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("things")
      .select((eb) => ["kind", eb.fn.countAll<string>().as("count")])
      .where("kind", "in", KIND_KEYS)
      .where(thingHas(words))
      .groupBy("kind")
      .execute(),
  ]);
  const kinds = Object.fromEntries(KIND_KEYS.map((key) => [key, 0]));
  for (const { kind, count } of things) kinds[kind] = Number(count);
  return { days: Number(days.count), kinds };
}

/** The months that hold something the filter and the words keep, as YYYY-MM, newest first. */
export async function ratedMonths(
  show: HistoryFilter | null = null,
  words: string[] = [],
): Promise<string[]> {
  const { days, things } = datesShown(show, words);
  const month = sql<string>`to_char(entries.date::date, 'YYYY-MM')`;
  const rows = await getDb()
    .selectFrom(days.union(things).as("entries"))
    .select(month.as("month"))
    .distinct()
    .orderBy("month", "desc")
    .execute();
  return rows.map((row) => row.month);
}

/**
 * Dates with a day, things or both, newest first, `limit` dates a page, each
 * with its day and its things (oldest first, at most 50). Three queries
 * whatever the page holds: the page of dates, then its days, then its things.
 */
export async function listHistory({
  before,
  show = null,
  words = [],
  limit = 30,
}: {
  before?: string;
  /** Null shows everything. */
  show?: HistoryFilter | null;
  /** Keeps only the days and things that hold every one of these. */
  words?: string[];
  limit?: number;
}): Promise<{ entries: HistoryEntry[]; nextBefore: string | null }> {
  const db = getDb();
  const { kinds, withDays, ...shown } = datesShown(show, words);
  let { days, things } = shown;
  if (before) {
    days = days.where("date", "<", before);
    things = things.where("date", "<", before);
  }
  const page = await db
    .selectFrom(days.union(things).as("entries"))
    .select("entries.date")
    .orderBy("entries.date", "desc")
    .limit(limit + 1)
    .execute();
  const dates = page.slice(0, limit).map((row) => row.date);
  if (dates.length === 0) return { entries: [], nextBefore: null };
  const newest = dates[0]!;
  const oldest = dates[dates.length - 1]!;

  const [dayRows, thingRows] = await Promise.all([
    db
      .selectFrom("days")
      .select(["date", "stars", "best_moment", dayFound(words).as("found")])
      .where("date", ">=", oldest)
      .where("date", "<=", newest)
      .where(sql.lit(withDays), "=", true)
      .where(dayHas(words))
      .execute(),
    db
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
            thingFound(words).as("found"),
            sql<number>`row_number() over (partition by date order by created_at, id)`.as("n"),
          ])
          .where("kind", "=", sql<string>`any(${kinds})`)
          .where("date", ">=", oldest)
          .where("date", "<=", newest)
          .where(thingHas(words))
          .as("ranked"),
      )
      .select([
        "ranked.id",
        "ranked.kind",
        "ranked.name",
        "ranked.date",
        "ranked.stars",
        "ranked.line",
        "ranked.found",
      ])
      .where("ranked.n", "<=", THINGS_A_DATE)
      .orderBy("ranked.n")
      .execute(),
  ]);

  const dayByDate = new Map(
    dayRows.map((row) => [
      row.date,
      { date: row.date, stars: row.stars, bestMoment: row.best_moment, found: row.found },
    ]),
  );
  const thingsByDate = new Map<string, HistoryThing[]>();
  for (const thing of thingRows) {
    const list = thingsByDate.get(thing.date) ?? [];
    list.push(thing);
    thingsByDate.set(thing.date, list);
  }
  return {
    entries: dates.map((date) => ({
      date,
      day: dayByDate.get(date) ?? null,
      things: thingsByDate.get(date) ?? [],
    })),
    nextBefore: page.length > limit ? oldest : null,
  };
}
