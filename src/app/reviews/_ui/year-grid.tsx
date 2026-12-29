import Link from "next/link";
import { rateClass } from "@/app/_ui/stars";
import type { MonthAverage } from "@/server/reviews/figures";
import { averageHalves, formatAverage } from "./format";

const monthName = (slug: string, month: "short" | "long") =>
  new Intl.DateTimeFormat("en-GB", { month, timeZone: "UTC" }).format(new Date(`${slug}-01T00:00:00Z`));

/** A year as its twelve months, each in its average's colour and opening its review. */
export function YearGrid({ year, today, months }: { year: string; today: string; months: MonthAverage[] }) {
  const averages = new Map(months.map((month) => [month.slug, month]));
  return (
    <ol aria-label="Months in this year" className="grid grid-cols-6 gap-1.5">
      {Array.from({ length: 12 }, (_, i) => {
        const slug = `${year}-${String(i + 1).padStart(2, "0")}`;
        const month = averages.get(slug);
        const short = monthName(slug, "short");
        if (`${slug}-01` > today) {
          return (
            <li key={slug} aria-hidden>
              <span className="flex aspect-square items-center justify-center rounded-key border-2 border-line text-s text-soft">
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
              className={`flex aspect-square items-center justify-center rounded-key text-s font-semibold ${
                month ? rateClass(averageHalves(month.average)) : "bg-line text-ink"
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
