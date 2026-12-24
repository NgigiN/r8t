import Link from "next/link";
import type { EarlierDay } from "@/server/days/today";
import { Sign } from "./sign";
import { rateClass, starLabel, starValue, starWord } from "./stars";

const TILE = "flex items-start gap-3 rounded-day px-4 pt-3";
// Tucked under the tile below, which covers its last 20 px.
const RATED = "mx-3 -mb-5 pb-10 lg:mx-6.5";
// Only an outline, which looks broken when it is covered: it stands whole above the tile.
const EMPTY = "mb-3 border-2 border-edge pb-3";

/** The smaller tile above today, or above a thing: a day to open, or to rate. */
export function EarlierTile({
  earlier,
}: {
  earlier: EarlierDay<{ date: string; stars: number; bestMoment: string | null }>;
}) {
  if (earlier === null) return <p className={`${TILE} ${EMPTY}`}>Tomorrow, today moves up here.</p>;
  const { label, date, day } = earlier;
  return (
    <Link
      href={`/days/${date}`}
      className={`${TILE} ${day ? `${RATED} ${rateClass(day.stars)}` : EMPTY} active:opacity-80`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-s font-bold">{label}</span>
        <span className="line-clamp-2 leading-snug [overflow-wrap:anywhere]">
          {day ? (day.bestMoment?.split("\n")[0] ?? starWord(day.stars)) : "Not rated yet"}
        </span>
      </span>
      {day && (
        <>
          <span aria-hidden className="type-xl">
            {starValue(day.stars)}
          </span>
          <span className="sr-only">{starLabel(day.stars)}</span>
        </>
      )}
      <Sign name="open" className="mt-1 h-5 w-5" />
    </Link>
  );
}
