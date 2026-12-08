import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen } from "@/app/_ui/screen";
import { getConfig } from "@/server/config";
import { formatDay, parseDate, todayIn } from "@/server/days/dates";
import { getDay, tagSuggestions, workoutKindSuggestions } from "@/server/days/store";
import { requireOwner } from "@/server/session";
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

  const [entry, workoutKinds, tags] = await Promise.all([
    getDay(date),
    workoutKindSuggestions(),
    tagSuggestions(),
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
      {entry && <DeleteDay date={date} />}
    </main>
  );
}
