/** Ratings are half stars, 1 to 10. */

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

/** What each whole star means for a day. */
export const WORDS = ["hard", "low", "okay", "good", "great"];

/** A day in words: "A good day" for 4, "Between good and great" for 4½. */
export function starWord(halves: number): string {
  if (halves < 2) return "Harder than hard";
  const word = WORDS[Math.floor(halves / 2) - 1]!;
  if (halves % 2 === 1) return `Between ${word} and ${WORDS[Math.floor(halves / 2)]}`;
  return `${word === "okay" ? "An" : "A"} ${word} day`;
}

/** The rating's colour and the text colour that reads on it. Half a star looks like one. */
export function rateClass(halves: number): string {
  return `tile rate-${Math.min(10, Math.max(2, halves))}`;
}
