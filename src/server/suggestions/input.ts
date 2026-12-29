import { z } from "zod";
import { addDays, parseDate } from "@/server/days/dates";

/** What the phone worked out for a day. Null is a value it could not tell. */
export type Suggestion = { date: string; sleepMinutes: number | null; screenMinutes: number | null };

/** How far back the phone may send: it catches up after being off for a while. */
const OLDEST_DAYS = 10;

const minutes = z.int().min(0).max(1440).nullable();
const schema = z.strictObject({ date: z.string(), sleepMinutes: minutes, screenMinutes: minutes });

/** The suggestion in a request body, or null when anything about it is wrong. */
export function parseSuggestion(body: string, today: string): Suggestion | null {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return null;
  }
  const read = schema.safeParse(json);
  if (!read.success) return null;
  const { sleepMinutes, screenMinutes } = read.data;
  const date = parseDate(read.data.date);
  if (date === null || date > today || date < addDays(today, -OLDEST_DAYS)) return null;
  if (sleepMinutes === null && screenMinutes === null) return null;
  return { date, sleepMinutes, screenMinutes };
}
