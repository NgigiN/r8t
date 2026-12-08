import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { KINDS } from "@/kinds";
import { detailsSchema } from "@/kinds/details";
import { getDb, getPool } from "@/server/db";
import { closeDatabase, resetDatabase } from "./db";

const SEED = readFileSync("scripts/seed.sql", "utf8");

beforeEach(resetDatabase);
afterAll(closeDatabase);

const count = async (table: "days" | "things" | "workouts" | "day_tags" | "good_things") =>
  Number(
    (
      await getDb()
        .selectFrom(table)
        .select((eb) => eb.fn.countAll().as("n"))
        .executeTakeFirstOrThrow()
    ).n,
  );

describe("scripts/seed.sql", () => {
  it("seeds about ten years of invented entries", async () => {
    // One simple query: Postgres runs its statements as one implicit transaction.
    await getPool().query(SEED);

    const days = await count("days");
    expect(days).toBeGreaterThanOrEqual(3000);
    expect(days).toBeLessThanOrEqual(3650);
    const things = await count("things");
    expect(things).toBeGreaterThanOrEqual(1500);
    expect(things).toBeLessThanOrEqual(2500);
    expect(await count("workouts")).toBeGreaterThan(0);
    expect(await count("day_tags")).toBeGreaterThan(0);
    expect(await count("good_things")).toBeGreaterThan(0);

    // One schema a kind: building one per row takes seconds.
    const schemas = new Map(KINDS.map((kind) => [kind.key, detailsSchema(kind)]));
    const rows = await getDb().selectFrom("things").select(["kind", "details"]).execute();
    const refused = rows.filter(({ kind, details }) => !schemas.get(kind)?.safeParse(details).success);
    expect(refused).toEqual([]);
  });

  it("refuses a database that has entries", async () => {
    await getDb().insertInto("days").values({ date: "2026-01-01", stars: 6 }).execute();
    await expect(getPool().query(SEED)).rejects.toThrow(/already has entries/);
    expect(await count("days")).toBe(1);
    expect(await count("things")).toBe(0);
  });
});
