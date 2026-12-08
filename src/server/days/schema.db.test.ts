import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const addDay = (date: string, stars: number) =>
  getDb().insertInto("days").values({ date, stars }).returning("id").executeTakeFirstOrThrow();

const count = async (table: "good_things" | "workouts" | "day_tags" | "tags") =>
  (await getDb().selectFrom(table).selectAll().execute()).length;

describe("the day tables", () => {
  it("reads a date back as the same YYYY-MM-DD string", async () => {
    await addDay("2026-12-07", 8);
    const row = await getDb().selectFrom("days").select("date").executeTakeFirstOrThrow();
    expect(row.date).toBe("2026-12-07");
  });

  it("refuses stars outside 1 to 10", async () => {
    await expect(addDay("2026-12-01", 11)).rejects.toThrow();
    await expect(addDay("2026-12-02", 0)).rejects.toThrow();
    await expect(addDay("2026-12-03", 10)).resolves.toBeDefined();
  });

  it("refuses screen time over a day", async () => {
    const day = (date: string, minutes: number) =>
      getDb().insertInto("days").values({ date, stars: 6, screen_minutes: minutes }).execute();
    await expect(day("2026-12-01", 1441)).rejects.toThrow();
    await expect(day("2026-12-02", 1440)).resolves.toBeDefined();
  });

  it("keeps one entry per date", async () => {
    await addDay("2026-12-07", 8);
    await expect(addDay("2026-12-07", 6)).rejects.toThrow();
  });

  it("deleting a day removes its good things, workouts and tag links, but keeps the tag", async () => {
    const { id } = await addDay("2026-12-07", 8);
    await getDb()
      .insertInto("good_things")
      .values({ day_id: id, position: 1, what: "a walk", why: null })
      .execute();
    await getDb()
      .insertInto("workouts")
      .values({ day_id: id, position: 1, kind: "Run", minutes: 40 })
      .execute();
    const tag = await getDb()
      .insertInto("tags")
      .values({ name: "family" })
      .returning("id")
      .executeTakeFirstOrThrow();
    await getDb().insertInto("day_tags").values({ day_id: id, tag_id: tag.id }).execute();

    await getDb().deleteFrom("days").where("id", "=", id).execute();

    expect(await count("good_things")).toBe(0);
    expect(await count("workouts")).toBe(0);
    expect(await count("day_tags")).toBe(0);
    expect(await count("tags")).toBe(1);
  });

  it("treats tag names as the same regardless of case", async () => {
    await getDb().insertInto("tags").values({ name: "Family" }).execute();
    await expect(getDb().insertInto("tags").values({ name: "family" }).execute()).rejects.toThrow();
  });
});
