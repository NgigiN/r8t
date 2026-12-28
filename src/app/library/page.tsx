import Link from "next/link";
import { AppPage } from "@/app/_ui/app-page";
import { addMonths } from "@/app/_ui/calendar";
import { KindIcon } from "@/app/_ui/kind-icon";
import { starWord, thingWord } from "@/app/_ui/stars";
import { ThingCard } from "@/app/things/_ui/thing-card";
import { getKind, KINDS } from "@/kinds";
import { getConfig } from "@/server/config";
import { addDays, formatMonth, formatShortDay, formatWeekday, parseDate, todayIn } from "@/server/days/dates";
import {
  countRated,
  type HistoryEntry,
  type HistoryFilter,
  listHistory,
  ratedMonths,
} from "@/server/history";
import { requireOwner } from "@/server/session";
import { parseSearch } from "@/server/search";
import { parseThingId } from "@/server/things/ids";
import { getThing } from "@/server/things/store";
import { DayCard } from "./_ui/day-card";
import { GoToMonth } from "./_ui/go-to-month";
import { LibraryRow } from "./_ui/library-row";
import { SearchBox } from "./_ui/search-box";

type Param = "q" | "before" | "month" | "show" | "saved" | "open";
type Search = Record<Param, string | string[] | undefined>;

const FILTERS: { show: HistoryFilter | null; label: string }[] = [
  { show: null, label: "Everything" },
  { show: "days", label: "Days" },
  ...KINDS.map((kind) => ({ show: kind.key, label: kind.plural })),
];

function libraryHref(params: Partial<Record<Param, string | null>>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return query.size > 0 ? `/library?${query}` : "/library";
}

/** "412 things you rated", "41 movies", "1 day", "3 movies found". Days count as things here. */
function countTitle(show: HistoryFilter | null, count: number, searched: boolean): string {
  if (count === 0) {
    const label = show && FILTERS.find((filter) => filter.show === show)!.label.toLowerCase();
    if (searched) return label ? `No ${label} found` : "Nothing found";
    return `No ${label} yet`;
  }
  const number = count.toLocaleString("en-GB");
  const found = searched ? " found" : "";
  if (show === null)
    return `${number} ${count === 1 ? "thing" : "things"} ${searched ? "found" : "you rated"}`;
  if (show === "days") return `${number} ${count === 1 ? "day" : "days"}${found}`;
  const kind = getKind(show)!;
  return `${number} ${(count === 1 ? kind.label : kind.plural).toLowerCase()}${found}`;
}

/** The entries under the month they fall in, in the order given. */
function byMonth(entries: HistoryEntry[]): [string, HistoryEntry[]][] {
  const months = new Map<string, HistoryEntry[]>();
  for (const entry of entries) {
    const month = entry.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), entry]);
  }
  return [...months];
}

/** Shown beside the list where it fits: the thing or day asked for, else the first one listed. */
async function Preview({
  open,
  entries,
  today,
}: {
  open: string | null;
  entries: HistoryEntry[];
  today: string;
}) {
  if (open === null) return null;
  const id = parseThingId(open);
  if (id === null) {
    const day = entries.find((entry) => entry.date === open)?.day;
    return day ? <DayCard day={day} today={today} /> : null;
  }
  const thing = await getThing(id);
  const kind = thing && getKind(thing.kind);
  return kind ? <ThingCard thing={thing} kind={kind} today={today} heading="h2" /> : null;
}

/**
 * Everything rated, newest first by month, 30 dates to a page. `?show=` keeps
 * days or one kind, `?q=` what holds every word of it, `?month=` starts at a month and `?before=` below a date.
 * `?saved=` marks the thing just saved, on the page that holds it, and
 * `?open=` names the thing or day in the preview: an entry of this page.
 */
export default async function Library({ searchParams }: { searchParams: Promise<Search> }) {
  await requireOwner();
  const search = await searchParams;
  const show = FILTERS.find((filter) => filter.show !== null && filter.show === search.show)?.show ?? null;
  const today = todayIn(getConfig().timeZone);
  const { text: q, words } = parseSearch(search.q);

  const month = typeof search.month === "string" ? parseDate(`${search.month}-01`) : null;
  const asked = typeof search.before === "string" ? parseDate(search.before) : null;
  let before = asked ?? (month ? addMonths(month, 1) : undefined);
  const savedId = parseThingId(search.saved);
  const [saved, counts, months] = await Promise.all([
    savedId === null ? null : getThing(savedId),
    countRated(words),
    ratedMonths(show, words),
  ]);
  let page = await listHistory({ before, show, words });
  if (saved && page.nextBefore && saved.date < page.nextBefore) {
    before = addDays(saved.date, 1);
    page = await listHistory({ before, show, words });
  }
  const { entries, nextBefore } = page;

  const countOf = (filter: HistoryFilter | null) =>
    filter === null
      ? counts.days + Object.values(counts.kinds).reduce((sum, count) => sum + count, 0)
      : filter === "days"
        ? counts.days
        : counts.kinds[filter]!;
  const count = countOf(show);
  const kind = show === null || show === "days" ? null : getKind(show)!;
  const title = countTitle(show, count, q !== "");

  if (countOf(null) === 0 && q === "") {
    return (
      <AppPage tab="library" wide>
        <h1 className="mb-6 type-xl">Nothing rated yet</h1>
        <p className="mb-8 max-w-md rounded-day px-4 py-6 type-l shadow-[inset_0_0_0_2px_var(--edge)]">
          Each thing you rate becomes a tile here, with your own line beside it.
        </p>
        <Link href="/" className="btn max-w-md">
          Rate today
        </Link>
      </AppPage>
    );
  }

  const keys = entries.flatMap(({ date, day, things }) => [
    ...(day ? [date] : []),
    ...things.map(({ id }) => id),
  ]);
  const wanted = typeof search.open === "string" ? search.open : saved?.id;
  const open = wanted !== undefined && keys.includes(wanted) ? wanted : (keys[0] ?? null);
  const previewHref = (key: string) => libraryHref({ q, show, before, open: key });

  return (
    <AppPage tab="library" wide>
      <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)_minmax(0,320px)] xl:grid-cols-[220px_minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:gap-x-14">
        <h1 className="mb-5 type-xl lg:col-start-2">{title}</h1>
        <p role="status" className="sr-only">
          {q !== "" && title}
        </p>

        <div className="mb-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <SearchBox q={q} show={show} />
          {q !== "" && (
            <Link href={libraryHref({ show })} className="link -mt-2 mb-3">
              Clear search
            </Link>
          )}
          <nav aria-label="Show" className="mb-3">
            <ul className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              {FILTERS.map((option) => (
                <li key={option.label} className="min-w-0">
                  <Link
                    href={libraryHref({ q, show: option.show })}
                    aria-current={option.show === show ? "page" : undefined}
                    className="chip w-full px-0 font-stretch-[86%] lg:justify-between lg:px-3"
                  >
                    {option.label}
                    <span className="max-lg:hidden">{countOf(option.show).toLocaleString("en-GB")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {entries.length > 0 && (
            <GoToMonth months={months} shown={entries[0]!.date.slice(0, 7)} base={libraryHref({ q, show })} />
          )}
        </div>

        <div className="lg:col-start-2 lg:row-start-2">
          {count === 0 && q === "" && kind && (
            <Link href={`/things/new/${kind.key}`} className="btn w-full">
              Rate {kind.article} {kind.noun}
            </Link>
          )}
          {count === 0 && q === "" && show === "days" && (
            <Link href="/" className="btn w-full">
              Rate today
            </Link>
          )}
          {count > 0 && entries.length === 0 && <p className="mb-2">Nothing from this far back.</p>}

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
            {byMonth(entries).map(([key, dates]) => (
              <section key={key} aria-labelledby={`month-${key}`} className="min-w-0">
                <h2 id={`month-${key}`} className="mb-1 font-bold">
                  {formatMonth(`${key}-01`)}
                </h2>
                <ul className="divide-y-2 divide-line">
                  {dates.flatMap(({ date, day, things }) => [
                    ...(day
                      ? [
                          <li key={date}>
                            <LibraryRow
                              href={`/days/${date}`}
                              previewHref={previewHref(date)}
                              previewed={open === date}
                              stars={day.stars}
                              title={formatWeekday(date)}
                              date={formatShortDay(date, today)}
                              line={day.found ?? (day.bestMoment?.split("\n")[0] || starWord(day.stars))}
                            />
                          </li>,
                        ]
                      : []),
                    ...things.map((thing) => (
                      <li key={thing.id} className={thing.id === saved?.id ? "just-saved" : undefined}>
                        <LibraryRow
                          href={`/things/${thing.id}`}
                          previewHref={previewHref(thing.id)}
                          previewed={open === thing.id}
                          stars={thing.stars}
                          icon={<KindIcon kind={getKind(thing.kind)!} />}
                          title={thing.name}
                          date={formatShortDay(date, today)}
                          line={thing.found ?? thing.line ?? thingWord(thing.stars)}
                        />
                      </li>
                    )),
                  ])}
                </ul>
              </section>
            ))}
          </div>

          <p className="mt-4 flex gap-6">
            {nextBefore && (
              <Link href={libraryHref({ q, show, before: nextBefore })} className="link">
                Older
              </Link>
            )}
            {before && (
              <Link href={libraryHref({ q, show })} className="link">
                Newest
              </Link>
            )}
          </p>
        </div>

        <aside aria-label="Preview" className="max-lg:hidden lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <div className="sticky top-8">
            <Preview open={open} entries={entries} today={today} />
          </div>
        </aside>
      </div>
    </AppPage>
  );
}
