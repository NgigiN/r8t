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
import { DayForm } from "./day-form";
import { DeleteDay } from "./delete-day";

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  await requireOwner();
  const date = parseDate((await params).date);
  if (date === null) notFound();
  const today = todayIn(getConfig().timeZone);

  if (date > today) {
    return (
      <Screen title="Not yet" lead="Days in the future can't be rated yet.">
        <Link href={`/days/${today}`} className="font-semibold underline">
          Back to today
        </Link>
      </Screen>
    );
  }

  const [entry, workoutKinds, tags, things] = await Promise.all([
    getDay(date),
    workoutKindSuggestions(),
    tagSuggestions(),
    thingsOn(date),
  ]);
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-12">
      <Link href="/" className="text-soft underline">
        Home
      </Link>
      <h1 className="mt-6 mb-3 text-[15px] text-soft">{formatDay(date, today)}</h1>
      <DayForm
        date={date}
        isToday={date === today}
        entry={entry}
        version={entry?.version ?? null}
        workoutKinds={workoutKinds}
        tagSuggestions={tags}
      />
      <section aria-labelledby="on-this-day" className="mt-8">
        <h2 id="on-this-day" className="mb-3 text-[17px] font-bold">
          On this day
        </h2>
        {things.length > 0 && (
          <ul className="mb-3 grid gap-2.5">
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
              <Link href={`/things/new/${kind.key}?date=${date}`} className="font-semibold underline">
                Add {kind.article} {kind.noun}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {entry && <DeleteDay date={date} />}
    </main>
  );
}
