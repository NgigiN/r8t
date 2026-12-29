import Link from "next/link";
import { ENTRY_ROW, EntryRow } from "@/app/_ui/entry-row";
import { KindIcon } from "@/app/_ui/kind-icon";
import { Sign } from "@/app/_ui/sign";
import { starWord, thingWord } from "@/app/_ui/stars";
import { getKind } from "@/kinds";
import { formatDay, formatShortDay } from "@/server/days/dates";
import type { DayPick, MonthAverage, ReviewFigures } from "@/server/reviews/figures";
import type { Period } from "@/server/reviews/periods";
import type { Favourites as FavouriteList, GoodThing } from "@/server/reviews/store";
import { Average } from "./average";
import { formatAverage, formatDate, formatKg, formatMinutes, formatMonthName } from "./format";
import { WeightLine } from "./weight-line";

function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="mb-1 font-bold">
        {title}
      </h3>
      {children}
    </section>
  );
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function Days({
  days,
  today,
  goodThings = {},
}: {
  days: DayPick[];
  today: string;
  goodThings?: Record<string, GoodThing[]>;
}) {
  return (
    <ul className="divide-y-2 divide-line">
      {days.map((day) => (
        <li key={day.date}>
          <Link href={`/days/${day.date}`} className={ENTRY_ROW}>
            <EntryRow
              stars={day.stars}
              title={formatDay(day.date, today)}
              line={day.bestMoment?.split("\n")[0] || starWord(day.stars)}
            />
          </Link>
          {goodThings[day.date] && (
            <ul aria-label="Good things" className="grid gap-1 pb-3 pl-14">
              {goodThings[day.date]!.map((thing) => (
                <li key={thing.position} className="[overflow-wrap:anywhere]">
                  <span className="font-semibold">{thing.what}</span>
                  {thing.why && <span className="block text-soft">{thing.why}</span>}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function MonthLink({ month }: { month: MonthAverage }) {
  return (
    <Link
      href={`/reviews/${month.slug}`}
      className="flex items-center justify-between gap-3 py-3 active:opacity-60"
    >
      <span className="font-semibold">{formatMonthName(`${month.slug}-01`)}</span>
      <span className="text-right">
        <Average stars={month.average} />
        <span className="block text-s text-soft">over {month.logged} days</span>
      </span>
    </Link>
  );
}

/** A year's best month and longest run of good days, once there is something to say. */
export function YearHighlights({ figures }: { figures: ReviewFigures }) {
  const { months, longestRun } = figures;
  if (months === null && longestRun === null) return null;
  return (
    <div className="grid gap-1 text-soft">
      {months !== null && (
        <p>
          {formatMonthName(`${months.happiest.slug}-01`)} was your best month:{" "}
          <b className="text-ink">{formatAverage(months.happiest.average)}</b> on average, over{" "}
          {months.happiest.logged} days.
        </p>
      )}
      {longestRun !== null && (
        <p>
          Your longest good run was <b className="text-ink">{longestRun.days} days</b>, from{" "}
          {formatDate(longestRun.start)}.
        </p>
      )}
    </div>
  );
}

/** The best-rated things of the period, whatever their kind. */
export function Favourites({ favourites, today }: { favourites: FavouriteList; today: string }) {
  if (favourites.things.length === 0) return null;
  return (
    <section aria-labelledby="favourites">
      <h2 id="favourites" className="mb-1 type-l">
        Favourites
      </h2>
      <ul className="divide-y-2 divide-line">
        {favourites.things.map((thing) => (
          <li key={thing.id}>
            <Link href={`/things/${thing.id}`} className={ENTRY_ROW}>
              <EntryRow
                stars={thing.stars}
                icon={<KindIcon kind={getKind(thing.kind)!} />}
                title={thing.name}
                date={formatShortDay(thing.date, today)}
                line={thing.line ?? thingWord(thing.stars)}
              />
            </Link>
          </li>
        ))}
      </ul>
      {favourites.more > 0 && <p className="mt-2 text-soft">and {favourites.more} more</p>}
    </section>
  );
}

/** "12 lively, 6 fine", or null when no day says. */
function energyWords(energy: ReviewFigures["energy"]): string | null {
  const said = (["lively", "fine", "tired"] as const).filter((word) => energy[word] > 0);
  return said.length === 0 ? null : said.map((word) => `${energy[word]} ${word}`).join(", ");
}

/** A figure for each thing the owner logged on at least one day; nothing for the rest. */
function averagesOf({
  average,
  logged,
  typical,
  energy,
  setbacks,
}: ReviewFigures): [string, React.ReactNode][] {
  const rows: [string, React.ReactNode][] = [
    ["Days rated", `${logged.days} of ${logged.of}`],
    ["Average day", average === null ? null : <Average stars={average} />],
    ["Sleep", typical.sleepMinutes === null ? null : `${formatMinutes(typical.sleepMinutes)} a night`],
    ["Screen time", typical.screenMinutes === null ? null : `${formatMinutes(typical.screenMinutes)} a day`],
    ["Energy", energyWords(energy)],
    [
      "Progress at work",
      typical.workProgress === null ? null : `${formatAverage(typical.workProgress)} of 5`,
    ],
    [
      "Setbacks at work",
      setbacks.of === 0 ? null : `${setbacks.days} of ${plural(setbacks.of, "day", "days")}`,
    ],
  ];
  return rows.filter(([, value]) => value !== null);
}

/** Every other figure of a review, folded away. What has no entries is left out. */
export function MoreNumbers({
  period,
  today,
  figures,
  goodThings,
}: {
  period: Period;
  today: string;
  figures: ReviewFigures;
  goodThings: Record<string, GoodThing[]>;
}) {
  if (figures.logged.days === 0) return null;
  const { best, worst, months, workouts, weight } = figures;
  return (
    <details className="group border-y-2 border-line">
      <summary className="flex min-h-13 cursor-pointer items-center justify-between font-bold">
        More numbers
        <Sign name="fold" className="h-5 w-5 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="mt-2 mb-5 grid grid-cols-[minmax(0,1fr)] gap-6">
        <dl className="grid gap-2">
          {averagesOf(figures).map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3">
              <dt>{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <Part id="best-days" title="Best days">
          <Days days={best} today={today} goodThings={goodThings} />
        </Part>
        {worst.length > 0 && (
          <Part id="worst-days" title="Worst days">
            <Days days={worst} today={today} />
          </Part>
        )}
        {months !== null && (
          <Part id="hardest-month" title="Hardest month">
            <MonthLink month={months.hardest} />
          </Part>
        )}
        {workouts.count > 0 && (
          <Part id="workouts" title="Workouts">
            <p>
              {plural(workouts.count, "workout", "workouts")}
              {workouts.perWeek !== null && `, ${formatAverage(workouts.perWeek)} a week`},{" "}
              {formatMinutes(workouts.minutes)} in all
            </p>
            <ul className="mt-1 grid gap-1">
              {workouts.byKind.map((kind) => (
                <li key={kind.kind} className="[overflow-wrap:anywhere]">
                  {kind.kind}: {kind.count}, {formatMinutes(kind.minutes)}
                </li>
              ))}
            </ul>
          </Part>
        )}
        {weight.length > 0 && (
          <Part id="weight" title="Weight">
            {weight.length === 1 ? (
              <p>
                {formatKg(weight[0]!.kg)} on {formatDate(weight[0]!.date)}
              </p>
            ) : (
              <>
                <p>
                  From {formatKg(weight[0]!.kg)} to {formatKg(weight.at(-1)!.kg)}
                </p>
                <WeightLine period={period} points={weight} />
              </>
            )}
          </Part>
        )}
      </div>
    </details>
  );
}
