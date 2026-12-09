import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const addReview = (period: string, startsOn: string, notes: string | null = null) =>
  getDb()
    .insertInto("reviews")
    // The test passes values the type forbids, to prove the database refuses them too.
    .values({ period: period as "week", starts_on: startsOn, notes })
    .execute();

describe("the reviews table", () => {
  it("keeps one row per period", async () => {
    await addReview("week", "2026-12-07");
    await expect(addReview("week", "2026-12-07")).rejects.toThrow();
    await expect(addReview("month", "2026-12-01")).resolves.toBeDefined();
  });

  it("refuses a start that does not begin its period", async () => {
    await expect(addReview("week", "2026-12-08")).rejects.toThrow();
    await expect(addReview("month", "2026-12-02")).rejects.toThrow();
    await expect(addReview("year", "2026-02-01")).rejects.toThrow();
    await expect(addReview("week", "2026-12-07")).resolves.toBeDefined();
    await expect(addReview("month", "2026-12-01")).resolves.toBeDefined();
    await expect(addReview("year", "2026-01-01")).resolves.toBeDefined();
  });

  it("refuses an unknown period", async () => {
    await expect(addReview("day", "2026-12-07")).rejects.toThrow();
    await expect(addReview("week", "2026-12-07")).resolves.toBeDefined();
  });

  it("refuses notes that are empty or over 10000 characters", async () => {
    await expect(addReview("month", "2026-01-01", "")).rejects.toThrow();
    await expect(addReview("month", "2026-02-01", "x".repeat(10001))).rejects.toThrow();
    await expect(addReview("month", "2026-03-01", "x".repeat(10000))).resolves.toBeDefined();
    await expect(addReview("month", "2026-04-01", null)).resolves.toBeDefined();
  });

  it("reads starts_on back as YYYY-MM-DD", async () => {
    await addReview("month", "2026-11-01");
    const row = await getDb()
      .selectFrom("reviews")
      .select(["starts_on", "version"])
      .executeTakeFirstOrThrow();
    expect(row.starts_on).toBe("2026-11-01");
    expect(row.version).toBe(1);
  });
});
