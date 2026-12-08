import Link from "next/link";
import { DayRow } from "@/app/_ui/day-row";
import { ThingRow } from "@/app/things/_ui/thing-row";
import { getKind } from "@/kinds";
import { getConfig } from "@/server/config";
import { formatDay, parseDate, todayIn } from "@/server/days/dates";
import { listHistory } from "@/server/history";
import { requireOwner } from "@/server/session";

/** Days and things, newest first, 30 dates to a page. */
export default async function History({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  await requireOwner();
  const { before: raw } = await searchParams;
  const before = typeof raw === "string" ? (parseDate(raw) ?? undefined) : undefined;
  const today = todayIn(getConfig().timeZone);
  const { entries, nextBefore } = await listHistory({ before });

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-12">
      <Link href="/" className="text-soft underline">
        Home
      </Link>
      <h1 className="mt-6 mb-6 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">History</h1>

      {entries.length === 0 ? (
        <div className="rounded-panel bg-surface px-5 py-5">
          <p className="mb-3">Nothing rated yet.</p>
          <Link href={`/days/${today}`} className="font-semibold underline">
            Rate today
          </Link>
        </div>
      ) : (
        <div className="grid gap-6">
          {entries.map(({ date, day, things }) => (
            <section key={date} aria-labelledby={`date-${date}`}>
              <h2 id={`date-${date}`} className="mb-2 text-[15px] text-soft">
                {formatDay(date, today)}
              </h2>
              <ul className="grid gap-2.5">
                {day && (
                  <li>
                    <DayRow
                      href={`/days/${date}`}
                      stars={day.stars}
                      title="The day"
                      detail={day.bestMoment}
                    />
                  </li>
                )}
                {things.map((thing) => (
                  <li key={thing.id}>
                    <ThingRow thing={thing} kind={getKind(thing.kind)!} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {nextBefore && (
        <Link href={`/history?before=${nextBefore}`} className="mt-6 inline-block font-semibold underline">
          Older
        </Link>
      )}
    </main>
  );
}
