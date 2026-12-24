import { Star } from "./star";
import { starLabel } from "./stars";

/** A given rating on its tile: five small stars, and what they mean in words. */
export function RatingLine({ stars, word }: { stars: number; word: string }) {
  return (
    <p className="flex items-center justify-between gap-3">
      <span className="sr-only">{starLabel(stars)},</span>
      <span aria-hidden className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star key={star} star={star} value={stars} className="h-7 w-7" />
        ))}
      </span>
      <span className="text-right text-balance type-l">{word}</span>
    </p>
  );
}
