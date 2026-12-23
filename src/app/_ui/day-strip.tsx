import { STAR_CLASSES, starBand } from "./stars";
import type { RecentSummary } from "@/server/days/recent";

/** The last 30 days as coloured squares, oldest first: a picture, too small to be 30 buttons. */
export function DayStrip({ cells }: { cells: RecentSummary["cells"] }) {
  return (
    <div aria-hidden className="grid grid-cols-15 gap-1">
      {cells.map((cell) => (
        <span
          key={cell.date}
          className={`aspect-square rounded-[5px] ${
            cell.stars === null ? "bg-line" : STAR_CLASSES[starBand(cell.stars)]
          }`}
        />
      ))}
    </div>
  );
}
