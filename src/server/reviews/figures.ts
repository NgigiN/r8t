/**
 * A review's figures, computed from one period's rows. Pure, so every rule
 * (minimums, gaps, ties) is a unit test and browser tests can import it.
 * Averages are in stars (halves ÷ 2) and unrounded; the page rounds them.
 */
import { addDays } from "@/server/days/dates";
import { daysSoFar, type Period } from "./periods";

/** Days each side of a comparison needs before it says anything. */
export const MIN_SIDE_DAYS = 5;
/** Logged days a month needs to count as the happiest or hardest. */
export const MIN_MONTH_DAYS = 10;
/** Stars between the two sides of a comparison before the difference is worth saying. */
export const MIN_GAP = 0.5;
/** Half stars from which a day or a thing is good: 4 stars. */
export const GOOD = 8;
const PICKS = 3;
const FINDINGS = 3;
/** Tags compared, the most used first: among many, some differ by chance. */
const TAGS_COMPARED = 5;
const WORKOUT_KINDS = 10;

export type ReviewDay = {
  date: string;
  stars: number;
  energy: number | null;
  sleepMinutes: number | null;
  screenMinutes: number | null;
  weightKg: number | null;
  workProgress: number | null;
  workSetback: boolean | null;
  bestMoment: string | null;
};
export type ReviewRows = {
  days: ReviewDay[];
  workouts: { date: string; kind: string; minutes: number }[];
  tags: { date: string; name: string }[];
};
export type DayPick = { date: string; stars: number; bestMoment: string | null };
export type MonthAverage = { slug: string; average: number; logged: number };
/** Days in a row of 4 stars or more. */
export type Run = { start: string; days: number };
/** One side of a comparison that met both minimums. */
export type Side = { label: string; days: number; average: number };
/** Something that went with better or harder days: a sentence, and the two sides behind it. */
export type Finding = { title: string; sides: [Side, Side] };
export type ReviewFigures = {
  logged: { days: number; of: number };
  average: number | null;
  /** Days of 4 stars or more. */
  good: number;
  /** The widest gaps first. */
  findings: Finding[];
  /** What the owner can log that has too few days on one side to compare. */
  tooFew: string[];
  best: DayPick[];
  worst: DayPick[];
  /** Years only. */
  months: { happiest: MonthAverage; hardest: MonthAverage } | null;
  /** Years only; null when no two good days follow each other. */
  longestRun: Run | null;
  workouts: {
    count: number;
    minutes: number;
    perWeek: number | null;
    byKind: { kind: string; count: number; minutes: number }[];
  };
  /** Oldest first. */
  weight: { date: string; kg: number }[];
  /** Averages over the days that have them; null with none. */
  typical: {
    sleepMinutes: number | null;
    screenMinutes: number | null;
    workProgress: number | null;
  };
  /** Days of each answer, in the words the day form asks. */
  energy: { lively: number; fine: number; tired: number };
  /** Days with a setback at work, of the days that say. */
  setbacks: { days: number; of: number };
};

type Group = { label: string; test: (day: ReviewDay) => boolean };

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
/** The average of the values that are there. */
function mean(values: (number | null)[]): number | null {
  const known = values.filter((value) => value !== null);
  return known.length === 0 ? null : sum(known) / known.length;
}
const averageStars = (days: ReviewDay[]) =>
  days.length === 0 ? null : sum(days.map((d) => d.stars)) / days.length / 2;
const newestFirst = (a: { date: string }, b: { date: string }) =>
  a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
const byName = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase());

/** A test for a value from `min` to `max`, both included; a missing value is on neither side. */
function between(value: (day: ReviewDay) => number | null, min: number, max: number) {
  return (day: ReviewDay) => {
    const v = value(day);
    return v !== null && v >= min && v <= max;
  };
}

/** Each month with logged days, oldest first, with its average. */
export function monthAverages(days: ReviewDay[]): MonthAverage[] {
  const months = new Map<string, ReviewDay[]>();
  for (const day of days) {
    const slug = day.date.slice(0, 7);
    months.set(slug, [...(months.get(slug) ?? []), day]);
  }
  return [...months.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([slug, members]) => ({ slug, average: averageStars(members)!, logged: members.length }));
}

function picks(days: ReviewDay[]): { best: DayPick[]; worst: DayPick[] } {
  const pick = ({ date, stars, bestMoment }: ReviewDay): DayPick => ({ date, stars, bestMoment });
  const best = [...days]
    .sort((a, b) => b.stars - a.stars || newestFirst(a, b))
    .slice(0, Math.min(PICKS, Math.ceil(days.length / 2)));
  const chosen = new Set(best.map((day) => day.date));
  const worst = days
    .filter((day) => !chosen.has(day.date))
    .sort((a, b) => a.stars - b.stars || newestFirst(a, b))
    .slice(0, Math.min(PICKS, Math.floor(days.length / 2)));
  return { best: best.map(pick), worst: worst.map(pick) };
}

function happiestAndHardest(days: ReviewDay[]): ReviewFigures["months"] {
  const months = monthAverages(days).filter((month) => month.logged >= MIN_MONTH_DAYS);
  if (months.length < 2) return null;
  // Oldest first: >= lets a later month win a tie for happiest, < keeps the earlier for hardest.
  let happiest = months[0]!;
  let hardest = months[0]!;
  for (const month of months.slice(1)) {
    if (month.average >= happiest.average) happiest = month;
    if (month.average < hardest.average) hardest = month;
  }
  return { happiest, hardest };
}

/** The longest run of good days, the latest of equals. A day without a rating ends a run. */
function longestRun(days: ReviewDay[]): Run | null {
  let best: Run | null = null;
  let run: Run | null = null;
  const good = days.filter((day) => day.stars >= GOOD).sort((a, b) => -newestFirst(a, b));
  for (const { date } of good) {
    run =
      run !== null && addDays(run.start, run.days) === date
        ? { start: run.start, days: run.days + 1 }
        : { start: date, days: 1 };
    if (run.days >= 2 && (best === null || run.days >= best.days)) best = run;
  }
  return best;
}

function workoutTotals(
  workouts: ReviewRows["workouts"],
  period: Period,
  soFar: number,
): ReviewFigures["workouts"] {
  const kinds = new Map<string, { count: number; minutes: number; spellings: Map<string, number> }>();
  // Oldest first, so a spelling's first use decides a tie.
  for (const workout of [...workouts].sort((a, b) => -newestFirst(a, b))) {
    const key = workout.kind.toLowerCase();
    const kind = kinds.get(key) ?? { count: 0, minutes: 0, spellings: new Map<string, number>() };
    kind.count += 1;
    kind.minutes += workout.minutes;
    kind.spellings.set(workout.kind, (kind.spellings.get(workout.kind) ?? 0) + 1);
    kinds.set(key, kind);
  }
  const byKind = [...kinds.values()]
    .map(({ count, minutes, spellings }) => {
      let name = "";
      let most = 0;
      for (const [spelling, uses] of spellings) {
        if (uses > most) [name, most] = [spelling, uses];
      }
      return { kind: name, count, minutes };
    })
    .sort((a, b) => b.count - a.count || b.minutes - a.minutes || byName(a.kind, b.kind))
    .slice(0, WORKOUT_KINDS);
  const count = workouts.length;
  return {
    count,
    minutes: sum(workouts.map((workout) => workout.minutes)),
    perWeek: period.kind === "week" || soFar < 7 ? null : count / (soFar / 7),
    byKind,
  };
}

type Comparison = {
  topic: string;
  /** What to say went with better days when the first side is higher, and when the second is. */
  better: string;
  worse: string;
  sides: [Group, Group];
};

/**
 * The comparisons that show a clear difference, and the topics with too few
 * days to compare. "Went with", never "because": a gap is not a cause.
 */
function compare(days: ReviewDay[], comparisons: Comparison[]): Pick<ReviewFigures, "findings" | "tooFew"> {
  const enough = new Set<string>();
  const found: (Finding & { gap: number })[] = [];
  for (const { topic, better, worse, sides } of comparisons) {
    const [first, second] = sides.map(({ label, test }) => {
      const members = days.filter(test);
      return { label, days: members.length, average: averageStars(members) ?? 0 };
    }) as [Side, Side];
    if (first.days < MIN_SIDE_DAYS || second.days < MIN_SIDE_DAYS) continue;
    enough.add(topic);
    const gap = first.average - second.average;
    // The nudge absorbs float error in the averages.
    if (Math.abs(gap) < MIN_GAP - 1e-9) continue;
    found.push({ title: gap > 0 ? better : worse, sides: [first, second], gap: Math.abs(gap) });
  }
  const topics = [...new Set(comparisons.map(({ topic }) => topic))];
  return {
    findings: found
      .sort((a, b) => b.gap - a.gap || byName(a.title, b.title))
      .slice(0, FINDINGS)
      .map(({ title, sides }) => ({ title, sides })),
    tooFew: topics.filter((topic) => !enough.has(topic)),
  };
}

function comparisonsFor(tags: ReviewRows["tags"], workoutDates: Set<string>): Comparison[] {
  const datesByTag = new Map<string, Set<string>>();
  for (const { date, name } of tags) datesByTag.set(name, (datesByTag.get(name) ?? new Set()).add(date));
  const mostUsed = [...datesByTag]
    .sort(([a, x], [b, y]) => y.size - x.size || byName(a, b))
    .slice(0, TAGS_COMPARED);
  const sleep = (day: ReviewDay) => day.sleepMinutes;
  const screen = (day: ReviewDay) => day.screenMinutes;
  const energy = (day: ReviewDay) => day.energy;
  const progress = (day: ReviewDay) => day.workProgress;
  return [
    {
      topic: "sleep",
      better: "More sleep went with better days",
      worse: "Less sleep went with better days",
      sides: [
        { label: "7 h or more", test: between(sleep, 420, Infinity) },
        { label: "Under 7 h", test: between(sleep, 0, 419) },
      ],
    },
    {
      topic: "screen time",
      better: "Less screen time went with better days",
      worse: "More screen time went with better days",
      sides: [
        { label: "Under 3 h", test: between(screen, 0, 179) },
        { label: "3 h or more", test: between(screen, 180, Infinity) },
      ],
    },
    {
      topic: "workouts",
      better: "Workouts went with better days",
      worse: "Workouts went with harder days",
      sides: [
        { label: "With a workout", test: (day) => workoutDates.has(day.date) },
        { label: "Without", test: (day) => !workoutDates.has(day.date) },
      ],
    },
    {
      topic: "energy",
      better: "More energy went with better days",
      worse: "More energy went with harder days",
      sides: [
        { label: "Lively", test: between(energy, 4, 5) },
        { label: "Tired or fine", test: between(energy, 1, 3) },
      ],
    },
    {
      topic: "work",
      better: "Progress at work went with better days",
      worse: "Progress at work went with harder days",
      sides: [
        { label: "Progress 4 or 5", test: between(progress, 4, 5) },
        { label: "Progress 1 to 3", test: between(progress, 1, 3) },
      ],
    },
    {
      topic: "work",
      better: "Setbacks at work went with better days",
      worse: "Setbacks at work went with harder days",
      sides: [
        { label: "With a setback", test: (day) => day.workSetback === true },
        { label: "Without", test: (day) => day.workSetback === false },
      ],
    },
    // One stand-in when nothing is tagged, so tags are still named as missing.
    ...(mostUsed.length > 0 ? mostUsed : [["", new Set<string>()] as const]).map(
      ([name, dates]): Comparison => ({
        topic: "tags",
        better: `${name.charAt(0).toUpperCase()}${name.slice(1)} went with better days`,
        worse: `${name.charAt(0).toUpperCase()}${name.slice(1)} went with harder days`,
        sides: [
          { label: `With ${name}`, test: (day) => dates.has(day.date) },
          { label: "Without", test: (day) => !dates.has(day.date) },
        ],
      }),
    ),
  ];
}

export function summariseReview(period: Period, today: string, rows: ReviewRows): ReviewFigures {
  const last = today < period.end ? today : period.end;
  const inWindow = (date: string) => date >= period.start && date <= last;
  const days = rows.days.filter((day) => inWindow(day.date));
  const logged = new Set(days.map((day) => day.date));
  const workouts = rows.workouts.filter((workout) => logged.has(workout.date));
  const tags = rows.tags.filter((tag) => logged.has(tag.date));
  const workoutDates = new Set(workouts.map((workout) => workout.date));
  const soFar = daysSoFar(period, today);

  return {
    logged: { days: days.length, of: soFar },
    average: averageStars(days),
    good: days.filter((day) => day.stars >= GOOD).length,
    ...compare(days, comparisonsFor(tags, workoutDates)),
    ...picks(days),
    months: period.kind === "year" ? happiestAndHardest(days) : null,
    longestRun: period.kind === "year" ? longestRun(days) : null,
    workouts: workoutTotals(workouts, period, soFar),
    weight: days
      .flatMap((day) => (day.weightKg === null ? [] : [{ date: day.date, kg: day.weightKg }]))
      .sort((a, b) => -newestFirst(a, b)),
    typical: {
      sleepMinutes: mean(days.map((day) => day.sleepMinutes)),
      screenMinutes: mean(days.map((day) => day.screenMinutes)),
      workProgress: mean(days.map((day) => day.workProgress)),
    },
    energy: {
      lively: days.filter(between((day) => day.energy, 4, 5)).length,
      fine: days.filter(between((day) => day.energy, 3, 3)).length,
      tired: days.filter(between((day) => day.energy, 1, 2)).length,
    },
    setbacks: {
      days: days.filter((day) => day.workSetback === true).length,
      of: days.filter((day) => day.workSetback !== null).length,
    },
  };
}
