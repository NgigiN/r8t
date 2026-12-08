import Link from "next/link";
import { notFound } from "next/navigation";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { monthAverages, summariseReview } from "@/server/reviews/figures";
import { isCurrent, parsePeriod, periodTitle, shiftPeriod } from "@/server/reviews/periods";
import { favouritesBetween, getReviewNotes, goodThingsOn, reviewRows } from "@/server/reviews/store";
import { requireOwner } from "@/server/session";
import { Average } from "../_ui/average";
import { Figures } from "../_ui/figures";
import { NOT_ENOUGH } from "../_ui/format";
import { NotesForm } from "../_ui/notes-form";
import { PeriodGrid } from "../_ui/period-grid";

const CARD = "rounded-card bg-surface px-4 py-3.5";

/** A week, month or year: its days at a glance, its figures, and the owner's notes on it. */
export default async function ReviewPage({ params }: { params: Promise<{ period: string }> }) {
  await requireOwner();
  const period = parsePeriod((await params).period);
  if (period === null) notFound();
  const today = todayIn(getConfig().timeZone);
  if (period.start > today) notFound();

  const last = today < period.end ? today : period.end;
  const [rows, favourites, notes] = await Promise.all([
    reviewRows(period, today),
    favouritesBetween(period.start, last),
    getReviewNotes(period),
  ]);
  const figures = summariseReview(period, today, rows);
  const goodThings = await goodThingsOn(figures.best.map((day) => day.date));
  const previous = shiftPeriod(period, -1);
  const next = shiftPeriod(period, 1);
  const current = isCurrent(period, today);

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-12">
      <nav aria-label="Back" className="flex gap-4">
        <Link href="/" className="text-soft underline">
          Home
        </Link>
        <Link href="/reviews" className="text-soft underline">
          All reviews
        </Link>
      </nav>
      {current && <p className="mt-6 text-soft">This {period.kind} so far</p>}
      <h1
        className={`${current ? "mt-0.5" : "mt-6"} text-[34px] leading-[1.05] font-bold tracking-[-0.02em]`}
      >
        {periodTitle(period, today)}
      </h1>
      <nav aria-label="Other periods" className="mt-3 mb-5 flex justify-between gap-4">
        {previous ? (
          <Link href={`/reviews/${previous.slug}`} className="underline">
            Previous {period.kind}
          </Link>
        ) : (
          <span />
        )}
        {next && next.start <= today && (
          <Link href={`/reviews/${next.slug}`} className="underline">
            Next {period.kind}
          </Link>
        )}
      </nav>

      <PeriodGrid period={period} today={today} days={rows.days} months={monthAverages(rows.days)} />

      <div className="grid grid-cols-2 gap-2.5">
        <section aria-labelledby="average-day" className={CARD}>
          <h2 id="average-day" className="text-[15px] text-soft">
            Average day
          </h2>
          {figures.average === null ? (
            <p className="mt-1">{NOT_ENOUGH}</p>
          ) : (
            <p className="mt-1">
              <Average stars={figures.average} large />
            </p>
          )}
        </section>
        <section aria-labelledby="logged" className={CARD}>
          <h2 id="logged" className="text-[15px] text-soft">
            Logged
          </h2>
          <p className="mt-1">
            <span className="text-[26px] font-[750]">{figures.logged.days}</span> of {figures.logged.of}{" "}
            {figures.logged.of === 1 ? "day" : "days"}
          </p>
        </section>
      </div>

      <Figures
        period={period}
        today={today}
        figures={figures}
        favourites={favourites}
        goodThings={goodThings}
      />

      <section aria-labelledby="notes" className="mt-8">
        <h2 id="notes" className="mb-1 text-[22px] font-bold">
          Notes
        </h2>
        <NotesForm
          period={period.slug}
          kind={period.kind}
          labelledBy="notes"
          notes={notes.notes}
          version={notes.version}
        />
      </section>
    </main>
  );
}
