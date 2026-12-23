import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { form, redirectTarget } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, signedInHeaders } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));
const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

const { saveThingAction, deleteThingAction } = await import("./actions");
const { getConfig } = await import("@/server/config");
const { getDb } = await import("@/server/db");
const { log } = await import("@/server/log");
const { todayIn } = await import("@/server/days/dates");
const { getThing } = await import("@/server/things/store");

const MISSING = "0b9e7c1a-4f3d-4c2e-9a8b-1d2e3f4a5b6c";
let today = "";

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: true });
  request.headers = await signedInHeaders();
  today = todayIn(getConfig().timeZone);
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

const movie = (fields: Record<string, string> = {}) =>
  form({ kind: "movie", name: "Past Lives", date: today, stars: "9", ...fields });

async function newMovie(): Promise<string> {
  await redirectTarget(saveThingAction({}, movie()));
  const row = await getDb().selectFrom("things").select("id").executeTakeFirstOrThrow();
  revalidatePath.mockClear();
  return row.id;
}

const stale = (noun: string) => ({
  errors: { version: `This ${noun} changed since you opened it. Reload to see the latest.` },
});

describe("saveThingAction", () => {
  it("saves a new movie and goes to the library", async () => {
    expect(await redirectTarget(saveThingAction({}, movie()))).toMatch(/^\/library\?saved=[0-9a-f-]{36}$/);
    expect(await getDb().selectFrom("things").select(["kind", "name", "version"]).execute()).toEqual([
      { kind: "movie", name: "Past Lives", version: 1 },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith(`/days/${today}`);
  });

  it("saves an edit over its version", async () => {
    const id = await newMovie();
    expect(await redirectTarget(saveThingAction({}, movie({ id, version: "1", stars: "6" })))).toBe(
      `/library?saved=${id}`,
    );
    expect(await getThing(id)).toMatchObject({ stars: 6, version: 2 });
    expect(revalidatePath).toHaveBeenCalledWith(`/things/${id}`);
  });

  it("refuses an edit from a form opened before the thing changed", async () => {
    const id = await newMovie();
    await redirectTarget(saveThingAction({}, movie({ id, version: "1", why: "the ending" })));
    revalidatePath.mockClear();
    expect(await saveThingAction({}, movie({ id, version: "1", stars: "2" }))).toEqual(stale("movie"));
    expect(await getThing(id)).toMatchObject({ stars: 9, why: "the ending", version: 2 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an edit posted with another kind, writing nothing", async () => {
    const id = await newMovie();
    const asHotel = form({ kind: "hotel", id, version: "1", name: "Sarova", date: today, stars: "4" });
    expect(await saveThingAction({}, asHotel)).toEqual(stale("hotel stay"));
    expect(await getThing(id)).toMatchObject({ kind: "movie", name: "Past Lives", version: 1 });
  });

  it("refuses an edit for a thing deleted meanwhile", async () => {
    expect(await saveThingAction({}, movie({ id: MISSING, version: "1" }))).toEqual(stale("movie"));
    expect(await getDb().selectFrom("things").selectAll().execute()).toEqual([]);
  });

  it("answers a form error without saving", async () => {
    expect(await saveThingAction({}, movie({ name: "" }))).toEqual({
      errors: { name: "Give it a name of up to 200 characters." },
    });
    expect(await getDb().selectFrom("things").selectAll().execute()).toEqual([]);
  });

  it("answers a malformed id with not found", async () => {
    expect(await notFoundDigest(saveThingAction({}, movie({ id: "not-a-uuid", version: "1" })))).toMatch(
      /404/,
    );
  });

  it("answers an unknown or missing kind with not found", async () => {
    expect(await notFoundDigest(saveThingAction({}, movie({ kind: "book" })))).toMatch(/404/);
    expect(await notFoundDigest(saveThingAction({}, movie({ kind: "" })))).toMatch(/404/);
  });

  it("sends a signed-out visitor to sign in before reading the form", async () => {
    request.headers = new Headers();
    expect(await redirectTarget(saveThingAction({}, movie()))).toBe("/sign-in");
    expect(await getDb().selectFrom("things").selectAll().execute()).toEqual([]);
  });

  it("never writes entry text to the log", async () => {
    const lines: string[] = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(log, level).mockImplementation(((...args: unknown[]) => {
        lines.push(JSON.stringify(args));
      }) as typeof log.info);
    }
    await redirectTarget(saveThingAction({}, movie({ name: "a private title", tag: "secret tag" })));
    await saveThingAction({}, movie({ name: "a private title", stars: "99" }));
    vi.restoreAllMocks();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join("\n")).not.toContain("a private title");
    expect(lines.join("\n")).not.toContain("secret tag");
  });
});

describe("deleteThingAction", () => {
  it("deletes a thing and goes to the library", async () => {
    const id = await newMovie();
    expect(await redirectTarget(deleteThingAction(form({ id })))).toBe("/library");
    expect(await getThing(id)).toBeNull();
    expect(revalidatePath).toHaveBeenCalledWith(`/days/${today}`);
  });

  it("answers a malformed or missing id with not found", async () => {
    expect(await notFoundDigest(deleteThingAction(form({ id: "not-a-uuid" })))).toMatch(/404/);
    expect(await notFoundDigest(deleteThingAction(form({ id: MISSING })))).toMatch(/404/);
  });

  it("sends a signed-out visitor to sign in", async () => {
    const id = await newMovie();
    request.headers = new Headers();
    expect(await redirectTarget(deleteThingAction(form({ id })))).toBe("/sign-in");
    expect(await getThing(id)).not.toBeNull();
  });
});
