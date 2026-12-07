import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { getDb } from "./db";
import { checkAllowed, clearFailures, recordFailure } from "./rate-limit";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const start = new Date("2026-12-07T10:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60 * 1000);

async function fail(times: number, network: string) {
  for (let i = 0; i < times; i++) await recordFailure("sign-in", network, start);
}

describe("the sign-in limit", () => {
  it("allows 5 failures, then refuses the network until its window ends", async () => {
    await fail(4, "A");
    expect(await checkAllowed("sign-in", "A", start)).toEqual({ allowed: true });
    await fail(1, "A");
    const refused = await checkAllowed("sign-in", "A", minutes(1));
    expect(refused).toEqual({ allowed: false, retryAfterSeconds: 14 * 60 });
  });

  it("never blocks another network (positive control)", async () => {
    await fail(5, "A");
    expect(await checkAllowed("sign-in", "B", start)).toEqual({ allowed: true });
  });

  it("keeps actions apart", async () => {
    await fail(5, "A");
    expect(await checkAllowed("totp", "A", start)).toEqual({ allowed: true });
  });

  it("allows the network again once the window has passed", async () => {
    await fail(5, "A");
    expect(await checkAllowed("sign-in", "A", minutes(15))).toEqual({ allowed: true });
  });

  it("starts a new window for a failure after the old one ended", async () => {
    await fail(5, "A");
    await recordFailure("sign-in", "A", minutes(16));
    expect(await checkAllowed("sign-in", "A", minutes(16))).toEqual({ allowed: true });
  });

  it("forgets the failures after a success", async () => {
    await fail(5, "A");
    await clearFailures("sign-in", "A");
    expect(await checkAllowed("sign-in", "A", start)).toEqual({ allowed: true });
  });
});

describe("stored windows", () => {
  const keys = async () =>
    (await getDb().selectFrom("rate_limits").select("key").orderBy("key").execute()).map((r) => r.key);

  it("deletes every window that has ended when a failure is recorded", async () => {
    await fail(1, "A");
    await recordFailure("sign-in", "B", minutes(15));
    expect(await keys()).toEqual(["sign-in:B"]);
  });

  it("keeps a window that is still open (positive control)", async () => {
    await recordFailure("sign-in", "A", minutes(1));
    await recordFailure("sign-in", "B", minutes(15));
    expect(await keys()).toEqual(["sign-in:A", "sign-in:B"]);
  });
});
