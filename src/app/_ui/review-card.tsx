import Link from "next/link";
import { formatAverage } from "@/app/reviews/_ui/format";
import type { PeriodKind } from "@/server/reviews/periods";
import type { PeriodAverage } from "@/server/reviews/store";

const ROWS: [PeriodKind, string][] = [
  ["week", "This week so far"],
  ["month", "This month so far"],
];

/** This week and month, each opening its review. The year heads the list below them. */
export function ReviewCard({ averages }: { averages: Record<PeriodKind, PeriodAverage> }) {
  return (
    <section aria-label="So far" className="mb-8">
      <ul className="divide-y divide-line">
        {ROWS.map(([kind, label]) => {
          const { slug, average } = averages[kind];
          return (
            <li key={kind}>
              <Link
                href={`/reviews/${slug}`}
                className="flex items-baseline justify-between gap-3 py-3 active:opacity-60"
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
    </section>
  );
}
