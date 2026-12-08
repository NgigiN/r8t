import Link from "next/link";
import { starLabel } from "./_ui/stars";
import { getConfig } from "@/server/config";
import { addDays, formatDay, todayIn } from "@/server/days/dates";
import { type RecentSummary, summariseRecent } from "@/server/days/recent";
import { starsBetween } from "@/server/days/store";
import { requireOwner } from "@/server/session";
import { latestByKind } from "@/server/things/store";
import { currentAverages } from "@/server/reviews/store";
import { DayStrip } from "./_ui/day-strip";
import { KindCards } from "./_ui/kind-cards";
import { ReviewCard } from "./_ui/review-card";
import { greeting } from "./_ui/greeting";
import { signOut } from "./sign-out/actions";

function stripNote({ average, logged }: RecentSummary): string {
  if (average === null) return "Nothing rated in the last 30 days yet.";
  return `Last 30 days: ${average.toFixed(1)} stars on average, ${logged} ${logged === 1 ? "day" : "days"} logged`;
}

export default async function Home() {
  await requireOwner();
  const timeZone = getConfig().timeZone;
  const today = todayIn(timeZone);
  const [stars, latest, averages] = await Promise.all([
    starsBetween(addDays(today, -29), today),
    latestByKind(),
    currentAverages(today),
  ]);
  const recent = summariseRecent(today, stars);
  const todayStars = recent.cells.at(-1)!.stars;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-14 pb-10">
      <p className="text-soft">{formatDay(today, today)}</p>
      <h1 className="mt-0.5 mb-5 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">
        {greeting(timeZone)}
        <br />
        How was today?
      </h1>

      <DayStrip cells={recent.cells} today={today} />
      <p className="mb-6 text-[13px] text-soft">{stripNote(recent)}</p>

      <Link href={`/days/${today}`} className="mb-3.5 block rounded-panel bg-ink px-5 py-5 text-mist">
        <span className="block text-[22px] font-bold">
          {todayStars === null ? "Rate today" : `Today: ${starLabel(todayStars)}`}
        </span>
        <span className="opacity-80">
          {todayStars === null
            ? "Takes ten seconds. Add more if you feel like it."
            : "Change it if the day changed."}
        </span>
      </Link>

      <KindCards latest={latest} />

      <ReviewCard averages={averages} />

      <Link
        href="/history"
        className="mb-10 block rounded-card border-2 border-ink px-4 py-3.5 text-[17px] font-bold"
      >
        History
      </Link>

      <form action={signOut}>
        <button type="submit" className="text-soft underline">
          Sign out
        </button>
      </form>
    </main>
  );
}
