import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { getDb } from "./db";
import { clearFailures, returnTry, takeTry } from "./rate-limit";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const start = new Date("2026-12-07T10:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60 * 1000);

async function take(times: number, network: string) {
  for (let i = 0; i < times; i++) await takeTry("sign-in", network, start);
}

describe("the sign-in limit", () => {
  it("allows 5 tries, then refuses the network until its window ends", async () => {
    await take(4, "A");
    expect(await takeTry("sign-in", "A", start)).toEqual({ allowed: true });
    const refused = await takeTry("sign-in", "A", minutes(1));
    expect(refused).toEqual({ allowed: false, retryAfterSeconds: 14 * 60 });
  });

  it("allows 5 of 40 tries that arrive together", async () => {
    const tries = await Promise.all(Array.from({ length: 40 }, () => takeTry("sign-in", "A", start)));
    expect(tries.filter((gate) => gate.allowed)).toHaveLength(5);
  });

  it("never blocks another network (positive control)", async () => {
    await take(5, "A");
    expect(await takeTry("sign-in", "B", start)).toEqual({ allowed: true });
  });

  it("keeps actions apart", async () => {
    await take(5, "A");
    expect(await takeTry("totp", "A", start)).toEqual({ allowed: true });
  });

  it("allows 5 more once the window has passed", async () => {
    await take(5, "A");
    for (let i = 0; i < 5; i++) expect(await takeTry("sign-in", "A", minutes(15))).toEqual({ allowed: true });
    expect(await takeTry("sign-in", "A", minutes(15))).toEqual({
      allowed: false,
      retryAfterSeconds: 15 * 60,
    });
  });

  it("does not lengthen the wait for tries made while refused", async () => {
    await take(9, "A");
    expect(await takeTry("sign-in", "A", minutes(14))).toEqual({ allowed: false, retryAfterSeconds: 60 });
    expect(await takeTry("sign-in", "A", minutes(15))).toEqual({ allowed: true });
  });

  it("forgets the tries after a success", async () => {
    await take(5, "A");
    await clearFailures("sign-in", "A");
    expect(await takeTry("sign-in", "A", start)).toEqual({ allowed: true });
  });

  it("costs a try cut off by a crash that one try, for no longer than the window", async () => {
    await take(1, "A"); // The process ends here: no failure, success or return follows.
    for (let i = 0; i < 4; i++) expect(await takeTry("sign-in", "A", minutes(1))).toEqual({ allowed: true });
    expect(await takeTry("sign-in", "A", minutes(1))).toEqual({
      allowed: false,
      retryAfterSeconds: 14 * 60,
    });
    expect(await takeTry("sign-in", "A", minutes(15))).toEqual({ allowed: true });
  });

  it("gives back a try that was never checked, and only that one", async () => {
    await take(5, "A");
    await returnTry("sign-in", "A");
    expect(await takeTry("sign-in", "A", start)).toEqual({ allowed: true });
    expect(await takeTry("sign-in", "A", start)).toMatchObject({ allowed: false });
  });

  it("never gives back more tries than were taken", async () => {
    await take(1, "A");
    for (let i = 0; i < 3; i++) await returnTry("sign-in", "A");
    await take(5, "A");
    expect(await takeTry("sign-in", "A", start)).toMatchObject({ allowed: false });
  });
});

describe("stored windows", () => {
  const keys = async () =>
    (await getDb().selectFrom("rate_limits").select("key").orderBy("key").execute()).map((r) => r.key);

  it("deletes every window that has ended when a try is taken", async () => {
    await take(1, "A");
    await takeTry("sign-in", "B", minutes(15));
    expect(await keys()).toEqual(["sign-in:B"]);
  });

  it("keeps a window that is still open (positive control)", async () => {
    await takeTry("sign-in", "A", minutes(1));
    await takeTry("sign-in", "B", minutes(15));
    expect(await keys()).toEqual(["sign-in:A", "sign-in:B"]);
  });
});
