import { STAR_CLASSES, starBand, starValue } from "./stars";

/** A rating as a coloured chip. The row it sits in says it in words. */
export function StarChip({ stars }: { stars: number }) {
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-card font-bold ${STAR_CLASSES[starBand(stars)]}`}
    >
      {starValue(stars)}
    </span>
  );
}
