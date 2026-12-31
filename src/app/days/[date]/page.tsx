import { AppPage } from "@/app/_ui/app-page";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/app/_ui/screen";
import { getConfig } from "@/server/config";
import { formatDay, parseDate, todayIn } from "@/server/days/dates";
import { getDay, tagSuggestions, workoutKindSuggestions } from "@/server/days/store";
import { requireOwner } from "@/server/session";
import { ThingRow } from "@/app/things/_ui/thing-row";
import { getKind, KINDS } from "@/kinds";
import { thingsOn } from "@/server/things/store";
import { suggestionFor } from "@/server/suggestions/store";
import { DayForm } from "./day-form";
import { DeleteDay } from "./delete-day";

/** A day's form, with the things rated on it. */
export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  await requireOwner();
  const date = parseDate((await params).date);
  if (date === null) notFound();
  const today = todayIn(getConfig().timeZone);

  if (date > today) {
    return (
      <Screen title="Not yet" lead="Days in the future can't be rated yet.">
        <Link href={`/days/${today}`} className="link">
          Back to today
        </Link>
      </Screen>
    );
  }

  const [entry, suggested, workoutKinds, tags, things] = await Promise.all([
    getDay(date),
    suggestionFor(date, today),
    workoutKindSuggestions(),
    tagSuggestions(),
    thingsOn(date),
  ]);
  return (
    <AppPage tab={date === today ? "today" : "library"} back={date === today ? "/" : "/library"}>
      <DayForm
        date={date}
        heading={formatDay(date, today)}
        isToday={date === today}
        entry={entry}
        version={entry?.version ?? null}
        suggested={suggested}
        workoutKinds={workoutKinds}
        tagSuggestions={tags}
      />
      <section aria-labelledby="on-this-day" className="mt-8">
        <h2 id="on-this-day" className="mb-3 type-l">
          On this day
        </h2>
        {things.length > 0 && (
          <ul className="mb-3 divide-y divide-line">
            {things.map((thing) => (
              <li key={thing.id}>
                <ThingRow thing={thing} kind={getKind(thing.kind)!} />
              </li>
            ))}
          </ul>
        )}
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {KINDS.map((kind) => (
            <li key={kind.key}>
              <Link href={`/things/new/${kind.key}?date=${date}`} className="link">
                Add {kind.article} {kind.noun}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {entry && <DeleteDay date={date} />}
    </AppPage>
  );
}
