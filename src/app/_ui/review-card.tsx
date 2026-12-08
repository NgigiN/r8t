import Link from "next/link";
import { formatAverage } from "@/app/reviews/_ui/format";
import type { PeriodKind } from "@/server/reviews/periods";
import type { PeriodAverage } from "@/server/reviews/store";

const ROWS: [PeriodKind, string][] = [
  ["week", "This week so far"],
  ["month", "This month so far"],
  ["year", "This year so far"],
];

/** This week, month and year on home, each opening its review, then the way to earlier ones. */
export function ReviewCard({ averages }: { averages: Record<PeriodKind, PeriodAverage> }) {
  return (
    <section aria-label="Reviews" className="mb-3.5">
      <ul className="divide-y divide-line rounded-card border-2 border-ink">
        {ROWS.map(([kind, label]) => {
          const { slug, average } = averages[kind];
          return (
            <li key={kind}>
              <Link
                href={`/reviews/${slug}`}
                className="flex items-baseline justify-between gap-3 px-4 py-3.5"
              >
                <span className="text-[17px] font-bold">{label}</span>
                {average === null ? (
                  <span className="text-soft">Nothing yet</span>
                ) : (
                  <span className="text-[26px] font-[750]">
                    {formatAverage(average)}
                    <span className="sr-only"> stars on average</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/reviews" className="mt-2 inline-block text-soft underline">
        Earlier reviews
      </Link>
    </section>
  );
}
