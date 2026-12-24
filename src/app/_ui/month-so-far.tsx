import Link from "next/link";
import { addDays, formatDay } from "@/server/days/dates";
import { LandingDay } from "./landing-day";
import { rateClass, starLabel, starValue } from "./stars";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** This month as a Monday-first calendar: every day up to today opens its day. */
export function MonthSoFar({ today, days }: { today: string; days: { date: string; stars: number }[] }) {
  const stars = new Map(days.map((day) => [day.date, day.stars]));
  const first = `${today.slice(0, 7)}-01`;
  const dates: string[] = [];
  for (let date = first; date.startsWith(today.slice(0, 7)); date = addDays(date, 1)) dates.push(date);
  // 0 for a Monday start; a month starting on Thursday leaves three blanks.
  const blanks = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(`${first}T00:00:00Z`),
  );

  return (
    <section aria-labelledby="month">
      <h2 id="month" className="mb-6 type-l">
        {month} so far
      </h2>
      <div aria-hidden className="mb-2 grid grid-cols-7 gap-1 text-center text-s font-semibold text-soft">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-x-1 gap-y-1.5">
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden />
        ))}
        {dates.map((date) => {
          const number = <span className="type-l type-num leading-none">{Number(date.slice(8))}</span>;
          if (date > today) {
            return (
              <li key={date} aria-hidden className="flex h-18 items-center justify-center text-soft">
                {number}
              </li>
            );
          }
          const rated = stars.get(date) ?? null;
          const cell = (
            <Link
              href={`/days/${date}`}
              aria-current={date === today ? "date" : undefined}
              aria-label={`${formatDay(date, today)}, ${rated === null ? "not rated" : starLabel(rated)}`}
              className={`day ${rated === null ? "day-unrated" : rateClass(rated)}`}
            >
              {number}
              {rated !== null && (
                <span className="text-s leading-none font-semibold">{starValue(rated)}</span>
              )}
            </Link>
          );
          return <li key={date}>{date === today ? <LandingDay stars={rated}>{cell}</LandingDay> : cell}</li>;
        })}
      </ol>
    </section>
  );
}
