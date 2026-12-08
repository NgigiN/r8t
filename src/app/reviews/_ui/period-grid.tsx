import Link from "next/link";
import { STAR_CLASSES, starBand, starLabel } from "@/app/_ui/stars";
import { addDays, formatDay } from "@/server/days/dates";
import type { MonthAverage } from "@/server/reviews/figures";
import type { Period } from "@/server/reviews/periods";
import { averageBand, formatAverage } from "./format";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const monthName = (slug: string, month: "short" | "long") =>
  new Intl.DateTimeFormat("en-GB", { month, timeZone: "UTC" }).format(new Date(`${slug}-01T00:00:00Z`));

/**
 * The period at a glance: a week or month as a Monday-first calendar of
 * coloured days, each opening its day; a year as its twelve months, each
 * opening its review.
 */
export function PeriodGrid({
  period,
  today,
  days,
  months,
}: {
  period: Period;
  today: string;
  days: { date: string; stars: number }[];
  months: MonthAverage[];
}) {
  if (period.kind === "year") return <YearGrid year={period.slug} today={today} months={months} />;

  const stars = new Map(days.map((day) => [day.date, day.stars]));
  const dates: string[] = [];
  for (let date = period.start; date <= period.end; date = addDays(date, 1)) dates.push(date);
  // 0 for a Monday start; a month starting on Thursday leaves three blanks.
  const blanks = (new Date(`${period.start}T00:00:00Z`).getUTCDay() + 6) % 7;

  return (
    <div className="mb-5">
      <div aria-hidden className="mb-1 grid grid-cols-7 gap-1 text-center text-[12px] text-soft">
        {WEEKDAYS.map((initial, i) => (
          <span key={i}>{initial}</span>
        ))}
      </div>
      <ol aria-label={`Days in this ${period.kind}`} className="grid grid-cols-7 gap-1">
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden />
        ))}
        {dates.map((date) => {
          const rated = stars.get(date) ?? null;
          if (date > today) {
            return (
              <li key={date} aria-hidden>
                <span className="block aspect-square rounded-[5px] border border-line" />
              </li>
            );
          }
          return (
            <li key={date}>
              <Link
                href={`/days/${date}`}
                aria-label={`${formatDay(date, today)}: ${rated === null ? "not rated" : starLabel(rated)}`}
                className={`block aspect-square rounded-[5px] ${rated === null ? "bg-line" : STAR_CLASSES[starBand(rated)]}`}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function YearGrid({ year, today, months }: { year: string; today: string; months: MonthAverage[] }) {
  const averages = new Map(months.map((month) => [month.slug, month]));
  return (
    <ol aria-label="Months in this year" className="mb-5 grid grid-cols-6 gap-1.5">
      {Array.from({ length: 12 }, (_, i) => {
        const slug = `${year}-${String(i + 1).padStart(2, "0")}`;
        const month = averages.get(slug);
        const short = monthName(slug, "short");
        if (`${slug}-01` > today) {
          return (
            <li key={slug} aria-hidden>
              <span className="flex aspect-square items-center justify-center rounded-[8px] border border-line text-[13px] text-soft">
                {short}
              </span>
            </li>
          );
        }
        return (
          <li key={slug}>
            <Link
              href={`/reviews/${slug}`}
              aria-label={`${monthName(slug, "long")}: ${
                month ? `${formatAverage(month.average)} stars on average` : "nothing logged"
              }`}
              className={`flex aspect-square items-center justify-center rounded-[8px] text-[13px] font-semibold ${
                month ? STAR_CLASSES[averageBand(month.average)] : "bg-line text-ink"
              }`}
            >
              {short}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
