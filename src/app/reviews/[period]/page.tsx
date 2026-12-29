import Link from "next/link";
import { notFound } from "next/navigation";
import { AppPage } from "@/app/_ui/app-page";
import { DayCalendar } from "@/app/_ui/day-calendar";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { summariseReview } from "@/server/reviews/figures";
import { isCurrent, parsePeriod, periodTitle, shiftPeriod } from "@/server/reviews/periods";
import { favouritesBetween, getReviewNotes, goodThingsOn, reviewRows } from "@/server/reviews/store";
import { requireOwner } from "@/server/session";
import { Favourites, MoreNumbers, YearHighlights } from "../_ui/figures";
import { Findings } from "../_ui/findings";
import { headline, whenOf } from "../_ui/format";
import { NotesForm } from "../_ui/notes-form";
import { YearMonths } from "../_ui/year-months";

/** A week, month or year: one sentence, its days, what went with them, and the owner's note on it. */
export default async function ReviewPage({ params }: { params: Promise<{ period: string }> }) {
  await requireOwner();
  const period = parsePeriod((await params).period);
  if (period === null) notFound();
  const today = todayIn(getConfig().timeZone);
  if (period.start > today) notFound();

  const last = today < period.end ? today : period.end;
  const [rows, favourites, { notes, version }] = await Promise.all([
    reviewRows(period, today),
    favouritesBetween(period.start, last),
    getReviewNotes(period),
  ]);
  const figures = summariseReview(period, today, rows);
  const goodThings = await goodThingsOn(figures.best.map((day) => day.date));
  const previous = shiftPeriod(period, -1);
  const next = shiftPeriod(period, 1);
  const current = isCurrent(period, today);

  const heading = (
    <div>
      <p className="text-soft">
        {periodTitle(period, today)}
        {current && ", so far"}
      </p>
      <h1 className="mt-1 type-xl">{headline(figures.good, figures.logged.days, whenOf(period, current))}</h1>
    </div>
  );
  const others = (
    <nav aria-label="Other periods" className="mt-3 flex justify-between gap-4">
      {previous ? (
        <Link href={`/reviews/${previous.slug}`} className="link">
          Previous {period.kind}
        </Link>
      ) : (
        <span />
      )}
      {next && next.start <= today && (
        <Link href={`/reviews/${next.slug}`} className="link">
          Next {period.kind}
        </Link>
      )}
    </nav>
  );
  const more = (
    <>
      <MoreNumbers period={period} today={today} figures={figures} goodThings={goodThings} />
      <section aria-label="Notes">
        {notes !== null && <p className="mb-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{notes}</p>}
        {/* A new key folds it again after each save. */}
        <NotesForm key={version} period={period.slug} kind={period.kind} notes={notes} version={version} />
      </section>
    </>
  );
  const favouriteList = <Favourites favourites={favourites} today={today} />;
  // Seven days can never hold enough on both sides of a comparison.
  const findings = period.kind !== "week" && figures.logged.days > 0 && (
    <Findings findings={figures.findings} tooFew={figures.tooFew} current={current} />
  );

  return (
    <AppPage tab="reviews" back="/reviews" wide>
      {period.kind === "year" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-8">
          {heading}
          <div className="min-w-0 max-lg:order-1 lg:self-end">
            <YearHighlights figures={figures} />
          </div>
          <div className="min-w-0 lg:col-span-2">
            <YearMonths year={period.slug} today={today} days={rows.days} />
            {others}
          </div>
          <div className="min-w-0 max-lg:order-2">{findings}</div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8 max-lg:order-3">
            {favouriteList}
            {more}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:gap-x-16">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5">
            {heading}
            <DayCalendar
              label={`Days in this ${period.kind}`}
              start={period.start}
              end={period.end}
              today={today}
              days={rows.days}
            />
            {others}
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
            {findings}
            {favouriteList}
            {more}
          </div>
        </div>
      )}
    </AppPage>
  );
}
