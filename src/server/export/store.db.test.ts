import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { parsePeriod } from "@/server/reviews/periods";
import { saveReviewNotes } from "@/server/reviews/store";
import { saveDay } from "@/server/days/store";
import { saveThing } from "@/server/things/store";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, OWNER, signedInHeaders } from "@/test/owner";
import { countQueries } from "@/test/queries";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { exportAll } = await import("./store");
const { GET } = await import("@/app/api/export/route");

beforeEach(async () => {
  await resetDatabase();
  request.headers = new Headers();
});
afterAll(closeDatabase);

const NOW = new Date("2026-12-24T09:00:00Z");

const DAY = {
  date: "2026-12-07",
  stars: 7,
  energy: 4,
  sleepMinutes: 450,
  screenMinutes: 90,
  weightKg: 71.5,
  workouts: [{ kind: "Run", minutes: 30 }],
  tags: ["Friends", "deep work"],
  workProgress: 3,
  workSetback: true,
  workBlocker: "a slow build",
  goodThings: [{ what: "Rain", why: "it cooled the house" }],
  bestMoment: "Long walk",
  did: "Wrote",
  better: "Sleep",
};

const MEAL = {
  kind: "food",
  name: "Mango Yard",
  date: "2026-12-08",
  stars: 9,
  why: "the fish",
  again: true,
  cost: { minor: 125050, currency: "KES" },
  tags: ["family"],
  details: { fields: { dishes: "Tilapia" }, scores: { food: 5 } },
};

describe("exportAll", () => {
  it("gives back every field of every entry, stars and costs as a person writes them", async () => {
    await saveDay(DAY);
    await saveThing(MEAL, null);
    await saveReviewNotes(parsePeriod("2026-11")!, "A slow month.", null);
    const { date, stars, weightKg, tags, ...day } = DAY;
    expect(await exportAll(NOW)).toEqual({
      format: 1,
      exportedAt: "2026-12-24T09:00:00.000Z",
      days: [{ ...day, date, stars: stars / 2, weightKg, tags: [...tags].reverse() }],
      things: [{ ...MEAL, stars: 4.5, cost: { amount: "1250.50", currency: "KES" } }],
      reviewNotes: [{ period: "month", startsOn: "2026-11-01", notes: "A slow month." }],
    });
  });

  it("keeps a thing whose kind r8t no longer has", async () => {
    await getDb()
      .insertInto("things")
      .values({ kind: "retired", name: "Old", date: "2026-12-01", stars: 5 })
      .execute();
    expect((await exportAll(NOW)).things).toMatchObject([{ kind: "retired", name: "Old" }]);
  });

  it("asks the same number of queries however many entries there are", async () => {
    const one = await countQueries(() => exportAll(NOW));
    for (const date of ["2026-12-01", "2026-12-02", "2026-12-03"]) await saveDay({ ...DAY, date });
    expect(await countQueries(() => exportAll(NOW))).toBe(one);
  });

  // A new table or column fails here until someone decides whether the owner's file carries it.
  it("knows every column that holds an entry", async () => {
    const columns = await getDb()
      .selectFrom("information_schema.columns" as never)
      .select(["table_name", "column_name"] as never)
      .where("table_schema" as never, "=", "public" as never)
      .execute();
    const tables: Record<string, string[]> = {};
    for (const { table_name, column_name } of columns as { table_name: string; column_name: string }[]) {
      (tables[table_name] ??= []).push(column_name);
    }
    const notEntries = [
      "account",
      "day_suggestions",
      "phone_token",
      "rate_limits",
      "schema_migrations",
      "session",
      "setup_codes",
    ];
    for (const table of [...notEntries, "twoFactor", "user", "verification"]) delete tables[table];
    const keys = ["id", "version", "created_at", "updated_at"];
    const sorted = (names: string[]) => names.filter((name) => !keys.includes(name)).sort();
    expect(Object.fromEntries(Object.entries(tables).map(([t, names]) => [t, sorted(names)]))).toEqual({
      day_tags: ["day_id", "tag_id"],
      days: [
        "best_moment",
        "better",
        "date",
        "did",
        "energy",
        "screen_minutes",
        "sleep_minutes",
        "stars",
        "weight_kg",
        "work_blocker",
        "work_progress",
        "work_setback",
      ],
      good_things: ["day_id", "position", "what", "why"],
      reviews: ["notes", "period", "starts_on"],
      tags: ["name"],
      thing_tags: ["tag_id", "thing_id"],
      things: ["again", "cost_minor", "currency", "date", "details", "kind", "name", "stars", "why"],
      workouts: ["day_id", "kind", "minutes", "position"],
    });
  });
});

describe("GET /api/export", () => {
  it("refuses a signed-out caller and an owner without two-factor, giving no entries", async () => {
    await saveDay(DAY);
    await createTestOwner({ twoFactorEnabled: false });
    expect((await GET()).status).toBe(401);
    request.headers = await signedInHeaders();
    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("Long walk");
  });

  it("gives the owner a file to download, never cached and without the account", async () => {
    await saveDay(DAY);
    await createTestOwner({ twoFactorEnabled: true });
    request.headers = await signedInHeaders();
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="r8t-\d{4}-\d\d-\d\d\.json"$/,
    );
    const body = await response.text();
    expect(JSON.parse(body).days).toHaveLength(1);
    expect(body).not.toContain(OWNER.email);
  });
});
