import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";
import { countQueries } from "@/test/queries";
import type { ThingInput } from "./input";
import { deleteThing, getThing, listSuggestions, recentThings, saveThing, thingsOn } from "./store";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const thing = (kind: string, fields: Partial<ThingInput> = {}): ThingInput => ({
  kind,
  name: "Past Lives",
  date: "2026-12-07",
  stars: 9,
  why: null,
  again: null,
  cost: null,
  tags: [],
  details: { fields: {}, scores: {} },
  ...fields,
});

async function saved(input: ThingInput): Promise<string> {
  const id = await saveThing(input, null);
  if (id === null) throw new Error("expected a new thing to save");
  return id;
}

const meal = thing("food", {
  name: "Mama Rocks",
  why: "the burger",
  again: true,
  cost: { minor: 125000, currency: "KES" },
  tags: ["date night", "family"],
  details: {
    fields: { place: "Nairobi", area: "Westlands", dishes: "Burger" },
    scores: { food: 4, value: 3 },
  },
});

const count = async () => (await getDb().selectFrom("things").selectAll().execute()).length;

describe("the thing store", () => {
  it("saves a thing with only a name and stars, and reads it back", async () => {
    const id = await saved(thing("movie"));
    expect(await getThing(id)).toEqual({ ...thing("movie"), id, version: 1 });
  });

  it("reads back every field it saved", async () => {
    const id = await saved(meal);
    expect(await getThing(id)).toEqual({ ...meal, id, version: 1 });
  });

  it("edits a thing over its version", async () => {
    const id = await saved(meal);
    const edit = { ...meal, stars: 6, tags: ["work"], cost: null };
    expect(await saveThing(edit, { id, version: 1 })).toBe(id);
    expect(await getThing(id)).toEqual({ ...edit, id, version: 2 });
  });

  it("keeps details this release doesn't know, and still clears the ones it does", async () => {
    const id = await saved(meal);
    // As a later release would have saved it.
    const later = {
      fields: { ...meal.details.fields, laterField: "kept" },
      scores: { ...meal.details.scores, laterScore: 2 },
      laterPart: { note: "kept" },
    };
    await getDb()
      .updateTable("things")
      .set({ details: JSON.stringify(later) as never })
      .where("id", "=", id)
      .execute();

    const edit = { ...meal, details: { fields: { area: "Kilimani" }, scores: {} } };
    expect(await saveThing(edit, { id, version: 1 })).toBe(id);
    expect((await getThing(id))!.details).toEqual({
      fields: { area: "Kilimani", laterField: "kept" },
      scores: { laterScore: 2 },
      laterPart: { note: "kept" },
    });
  });

  it("refuses an edit from an older version, keeping the newer thing", async () => {
    const id = await saved(meal);
    const noon = { ...meal, why: "the fries" };
    expect(await saveThing(noon, { id, version: 1 })).toBe(id);
    expect(await saveThing({ ...meal, stars: 2 }, { id, version: 1 })).toBeNull();
    expect(await getThing(id)).toEqual({ ...noon, id, version: 2 });
  });

  it("refuses an edit posted with another kind", async () => {
    const id = await saved(thing("movie"));
    expect(await saveThing(thing("hotel", { name: "Sarova" }), { id, version: 1 })).toBeNull();
    expect(await getThing(id)).toMatchObject({ kind: "movie", name: "Past Lives", version: 1 });
  });

  it("refuses an edit for a thing deleted meanwhile", async () => {
    const id = await saved(thing("movie"));
    await deleteThing(id);
    expect(await saveThing(thing("movie"), { id, version: 1 })).toBeNull();
    expect(await getThing(id)).toBeNull();
  });

  it("refuses details the kind does not allow, or a kind it doesn't know", async () => {
    await expect(
      saveThing(thing("food", { details: { fields: {}, scores: { food: 9 } } }), null),
    ).rejects.toThrow();
    await expect(saveThing(thing("book"), null)).rejects.toThrow();
    expect(await count()).toBe(0);
  });

  it("lists a day's things oldest first", async () => {
    const first = await saved(thing("movie", { name: "Aftersun" }));
    const second = await saved(thing("food", { name: "Mama Rocks", stars: 8 }));
    await saved(thing("movie", { date: "2026-12-06" }));
    expect(await thingsOn("2026-12-07")).toEqual([
      { id: first, kind: "movie", name: "Aftersun", date: "2026-12-07", stars: 9 },
      { id: second, kind: "food", name: "Mama Rocks", date: "2026-12-07", stars: 8 },
    ]);
  });

  it("leaves out things of a kind no longer in the registry", async () => {
    const { id } = await getDb()
      .insertInto("things")
      .values({ kind: "book", name: "Earthsea", date: "2026-12-07", stars: 9 })
      .returning("id")
      .executeTakeFirstOrThrow();
    expect(await thingsOn("2026-12-07")).toEqual([]);
    expect(await recentThings(3)).toEqual([]);
    expect(await getThing(id)).toBeNull();
  });

  it("finds the newest things, newest first, up to the limit", async () => {
    await saved(thing("movie", { name: "Old", date: "2026-12-05" }));
    const newest = await saved(thing("movie", { name: "New", date: "2026-12-07" }));
    const food = await saved(thing("food", { name: "Mama Rocks", date: "2026-12-06", stars: 8 }));
    expect(await recentThings(2)).toEqual([
      { id: newest, kind: "movie", name: "New", date: "2026-12-07", stars: 9 },
      { id: food, kind: "food", name: "Mama Rocks", date: "2026-12-06", stars: 8 },
    ]);
  });

  it("suggests list values for a kind's field, most used first, in their most used spelling", async () => {
    for (const genres of [["Drama"], ["Drama", "Romance"], ["drama"]]) {
      await saved(thing("movie", { details: { fields: { genres }, scores: {} } }));
    }
    await saved(thing("movie"));
    expect(await listSuggestions("movie", "genres")).toEqual(["Drama", "Romance"]);
    expect(await listSuggestions("food", "genres")).toEqual([]);
  });

  it("deletes a thing and gives its date", async () => {
    const id = await saved(thing("movie", { tags: ["family"] }));
    expect(await deleteThing(id)).toEqual({ date: "2026-12-07" });
    expect(await deleteThing(id)).toBeNull();
  });

  it("reads a thing in the same number of queries however much it holds", async () => {
    const small = await saved(thing("movie"));
    const large = await saved(meal);
    await saveThing(
      { ...meal, tags: Array.from({ length: 8 }, (_, i) => `tag ${i}`) },
      { id: large, version: 1 },
    );
    const queries = await countQueries(() => getThing(small));
    expect(queries).toBeGreaterThan(0);
    expect(await countQueries(() => getThing(large))).toBe(queries);
  });
});
