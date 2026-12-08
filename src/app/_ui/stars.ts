/** Ratings are half stars, 1 to 10. Each band of a whole star has a Day colour. */
export type StarBand = 1 | 2 | 3 | 4 | 5;

export function starBand(halves: number): StarBand {
  return Math.min(5, Math.max(1, Math.ceil(halves / 2))) as StarBand;
}

/** "4½", "½", "5". */
export function starValue(halves: number): string {
  const whole = Math.floor(halves / 2);
  const half = halves % 2 === 1 ? "½" : "";
  return whole === 0 ? half : `${whole}${half}`;
}

/** "½ star", "1 star", "4½ stars". */
export function starLabel(halves: number): string {
  return `${starValue(halves)} ${halves <= 2 ? "star" : "stars"}`;
}

const WORDS = ["A hard day", "A rough day", "An okay day", "A good day", "A great day"];

export function starWord(halves: number): string {
  return WORDS[starBand(halves) - 1]!;
}

/** Static class names, so Tailwind finds them. Text on each colour meets WCAG AA. */
export const STAR_CLASSES: Record<StarBand, string> = {
  1: "bg-star-1 text-on-star-1",
  2: "bg-star-2 text-on-star-2",
  3: "bg-star-3 text-on-star-3",
  4: "bg-star-4 text-on-star-4",
  5: "bg-star-5 text-on-star-5",
};
