import { sql } from "kysely";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";
import { countQueries } from "@/test/queries";
import { addDays } from "./dates";
import type { DayInput } from "./input";
import {
  deleteDay,
  getDay,
  listDays,
  saveDay,
  starsBetween,
  tagSuggestions,
  workoutKindSuggestions,
} from "./store";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const day = (date: string, fields: Partial<DayInput> = {}): DayInput => ({
  date,
  stars: 7,
  energy: null,
  sleepMinutes: null,
  screenMinutes: null,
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
  ...fields,
});

const full = day("2026-12-07", {
  stars: 9,
  energy: 4,
  sleepMinutes: 450,
  screenMinutes: 210,
  weightKg: 72.5,
  workouts: [
    { kind: "Run", minutes: 40 },
    { kind: "Swim", minutes: 20 },
  ],
  tags: ["deep work", "family"],
  workProgress: 3,
  workSetback: false,
  workBlocker: "a slow review",
  goodThings: [
    { what: "a walk", why: "the sun came out" },
    { what: "dinner", why: null },
  ],
  bestMoment: "the walk home",
  did: "wrote the plan",
  better: "slept earlier",
});

describe("the day store", () => {
  it("saves a stars-only day with every other field empty", async () => {
    await saveDay(day("2026-12-07"));
    expect(await getDay("2026-12-07")).toEqual({ ...day("2026-12-07"), version: 1 });
  });

  it("reads back every field it saved", async () => {
    await saveDay(full);
    expect(await getDay("2026-12-07")).toEqual({ ...full, version: 1 });
  });

  it("is null for a date with no entry", async () => {
    expect(await getDay("2026-12-07")).toBeNull();
  });

  it("replaces workouts, good things and tags when a day is saved again", async () => {
    await saveDay(full);
    const edit = day("2026-12-07", {
      workouts: [{ kind: "Walk", minutes: 15 }],
      tags: ["family"],
      goodThings: [{ what: "tea", why: null }],
      weightKg: null,
    });
    await saveDay(edit, 1);
    expect(await getDay("2026-12-07")).toEqual({ ...edit, version: 2 });
  });

  it("refuses a save made from an older version, keeping the newer day", async () => {
    await saveDay(day("2026-12-07"));
    const noon = day("2026-12-07", { bestMoment: "lunch outside", tags: ["family"] });
    expect(await saveDay(noon, 1)).toBe(true);
    expect(await saveDay(day("2026-12-07", { stars: 2 }), 1)).toBe(false);
    expect(await getDay("2026-12-07")).toEqual({ ...noon, version: 2 });
  });

  it("refuses a new day when that date was saved meanwhile", async () => {
    const first = day("2026-12-07", { bestMoment: "first" });
    expect(await saveDay(first)).toBe(true);
    expect(await saveDay(day("2026-12-07", { bestMoment: "second" }))).toBe(false);
    expect(await getDay("2026-12-07")).toEqual({ ...first, version: 1 });
  });

  it("refuses a save for a day deleted meanwhile", async () => {
    await saveDay(day("2026-12-07"));
    await deleteDay("2026-12-07");
    expect(await saveDay(day("2026-12-07"), 1)).toBe(false);
    expect(await getDay("2026-12-07")).toBeNull();
  });

  it("lets only one of two saves from the same version through", async () => {
    await saveDay(day("2026-12-07"));
    const saved = await Promise.all([
      saveDay(day("2026-12-07", { bestMoment: "phone" }), 1),
      saveDay(day("2026-12-07", { bestMoment: "laptop" }), 1),
    ]);
    expect(saved.toSorted()).toEqual([false, true]);
    expect(await getDay("2026-12-07")).toMatchObject({
      bestMoment: saved[0] ? "phone" : "laptop",
      version: 2,
    });
  });

  it("reuses a tag across case, keeping its first spelling", async () => {
    await saveDay(day("2026-12-06", { tags: ["Family"] }));
    await saveDay(day("2026-12-07", { tags: ["family"] }));
    expect(await getDb().selectFrom("tags").select("name").execute()).toEqual([{ name: "Family" }]);
    expect((await getDay("2026-12-07"))?.tags).toEqual(["Family"]);
  });

  it("keeps tags that JavaScript and Postgres lowercase differently", async () => {
    await saveDay(day("2026-12-06", { tags: ["ΟΔΟΣ"] }));
    await saveDay(day("2026-12-07", { tags: ["Family", "İzmir", "ΟΔΟΣ"] }));
    expect((await getDay("2026-12-06"))?.tags).toEqual(["ΟΔΟΣ"]);
    expect((await getDay("2026-12-07"))?.tags.toSorted()).toEqual(["Family", "ΟΔΟΣ", "İzmir"].toSorted());
  });

  it("stores tags and workout kinds as cleaned", async () => {
    await saveDay(day("2026-12-07", { tags: ["deep work"], workouts: [{ kind: "Long run", minutes: 50 }] }));
    expect(await getDb().selectFrom("tags").select("name").execute()).toEqual([{ name: "deep work" }]);
    expect(await getDb().selectFrom("workouts").select("kind").execute()).toEqual([{ kind: "Long run" }]);
  });

  it("deletes a day, and says whether there was one", async () => {
    await saveDay(full);
    expect(await deleteDay("2026-12-07")).toBe(true);
    expect(await getDay("2026-12-07")).toBeNull();
    expect(await deleteDay("2026-12-07")).toBe(false);
  });

  it("lists days newest first, 30 a page", async () => {
    for (let i = 0; i < 31; i++) await saveDay(day(addDays("2026-12-07", -i), { bestMoment: `day ${i}` }));
    const first = await listDays({});
    expect(first.days).toHaveLength(30);
    expect(first.days[0]).toEqual({ date: "2026-12-07", stars: 7, bestMoment: "day 0" });
    expect(first.nextBefore).toBe(addDays("2026-12-07", -29));
    const second = await listDays({ before: first.nextBefore! });
    expect(second).toEqual({
      days: [{ date: addDays("2026-12-07", -30), stars: 7, bestMoment: "day 30" }],
      nextBefore: null,
    });
  });

  it("suggests workout kinds and tags, most used first", async () => {
    for (const [i, kind] of ["Run", "Run", "run", "Swim"].entries()) {
      await saveDay(
        day(addDays("2026-12-07", -i), {
          workouts: [{ kind, minutes: 30 }],
          tags: i === 3 ? ["rest"] : ["outdoors"],
        }),
      );
    }
    expect(await workoutKindSuggestions()).toEqual(["Run", "Swim"]);
    expect(await tagSuggestions()).toEqual(["outdoors", "rest"]);
  });

  it("suggests tags used on things as well as days", async () => {
    await saveDay(day("2026-12-07", { tags: ["outdoors"] }));
    for (const date of ["2026-12-05", "2026-12-06"]) {
      const { id } = await getDb()
        .insertInto("things")
        .values({ kind: "movie", name: "Aftersun", date, stars: 8 })
        .returning("id")
        .executeTakeFirstOrThrow();
      const tag = await getDb()
        .insertInto("tags")
        .values({ name: "cinema" })
        .onConflict((conflict) => conflict.expression(sql`lower(name)`).doNothing())
        .returning("id")
        .executeTakeFirst();
      const tagId =
        tag?.id ??
        (await getDb().selectFrom("tags").select("id").where("name", "=", "cinema").executeTakeFirstOrThrow())
          .id;
      await getDb().insertInto("thing_tags").values({ thing_id: id, tag_id: tagId }).execute();
    }
    expect(await tagSuggestions()).toEqual(["cinema", "outdoors"]);
  });

  it("reads stars between two dates, inclusive", async () => {
    for (const date of ["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-08"]) await saveDay(day(date));
    expect(await starsBetween("2026-12-02", "2026-12-05")).toEqual([
      { date: "2026-12-02", stars: 7 },
      { date: "2026-12-05", stars: 7 },
    ]);
  });

  it("reads a day in the same number of queries however much it holds", async () => {
    await saveDay(day("2026-12-06"));
    await saveDay(
      day("2026-12-07", {
        workouts: Array.from({ length: 10 }, (_, i) => ({ kind: `kind ${i}`, minutes: 10 })),
        goodThings: [
          { what: "a", why: null },
          { what: "b", why: null },
          { what: "c", why: null },
        ],
        tags: Array.from({ length: 20 }, (_, i) => `tag ${i}`),
      }),
    );
    const small = await countQueries(() => getDay("2026-12-06"));
    expect(small).toBeGreaterThan(0);
    expect(await countQueries(() => getDay("2026-12-07"))).toBe(small);
  });

  it("lists a page of days in the same number of queries at two sizes", async () => {
    for (let i = 0; i < 5; i++) await saveDay(day(addDays("2026-12-07", -i)));
    const small = await countQueries(() => listDays({}));
    expect(small).toBeGreaterThan(0);
    for (let i = 5; i < 60; i++) await saveDay(day(addDays("2026-12-07", -i)));
    expect(await countQueries(() => listDays({}))).toBe(small);
  });
});
