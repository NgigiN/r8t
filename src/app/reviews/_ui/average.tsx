import { STAR_CLASSES } from "@/app/_ui/stars";
import { averageBand, formatAverage } from "./format";

/** An average in stars with its colour chip; the chip is decoration, the number carries it. */
export function Average({ stars, large = false }: { stars: number; large?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`${large ? "h-6 w-6 rounded-[6px]" : "h-4 w-4 rounded-[4px]"} ${STAR_CLASSES[averageBand(stars)]}`}
      />
      <span className={large ? "text-[26px] font-[750]" : "font-semibold"}>
        {formatAverage(stars)}
        <span className="sr-only"> stars</span>
      </span>
    </span>
  );
}
