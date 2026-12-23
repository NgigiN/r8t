import Link from "next/link";
import { AppPage } from "@/app/_ui/app-page";
import { DayRow } from "@/app/_ui/day-row";
import { starWord } from "@/app/_ui/stars";
import { ThingRow } from "@/app/things/_ui/thing-row";
import { getKind, KINDS } from "@/kinds";
import { getConfig } from "@/server/config";
import { addDays, formatDay, parseDate, todayIn } from "@/server/days/dates";
import { type HistoryFilter, listHistory } from "@/server/history";
import { requireOwner } from "@/server/session";
import { parseThingId } from "@/server/things/ids";
import { getThing } from "@/server/things/store";

type Search = Record<"before" | "show" | "saved", string | string[] | undefined>;

const FILTERS: { show: HistoryFilter | null; label: string }[] = [
  { show: null, label: "All" },
  { show: "days", label: "Days" },
  ...KINDS.map((kind) => ({ show: kind.key, label: kind.plural })),
];

function libraryHref(show: HistoryFilter | null, before?: string): string {
  const query = new URLSearchParams();
  if (show) query.set("show", show);
  if (before) query.set("before", before);
  return query.size > 0 ? `/library?${query}` : "/library";
}

/**
 * Everything rated, newest first, 30 dates to a page; `?show=` keeps days or
 * one kind. `?saved=` marks the thing just saved, on the page that holds it.
 */
export default async function Library({ searchParams }: { searchParams: Promise<Search> }) {
  await requireOwner();
  const search = await searchParams;
  const show = FILTERS.find((filter) => filter.show !== null && filter.show === search.show)?.show ?? null;
  const today = todayIn(getConfig().timeZone);

  let before = typeof search.before === "string" ? (parseDate(search.before) ?? undefined) : undefined;
  const savedId = parseThingId(search.saved);
  const saved = savedId === null ? null : await getThing(savedId);
  let page = await listHistory({ before, show });
  if (saved && page.nextBefore && saved.date < page.nextBefore) {
    before = addDays(saved.date, 1);
    page = await listHistory({ before, show });
  }
  const { entries, nextBefore } = page;
  const filter = FILTERS.find((option) => option.show === show)!;

  return (
    <AppPage tab="library">
      <h1 className="mb-4 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">Library</h1>
      <nav aria-label="Show" className="-mx-5 mb-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 pb-1 sm:w-auto sm:flex-wrap">
          {FILTERS.map((option) => (
            <li key={option.label}>
              <Link
                href={libraryHref(option.show)}
                aria-current={option.show === show ? "true" : undefined}
                className={`flex min-h-11 items-center rounded-full px-4 transition-colors duration-150 active:opacity-60 ${
                  option.show === show ? "bg-ink font-semibold text-mist" : "bg-surface"
                }`}
              >
                {option.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {entries.length === 0 ? (
        <div>
          <p className="mb-1">
            {show === null ? "Nothing rated yet." : `No ${filter.label.toLowerCase()} rated yet.`}
          </p>
          <Link
            href={show === null || show === "days" ? "/" : `/things/new/${show}`}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            {show === null || show === "days"
              ? "Rate today"
              : `Rate ${getKind(show)!.article} ${getKind(show)!.noun}`}
          </Link>
        </div>
      ) : show === null ? (
        <div className="grid gap-6">
          {entries.map(({ date, day, things }) => (
            <section key={date} aria-labelledby={`date-${date}`}>
              <h2 id={`date-${date}`} className="text-[15px] text-soft">
                {formatDay(date, today)}
              </h2>
              <ul className="divide-y divide-line">
                {day && (
                  <li>
                    <DayRow
                      href={`/days/${date}`}
                      stars={day.stars}
                      title={starWord(day.stars)}
                      detail={day.bestMoment}
                    />
                  </li>
                )}
                {things.map((thing) => (
                  <li key={thing.id} className={thing.id === saved?.id ? "just-saved" : undefined}>
                    <ThingRow thing={thing} kind={getKind(thing.kind)!} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {entries.flatMap(({ date, day, things }) => [
            ...(day
              ? [
                  <li key={date}>
                    <DayRow
                      href={`/days/${date}`}
                      stars={day.stars}
                      title={formatDay(date, today)}
                      detail={day.bestMoment}
                    />
                  </li>,
                ]
              : []),
            ...things.map((thing) => (
              <li key={thing.id}>
                <ThingRow thing={thing} kind={getKind(thing.kind)!} date={formatDay(date, today)} />
              </li>
            )),
          ])}
        </ul>
      )}

      {nextBefore && (
        <Link
          href={libraryHref(show, nextBefore)}
          className="mt-4 inline-flex min-h-11 items-center font-semibold underline"
        >
          Older
        </Link>
      )}
    </AppPage>
  );
}
