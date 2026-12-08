/**
 * A review's figures, computed from one period's rows. Pure, so every rule
 * (minimums, bands, ties) is a unit test and browser tests can import it.
 * Averages are in stars (halves ÷ 2) and unrounded; the page rounds them.
 */
import { daysSoFar, type Period } from "./periods";

/** Days a band, or each side of a comparison, needs before it shows a number. */
export const MIN_BAND_DAYS = 5;
/** Logged days a month needs to count as the happiest or hardest. */
export const MIN_MONTH_DAYS = 10;
const PICKS = 5;
const TAG_GAPS = 3;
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
/** `average` is null under MIN_BAND_DAYS days. */
export type Band = { label: string; days: number; average: number | null };
export type DayPick = { date: string; stars: number; bestMoment: string | null };
export type MonthAverage = { slug: string; average: number; logged: number };
export type TagGap = { name: string; withTag: number; withoutTag: number };
export type ReviewFigures = {
  logged: { days: number; of: number };
  average: number | null;
  best: DayPick[];
  worst: DayPick[];
  /** Years only. */
  months: { happiest: MonthAverage; hardest: MonthAverage } | null;
  workouts: {
    count: number;
    minutes: number;
    perWeek: number | null;
    byKind: { kind: string; count: number; minutes: number }[];
  };
  /** Oldest first. */
  weight: { date: string; kg: number }[];
  tags: { up: TagGap[]; down: TagGap[] };
  sleep: Band[];
  screen: { average: number | null; bands: Band[] };
  workoutDays: Band[];
  energy: Band[];
  work: Band[];
  setback: Band[];
};

type Group = { label: string; test: (day: ReviewDay) => boolean };

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const averageStars = (days: ReviewDay[]) =>
  days.length === 0 ? null : sum(days.map((d) => d.stars)) / days.length / 2;
const newestFirst = (a: { date: string }, b: { date: string }) =>
  a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
const byName = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase());

function bands(days: ReviewDay[], groups: Group[]): Band[] {
  return groups.map(({ label, test }) => {
    const members = days.filter(test);
    return {
      label,
      days: members.length,
      average: members.length < MIN_BAND_DAYS ? null : averageStars(members),
    };
  });
}

/** A test for a value from `min` to `max`, both included; a missing value is in no band. */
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

function tagGaps(days: ReviewDay[], tags: ReviewRows["tags"]): ReviewFigures["tags"] {
  const datesByTag = new Map<string, Set<string>>();
  for (const { date, name } of tags) datesByTag.set(name, (datesByTag.get(name) ?? new Set()).add(date));
  const gaps: (TagGap & { gap: number })[] = [];
  for (const [name, dates] of datesByTag) {
    const withTag = days.filter((day) => dates.has(day.date));
    const withoutTag = days.filter((day) => !dates.has(day.date));
    if (withTag.length < MIN_BAND_DAYS || withoutTag.length < MIN_BAND_DAYS) continue;
    const gap = { name, withTag: averageStars(withTag)!, withoutTag: averageStars(withoutTag)! };
    gaps.push({ ...gap, gap: gap.withTag - gap.withoutTag });
  }
  const strip = ({ name, withTag, withoutTag }: TagGap): TagGap => ({ name, withTag, withoutTag });
  return {
    up: gaps
      .filter((g) => g.gap > 0)
      .sort((a, b) => b.gap - a.gap || byName(a.name, b.name))
      .slice(0, TAG_GAPS)
      .map(strip),
    down: gaps
      .filter((g) => g.gap < 0)
      .sort((a, b) => a.gap - b.gap || byName(a.name, b.name))
      .slice(0, TAG_GAPS)
      .map(strip),
  };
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

  const screened = days.flatMap((day) => (day.screenMinutes === null ? [] : [day.screenMinutes]));
  const sleep = (day: ReviewDay) => day.sleepMinutes;
  const screen = (day: ReviewDay) => day.screenMinutes;
  const energy = (day: ReviewDay) => day.energy;
  const progress = (day: ReviewDay) => day.workProgress;

  return {
    logged: { days: days.length, of: soFar },
    average: averageStars(days),
    ...picks(days),
    months: period.kind === "year" ? happiestAndHardest(days) : null,
    workouts: workoutTotals(workouts, period, soFar),
    weight: days
      .flatMap((day) => (day.weightKg === null ? [] : [{ date: day.date, kg: day.weightKg }]))
      .sort((a, b) => -newestFirst(a, b)),
    tags: tagGaps(days, tags),
    sleep: bands(days, [
      { label: "Under 6 h", test: between(sleep, 0, 359) },
      { label: "6 to 8 h", test: between(sleep, 360, 480) },
      { label: "Over 8 h", test: between(sleep, 481, Infinity) },
    ]),
    screen: {
      average: screened.length === 0 ? null : sum(screened) / screened.length,
      bands: bands(days, [
        { label: "Under 2 h", test: between(screen, 0, 119) },
        { label: "2 to 4 h", test: between(screen, 120, 240) },
        { label: "Over 4 h", test: between(screen, 241, Infinity) },
      ]),
    },
    workoutDays: bands(days, [
      { label: "Days with a workout", test: (day) => workoutDates.has(day.date) },
      { label: "Days without", test: (day) => !workoutDates.has(day.date) },
    ]),
    energy: bands(days, [
      { label: "Energy 1 or 2", test: between(energy, 1, 2) },
      { label: "Energy 3", test: between(energy, 3, 3) },
      { label: "Energy 4 or 5", test: between(energy, 4, 5) },
    ]),
    work: bands(days, [
      { label: "Progress 1 or 2", test: between(progress, 1, 2) },
      { label: "Progress 3", test: between(progress, 3, 3) },
      { label: "Progress 4 or 5", test: between(progress, 4, 5) },
    ]),
    setback: bands(days, [
      { label: "Days with a setback", test: (day) => day.workSetback === true },
      { label: "Days without a setback", test: (day) => day.workSetback === false },
    ]),
  };
}
