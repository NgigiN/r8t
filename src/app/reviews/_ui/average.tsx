import { rateClass } from "@/app/_ui/stars";
import { averageHalves, formatAverage } from "./format";

/** An average in stars with its colour chip; the chip is decoration, the number carries it. */
export function Average({ stars, large = false }: { stars: number; large?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`${large ? "h-6 w-6 rounded-tick" : "h-4 w-4 rounded-tick"} ${rateClass(averageHalves(stars))}`}
      />
      <span className={large ? "type-xl" : "font-semibold"}>
        {formatAverage(stars)}
        <span className="sr-only"> stars</span>
      </span>
    </span>
  );
}
