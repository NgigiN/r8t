import Link from "next/link";
import { DayRow } from "@/app/_ui/day-row";
import { ThingRow } from "@/app/things/_ui/thing-row";
import { getKind } from "@/kinds";
import { formatDay } from "@/server/days/dates";
import type { DayPick, MonthAverage, ReviewFigures } from "@/server/reviews/figures";
import type { Period } from "@/server/reviews/periods";
import type { Favourites, GoodThing } from "@/server/reviews/store";
import { Average } from "./average";
import { BandList } from "./band-list";
import { formatAverage, formatDate, formatKg, formatMinutes, NOT_ENOUGH } from "./format";
import { WeightLine } from "./weight-line";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="mb-3 text-[22px] font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-5">
      <h3 id={id} className="mb-2 text-[17px] font-bold">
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
  if (days.length === 0) return <p>{NOT_ENOUGH}</p>;
  return (
    <ul className="divide-y divide-line">
      {days.map((day) => (
        <li key={day.date}>
          <DayRow
            href={`/days/${day.date}`}
            stars={day.stars}
            title={formatDay(day.date, today)}
            detail={day.bestMoment}
          />
          {goodThings[day.date] && (
            <ul aria-label="Good things" className="grid gap-1 pb-3 pl-13">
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

function MonthLink({ label, month }: { label: string; month: MonthAverage }) {
  const name = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(`${month.slug}-01T00:00:00Z`),
  );
  return (
    <Link
      href={`/reviews/${month.slug}`}
      className="flex items-center justify-between gap-3 rounded-card bg-surface px-4 py-3"
    >
      <span>
        <span className="block text-[13px] text-soft">{label}</span>
        <span className="font-semibold">{name}</span>
      </span>
      <span className="text-right">
        <Average stars={month.average} />
        <span className="block text-[13px] text-soft">over {month.logged} days</span>
      </span>
    </Link>
  );
}

/** Every figure of a review after the headline pair, in the spec's order. */
export function Figures({
  period,
  today,
  figures,
  favourites,
  goodThings,
}: {
  period: Period;
  today: string;
  figures: ReviewFigures;
  favourites: Favourites;
  goodThings: Record<string, GoodThing[]>;
}) {
  const { workouts, weight, tags, screen } = figures;
  return (
    <>
      <Section id="best-days" title="Best days">
        <Days days={figures.best} today={today} goodThings={goodThings} />
      </Section>
      <Section id="worst-days" title="Worst days">
        <Days days={figures.worst} today={today} />
      </Section>

      {period.kind === "year" && (
        <Section id="months" title="Months">
          {figures.months === null ? (
            <p>{NOT_ENOUGH}</p>
          ) : (
            <div className="grid gap-2.5">
              <MonthLink label="Happiest month" month={figures.months.happiest} />
              <MonthLink label="Hardest month" month={figures.months.hardest} />
            </div>
          )}
        </Section>
      )}

      <Section id="workouts" title="Workouts">
        {workouts.count === 0 ? (
          <p>No workouts logged.</p>
        ) : (
          <>
            <p>
              {plural(workouts.count, "workout", "workouts")}
              {workouts.perWeek !== null && `, ${formatAverage(workouts.perWeek)} a week`},{" "}
              {formatMinutes(workouts.minutes)} in all
            </p>
            <ul className="mt-2 grid gap-1">
              {workouts.byKind.map((kind) => (
                <li key={kind.kind} className="[overflow-wrap:anywhere]">
                  {kind.kind}: {kind.count}, {formatMinutes(kind.minutes)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section id="weight" title="Weight">
        {weight.length === 0 ? (
          <p>{NOT_ENOUGH}</p>
        ) : weight.length === 1 ? (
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
      </Section>

      <Section id="patterns" title="Patterns">
        <p className="text-soft">What went with your better and harder days.</p>
        <Part id="pattern-tags" title="Tags">
          {tags.up.length === 0 && tags.down.length === 0 ? (
            <p>{NOT_ENOUGH}</p>
          ) : (
            (
              [
                ["Went with better days", tags.up],
                ["Went with harder days", tags.down],
              ] as const
            ).map(
              ([heading, gaps]) =>
                gaps.length > 0 && (
                  <div key={heading} className="mb-3">
                    <p className="mb-1 font-semibold">{heading}</p>
                    <ul className="grid gap-1">
                      {gaps.map((gap) => (
                        <li key={gap.name} className="[overflow-wrap:anywhere]">
                          {gap.name}: {formatAverage(gap.withTag)}
                          <span className="sr-only"> stars</span> with it, {formatAverage(gap.withoutTag)}
                          <span className="sr-only"> stars</span> without
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )
          )}
        </Part>
        <Part id="pattern-sleep" title="Sleep">
          <BandList bands={figures.sleep} />
        </Part>
        <Part id="pattern-screen" title="Screen time">
          <p className="mb-2">
            {screen.average === null ? NOT_ENOUGH : `${formatMinutes(screen.average)} a day on average`}
          </p>
          <BandList bands={screen.bands} />
        </Part>
        <Part id="pattern-workouts" title="Workouts">
          <BandList bands={figures.workoutDays} />
        </Part>
        <Part id="pattern-energy" title="Energy">
          <BandList bands={figures.energy} />
        </Part>
        <Part id="pattern-work" title="Work">
          <div className="grid gap-2">
            <BandList bands={figures.work} />
            <BandList bands={figures.setback} />
          </div>
        </Part>
      </Section>

      <Section id="favourites" title="Favourites">
        {favourites.length === 0 ? (
          <p>{NOT_ENOUGH}</p>
        ) : (
          favourites.map(({ kind: key, things, more }) => {
            const kind = getKind(key)!;
            return (
              <Part key={key} id={`favourites-${key}`} title={kind.label}>
                <ul className="divide-y divide-line">
                  {things.map((thing) => (
                    <li key={thing.id}>
                      <ThingRow thing={thing} kind={kind} />
                    </li>
                  ))}
                </ul>
                {more > 0 && <p className="mt-2 text-soft">and {more} more</p>}
              </Part>
            );
          })
        )}
      </Section>
    </>
  );
}
