import Link from "next/link";
import { RatingLine } from "@/app/_ui/rating-line";
import { rateClass, starWord } from "@/app/_ui/stars";
import { ThingRow } from "@/app/things/_ui/thing-row";
import { getKind } from "@/kinds";
import { formatDay } from "@/server/days/dates";
import type { DaySummary } from "@/server/days/store";
import { thingsOn } from "@/server/things/store";

/** A rated day beside the library's list: its stars, what was worth remembering, and what was rated on it. */
export async function DayCard({ day, today }: { day: DaySummary; today: string }) {
  const things = await thingsOn(day.date);
  return (
    <>
      <article className={`mb-6 grid gap-4 rounded-day px-6 py-6 ${rateClass(day.stars)}`}>
        <h2 className="type-xl">{formatDay(day.date, today)}</h2>
        <RatingLine stars={day.stars} word={starWord(day.stars)} />
        {day.bestMoment && (
          <p className="text-[21px] leading-[1.3] font-medium whitespace-pre-line [overflow-wrap:anywhere]">
            {day.bestMoment}
          </p>
        )}
      </article>
      {things.length > 0 && (
        <ul className="mb-6 divide-y-2 divide-line">
          {things.map((thing) => (
            <li key={thing.id}>
              <ThingRow thing={thing} kind={getKind(thing.kind)!} />
            </li>
          ))}
        </ul>
      )}
      <Link href={`/days/${day.date}`} className="btn btn-quiet w-full">
        Open this day
      </Link>
    </>
  );
}
