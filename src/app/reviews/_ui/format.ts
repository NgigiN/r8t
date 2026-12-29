import type { Period } from "@/server/reviews/periods";

/** "4.2": one decimal, half up. The nudge absorbs float error, so 87/20 reads 4.4. */
export function formatAverage(stars: number): string {
  return (Math.round(stars * 10 + 1e-9) / 10).toFixed(1);
}

/** "3 h 15 min", "45 min", "2 h". */
export function formatMinutes(minutes: number): string {
  const whole = Math.round(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function formatKg(kg: number): string {
  return `${kg.toFixed(1)} kg`;
}

/** The half stars an average rounds to, for its colour. */
export function averageHalves(stars: number): number {
  return Math.round(stars * 2);
}

/** "December", or "Dec". */
export function formatMonthName(date: string, month: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-GB", { month, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** When a review's days were, inside its headline. */
export function whenOf(period: Period, current: boolean): string {
  switch (period.kind) {
    case "week":
      return current ? "this week" : "that week";
    case "month":
      return `in ${formatMonthName(period.start)}`;
    case "year":
      return `in ${period.slug}`;
  }
}

/** "sleep", "sleep or tags", "sleep, work or tags". */
export function orList(words: string[]): string {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;
}

/**
 * The review in one sentence: how many of its rated days were good. `when` is
 * "in December" or "this week". A count of none stays kind: it says only how
 * many days were rated.
 */
export function headline(good: number, rated: number, when: string): string {
  if (rated === 0) return `No rated days ${when}.`;
  if (good === 0) return `You rated ${rated} ${rated === 1 ? "day" : "days"} ${when}.`;
  if (rated === 1) return `Your one rated day ${when} was good or great.`;
  if (good === rated) return `All ${rated} of your rated days ${when} were good or great.`;
  return `${good} of your ${rated} rated days ${when} ${good === 1 ? "was" : "were"} good or great.`;
}

/** "1 November". */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
