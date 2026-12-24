import "server-only";
import { sql } from "kysely";
import { jsonArrayFrom } from "kysely/helpers/postgres";
import { getDb } from "@/server/db";
import { tagIdsFor } from "@/server/tags";
import type { DayInput, DayNote } from "./input";

export type DaySummary = { date: string; stars: number; bestMoment: string | null };

/** A saved day, with the version a form opened on it must send back to save it again. */
export type SavedDay = DayInput & { version: number };

/** The day's columns, as DayInput names them. */
function dayColumns(day: DayInput) {
  return {
    stars: day.stars,
    energy: day.energy,
    sleep_minutes: day.sleepMinutes,
    screen_minutes: day.screenMinutes,
    weight_kg: day.weightKg,
    work_progress: day.workProgress,
    work_setback: day.workSetback,
    work_blocker: day.workBlocker,
    best_moment: day.bestMoment,
    did: day.did,
    better: day.better,
  };
}

/**
 * Saves the day over the version its form was opened with: null for a date
 * with no day yet. Its good things, workouts and tags are rewritten in the
 * same transaction. False, writing nothing, when the day changed since that
 * version (saved again, or deleted), so a stale form never overwrites newer
 * notes. Tags are matched by name regardless of case, so a tag keeps the
 * spelling it was first saved with.
 */
export async function saveDay(day: DayInput, version: number | null = null): Promise<boolean> {
  return getDb()
    .transaction()
    .execute(async (tx) => {
      // The update re-checks the version once it holds the row's lock, and the
      // insert waits for a rival insert to commit, so of two saves from the
      // same version exactly one gets through.
      const row =
        version === null
          ? await tx
              .insertInto("days")
              .values({ date: day.date, ...dayColumns(day) })
              .onConflict((conflict) => conflict.column("date").doNothing())
              .returning("id")
              .executeTakeFirst()
          : await tx
              .updateTable("days")
              .set({ ...dayColumns(day), version: sql`version + 1`, updated_at: sql`now()` })
              .where("date", "=", day.date)
              .where("version", "=", version)
              .returning("id")
              .executeTakeFirst();
      if (!row) return false;
      const { id } = row;

      await tx.deleteFrom("good_things").where("day_id", "=", id).execute();
      await tx.deleteFrom("workouts").where("day_id", "=", id).execute();
      await tx.deleteFrom("day_tags").where("day_id", "=", id).execute();

      if (day.goodThings.length > 0) {
        await tx
          .insertInto("good_things")
          .values(day.goodThings.map((thing, i) => ({ day_id: id, position: i + 1, ...thing })))
          .execute();
      }
      if (day.workouts.length > 0) {
        await tx
          .insertInto("workouts")
          .values(day.workouts.map((workout, i) => ({ day_id: id, position: i + 1, ...workout })))
          .execute();
      }
      const tagIds = await tagIdsFor(tx, day.tags);
      if (tagIds.length > 0) {
        await tx
          .insertInto("day_tags")
          .values(tagIds.map((tag_id) => ({ day_id: id, tag_id })))
          .execute();
      }
      return true;
    });
}

/**
 * Changes only the stars and note of a saved day, leaving everything its own
 * form holds. Null, writing nothing, when the day changed since `version`.
 */
export async function saveDayNote(
  note: DayNote,
  version: number,
): Promise<{ version: number; savedAt: Date } | null> {
  const row = await getDb()
    .updateTable("days")
    .set({
      stars: note.stars,
      best_moment: note.bestMoment,
      version: sql`version + 1`,
      updated_at: sql`now()`,
    })
    .where("date", "=", note.date)
    .where("version", "=", version)
    .returning(["version", "updated_at"])
    .executeTakeFirst();
  return row ? { version: row.version, savedAt: row.updated_at } : null;
}

/** A day as Today shows it. */
export type DayGlance = DaySummary & { version: number; savedAt: Date };

/** The saved days among `dates`, in no set order. */
export async function glanceAt(dates: string[]): Promise<DayGlance[]> {
  return getDb()
    .selectFrom("days")
    .select(["date", "stars", "best_moment as bestMoment", "version", "updated_at as savedAt"])
    .where("date", "in", dates)
    .execute();
}

/** How many days are saved, not counting `date`. */
export async function daysBesides(date: string): Promise<number> {
  const row = await getDb()
    .selectFrom("days")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .where("date", "!=", date)
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

/** The day saved for `date` with its version, or null when there is none. A failed read throws. */
export async function getDay(date: string): Promise<SavedDay | null> {
  const row = await getDb()
    .selectFrom("days")
    .selectAll("days")
    .select((eb) => [
      jsonArrayFrom(
        eb
          .selectFrom("workouts")
          .select(["kind", "minutes"])
          .whereRef("workouts.day_id", "=", "days.id")
          .orderBy("position"),
      ).as("workouts"),
      jsonArrayFrom(
        eb
          .selectFrom("good_things")
          .select(["what", "why"])
          .whereRef("good_things.day_id", "=", "days.id")
          .orderBy("position"),
      ).as("good_things"),
      jsonArrayFrom(
        eb
          .selectFrom("day_tags")
          .innerJoin("tags", "tags.id", "day_tags.tag_id")
          .select("tags.name")
          .whereRef("day_tags.day_id", "=", "days.id")
          .orderBy(sql`lower(tags.name)`),
      ).as("tags"),
    ])
    .where("date", "=", date)
    .executeTakeFirst();
  if (!row) return null;
  return {
    date: row.date,
    stars: row.stars,
    energy: row.energy,
    sleepMinutes: row.sleep_minutes,
    screenMinutes: row.screen_minutes,
    weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
    workouts: row.workouts,
    tags: row.tags.map((tag) => tag.name),
    workProgress: row.work_progress,
    workSetback: row.work_setback,
    workBlocker: row.work_blocker,
    goodThings: row.good_things,
    bestMoment: row.best_moment,
    did: row.did,
    better: row.better,
    version: row.version,
  };
}

/** Deletes the day for `date` with its good things, workouts and tag links. True if there was one. */
export async function deleteDay(date: string): Promise<boolean> {
  const result = await getDb().deleteFrom("days").where("date", "=", date).executeTakeFirst();
  return result.numDeletedRows > 0n;
}

/** Each logged day's stars from `from` to `to`, both included, oldest first. */
export async function starsBetween(from: string, to: string): Promise<{ date: string; stars: number }[]> {
  return getDb()
    .selectFrom("days")
    .select(["date", "stars"])
    .where("date", ">=", from)
    .where("date", "<=", to)
    .orderBy("date")
    .execute();
}

/** Past workout kinds, most used first, each in its most used spelling. */
export async function workoutKindSuggestions(limit = 20): Promise<string[]> {
  const rows = await getDb()
    .selectFrom("workouts")
    .select(sql<string>`mode() within group (order by kind)`.as("kind"))
    .groupBy(sql`lower(kind)`)
    .orderBy(sql`count(*)`, "desc")
    .orderBy(sql`lower(kind)`)
    .limit(limit)
    .execute();
  return rows.map((row) => row.kind);
}

/** Tag names, most used first, counting uses on days and things. */
export async function tagSuggestions(limit = 50): Promise<string[]> {
  const rows = await getDb()
    .selectFrom("tags")
    .select("tags.name")
    .orderBy(
      sql`(select count(*) from day_tags where day_tags.tag_id = tags.id)
        + (select count(*) from thing_tags where thing_tags.tag_id = tags.id)`,
      "desc",
    )
    .orderBy(sql`lower(tags.name)`)
    .limit(limit)
    .execute();
  return rows.map((row) => row.name);
}
