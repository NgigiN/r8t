import Link from "next/link";
import { getConfig } from "@/server/config";
import { getKind } from "@/kinds";
import { addDays, formatDay, todayIn } from "@/server/days/dates";
import { type RecentSummary, summariseRecent } from "@/server/days/recent";
import { starsBetween } from "@/server/days/store";
import { periodContaining } from "@/server/reviews/periods";
import { ownerOrVisitor } from "@/server/session";
import { recentThings } from "@/server/things/store";
import { AppPage } from "./_ui/app-page";
import { DayStrip } from "./_ui/day-strip";
import { greeting } from "./_ui/greeting";
import { KindCards } from "./_ui/kind-cards";
import { Landing } from "./_ui/landing";
import { QuickRate } from "./_ui/quick-rate";
import { rateClass, starLabel, starWord } from "./_ui/stars";
import { signOut } from "./sign-out/actions";
import { ThingRow } from "./things/_ui/thing-row";

function stripNote({ average, logged }: RecentSummary): string {
  return `Last 30 days: ${average!.toFixed(1)} stars on average, ${logged} ${logged === 1 ? "day" : "days"} logged`;
}

/** Today: rate the day or a thing, then what was rated lately. Signed out, the public page. */
export default async function Home() {
  if ((await ownerOrVisitor()) === null) return <Landing />;
  const timeZone = getConfig().timeZone;
  const today = todayIn(timeZone);
  const [stars, things] = await Promise.all([starsBetween(addDays(today, -29), today), recentThings(3)]);
  const recent = summariseRecent(today, stars);
  const todayStars = recent.cells.at(-1)!.stars;

  return (
    <AppPage tab="today">
      <p className="text-soft">
        {greeting(timeZone)} {formatDay(today, today)}
      </p>
      <h1 className="mt-0.5 mb-4 type-xl">How was today?</h1>

      {todayStars === null ? (
        <QuickRate date={today} />
      ) : (
        <Link
          href={`/days/${today}`}
          className={`mb-8 block rounded-day px-5 py-5 active:opacity-80 ${rateClass(todayStars)}`}
        >
          <span className="block type-xl">{starWord(todayStars)}</span>
          <span className="block">Today: {starLabel(todayStars)}. Add to it or change it.</span>
        </Link>
      )}

      <section aria-labelledby="rate" className="mb-8">
        <h2 id="rate" className="mb-2.5 type-l">
          Rate something else
        </h2>
        <KindCards />
      </section>

      {things.length > 0 && (
        <section aria-labelledby="lately" className="mb-8">
          <h2 id="lately" className="mb-1 type-l">
            Lately
          </h2>
          <ul className="divide-y divide-line">
            {things.map((thing) => (
              <li key={thing.id}>
                <ThingRow thing={thing} kind={getKind(thing.kind)!} date={formatDay(thing.date, today)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {recent.logged > 0 && (
        <Link
          href={`/reviews/${periodContaining("month", today).slug}`}
          className="mb-8 block active:opacity-80"
        >
          <DayStrip cells={recent.cells} />
          <span className="mt-2 block text-s text-soft">{stripNote(recent)}</span>
        </Link>
      )}

      <div className="flex gap-6">
        <a href="/api/export" className="link text-soft">
          Export everything
        </a>
        <form action={signOut}>
          <button type="submit" className="link text-soft">
            Sign out
          </button>
        </form>
      </div>
    </AppPage>
  );
}
