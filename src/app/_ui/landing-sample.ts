/** Invented entries for the public page. Nothing here comes from anyone's diary. */

export const SUBJECTS = ["day", "movie", "food", "hotel", "experience"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SAMPLES: Record<Exclude<Subject, "day">, { question: string; name: string }> = {
  movie: { question: "How was the movie?", name: "Paper Lanterns" },
  food: { question: "How was the meal?", name: "Mango Yard" },
  hotel: { question: "How was the hotel?", name: "Acacia House" },
  experience: { question: "How was the class?", name: "Pottery class" },
};

/** Things come first on the wall and days last, so days never crowd out the rest. */
export const SHELVES = [
  { subject: "food", rated: 64 },
  { subject: "movie", rated: 41 },
  { subject: "experience", rated: 22 },
  { subject: "hotel", rated: 9 },
] as const;

/** More than a wide screen has room for. */
const MOST_SHOWN = 20;

/** Whole numbers only, so the server and the browser draw the same wall. */
function invented(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647);
}

/** Half stars, mostly okay to good. */
const rating = (next: () => number, low: number) =>
  Math.min(10, low + (next() % 3) + (next() % 3) + (next() % 3));

function shelf(rated: number, seed: number): number[] {
  const next = invented(seed);
  return Array.from({ length: Math.min(rated, MOST_SHOWN) }, () => rating(next, 4));
}

export const SHELF_RATINGS = Object.fromEntries(
  SHELVES.map(({ subject, rated }, i) => [subject, shelf(rated, 4801 + i)]),
) as Record<(typeof SHELVES)[number]["subject"], number[]>;

/** Twelve months of days, null for a day left unrated. The visitor's day comes after the last. */
export const MONTHS: (number | null)[][] = (() => {
  const next = invented(2027);
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 23].map((days) =>
    Array.from({ length: days }, () => (next() % 16 === 0 ? null : rating(next, 4))),
  );
})();

export const DAYS_RATED = MONTHS.flat().filter((stars) => stars !== null).length;

/** Empty places after the visitor's day, so the last month is as wide as the others. */
export const LAST_MONTH_REST = 31 - (MONTHS.at(-1)?.length ?? 0) - 1;
