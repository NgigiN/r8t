import { rateClass, starValue } from "./stars";

/** A rating as a coloured chip. The row it sits in says it in words. */
export function StarChip({ stars }: { stars: number }) {
  return (
    <span
      aria-hidden
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-key type-l type-num ${rateClass(stars)}`}
    >
      {starValue(stars)}
    </span>
  );
}
