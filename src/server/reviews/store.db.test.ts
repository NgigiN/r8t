import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import type { DayInput } from "@/server/days/input";
import { saveDay } from "@/server/days/store";
import type { ThingInput } from "@/server/things/input";
import { saveThing } from "@/server/things/store";
import { closeDatabase, resetDatabase } from "@/test/db";
import { countQueries } from "@/test/queries";
import { parsePeriod } from "./periods";
import {
  currentAverages,
  favouritesBetween,
  getReviewNotes,
  goodThingsOn,
  listReviewYears,
  reviewRows,
  saveReviewNotes,
} from "./store";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const period = (slug: string) => parsePeriod(slug)!;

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

const thing = (kind: string, name: string, date: string, stars: number): ThingInput => ({
  kind,
  name,
  date,
  stars,
  why: null,
  again: null,
  cost: null,
  tags: [],
  details: { fields: {}, scores: {} },
});

async function saveDays(...days: DayInput[]): Promise<void> {
  for (const entry of days) {
    if (!(await saveDay(entry))) throw new Error(`could not save ${entry.date}`);
  }
}

describe("reviewRows", () => {
  it("reads a period's days, workouts and tags, and nothing outside it", async () => {
    await saveDays(
      day("2026-10-31", { workouts: [{ kind: "Swim", minutes: 20 }], tags: ["rain"] }),
      day("2026-11-01", {
        stars: 9,
        energy: 4,
        sleepMinutes: 450,
        screenMinutes: 210,
        workProgress: 3,
        workSetback: false,
        bestMoment: "The lake",
        workouts: [{ kind: "Run", minutes: 30 }],
        tags: ["family"],
      }),
      day("2026-11-30", { weightKg: 72.5 }),
      day("2026-12-01", { workouts: [{ kind: "Gym", minutes: 45 }] }),
    );
    const rows = await reviewRows(period("2026-11"), "2026-12-08");
    expect(rows.days).toEqual([
      {
        date: "2026-11-01",
        stars: 9,
        energy: 4,
        sleepMinutes: 450,
        screenMinutes: 210,
        weightKg: null,
        workProgress: 3,
        workSetback: false,
        bestMoment: "The lake",
      },
      expect.objectContaining({ date: "2026-11-30", weightKg: 72.5 }),
    ]);
    expect(rows.workouts).toEqual([{ date: "2026-11-01", kind: "Run", minutes: 30 }]);
    expect(rows.tags).toEqual([{ date: "2026-11-01", name: "family" }]);

    const current = await reviewRows(period("2026-12"), "2026-11-30");
    expect(current.days).toEqual([]);
    const sofar = await reviewRows(period("2026-W49"), "2026-12-01");
    expect(sofar.days.map((row) => row.date)).toEqual(["2026-11-30", "2026-12-01"]);
  });
});

describe("favouritesBetween", () => {
  it("lists each kind's top-rated things, highest first", async () => {
    await saveThing({ ...thing("movie", "Aftersun", "2026-11-02", 10), why: "Quiet.\nAnd sad." }, null);
    await saveThing(thing("movie", "Past Lives", "2026-11-05", 10), null);
    await saveThing(thing("movie", "Dune", "2026-11-06", 8), null);
    await saveThing(thing("experience", "Hell's Gate hike", "2026-11-09", 8), null);
    await saveThing(thing("hotel", "Thin walls", "2026-11-10", 7), null);
    await saveThing(thing("food", "Mama Rocks", "2026-10-30", 9), null);
    await getDb()
      .insertInto("things")
      .values({ kind: "book", name: "Earthsea", date: "2026-11-03", stars: 10 })
      .execute();

    const favourites = await favouritesBetween("2026-11-01", "2026-11-30");
    expect(favourites.things.map((entry) => entry.name)).toEqual([
      "Past Lives",
      "Aftersun",
      "Hell's Gate hike",
    ]);
    expect(favourites.more).toBe(0);
    expect(favourites.things[1]).toEqual({
      id: expect.any(String),
      kind: "movie",
      name: "Aftersun",
      date: "2026-11-02",
      stars: 10,
      line: "Quiet.",
    });
  });

  it("shows 3 tied favourites a kind and counts the rest", async () => {
    for (let i = 1; i <= 5; i++) {
      await saveThing(thing("movie", `Movie ${i}`, `2026-11-0${i}`, 10), null);
      await saveThing(thing("food", `Meal ${i}`, `2026-11-1${i}`, 9), null);
    }
    const favourites = await favouritesBetween("2026-11-01", "2026-11-30");
    expect(favourites.things.map((entry) => entry.name)).toEqual([
      "Movie 5",
      "Movie 4",
      "Movie 3",
      "Meal 5",
      "Meal 4",
      "Meal 3",
    ]);
    expect(favourites.more).toBe(4);
  });
});

describe("goodThingsOn", () => {
  it("reads the good things of the days asked for, in order", async () => {
    await saveDays(
      day("2026-11-01", {
        goodThings: [
          { what: "Coffee", why: "Up early" },
          { what: "A call", why: null },
        ],
      }),
      day("2026-11-02", { goodThings: [{ what: "Rain", why: null }] }),
      day("2026-11-03", { goodThings: [{ what: "Not asked", why: null }] }),
    );
    expect(await goodThingsOn(["2026-11-01", "2026-11-02"])).toEqual({
      "2026-11-01": [
        { position: 1, what: "Coffee", why: "Up early" },
        { position: 2, what: "A call", why: null },
      ],
      "2026-11-02": [{ position: 1, what: "Rain", why: null }],
    });
    expect(await countQueries(() => goodThingsOn([]))).toBe(0);
    expect(await goodThingsOn([])).toEqual({});
  });
});

describe("review notes", () => {
  it("saves notes, then edits them over their version", async () => {
    const november = period("2026-11");
    expect(await getReviewNotes(november)).toEqual({ notes: null, version: null });
    expect(await saveReviewNotes(november, "A good month", null)).toBe(true);
    expect(await getReviewNotes(november)).toEqual({ notes: "A good month", version: 1 });
    expect(await saveReviewNotes(november, "A fine month", 1)).toBe(true);
    expect(await getReviewNotes(november)).toEqual({ notes: "A fine month", version: 2 });
    expect(await saveReviewNotes(november, null, 2)).toBe(true);
    expect(await getReviewNotes(november)).toEqual({ notes: null, version: 3 });
    expect(await getReviewNotes(period("2026-W45"))).toEqual({ notes: null, version: null });
  });

  it("refuses notes from an older version, keeping the newer notes", async () => {
    const november = period("2026-11");
    await saveReviewNotes(november, "First", null);
    await saveReviewNotes(november, "Second", 1);
    expect(await saveReviewNotes(november, "Stale", 1)).toBe(false);
    expect(await getReviewNotes(november)).toEqual({ notes: "Second", version: 2 });
  });

  it("refuses a second first save of the same period", async () => {
    const november = period("2026-11");
    expect(await saveReviewNotes(november, "From the phone", null)).toBe(true);
    expect(await saveReviewNotes(november, "From the laptop", null)).toBe(false);
    expect(await getReviewNotes(november)).toEqual({ notes: "From the phone", version: 1 });
  });
});

describe("currentAverages", () => {
  it("averages this week, month and year", async () => {
    expect(await currentAverages("2026-12-09")).toEqual({
      week: { slug: "2026-W50", average: null, logged: 0 },
      month: { slug: "2026-12", average: null, logged: 0 },
      year: { slug: "2026", average: null, logged: 0 },
    });
    await saveDays(
      day("2026-12-07", { stars: 8 }),
      day("2026-12-01", { stars: 6 }),
      day("2026-03-01", { stars: 10 }),
      day("2025-12-31", { stars: 2 }),
    );
    expect(await currentAverages("2026-12-09")).toEqual({
      week: { slug: "2026-W50", average: 4, logged: 1 },
      month: { slug: "2026-12", average: 3.5, logged: 2 },
      year: { slug: "2026", average: 4, logged: 3 },
    });
  });

  it("counts a week that began last year", async () => {
    await saveDays(day("2025-12-29", { stars: 4 }), day("2026-01-02", { stars: 8 }));
    const averages = await currentAverages("2026-01-02");
    expect(averages.week).toEqual({ slug: "2026-W01", average: 3, logged: 2 });
    expect(averages.year).toEqual({ slug: "2026", average: 4, logged: 1 });
  });
});

describe("listReviewYears", () => {
  it("lists years and their months, five years a page", async () => {
    for (const year of [2021, 2022, 2023, 2024, 2025]) await saveDays(day(`${year}-03-02`, { stars: 6 }));
    await saveDays(
      day("2026-01-05", { stars: 8 }),
      day("2026-03-02", { stars: 10 }),
      day("2026-03-04", { stars: 6 }),
    );

    const first = await listReviewYears({});
    expect(first.years.map((entry) => entry.year)).toEqual(["2026", "2025", "2024", "2023", "2022"]);
    expect(first.nextBefore).toBe("2022");
    expect(first.years[0]).toEqual({
      year: "2026",
      average: 4,
      logged: 3,
      months: [
        { slug: "2026-01", average: 4, logged: 1 },
        { slug: "2026-03", average: 4, logged: 2 },
      ],
    });

    const second = await listReviewYears({ before: "2022" });
    expect(second.years.map((entry) => entry.year)).toEqual(["2021"]);
    expect(second.nextBefore).toBeNull();
    expect(await listReviewYears({ before: "2021" })).toEqual({ years: [], nextBefore: null });
  });
});

describe("query counts", () => {
  /** `count` days from 1 January, each with a workout, two tags and a good thing; a movie every third day. */
  async function seed(count: number): Promise<void> {
    const db = getDb();
    const dates = Array.from({ length: count }, (_, i) =>
      new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    );
    const days = await db
      .insertInto("days")
      .values(dates.map((date) => ({ date, stars: 7 })))
      .returning("id")
      .execute();
    const tags = await db
      .insertInto("tags")
      .values(Array.from({ length: 8 }, (_, i) => ({ name: `tag ${i}` })))
      .returning("id")
      .execute();
    await db
      .insertInto("workouts")
      .values(days.map(({ id }) => ({ day_id: id, position: 1, kind: "Run", minutes: 30 })))
      .execute();
    await db
      .insertInto("good_things")
      .values(days.map(({ id }) => ({ day_id: id, position: 1, what: "Something", why: null })))
      .execute();
    await db
      .insertInto("day_tags")
      .values(
        days.flatMap(({ id }, i) => [
          { day_id: id, tag_id: tags[0]!.id },
          { day_id: id, tag_id: tags[1 + (i % 7)]!.id },
        ]),
      )
      .execute();
    await db
      .insertInto("things")
      .values(
        dates
          .filter((_, i) => i % 3 === 0)
          .map((date, i) => ({ kind: "movie", name: `Movie ${i}`, date, stars: 1 + (i % 10) })),
      )
      .execute();
  }

  const readReview = async () => {
    const year = period("2026");
    await reviewRows(year, "2026-12-31");
    await favouritesBetween(year.start, year.end);
    await getReviewNotes(year);
    await goodThingsOn(["2026-01-01", "2026-01-02"]);
  };

  it("reads a review in the same number of queries at two sizes", async () => {
    await seed(10);
    const small = await countQueries(readReview);
    await resetDatabase();
    await seed(200);
    const large = await countQueries(readReview);
    expect(small).toBeGreaterThan(0);
    expect(large).toBe(small);
  });

  it("lists review years in the same number of queries at two sizes", async () => {
    await saveDays(day("2026-03-02"));
    const small = await countQueries(() => listReviewYears({}));
    for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) await saveDays(day(`${year}-03-02`));
    const large = await countQueries(() => listReviewYears({}));
    expect(small).toBeGreaterThan(0);
    expect(large).toBe(small);
  });
});
