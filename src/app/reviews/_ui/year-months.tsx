import Link from "next/link";
import { Sign } from "@/app/_ui/sign";
import { rateClass } from "@/app/_ui/stars";
import { addDays } from "@/server/days/dates";
import { type Period, periodContaining } from "@/server/reviews/periods";
import { formatMonthName } from "./format";

/** A bar's height for its half stars: taller for a better day, so colour is not needed to read it. */
const height = (halves: number) => `${Math.round(24 + halves * 7.6)}%`;

function datesOf(month: Period): string[] {
  const dates: string[] = [];
  for (let date = month.start; date <= month.end; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/**
 * A year as a row a month, a bar for each day. The row opens the month's
 * review: 365 days are too many to tap one by one on a phone. Months still to
 * come are left out.
 */
export function YearMonths({
  year,
  today,
  days,
}: {
  year: string;
  today: string;
  days: { date: string; stars: number }[];
}) {
  const stars = new Map(days.map((day) => [day.date, day.stars]));
  const months = Array.from({ length: 12 }, (_, i) =>
    periodContaining("month", `${year}-${String(i + 1).padStart(2, "0")}-01`),
  ).filter((month) => month.start <= today);

  return (
    <div>
      <ol aria-label="Months in this year" className="divide-y-2 divide-line">
        {months.map((month) => {
          const dates = datesOf(month);
          const rated = dates.filter((date) => stars.has(date)).length;
          return (
            <li key={month.slug}>
              <Link
                href={`/reviews/${month.slug}`}
                aria-label={`${formatMonthName(month.start)}, ${rated} ${rated === 1 ? "day" : "days"} rated`}
                className="flex min-h-11 items-center gap-2 py-1.5 active:opacity-60 lg:min-h-13 lg:gap-4"
              >
                <span className="w-8 shrink-0 text-s font-bold lg:w-23 lg:text-base">
                  <span className="lg:hidden">{formatMonthName(month.start, "short")}</span>
                  <span className="max-lg:hidden">{formatMonthName(month.start)}</span>
                </span>
                <span className="grid h-7.5 min-w-0 flex-1 grid-cols-31 items-end gap-[1.5px] lg:h-9.5 lg:gap-1">
                  {dates.map((date) => {
                    const halves = stars.get(date);
                    if (halves !== undefined) {
                      return (
                        <span
                          key={date}
                          className={`rounded-tick ${rateClass(halves)}`}
                          style={{ height: height(halves) }}
                        />
                      );
                    }
                    return <span key={date} className={date > today ? "" : "h-1 rounded-tick bg-line"} />;
                  })}
                </span>
                <Sign name="open" />
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-soft">A taller, brighter bar is a better day.</p>
    </div>
  );
}
