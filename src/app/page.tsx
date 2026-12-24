import { getConfig } from "@/server/config";
import { formatDay, formatTime, todayIn } from "@/server/days/dates";
import { daysBesides, glanceAt, starsBetween } from "@/server/days/store";
import { earlierDates, earlierDay, sameThisMonth } from "@/server/days/today";
import { ownerOrVisitor } from "@/server/session";
import { recentThings } from "@/server/things/store";
import { AppPage } from "./_ui/app-page";
import { EarlierTile } from "./_ui/earlier-tile";
import { KindCards } from "./_ui/kind-cards";
import { Landing } from "./_ui/landing";
import { MonthSoFar } from "./_ui/month-so-far";
import { QuickRate } from "./_ui/quick-rate";
import { RatedToday } from "./_ui/rated-today";
import { starValue } from "./_ui/stars";

/** The stars carry their words until this many days are rated. */
const LEARNING_DAYS = 7;

/** Today on top of an earlier day: rate it, then keep a note on it. Signed out, the public page. */
export default async function Home() {
  if ((await ownerOrVisitor()) === null) return <Landing />;
  const { timeZone } = getConfig();
  const today = todayIn(timeZone);
  const [days, month, otherDays, things] = await Promise.all([
    glanceAt([today, ...earlierDates(today)]),
    starsBetween(`${today.slice(0, 7)}-01`, today),
    daysBesides(today),
    recentThings(1),
  ]);
  const rated = days.find((day) => day.date === today);
  const earlier = earlierDay(today, days, { rated: rated !== undefined, anyBefore: otherDays > 0 });
  const first = rated === undefined && otherDays === 0 && things.length === 0;
  const showWords = otherDays < LEARNING_DAYS;
  const remark = sameThisMonth(today, month, starValue);

  return (
    <AppPage tab="today" wide>
      <div className="flex flex-1 flex-col gap-16 lg:grid lg:grid-cols-[minmax(0,600fr)_minmax(0,520fr)]">
        <div className="flex flex-1 flex-col gap-6 lg:justify-center">
          {!rated && (
            <div>
              <p className="mb-2">{formatDay(today, today)}</p>
              <h1 className="type-xxl">How was today?</h1>
            </div>
          )}
          <div className={rated ? "" : "mt-auto lg:mt-0"}>
            <EarlierTile earlier={earlier} />
            {rated ? (
              <RatedToday
                date={today}
                heading={formatDay(today, today)}
                stars={rated.stars}
                note={rated.bestMoment ?? ""}
                version={rated.version}
                savedAt={formatTime(rated.savedAt, timeZone)}
                showWords={showWords}
              />
            ) : (
              <QuickRate date={today} showWords={showWords} first={first} />
            )}
          </div>
          {remark && <p>{remark}</p>}
          {!first && (
            <section aria-labelledby="rate">
              <h2 id="rate" className="mb-3 font-bold">
                {rated ? "Rate something from today" : "Rate something else"}
              </h2>
              <KindCards />
            </section>
          )}
        </div>
        <div className="hidden lg:block lg:pt-6">
          <MonthSoFar today={today} days={month} />
        </div>
      </div>
    </AppPage>
  );
}
