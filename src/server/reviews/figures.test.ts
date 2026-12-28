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
    expect(figures.findings).toEqual([]);
    expect(figures.good).toBe(0);
    expect(figures.typical).toEqual({
      sleepMinutes: null,
      screenMinutes: null,
      workProgress: null,
    });
    expect(figures.energy).toEqual({ lively: 0, fine: 0, tired: 0 });
  });

  it("never lists a day as both best and worst", () => {
    const week = november(Array.from({ length: 7 }, (_, i) => day(nov(i + 1), 8)));
    expect(week.best.map((pick) => pick.date)).toEqual([nov(7), nov(6), nov(5)]);
    expect(week.worst.map((pick) => pick.date)).toEqual([nov(4), nov(3), nov(2)]);

    const stars = [10, 9, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2];
    const month = november(stars.map((value, i) => day(nov(i + 1), value, { bestMoment: `m${i + 1}` })));
    expect(month.best.map((pick) => pick.date)).toEqual([nov(1), nov(2), nov(4)]);
    expect(month.worst.map((pick) => pick.date)).toEqual([nov(12), nov(11), nov(10)]);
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

  it("finds the year's longest run of good days", () => {
    const run = (days: ReviewDay[]) => summariseReview(period("2026"), TODAY, rows(days)).longestRun;
    const good = (...dates: string[]) => dates.map((date) => day(date, 8));

    expect(
      run([...good("2026-01-30", "2026-01-31", "2026-02-01"), ...good("2026-03-01", "2026-03-02")]),
    ).toEqual({ start: "2026-01-30", days: 3 });
    // A day under 4 stars and a day without a rating both end a run.
    expect(run([...good(nov(1), nov(2)), day(nov(3), 7), ...good(nov(4), nov(6))])).toEqual({
      start: nov(1),
      days: 2,
    });
    expect(run(good(nov(1), nov(2), nov(8), nov(9)))).toEqual({ start: nov(8), days: 2 });
    expect(run(good(nov(1), nov(3)))).toBeNull();
    expect(november(good(nov(1), nov(2))).longestRun).toBeNull();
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

  it("averages sleep, screen time, energy and work over the days that have them", () => {
    const figures = november([
      day(nov(1), 8, {
        sleepMinutes: 420,
        screenMinutes: 120,
        energy: 4,
        workProgress: 5,
        workSetback: true,
      }),
      day(nov(2), 8, { sleepMinutes: 480, screenMinutes: 240, energy: 3, workSetback: false }),
      day(nov(3), 8),
    ]);
    expect(figures.typical).toEqual({
      sleepMinutes: 450,
      screenMinutes: 180,
      workProgress: 5,
    });
    expect(figures.setbacks).toEqual({ days: 1, of: 2 });
    expect(figures.energy).toEqual({ lively: 1, fine: 1, tired: 0 });
  });
});

describe("findings", () => {
  const sleepy = (n: number) => ({ sleepMinutes: n <= 5 ? 420 : 419 });

  it("says what went with better days, with both sides", () => {
    const { findings } = november(tenDays(sleepy));
    expect(findings).toEqual([
      {
        title: "More sleep went with better days",
        sides: [
          { label: "7 h or more", days: 5, average: 5 },
          { label: "Under 7 h", days: 5, average: 3 },
        ],
      },
    ]);
  });

  it("turns the sentence round when the other side is higher", () => {
    const findings = november(
      tenDays((n) => ({ sleepMinutes: n <= 5 ? 300 : 480, workSetback: n > 5 })),
    ).findings.map((finding) => finding.title);
    expect(findings).toEqual(["Less sleep went with better days", "Setbacks at work went with harder days"]);
  });

  it("needs half a star between the sides", () => {
    const at = (high: number[]) =>
      november(high.map((stars, i) => day(nov(i + 1), stars, sleepy(i + 1)))).findings.length;
    expect(at([7, 7, 7, 7, 7, 6, 6, 6, 6, 6])).toBe(1);
    expect(at([7, 7, 7, 7, 6, 6, 6, 6, 6, 6])).toBe(0);
  });

  it("needs 5 days on each side, and names what falls short", () => {
    const figures = november(tenDays((n) => ({ sleepMinutes: n <= 6 ? 480 : 300 })));
    expect(figures.findings).toEqual([]);
    expect(figures.tooFew).toEqual(["sleep", "screen time", "workouts", "energy", "work", "tags"]);
    expect(november(tenDays(sleepy)).tooFew).not.toContain("sleep");
  });

  it("compares tags, keeps the three widest gaps, and starts with a capital", () => {
    const on = (name: string, days: number[]) => days.map((n) => ({ date: nov(n), name }));
    const figures = november(tenDays(sleepy), {
      tags: [...on("friends", [1, 2, 3, 4, 6]), ...on("tea", [1, 2, 3, 4])],
      workouts: [1, 2, 3, 4, 5].map((n) => ({ date: nov(n), kind: "Run", minutes: 30 })),
    });
    expect(figures.findings.map((finding) => finding.title)).toEqual([
      "More sleep went with better days",
      "Workouts went with better days",
      "Friends went with better days",
    ]);
    expect(figures.findings[2]!.sides[0]).toEqual({ label: "With friends", days: 5, average: 4.6 });
    expect(figures.tooFew).toEqual(["screen time", "energy", "work"]);
  });

  it("says energy in the words the form asks", () => {
    const { findings } = november(tenDays((n) => ({ energy: n <= 5 ? 4 : n <= 7 ? 3 : 2 })));
    expect(findings[0]!.sides.map((side) => [side.label, side.days])).toEqual([
      ["Lively", 5],
      ["Tired or fine", 5],
    ]);
  });

  it("compares only the five most used tags", () => {
    const often = ["a", "b", "c", "d", "e"].flatMap((name) =>
      [1, 2, 3, 6, 7, 8].map((n) => ({ date: nov(n), name })),
    );
    const rare = [1, 2, 3, 4, 5].map((n) => ({ date: nov(n), name: "rare" }));
    const days = Array.from({ length: 12 }, (_, i) => day(nov(i + 1), i < 5 ? 10 : 6));
    expect(november(days, { tags: [...often, ...rare] }).findings.map(({ title }) => title)).not.toContain(
      "Rare went with better days",
    );
    expect(november(days, { tags: rare }).findings[0]!.title).toBe("Rare went with better days");
  });

  it("counts days of 4 stars or more as good", () => {
    expect(november([day(nov(1), 7), day(nov(2), 8), day(nov(3), 10)]).good).toBe(2);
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
