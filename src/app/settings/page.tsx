import { AppPage } from "@/app/_ui/app-page";
import { signOut } from "@/app/sign-out/actions";
import { getConfig } from "@/server/config";
import { formatShortDay, formatTime, todayIn } from "@/server/days/dates";
import { requireOwner } from "@/server/session";
import { phoneToken } from "@/server/suggestions/token";

/** "29 Dec at 14:02", where the owner lives. */
function formatMoment(moment: Date, timeZone: string): string {
  const day = formatShortDay(todayIn(timeZone, moment), todayIn(timeZone));
  return `${day} at ${formatTime(moment, timeZone)}`;
}

/** What is done to the whole copy rather than to an entry. */
export default async function Settings() {
  await requireOwner();
  const phone = await phoneToken();
  return (
    <AppPage tab="today" back="/">
      <h1 className="mb-6 type-xl">Settings</h1>
      <a href="/api/export" className="btn btn-quiet mb-4 w-full">
        Download everything
      </a>
      <form action={signOut}>
        <button type="submit" className="btn btn-quiet w-full">
          Sign out
        </button>
      </form>
      {phone && (
        <p className="mt-6 text-soft">
          {phone.lastUsed
            ? `Your phone last sent sleep and screen time on ${formatMoment(phone.lastUsed, getConfig().timeZone)}.`
            : "Your phone hasn't sent anything yet."}
        </p>
      )}
    </AppPage>
  );
}
