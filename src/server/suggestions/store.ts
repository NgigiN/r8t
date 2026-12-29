import "server-only";
import { sql } from "kysely";
import { addDays } from "@/server/days/dates";
import { getDb } from "@/server/db";
import type { Suggestion } from "./input";

const KEPT_DAYS = 14;

/**
 * Keeps what the phone sent for a day, over what it sent before. A null
 * leaves the earlier value: the phone sends sleep on the day itself and
 * screen time once the day is over. It also deletes suggestions past their
 * 14 days.
 */
export async function saveSuggestion(suggestion: Suggestion, today: string, now = new Date()): Promise<void> {
  await getDb()
    .transaction()
    .execute(async (tx) => {
      await tx.deleteFrom("day_suggestions").where("date", "<", addDays(today, -KEPT_DAYS)).execute();
      await tx
        .insertInto("day_suggestions")
        .values({
          date: suggestion.date,
          sleep_minutes: suggestion.sleepMinutes,
          screen_minutes: suggestion.screenMinutes,
          received_at: now,
        })
        .onConflict((conflict) =>
          conflict.column("date").doUpdateSet({
            sleep_minutes: sql`coalesce(excluded.sleep_minutes, day_suggestions.sleep_minutes)`,
            screen_minutes: sql`coalesce(excluded.screen_minutes, day_suggestions.screen_minutes)`,
            received_at: now,
          }),
        )
        .execute();
      await tx.updateTable("phone_token").set({ last_used: now }).execute();
    });
}

/** What the phone suggested for `date`, or null. */
export async function suggestionFor(date: string): Promise<Omit<Suggestion, "date"> | null> {
  const row = await getDb()
    .selectFrom("day_suggestions")
    .select(["sleep_minutes as sleepMinutes", "screen_minutes as screenMinutes"])
    .where("date", "=", date)
    .executeTakeFirst();
  return row ?? null;
}
