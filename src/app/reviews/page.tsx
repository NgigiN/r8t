import { AppPage } from "@/app/_ui/app-page";
import { ReviewCard } from "@/app/_ui/review-card";
import Link from "next/link";
import { STAR_CLASSES } from "@/app/_ui/stars";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { parsePeriod } from "@/server/reviews/periods";
import { currentAverages, listReviewYears } from "@/server/reviews/store";
import { requireOwner } from "@/server/session";
import { Average } from "./_ui/average";
import { averageBand, formatAverage } from "./_ui/format";

const shortMonth = (slug: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
    new Date(`${slug}-01T00:00:00Z`),
  );

/** Years with logged days, newest first, five to a page, each with its months. */
export default async function Reviews({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  await requireOwner();
  const { before: raw } = await searchParams;
  // Only a year a review can cover (1900 to 9999); anything else shows the first page.
  const before = typeof raw === "string" && parsePeriod(raw)?.kind === "year" ? raw : undefined;
  const today = todayIn(getConfig().timeZone);
  const [{ years, nextBefore }, averages] = await Promise.all([
    listReviewYears({ before }),
    currentAverages(today),
  ]);

  return (
    <AppPage tab="reviews">
      <h1 className="mb-6 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">Reviews</h1>

      {years.length > 0 && before === undefined && <ReviewCard averages={averages} />}

      {years.length === 0 ? (
        <div className="rounded-panel bg-surface px-5 py-5">
          <p className="mb-3">Nothing to review yet.</p>
          <Link href={`/days/${today}`} className="font-semibold underline">
            Rate today
          </Link>
        </div>
      ) : (
        <div className="grid gap-6">
          {years.map(({ year, average, logged, months }) => (
            <section key={year} aria-labelledby={`year-${year}`}>
              <Link
                href={`/reviews/${year}`}
                className="flex items-center justify-between gap-3 rounded-card bg-surface px-4 py-3.5"
              >
                <span>
                  <h2 id={`year-${year}`} className="text-[22px] font-bold">
                    {year}
                  </h2>
                  <span className="text-soft">
                    {logged} {logged === 1 ? "day" : "days"} logged
                  </span>
                </span>
                <Average stars={average} />
              </Link>
              <ul aria-label={`Months of ${year}`} className="mt-2 grid grid-cols-4 gap-2">
                {months.map((month) => (
                  <li key={month.slug}>
                    <Link
                      href={`/reviews/${month.slug}`}
                      className={`flex flex-col items-center rounded-card px-2 py-2 ${
                        STAR_CLASSES[averageBand(month.average)]
                      }`}
                    >
                      <span className="font-semibold">{shortMonth(month.slug)}</span>
                      <span>
                        {formatAverage(month.average)}
                        <span className="sr-only"> stars</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {nextBefore && (
        <Link href={`/reviews?before=${nextBefore}`} className="mt-6 inline-block font-semibold underline">
          Older
        </Link>
      )}
    </AppPage>
  );
}
