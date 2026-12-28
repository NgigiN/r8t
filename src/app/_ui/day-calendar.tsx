import Link from "next/link";
import { addDays, formatDay } from "@/server/days/dates";
import { LandingDay } from "./landing-day";
import { rateClass, starLabel, starValue } from "./stars";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The days from `start` to `end` as a Monday-first calendar: every day up to today opens its day. */
export function DayCalendar({
  label,
  start,
  end,
  today,
  days,
}: {
  label: string;
  start: string;
  end: string;
  today: string;
  days: { date: string; stars: number }[];
}) {
  const stars = new Map(days.map((day) => [day.date, day.stars]));
  const dates: string[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date);
  // 0 for a Monday start; a month starting on Thursday leaves three blanks.
  const blanks = (new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7;

  return (
    <div>
      <div aria-hidden className="mb-2 grid grid-cols-7 gap-1 text-center text-s font-semibold text-soft">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <ol aria-label={label} className="grid grid-cols-7 gap-x-1 gap-y-1.5">
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden />
        ))}
        {dates.map((date) => {
          const number = <span className="type-l type-num leading-none">{Number(date.slice(8))}</span>;
          if (date > today) {
            return (
              <li key={date} aria-hidden className="flex h-12 items-center justify-center text-soft lg:h-18">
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
              className={`day max-lg:h-12 max-lg:gap-px ${rated === null ? "day-unrated" : rateClass(rated)}`}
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
    </div>
  );
}
