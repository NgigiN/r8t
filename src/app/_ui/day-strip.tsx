import Link from "next/link";
import { STAR_CLASSES, starBand, starLabel } from "@/app/days/_ui/stars";
import { formatDay } from "@/server/days/dates";
import type { RecentSummary } from "@/server/days/recent";

/** The last 30 days as coloured squares, oldest first. Each opens its day. */
export function DayStrip({ cells, today }: { cells: RecentSummary["cells"]; today: string }) {
  return (
    <ol aria-label="The last 30 days" className="mb-2 grid grid-cols-15 gap-1">
      {cells.map((cell) => (
        <li key={cell.date}>
          <Link
            href={`/days/${cell.date}`}
            aria-label={`${formatDay(cell.date, today)}: ${cell.stars === null ? "not rated" : starLabel(cell.stars)}`}
            className={`block aspect-square rounded-[5px] ${
              cell.stars === null ? "bg-line" : STAR_CLASSES[starBand(cell.stars)]
            }`}
          />
        </li>
      ))}
    </ol>
  );
}
