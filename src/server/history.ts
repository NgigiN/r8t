import "server-only";
import { sql } from "kysely";
import { KIND_KEYS } from "@/kinds";
import { getDb } from "@/server/db";
import type { DaySummary } from "@/server/days/store";
import type { ThingSummary } from "@/server/things/store";

export type HistoryEntry = { date: string; day: DaySummary | null; things: ThingSummary[] };

/** Days alone, or the things of one kind by its key. */
export type HistoryFilter = "days" | (string & {});

const THINGS_A_DATE = 50;

/**
 * Dates with a day, things or both, newest first, `limit` dates a page, each
 * with its day and its things (oldest first, at most 50). Three queries
 * whatever the page holds: the page of dates, then its days, then its things.
 */
export async function listHistory({
  before,
  show = null,
  limit = 30,
}: {
  before?: string;
  /** Null shows everything. */
  show?: HistoryFilter | null;
  limit?: number;
}): Promise<{ entries: HistoryEntry[]; nextBefore: string | null }> {
  const db = getDb();
  const kinds = show === null ? KIND_KEYS : KIND_KEYS.filter((key) => key === show);
  const withDays = show === null || show === "days";
  let days = db.selectFrom("days").select("date").where(sql.lit(withDays), "=", true);
  let things = db
    .selectFrom("things")
    .select("date")
    .where("kind", "=", sql<string>`any(${kinds})`);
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
      .select(["date", "stars", "best_moment"])
      .where("date", ">=", oldest)
      .where("date", "<=", newest)
      .where(sql.lit(withDays), "=", true)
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
            sql<number>`row_number() over (partition by date order by created_at, id)`.as("n"),
          ])
          .where("kind", "=", sql<string>`any(${kinds})`)
          .where("date", ">=", oldest)
          .where("date", "<=", newest)
          .as("ranked"),
      )
      .select(["ranked.id", "ranked.kind", "ranked.name", "ranked.date", "ranked.stars"])
      .where("ranked.n", "<=", THINGS_A_DATE)
      .orderBy("ranked.n")
      .execute(),
  ]);

  const dayByDate = new Map(
    dayRows.map((row) => [row.date, { date: row.date, stars: row.stars, bestMoment: row.best_moment }]),
  );
  const thingsByDate = new Map<string, ThingSummary[]>();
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
