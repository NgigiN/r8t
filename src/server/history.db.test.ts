import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { addDays } from "@/server/days/dates";
import { closeDatabase, resetDatabase } from "@/test/db";
import { countQueries } from "@/test/queries";
import { countRated, listHistory, ratedMonths } from "./history";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const addDay = (date: string, stars = 7, best_moment: string | null = null) =>
  getDb().insertInto("days").values({ date, stars, best_moment }).execute();

const addThing = async (date: string, name: string, kind = "movie") =>
  (
    await getDb()
      .insertInto("things")
      .values({ kind, name, date, stars: 8 })
      .returning("id")
      .executeTakeFirstOrThrow()
  ).id;

describe("listHistory", () => {
  it("lists dates with a day, things, or both, newest first", async () => {
    await addDay("2026-12-07", 9, "the walk home");
    const both = await addThing("2026-12-07", "Past Lives");
    const alone = await addThing("2026-12-05", "Mama Rocks", "food");
    await addDay("2026-12-03", 4);

    expect(await listHistory({})).toEqual({
      entries: [
        {
          date: "2026-12-07",
          day: { date: "2026-12-07", stars: 9, bestMoment: "the walk home", found: null },
          things: [
            {
              id: both,
              kind: "movie",
              name: "Past Lives",
              date: "2026-12-07",
              stars: 8,
              line: null,
              found: null,
            },
          ],
        },
        {
          date: "2026-12-05",
          day: null,
          things: [
            {
              id: alone,
              kind: "food",
              name: "Mama Rocks",
              date: "2026-12-05",
              stars: 8,
              line: null,
              found: null,
            },
          ],
        },
        {
          date: "2026-12-03",
          day: { date: "2026-12-03", stars: 4, bestMoment: null, found: null },
          things: [],
        },
      ],
      nextBefore: null,
    });
  });

  it("shows days alone, or the things of one kind", async () => {
    await addDay("2026-12-07");
    await addThing("2026-12-07", "Past Lives");
    await addThing("2026-12-07", "Mama Rocks", "food");
    await addThing("2026-12-06", "Aftersun");
    await addDay("2026-12-05");

    const days = (await listHistory({ show: "days" })).entries;
    expect(days.map((entry) => entry.date)).toEqual(["2026-12-07", "2026-12-05"]);
    expect(days.every((entry) => entry.day !== null && entry.things.length === 0)).toBe(true);

    const movies = (await listHistory({ show: "movie" })).entries;
    expect(movies.map(({ day, things }) => [day, things.map((thing) => thing.name)])).toEqual([
      [null, ["Past Lives"]],
      [null, ["Aftersun"]],
    ]);

    expect((await listHistory({ show: "book" })).entries).toEqual([]);
  });

  it("pages by date, 30 a page", async () => {
    for (let i = 0; i < 31; i++) {
      if (i % 2) await addDay(addDays("2026-12-07", -i));
      else await addThing(addDays("2026-12-07", -i), `thing ${i}`);
    }
    const first = await listHistory({});
    expect(first.entries).toHaveLength(30);
    expect(first.entries[0]!.date).toBe("2026-12-07");
    expect(first.nextBefore).toBe(addDays("2026-12-07", -29));
    const second = await listHistory({ before: first.nextBefore! });
    expect(second.entries.map((entry) => entry.date)).toEqual([addDays("2026-12-07", -30)]);
    expect(second.nextBefore).toBeNull();
  });

  it("keeps 50 things a date, oldest first", async () => {
    for (let i = 0; i < 51; i++) await addThing("2026-12-07", `thing ${i}`);
    const [entry] = (await listHistory({})).entries;
    expect(entry!.things).toHaveLength(50);
    expect(entry!.things[0]!.name).toBe("thing 0");
    expect(entry!.things[49]!.name).toBe("thing 49");
  });

  it("leaves out things of a kind no longer in the registry", async () => {
    await addThing("2026-12-07", "Earthsea", "book");
    await addThing("2026-12-06", "Earthsea again", "book");
    await addThing("2026-12-06", "Past Lives");
    expect(await listHistory({})).toEqual({
      entries: [{ date: "2026-12-06", day: null, things: [expect.objectContaining({ name: "Past Lives" })] }],
      nextBefore: null,
    });
  });

  it("reads a page in the same number of queries at two sizes", async () => {
    await addDay("2026-12-07");
    await addThing("2026-12-07", "Past Lives");
    const small = await countQueries(() => listHistory({}));
    expect(small).toBeGreaterThan(0);
    for (let i = 1; i < 60; i++) {
      await addDay(addDays("2026-12-07", -i));
      await addThing(addDays("2026-12-07", -i), `thing ${i}`);
    }
    expect(await countQueries(() => listHistory({}))).toBe(small);
  });
});

describe("the library's lines, counts and months", () => {
  it("gives the first line of a thing's why, cut to what a row can show", async () => {
    const add = (name: string, why: string | null) =>
      getDb()
        .insertInto("things")
        .values({ kind: "movie", name, date: "2026-12-07", stars: 8, why })
        .execute();
    await add("a", "The station scene.\nWalked home.");
    await add("b", "x".repeat(500));
    await add("c", null);
    const [entry] = (await listHistory({})).entries;
    expect(entry!.things.map((thing) => thing.line)).toEqual(["The station scene.", "x".repeat(200), null]);
  });

  it("counts days and each kind, leaving out a kind no longer in the registry", async () => {
    expect(await countRated()).toEqual({ days: 0, kinds: { movie: 0, food: 0, hotel: 0, experience: 0 } });
    await addDay("2026-12-07");
    await addThing("2026-12-07", "Past Lives");
    await addThing("2026-12-06", "Aftersun");
    await addThing("2026-12-06", "Mama Rocks", "food");
    await addThing("2026-12-06", "Dune", "book");
    expect(await countRated()).toEqual({ days: 1, kinds: { movie: 2, food: 1, hotel: 0, experience: 0 } });
  });

  it("lists each month that holds something the filter keeps, newest first", async () => {
    await addDay("2026-12-07");
    await addDay("2026-12-01");
    await addThing("2026-12-07", "Past Lives");
    await addThing("2025-03-31", "Mama Rocks", "food");
    await addThing("2024-01-01", "Dune", "book");
    expect(await ratedMonths()).toEqual(["2026-12", "2025-03"]);
    expect(await ratedMonths("days")).toEqual(["2026-12"]);
    expect(await ratedMonths("food")).toEqual(["2025-03"]);
    expect(await ratedMonths("hotel")).toEqual([]);
  });

  it("counts and lists months in the same number of queries at two sizes", async () => {
    await addDay("2026-12-07");
    const read = () => Promise.all([countRated(), ratedMonths()]);
    const few = await countQueries(read);
    for (let i = 1; i <= 40; i++) await addDay(addDays("2026-12-07", -i * 20));
    expect(await countQueries(read)).toBe(few);
    expect(few).toBeGreaterThan(0);
  });
});
