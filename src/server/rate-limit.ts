import "server-only";
import { sql } from "kysely";
import { getDb } from "./db";

export type LimitedAction = "setup" | "sign-in" | "totp";

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

const key = (action: LimitedAction, network: string) => `${action}:${network}`;

/**
 * Whether this network may try `action` now. Failures are counted per
 * network, so a stranger's guesses never lock the owner out from elsewhere;
 * the count clears when its 15-minute window ends.
 */
export async function checkAllowed(
  action: LimitedAction,
  network: string,
  now: Date = new Date(),
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const row = await getDb()
    .selectFrom("rate_limits")
    .select(["failures", "window_start"])
    .where("key", "=", key(action, network))
    .executeTakeFirst();
  if (!row) return { allowed: true };
  const endsAt = row.window_start.getTime() + WINDOW_MS;
  if (now.getTime() >= endsAt || row.failures < MAX_FAILURES) return { allowed: true };
  return { allowed: false, retryAfterSeconds: Math.ceil((endsAt - now.getTime()) / 1000) };
}

/**
 * Counts a failure. It also deletes every window that has ended, so a
 * stranger's network is kept no longer than 15 minutes after its last try.
 */
export async function recordFailure(
  action: LimitedAction,
  network: string,
  now: Date = new Date(),
): Promise<void> {
  const windowStartedBefore = new Date(now.getTime() - WINDOW_MS);
  await getDb().deleteFrom("rate_limits").where("window_start", "<=", windowStartedBefore).execute();
  await getDb()
    .insertInto("rate_limits")
    .values({ key: key(action, network), failures: 1, window_start: now })
    .onConflict((conflict) =>
      conflict.column("key").doUpdateSet({
        failures: sql`case when rate_limits.window_start <= ${windowStartedBefore} then 1 else rate_limits.failures + 1 end`,
        window_start: sql`case when rate_limits.window_start <= ${windowStartedBefore} then ${now} else rate_limits.window_start end`,
      }),
    )
    .execute();
}

export async function clearFailures(action: LimitedAction, network: string): Promise<void> {
  await getDb().deleteFrom("rate_limits").where("key", "=", key(action, network)).execute();
}
