import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { form, redirectTarget } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, signedInHeaders } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));
const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

const { saveReviewNotesAction } = await import("./actions");
const { getConfig } = await import("@/server/config");
const { getDb } = await import("@/server/db");
const { log } = await import("@/server/log");
const { todayIn } = await import("@/server/days/dates");
const { NOTES_CHANGED } = await import("@/server/reviews/notes");
const { getReviewNotes } = await import("@/server/reviews/store");
const { parsePeriod, periodContaining, shiftPeriod } = await import("@/server/reviews/periods");

let lastMonth = "";

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: true });
  request.headers = await signedInHeaders();
  const today = todayIn(getConfig().timeZone);
  lastMonth = shiftPeriod(periodContaining("month", today), -1)!.slug;
  revalidatePath.mockClear();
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

const notes = (fields: Record<string, string> = {}) =>
  form({ period: lastMonth, notes: "A slow month.", version: "", ...fields });
const stored = () => getReviewNotes(parsePeriod(lastMonth)!);

describe("saveReviewNotesAction", () => {
  it("saves notes and returns to the review", async () => {
    expect(await redirectTarget(saveReviewNotesAction({}, notes()))).toBe(`/reviews/${lastMonth}`);
    expect(await stored()).toEqual({ notes: "A slow month.", version: 1 });
    expect(revalidatePath).toHaveBeenCalledWith(`/reviews/${lastMonth}`);
  });

  it("saves an edit over its version", async () => {
    await redirectTarget(saveReviewNotesAction({}, notes()));
    await redirectTarget(saveReviewNotesAction({}, notes({ notes: "A better month.", version: "1" })));
    expect(await stored()).toEqual({ notes: "A better month.", version: 2 });
  });

  it("refuses a save from a form opened before the notes changed", async () => {
    await redirectTarget(saveReviewNotesAction({}, notes()));
    await redirectTarget(saveReviewNotesAction({}, notes({ notes: "From the phone.", version: "1" })));
    revalidatePath.mockClear();
    expect(await saveReviewNotesAction({}, notes({ notes: "From the laptop.", version: "1" }))).toEqual({
      errors: { version: NOTES_CHANGED },
    });
    expect(await saveReviewNotesAction({}, notes({ notes: "Also first." }))).toEqual({
      errors: { version: NOTES_CHANGED },
    });
    expect(await stored()).toEqual({ notes: "From the phone.", version: 2 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("answers a malformed or future period with not found", async () => {
    const nextYear = String(Number(todayIn(getConfig().timeZone).slice(0, 4)) + 1);
    for (const period of ["2026-13", "2025-W53", "", nextYear]) {
      expect(await notFoundDigest(saveReviewNotesAction({}, notes({ period })))).toMatch(/404/);
    }
    expect(await getDb().selectFrom("reviews").selectAll().execute()).toEqual([]);
  });

  it("sends a signed-out visitor to sign in before reading the form", async () => {
    request.headers = new Headers();
    expect(await redirectTarget(saveReviewNotesAction({}, notes()))).toBe("/sign-in");
    expect(await getDb().selectFrom("reviews").selectAll().execute()).toEqual([]);
  });

  it("never writes notes text to the log", async () => {
    const lines: string[] = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(log, level).mockImplementation(((...args: unknown[]) => {
        lines.push(JSON.stringify(args));
      }) as typeof log.info);
    }
    await redirectTarget(saveReviewNotesAction({}, notes({ notes: "a private note" })));
    await saveReviewNotesAction({}, notes({ notes: "a private note", version: "1.5" }));
    vi.restoreAllMocks();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join("\n")).not.toContain("a private note");
  });
});
