import Link from "next/link";
import { Fragment } from "react";
import { EarlierTile } from "@/app/_ui/earlier-tile";
import { KindIcon } from "@/app/_ui/kind-icon";
import { RatingLine } from "@/app/_ui/rating-line";
import { rateClass, starValue, thingWord } from "@/app/_ui/stars";
import { detailRows } from "@/kinds/details";
import type { Kind } from "@/kinds/types";
import { formatDay } from "@/server/days/dates";
import { glanceAt } from "@/server/days/store";
import { formatCost } from "@/server/things/cost";
import { type SavedThing, thingsOn } from "@/server/things/store";

/** Above this many characters a name takes the smaller heading, to stay on a phone's first screen. */
const LONG_NAME = 40;

/** A saved thing on the day it belongs to, to read: only what was filled in. */
export async function ThingCard({
  thing,
  kind,
  today,
  heading: Heading = "h1",
}: {
  thing: SavedThing;
  kind: Kind;
  today: string;
  /** h2 beside a list that has the page's h1. */
  heading?: "h1" | "h2";
}) {
  const [days, sameDay] = await Promise.all([glanceAt([thing.date]), thingsOn(thing.date)]);
  const best = sameDay
    .filter((other) => other.id !== thing.id)
    .reduce<(typeof sameDay)[number] | null>((a, b) => (a === null || b.stars > a.stars ? b : a), null);

  const rows = detailRows(kind, thing.details);
  if (thing.again !== null) rows.push({ label: "Again?", value: thing.again ? "Yes" : "No" });
  if (thing.cost) rows.push({ label: "Cost", value: formatCost(thing.cost.minor, thing.cost.currency) });
  if (thing.tags.length > 0) rows.push({ label: "Tags", value: thing.tags.join(", ") });
  const onlyStars = thing.why === null && rows.length === 0;
  const edit = `/things/${thing.id}/edit`;

  return (
    <>
      <EarlierTile
        earlier={{ label: formatDay(thing.date, today), date: thing.date, day: days[0] ?? null }}
      />
      <article
        className={`top-tile relative mb-6 grid gap-4 rounded-day px-4 py-6 lg:px-6 ${rateClass(thing.stars)}`}
      >
        <p className="flex items-center gap-2 font-bold">
          <KindIcon kind={kind} />
          {kind.label}
        </p>
        <Heading
          className={`min-w-0 [overflow-wrap:anywhere] ${thing.name.length > LONG_NAME ? "type-xl" : "type-xxl"}`}
        >
          {thing.name}
        </Heading>
        <RatingLine stars={thing.stars} word={thingWord(thing.stars)} />
        {thing.why && (
          <p className="text-[21px] leading-[1.3] font-medium whitespace-pre-line [overflow-wrap:anywhere]">
            {thing.why}
          </p>
        )}
      </article>

      {onlyStars && best && (
        <p className="mb-6 [overflow-wrap:anywhere]">
          The same day as{" "}
          <Link href={`/things/${best.id}`} className="font-bold underline underline-offset-4">
            {best.name}
          </Link>
          , which got {starValue(best.stars)}.
        </p>
      )}

      {rows.length > 0 && (
        <dl className="mb-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {rows.map((row, i) => (
            <Fragment key={i}>
              <dt className="text-soft">{row.label}</dt>
              <dd className="min-w-0 font-semibold whitespace-pre-line [overflow-wrap:anywhere]">
                {row.value}
              </dd>
            </Fragment>
          ))}
        </dl>
      )}

      {thing.why === null && (
        <Link href={`${edit}?add=why`} className="btn btn-quiet w-full">
          Add a line on why
        </Link>
      )}
      <Link href={edit} className={thing.why === null ? "mt-3 link" : "btn btn-quiet w-full"}>
        Edit
      </Link>
    </>
  );
}
