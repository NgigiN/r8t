import { addDays } from "./dates";

export type RecentSummary = {
  cells: { date: string; stars: number | null }[];
  /** The mean in stars (not halves), or null when nothing is logged. */
  average: number | null;
  logged: number;
};

/** The last `days` days, ending today, for the home strip. */
export function summariseRecent(
  today: string,
  rows: { date: string; stars: number }[],
  days = 30,
): RecentSummary {
  const stars = new Map(rows.map((row) => [row.date, row.stars]));
  const cells = Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1));
    return { date, stars: stars.get(date) ?? null };
  });
  const logged = cells.filter((cell) => cell.stars !== null);
  const total = logged.reduce((sum, cell) => sum + cell.stars!, 0);
  return {
    cells,
    average: logged.length === 0 ? null : total / logged.length / 2,
    logged: logged.length,
  };
}
