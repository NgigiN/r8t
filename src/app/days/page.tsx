import Link from "next/link";
import { getConfig } from "@/server/config";
import { formatDay, parseDate, todayIn } from "@/server/days/dates";
import { listDays } from "@/server/days/store";
import { requireOwner } from "@/server/session";
import { STAR_CLASSES, starBand, starLabel, starValue } from "@/app/_ui/stars";

/** Every rated day, newest first, 30 to a page. */
export default async function PastDays({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  await requireOwner();
  const { before: raw } = await searchParams;
  const before = typeof raw === "string" ? (parseDate(raw) ?? undefined) : undefined;
  const today = todayIn(getConfig().timeZone);
  const { days, nextBefore } = await listDays({ before });

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-12">
      <Link href="/" className="text-soft underline">
        Home
      </Link>
      <h1 className="mt-6 mb-6 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">Past days</h1>

      {days.length === 0 ? (
        <div className="rounded-panel bg-surface px-5 py-5">
          <p className="mb-3">Nothing rated yet.</p>
          <Link href={`/days/${today}`} className="font-semibold underline">
            Rate today
          </Link>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {days.map((day) => (
            <li key={day.date}>
              <Link
                href={`/days/${day.date}`}
                className="flex items-start gap-3 rounded-card bg-surface px-4 py-3"
              >
                <span
                  aria-hidden
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-card font-bold ${
                    STAR_CLASSES[starBand(day.stars)]
                  }`}
                >
                  {starValue(day.stars)}
                </span>
                <span className="sr-only">{starLabel(day.stars)},</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{formatDay(day.date, today)}</span>
                  {day.bestMoment && (
                    <span className="line-clamp-1 text-soft [overflow-wrap:anywhere]">
                      {day.bestMoment.split("\n")[0]}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {nextBefore && (
        <Link href={`/days?before=${nextBefore}`} className="mt-6 inline-block font-semibold underline">
          Older days
        </Link>
      )}
    </main>
  );
}
