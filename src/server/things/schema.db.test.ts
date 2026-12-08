import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";

beforeEach(resetDatabase);
afterAll(closeDatabase);

type Row = {
  kind?: string;
  date?: string;
  cost_minor?: number | null;
  currency?: string | null;
  details?: unknown;
};

const addThing = (row: Row = {}) =>
  getDb()
    .insertInto("things")
    .values({
      kind: row.kind ?? "movie",
      name: "Past Lives",
      date: row.date ?? "2026-12-07",
      stars: 9,
      cost_minor: row.cost_minor ?? null,
      currency: row.currency ?? null,
      // Some tests pass a malformed value on purpose.
      ...(row.details === undefined ? {} : { details: row.details as never }),
    })
    .returning("id")
    .executeTakeFirstOrThrow();

describe("the thing tables", () => {
  it("reads a thing's date back as YYYY-MM-DD", async () => {
    await addThing();
    const row = await getDb()
      .selectFrom("things")
      .select(["date", "details", "version"])
      .executeTakeFirstOrThrow();
    expect(row).toEqual({ date: "2026-12-07", details: { fields: {}, scores: {} }, version: 1 });
  });

  it("refuses a kind that is not a lower-case key", async () => {
    await expect(addThing({ kind: "Movie" })).rejects.toThrow();
    await expect(addThing({ kind: "a b" })).rejects.toThrow();
    await expect(addThing({ kind: "movie" })).resolves.toBeDefined();
  });

  it("refuses a cost without a currency, or a currency without a cost", async () => {
    await expect(addThing({ cost_minor: 125000 })).rejects.toThrow();
    await expect(addThing({ currency: "KES" })).rejects.toThrow();
    await expect(addThing({ cost_minor: 125000, currency: "KES" })).resolves.toBeDefined();
    await expect(addThing()).resolves.toBeDefined();
  });

  it("refuses a negative cost", async () => {
    await expect(addThing({ cost_minor: -1, currency: "KES" })).rejects.toThrow();
  });

  it("refuses details that are not an object", async () => {
    await expect(addThing({ details: JSON.stringify([]) })).rejects.toThrow();
    await expect(addThing({ details: JSON.stringify({ fields: {}, scores: {} }) })).resolves.toBeDefined();
  });

  it("deleting a thing removes its tag links, but keeps the tag and the day", async () => {
    const { id } = await addThing();
    await getDb().insertInto("days").values({ date: "2026-12-07", stars: 6 }).execute();
    const tag = await getDb()
      .insertInto("tags")
      .values({ name: "family" })
      .returning("id")
      .executeTakeFirstOrThrow();
    await getDb().insertInto("thing_tags").values({ thing_id: id, tag_id: tag.id }).execute();

    await getDb().deleteFrom("things").where("id", "=", id).execute();
    expect(await getDb().selectFrom("thing_tags").selectAll().execute()).toEqual([]);
    expect(await getDb().selectFrom("tags").select("name").execute()).toEqual([{ name: "family" }]);
    expect(await getDb().selectFrom("days").select("date").execute()).toEqual([{ date: "2026-12-07" }]);
  });

  it("deleting a day keeps the things of its date", async () => {
    await addThing();
    await getDb().insertInto("days").values({ date: "2026-12-07", stars: 6 }).execute();
    await getDb().deleteFrom("days").execute();
    expect(await getDb().selectFrom("things").select("name").execute()).toEqual([{ name: "Past Lives" }]);
  });
});
