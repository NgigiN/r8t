import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { closeDatabase, resetDatabase } from "@/test/db";
import { countQueries } from "@/test/queries";
import { countRated, listHistory, ratedMonths } from "./history";

beforeEach(resetDatabase);
afterAll(closeDatabase);

const tag = async (name: string) =>
  (await getDb().insertInto("tags").values({ name }).returning("id").executeTakeFirstOrThrow()).id;

/** Finds the names of things, and the dates of days, that hold the words. */
async function search(...words: string[]): Promise<string[]> {
  const { entries } = await listHistory({ words });
  return entries.flatMap(({ date, day, things }) => [
    ...(day ? [date] : []),
    ...things.map(({ name }) => name),
  ]);
}

const addThing = (thing: {
  name: string;
  kind?: string;
  date?: string;
  why?: string;
  fields?: Record<string, unknown>;
}) =>
  getDb()
    .insertInto("things")
    .values({
      kind: thing.kind ?? "food",
      name: thing.name,
      date: thing.date ?? "2026-12-07",
      stars: 8,
      why: thing.why ?? null,
      details: JSON.stringify({ fields: thing.fields ?? {}, scores: {} }) as never,
    })
    .returning("id")
    .executeTakeFirstOrThrow();

describe("searching things", () => {
  it("looks in the name, why, each written field and the tags", async () => {
    await addThing({
      name: "Mango Yard",
      why: "Go for the fish",
      fields: {
        place: "Kisumu",
        area: "Milimani",
        dishes: "Tilapia\nUgali",
        drinks: "Tamarind",
        with: "Amina",
      },
    });
    await addThing({
      name: "Low Tide",
      kind: "movie",
      fields: { genres: ["Drama", 'Sea "story"'], watched: "home" },
    });
    const { id } = await addThing({ name: "Acacia House", kind: "hotel" });
    await getDb()
      .insertInto("thing_tags")
      .values({ thing_id: id, tag_id: await tag("Anniversary") })
      .execute();

    for (const word of ["mango", "FISH", "kisumu", "miliman", "lapi", "ugali", "tamarind", "amina"])
      expect(await search(word), word).toEqual(["Mango Yard"]);
    for (const word of ["drama", '"story"']) expect(await search(word), word).toEqual(["Low Tide"]);
    expect(await search("annivers")).toEqual(["Acacia House"]);
    expect(await search("cinema")).toEqual([]);
    expect(await search("genres")).toEqual([]);
  });

  it("needs every word, wherever each one is", async () => {
    await addThing({ name: "Mango Yard", why: "Go for the fish" });
    await addThing({ name: "Mango Tree", why: "Skip it" });
    expect(await search("fish", "mango")).toEqual(["Mango Yard"]);
    expect(await search("fish", "tree")).toEqual([]);
  });

  it("ignores case in any alphabet", async () => {
    await addThing({ name: "École ЧАЙ" });
    expect(await search("éCOLE", "чай")).toEqual(["École ЧАЙ"]);
  });

  it("takes %, _, a quote and a backslash as they are", async () => {
    await addThing({ name: "100% cacao" });
    await addThing({ name: "Mama's \\ place" });
    expect(await search("%")).toEqual(["100% cacao"]);
    expect(await search("_")).toEqual([]);
    expect(await search("'")).toEqual(["Mama's \\ place"]);
    expect(await search("\\")).toEqual(["Mama's \\ place"]);
  });
});

describe("searching days", () => {
  it("looks in every note, the good things, the workouts and the tags", async () => {
    const { id } = await getDb()
      .insertInto("days")
      .values({
        date: "2026-12-07",
        stars: 7,
        best_moment: "The walk home",
        did: "Fixed the gate",
        better: "Sleep earlier",
        work_blocker: "Printer jam",
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const db = getDb();
    await db
      .insertInto("good_things")
      .values({ day_id: id, position: 1, what: "Rain", why: "Dry garden" })
      .execute();
    await db
      .insertInto("workouts")
      .values({ day_id: id, position: 1, kind: "Swimming", minutes: 30 })
      .execute();
    await db
      .insertInto("day_tags")
      .values({ day_id: id, tag_id: await tag("Holiday") })
      .execute();
    for (const word of ["walk", "gate", "earlier", "printer", "rain", "garden", "swim", "holiday"])
      expect(await search(word), word).toEqual(["2026-12-07"]);
    expect(await search("mango")).toEqual([]);
  });
});

describe("what a search shows", () => {
  it("gives the line a word was found in, cut around the word, or none when only the name has it", async () => {
    await addThing({ name: "Mango Yard", why: "Lovely garden.\nGo for the fish." });
    await addThing({ name: "Long", why: `${"x".repeat(300)} needle ${"y".repeat(300)}` });
    const found = async (...words: string[]) =>
      (await listHistory({ words })).entries.flatMap(({ things }) => things.map((thing) => thing.found));
    expect(await found("fish")).toEqual(["Go for the fish."]);
    expect(await found("mango")).toEqual([null]);
    expect(await found("mango", "fish")).toEqual(["Go for the fish."]);
    const [cut] = await found("needle");
    expect(cut).toMatch(/^…x{18,20} needle y+$/);
    expect(cut!.length).toBeLessThanOrEqual(201);
    expect(await found()).toEqual([null, null]);
  });

  it("counts, lists months and pages only what was found", async () => {
    await addThing({ name: "Mango Yard", date: "2026-12-07" });
    await addThing({ name: "Mango Tree", date: "2025-03-02" });
    await addThing({ name: "Mango", kind: "movie", date: "2025-03-01" });
    await addThing({ name: "Fish House", date: "2024-01-01" });
    const words = ["mango"];
    expect(await countRated(words)).toEqual({
      days: 0,
      kinds: { movie: 1, food: 2, hotel: 0, experience: 0 },
    });
    expect(await ratedMonths(null, words)).toEqual(["2026-12", "2025-03"]);
    expect(await ratedMonths("movie", words)).toEqual(["2025-03"]);
    const first = await listHistory({ words, limit: 1 });
    expect(first.nextBefore).toBe("2026-12-07");
    const second = await listHistory({ words, limit: 1, before: first.nextBefore! });
    expect(second.entries.map(({ date }) => date)).toEqual(["2025-03-02"]);
    expect((await listHistory({ words, show: "movie" })).entries).toHaveLength(1);
  });

  it("takes the same number of queries however much is found", async () => {
    const read = () =>
      Promise.all([countRated(["m"]), ratedMonths(null, ["m"]), listHistory({ words: ["m"] })]);
    await addThing({ name: "Mango" });
    const few = await countQueries(read);
    for (let i = 10; i < 30; i++) await addThing({ name: `Mango ${i}`, date: `2026-11-${i}` });
    expect(await countQueries(read)).toBe(few);
    expect(few).toBeGreaterThan(0);
  });
});
