import "server-only";
import { sql } from "kysely";
import { jsonArrayFrom } from "kysely/helpers/postgres";
import { getDb } from "@/server/db";
import { costInputValue } from "@/server/things/cost";

/**
 * Everything the owner entered, oldest first, with stars as they were tapped
 * (3.5, not half stars) and costs as amounts. No account, session or security
 * data. `format` goes up when a field changes meaning.
 */
export async function exportAll(exportedAt: Date) {
  // One snapshot, so an entry saved midway is wholly in the file or not at all.
  return getDb()
    .transaction()
    .setIsolationLevel("repeatable read")
    .setAccessMode("read only")
    .execute(async (tx) => {
      const days = await tx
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
        .orderBy("date")
        .execute();
      // Unlike the library, this keeps things whose kind r8t no longer has.
      const things = await tx
        .selectFrom("things")
        .selectAll("things")
        .select((eb) =>
          jsonArrayFrom(
            eb
              .selectFrom("thing_tags")
              .innerJoin("tags", "tags.id", "thing_tags.tag_id")
              .select("tags.name")
              .whereRef("thing_tags.thing_id", "=", "things.id")
              .orderBy(sql`lower(tags.name)`),
          ).as("tags"),
        )
        .orderBy("date")
        .orderBy("created_at")
        .orderBy("id")
        .execute();
      const reviews = await tx
        .selectFrom("reviews")
        .select(["period", "starts_on", "notes"])
        .where("notes", "is not", null)
        .orderBy("starts_on")
        .orderBy("period")
        .execute();

      return {
        format: 1,
        exportedAt: exportedAt.toISOString(),
        days: days.map((day) => ({
          date: day.date,
          stars: day.stars / 2,
          bestMoment: day.best_moment,
          did: day.did,
          better: day.better,
          goodThings: day.good_things,
          energy: day.energy,
          sleepMinutes: day.sleep_minutes,
          screenMinutes: day.screen_minutes,
          weightKg: day.weight_kg === null ? null : Number(day.weight_kg),
          workouts: day.workouts,
          workProgress: day.work_progress,
          workSetback: day.work_setback,
          workBlocker: day.work_blocker,
          tags: day.tags.map((tag) => tag.name),
        })),
        things: things.map((thing) => ({
          kind: thing.kind,
          name: thing.name,
          date: thing.date,
          stars: thing.stars / 2,
          why: thing.why,
          again: thing.again,
          cost:
            thing.cost_minor === null || thing.currency === null
              ? null
              : { amount: costInputValue(thing.cost_minor, thing.currency), currency: thing.currency },
          details: thing.details,
          tags: thing.tags.map((tag) => tag.name),
        })),
        reviewNotes: reviews.map((review) => ({
          period: review.period,
          startsOn: review.starts_on,
          notes: review.notes,
        })),
      };
    });
}
