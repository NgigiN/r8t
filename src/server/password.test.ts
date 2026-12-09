import { describe, expect, it } from "vitest";
import { createSlots, hashPassword, SlotsBusy, verifyPassword } from "./password";

describe("hashPassword", () => {
  it("hashes with argon2id at the agreed cost", async () => {
    expect(await hashPassword("correct horse")).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
});

describe("verifyPassword", () => {
  it("accepts the right password and refuses a wrong one", async () => {
    const hash = await hashPassword("correct horse");
    await expect(verifyPassword({ hash, password: "correct horse" })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: "wrong horse" })).resolves.toBe(false);
  });

  it("refuses rather than throws on a malformed hash", async () => {
    await expect(verifyPassword({ hash: "not-a-hash", password: "x" })).resolves.toBe(false);
  });
});

describe("createSlots", () => {
  it("never runs more than its number of jobs at once", async () => {
    const run = createSlots(2, 3);
    let running = 0;
    let peak = 0;
    const job = () =>
      run(async () => {
        running += 1;
        peak = Math.max(peak, running);
        await new Promise((resolve) => setTimeout(resolve, 10));
        running -= 1;
      });
    await Promise.all([job(), job(), job(), job(), job()]);
    expect(peak).toBe(2);
  });

  it("frees a slot when a job throws", async () => {
    const run = createSlots(1, 0);
    await expect(run(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(run(async () => "next")).resolves.toBe("next");
  });

  it("refuses at once when every slot and the waiting list are full", async () => {
    const run = createSlots(2, 1);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const busy = [run(() => held), run(() => held), run(() => held)];
    await expect(run(async () => "late")).rejects.toBeInstanceOf(SlotsBusy);
    release();
    await Promise.all(busy);
    await expect(run(async () => "next")).resolves.toBe("next");
  });

  it("hands a freed slot to the job waiting for it, not to a newcomer", async () => {
    const run = createSlots(1, 1);
    let running = 0;
    let peak = 0;
    const job = async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
    };
    let release = () => {};
    const first = run(() => new Promise<void>((resolve) => (release = resolve)));
    const waiter = run(job);
    release();
    // Arrives after the first job ends but before the waiter has resumed.
    const newcomer = new Promise((resolve) => queueMicrotask(() => resolve(run(job).catch(() => {}))));
    await Promise.all([first, waiter, newcomer]);
    expect(peak).toBe(1);
  });
});
