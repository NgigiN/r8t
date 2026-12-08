import { starBand, type StarBand } from "@/app/_ui/stars";

/** What a figure says instead of a number when its minimum is not met. */
export const NOT_ENOUGH = "Not enough entries yet.";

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

/** The colour band of the half star an average rounds to. */
export function averageBand(stars: number): StarBand {
  return starBand(Math.round(stars * 2));
}

/** "1 November". */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
