import "server-only";
import { sql } from "kysely";
import { getDb } from "./db";

export type LimitedAction = "setup" | "sign-in" | "totp" | "phone";

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

const key = (action: LimitedAction, network: string) => `${action}:${network}`;

/**
 * Takes one of the network's 5 tries at `action`, or says how long to wait.
 * The try counts before the password or code is checked, in one statement, so
 * the limit is exact however the tries arrive. Counting per network keeps a
 * stranger's guesses from using up the owner's tries.
 *
 * It also deletes every window that has ended, so a stranger's network is
 * kept no longer than 15 minutes after its first try.
 */
export async function takeTry(
  action: LimitedAction,
  network: string,
  now: Date = new Date(),
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const windowStartedBefore = new Date(now.getTime() - WINDOW_MS);
  await getDb().deleteFrom("rate_limits").where("window_start", "<=", windowStartedBefore).execute();
  const taken = await getDb()
    .insertInto("rate_limits")
    .values({ key: key(action, network), failures: 1, window_start: now })
    .onConflict((conflict) =>
      conflict
        .column("key")
        .doUpdateSet({ failures: sql`rate_limits.failures + 1` })
        .where("rate_limits.failures", "<", MAX_FAILURES),
    )
    .returning("key")
    .executeTakeFirst();
  if (taken) return { allowed: true };
  const full = await getDb()
    .selectFrom("rate_limits")
    .select("window_start")
    .where("key", "=", key(action, network))
    .executeTakeFirst();
  // A success elsewhere on the network cleared the count since the insert.
  if (!full) return takeTry(action, network, now);
  const endsAt = full.window_start.getTime() + WINDOW_MS;
  return { allowed: false, retryAfterSeconds: Math.ceil((endsAt - now.getTime()) / 1000) };
}

/** Gives back a try whose password or code was never checked. */
export async function returnTry(action: LimitedAction, network: string): Promise<void> {
  await getDb()
    .updateTable("rate_limits")
    .set({ failures: sql`greatest(failures - 1, 0)` })
    .where("key", "=", key(action, network))
    .execute();
}

export async function clearFailures(action: LimitedAction, network: string): Promise<void> {
  await getDb().deleteFrom("rate_limits").where("key", "=", key(action, network)).execute();
}
