import { addDays, monthBefore, yearBefore } from "./dates";

/** The day above today: one worth looking back at, a yesterday still to rate, or none yet. */
export type EarlierDay<Day> = { label: string; date: string; day: Day | null } | null;

/** The dates that may take the place above today. */
export function earlierDates(today: string): string[] {
  return [addDays(today, -1), monthBefore(today), yearBefore(today)].filter((date) => date !== null);
}

/**
 * Before today is rated, yesterday. After, the same date a year ago, else a
 * month ago, else yesterday. A yesterday with no rating is offered to rate,
 * unless nothing was ever rated before today.
 */
export function earlierDay<Day extends { date: string }>(
  today: string,
  days: Day[],
  { rated, anyBefore }: { rated: boolean; anyBefore: boolean },
): EarlierDay<Day> {
  const yesterday = { label: "Yesterday", date: addDays(today, -1) };
  const choices = [yesterday];
  if (rated) {
    const [month, year] = [monthBefore(today), yearBefore(today)];
    if (month !== null) choices.unshift({ label: "A month ago today", date: month });
    if (year !== null) choices.unshift({ label: "A year ago today", date: year });
  }
  for (const choice of choices) {
    const day = days.find((candidate) => candidate.date === choice.date);
    if (day) return { ...choice, day };
  }
  return anyBefore ? { ...yesterday, day: null } : null;
}

const ORDINALS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];
/** Above this many, the dates are a list to skip, not a sentence to read. */
const MOST_NAMED = 5;

/** "1st", "22nd", "13th". */
function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

/**
 * "Your fourth 4½ this month. The others were the 6th, 19th and 20th." Null
 * when today's rating is the first of its kind this month. `month` holds the
 * days of this month up to today; `value` is the rating as shown.
 */
export function sameThisMonth(
  today: string,
  month: { date: string; stars: number }[],
  value: (halves: number) => string,
): string | null {
  const stars = month.find((day) => day.date === today)?.stars;
  if (stars === undefined) return null;
  const others = month.filter((day) => day.stars === stars && day.date < today);
  if (others.length === 0) return null;
  const count = others.length + 1;
  const lead = `Your ${ORDINALS[count - 1] ?? ordinal(count)} ${value(stars)} this month.`;
  if (others.length > MOST_NAMED) return lead;
  const names = others.map((day) => ordinal(Number(day.date.slice(8))));
  const last = names.pop();
  return names.length === 0
    ? `${lead} The other was the ${last}.`
    : `${lead} The others were the ${names.join(", ")} and ${last}.`;
}
