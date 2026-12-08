import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { form, redirectTarget } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, signedInHeaders } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { saveDayAction, deleteDayAction } = await import("./actions");
const { getConfig } = await import("@/server/config");
const { log } = await import("@/server/log");
const { todayIn, addDays } = await import("@/server/days/dates");
const { getDay, saveDay } = await import("@/server/days/store");

let today = "";

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: true });
  request.headers = await signedInHeaders();
  today = todayIn(getConfig().timeZone);
});
afterAll(closeDatabase);

async function notFoundDigest(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    return (error as { digest?: string }).digest ?? "";
  }
  throw new Error("expected not found");
}

describe("saveDayAction", () => {
  it("saves the day and goes home", async () => {
    expect(await redirectTarget(saveDayAction({}, form({ date: today, stars: "8" })))).toBe("/");
    expect((await getDay(today))?.stars).toBe(8);
  });

  it("refuses a future date with its message and saves nothing", async () => {
    const tomorrow = addDays(today, 1);
    expect(await saveDayAction({}, form({ date: tomorrow, stars: "8" }))).toEqual({
      errors: { date: "Days in the future can't be rated yet." },
    });
    expect(await getDay(tomorrow)).toBeNull();
  });

  it("answers malformed stars with a message, not an error page", async () => {
    expect(await saveDayAction({}, form({ date: today, stars: "eleven" }))).toEqual({
      errors: { stars: "Choose how many stars the day gets." },
    });
  });

  it("saves text holding a NUL character without it", async () => {
    const saved = form({ date: today, stars: "8", best_moment: "a\u0000b" });
    expect(await redirectTarget(saveDayAction({}, saved))).toBe("/");
    expect((await getDay(today))?.bestMoment).toBe("ab");
  });

  it("sends a signed-out visitor to sign in before reading the form", async () => {
    request.headers = new Headers();
    expect(await redirectTarget(saveDayAction({}, form({ date: today, stars: "8" })))).toBe("/sign-in");
    expect(await getDay(today)).toBeNull();
  });

  it("never writes entry text to the log", async () => {
    const lines: string[] = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(log, level).mockImplementation(((...args: unknown[]) => {
        lines.push(JSON.stringify(args));
      }) as typeof log.info);
    }
    await redirectTarget(
      saveDayAction(
        {},
        form({ date: today, stars: "8", best_moment: "a private sentence", tag: "secret tag" }),
      ),
    );
    await saveDayAction({}, form({ date: today, stars: "99", best_moment: "a private sentence" }));
    vi.restoreAllMocks();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join("\n")).not.toContain("a private sentence");
    expect(lines.join("\n")).not.toContain("secret tag");
  });
});

describe("deleteDayAction", () => {
  it("deletes the day and goes to past days", async () => {
    await saveDay({
      date: today,
      stars: 6,
      energy: null,
      sleepMinutes: null,
      weightKg: null,
      workouts: [],
      tags: [],
      workProgress: null,
      workSetback: null,
      workBlocker: null,
      goodThings: [],
      bestMoment: null,
      did: null,
      better: null,
    });
    expect(await redirectTarget(deleteDayAction(form({ date: today })))).toBe("/days");
    expect(await getDay(today)).toBeNull();
  });

  it("answers a malformed date to delete with not found", async () => {
    expect(await notFoundDigest(deleteDayAction(form({ date: "2026-02-30" })))).toMatch(/404/);
  });

  it("sends a signed-out visitor to sign in", async () => {
    request.headers = new Headers();
    expect(await redirectTarget(deleteDayAction(form({ date: today })))).toBe("/sign-in");
  });
});
