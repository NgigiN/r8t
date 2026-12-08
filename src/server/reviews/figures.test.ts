import { describe, expect, it } from "vitest";
import { monthAverages, type ReviewDay, type ReviewRows, summariseReview } from "./figures";
import { parsePeriod } from "./periods";

const period = (slug: string) => parsePeriod(slug)!;
const TODAY = "2026-12-08";
const nov = (day: number) => `2026-11-${String(day).padStart(2, "0")}`;

function day(date: string, stars: number, more: Partial<ReviewDay> = {}): ReviewDay {
  return {
    date,
    stars,
    energy: null,
    sleepMinutes: null,
    screenMinutes: null,
    weightKg: null,
    workProgress: null,
    workSetback: null,
    bestMoment: null,
    ...more,
  };
}

const rows = (days: ReviewDay[], more: Partial<ReviewRows> = {}): ReviewRows => ({
  days,
  workouts: [],
  tags: [],
  ...more,
});

/** Ten November days: the first five rated 10 halves, the last five 6. */
const tenDays = (more: (n: number) => Partial<ReviewDay> = () => ({})) =>
  Array.from({ length: 10 }, (_, i) => day(nov(i + 1), i < 5 ? 10 : 6, more(i + 1)));

const november = (days: ReviewDay[], more: Partial<ReviewRows> = {}) =>
  summariseReview(period("2026-11"), TODAY, rows(days, more));

describe("summariseReview", () => {
  it("counts logged days and averages the stars", () => {
    const figures = november([day(nov(1), 8), day(nov(2), 7), day(nov(3), 10)]);
    expect(figures.logged).toEqual({ days: 3, of: 30 });
    expect(figures.average).toBeCloseTo(25 / 6, 10);

    const december = summariseReview(
      period("2026-12"),
      TODAY,
      rows([day("2026-12-01", 8), day("2026-12-02", 6), day("2026-12-09", 2)]),
    );
    expect(december.logged).toEqual({ days: 2, of: 8 });
    expect(december.average).toBe(3.5);
  });

  it("has no average and no picks for an empty period", () => {
    const figures = november([]);
    expect(figures.logged).toEqual({ days: 0, of: 30 });
    expect(figures.average).toBeNull();
    expect(figures.best).toEqual([]);
    expect(figures.worst).toEqual([]);
    expect(figures.weight).toEqual([]);
    expect(figures.tags).toEqual({ up: [], down: [] });
    expect(figures.screen.average).toBeNull();
    expect(figures.sleep.every((band) => band.days === 0 && band.average === null)).toBe(true);
  });

  it("never lists a day as both best and worst", () => {
    const week = november(Array.from({ length: 7 }, (_, i) => day(nov(i + 1), 8)));
    expect(week.best.map((pick) => pick.date)).toEqual([nov(7), nov(6), nov(5), nov(4)]);
    expect(week.worst.map((pick) => pick.date)).toEqual([nov(3), nov(2), nov(1)]);

    const stars = [10, 9, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2];
    const month = november(stars.map((value, i) => day(nov(i + 1), value, { bestMoment: `m${i + 1}` })));
    expect(month.best.map((pick) => pick.date)).toEqual([nov(1), nov(2), nov(4), nov(3), nov(6)]);
    expect(month.worst.map((pick) => pick.date)).toEqual([nov(12), nov(11), nov(10), nov(9), nov(8)]);
    expect(month.best[0]).toEqual({ date: nov(1), stars: 10, bestMoment: "m1" });
  });

  it("finds the happiest and hardest month of a year", () => {
    const monthDays = (month: string, count: number, stars: number) =>
      Array.from({ length: count }, (_, i) => day(`2026-${month}-${String(i + 1).padStart(2, "0")}`, stars));
    const year = (days: ReviewDay[]) => summariseReview(period("2026"), TODAY, rows(days));

    const figures = year([...monthDays("01", 10, 8), ...monthDays("02", 10, 6), ...monthDays("03", 9, 10)]);
    expect(figures.months).toEqual({
      happiest: { slug: "2026-01", average: 4, logged: 10 },
      hardest: { slug: "2026-02", average: 3, logged: 10 },
    });
    expect(year(monthDays("01", 10, 8)).months).toBeNull();

    const tied = year([...monthDays("01", 10, 7), ...monthDays("02", 10, 7)]);
    expect(tied.months?.happiest.slug).toBe("2026-02");
    expect(tied.months?.hardest.slug).toBe("2026-01");

    expect(november(monthDays("11", 12, 8)).months).toBeNull();
  });

  it("adds up workouts by kind", () => {
    const days = [day(nov(1), 8), day(nov(2), 6), day(nov(3), 7)];
    const workouts = [
      { date: nov(1), kind: "Run", minutes: 30 },
      { date: nov(2), kind: "run", minutes: 40 },
      { date: nov(3), kind: "Swim", minutes: 20 },
    ];
    const figures = november(days, { workouts });
    expect(figures.workouts.count).toBe(3);
    expect(figures.workouts.minutes).toBe(90);
    expect(figures.workouts.perWeek).toBeCloseTo(0.7, 10);
    expect(figures.workouts.byKind).toEqual([
      { kind: "Run", count: 2, minutes: 70 },
      { kind: "Swim", count: 1, minutes: 20 },
    ]);

    const week = summariseReview(period("2026-W45"), TODAY, rows(days, { workouts }));
    // 2026-W45 runs 2 to 8 November, so the run on the 1st is outside it.
    expect(week.workouts.count).toBe(2);
    expect(week.workouts.perWeek).toBeNull();

    const early = summariseReview(
      period("2026-12"),
      "2026-12-03",
      rows([day("2026-12-01", 8)], { workouts: [{ date: "2026-12-01", kind: "Run", minutes: 30 }] }),
    );
    expect(early.workouts.perWeek).toBeNull();
  });

  it("lists weight oldest first", () => {
    const figures = november([
      day(nov(3), 8, { weightKg: 82.4 }),
      day(nov(1), 8, { weightKg: 83 }),
      day(nov(2), 8),
      day(nov(20), 8, { weightKg: 81.9 }),
    ]);
    expect(figures.weight).toEqual([
      { date: nov(1), kg: 83 },
      { date: nov(3), kg: 82.4 },
      { date: nov(20), kg: 81.9 },
    ]);
  });

  it("compares tags with their absence", () => {
    const on = (name: string, days: number[]) => days.map((n) => ({ date: nov(n), name }));
    const figures = november(tenDays(), {
      tags: [
        ...on("family", [1, 2, 3, 4, 5]),
        ...on("friends", [1, 2, 3, 4, 6]),
        ...on("outdoors", [1, 2, 3, 6, 7]),
        ...on("Beach", [1, 2, 3, 6, 7]),
        ...on("rain", [1, 2, 6, 7, 8]),
        ...on("sick", [6, 7, 8, 9, 10]),
        ...on("work", [1, 2, 3, 4, 5, 6]),
        ...on("tea", [1, 2, 3, 4]),
      ],
    });
    expect(figures.tags.up.map((gap) => gap.name)).toEqual(["family", "friends", "Beach"]);
    expect(figures.tags.up[0]).toEqual({ name: "family", withTag: 5, withoutTag: 3 });
    expect(figures.tags.down.map((gap) => gap.name)).toEqual(["sick", "rain"]);
    expect(figures.tags.down[0]).toEqual({ name: "sick", withTag: 3, withoutTag: 5 });

    const week = summariseReview(
      period("2026-W45"),
      TODAY,
      rows(
        Array.from({ length: 7 }, (_, i) => day(nov(i + 2), i < 5 ? 10 : 6)),
        { tags: on("family", [2, 3, 4, 5, 6]) },
      ),
    );
    expect(week.tags).toEqual({ up: [], down: [] });
  });

  it("bands sleep at its edges", () => {
    const edges = november(
      [359, 360, 480, 481].map((minutes, i) => day(nov(i + 1), 8, { sleepMinutes: minutes })),
    );
    expect(edges.sleep).toEqual([
      { label: "Under 6 h", days: 1, average: null },
      { label: "6 to 8 h", days: 2, average: null },
      { label: "Over 8 h", days: 1, average: null },
    ]);
    const five = november(Array.from({ length: 5 }, (_, i) => day(nov(i + 1), 8, { sleepMinutes: 300 })));
    expect(five.sleep[0]).toEqual({ label: "Under 6 h", days: 5, average: 4 });
  });

  it("averages screen time over days that have it, and bands it", () => {
    const figures = november([
      day(nov(1), 8, { screenMinutes: 120 }),
      day(nov(2), 8, { screenMinutes: 240 }),
      day(nov(3), 8),
    ]);
    expect(figures.screen.average).toBe(180);
    const edges = november(
      [119, 120, 240, 241].map((minutes, i) => day(nov(i + 1), 8, { screenMinutes: minutes })),
    );
    expect(edges.screen.bands.map((band) => [band.label, band.days])).toEqual([
      ["Under 2 h", 1],
      ["2 to 4 h", 2],
      ["Over 4 h", 1],
    ]);
  });

  it("compares workout days with other days", () => {
    const figures = november(tenDays(), {
      workouts: [1, 2, 3, 4, 5].map((n) => ({ date: nov(n), kind: "Run", minutes: 30 })),
    });
    expect(figures.workoutDays).toEqual([
      { label: "Days with a workout", days: 5, average: 5 },
      { label: "Days without", days: 5, average: 3 },
    ]);
  });

  it("bands energy and work progress", () => {
    const levels = [1, 2, 3, 4, 5, null, 1, 2, 4, 5];
    const figures = november(
      tenDays((n) => ({ energy: levels[n - 1] ?? null, workProgress: levels[n - 1] ?? null })),
    );
    expect(figures.energy.map((band) => [band.label, band.days])).toEqual([
      ["Energy 1 or 2", 4],
      ["Energy 3", 1],
      ["Energy 4 or 5", 4],
    ]);
    expect(figures.work.map((band) => [band.label, band.days])).toEqual([
      ["Progress 1 or 2", 4],
      ["Progress 3", 1],
      ["Progress 4 or 5", 4],
    ]);
  });

  it("compares setback days, leaving unset days out", () => {
    const setbacks = [true, true, true, true, true, false, false, false, false, null];
    const figures = november(tenDays((n) => ({ workSetback: setbacks[n - 1] ?? null })));
    expect(figures.setback).toEqual([
      { label: "Days with a setback", days: 5, average: 5 },
      { label: "Days without a setback", days: 4, average: null },
    ]);
  });
});

describe("monthAverages", () => {
  it("averages each month with logged days, oldest first", () => {
    expect(monthAverages([day("2026-03-02", 10), day("2026-01-05", 8), day("2026-01-09", 6)])).toEqual([
      { slug: "2026-01", average: 3.5, logged: 2 },
      { slug: "2026-03", average: 5, logged: 1 },
    ]);
  });
});
