import Link from "next/link";
import { KindIcon } from "@/app/_ui/kind-icon";
import type { Kind } from "@/kinds/types";
import { getConfig } from "@/server/config";
import { tagSuggestions } from "@/server/days/store";
import { costInputValue } from "@/server/things/cost";
import { listSuggestions } from "@/server/things/store";
import type { SavedThing } from "@/server/things/store";
import { DeleteThing } from "./delete-thing";
import { ThingForm } from "./thing-form";

/** Past values for each of the kind's list fields, by field key. */
async function listSuggestionsFor(kind: Kind): Promise<Record<string, string[]>> {
  const lists = kind.fields.filter((field) => field.type === "list");
  const values = await Promise.all(lists.map((field) => listSuggestions(kind.key, field.key)));
  return Object.fromEntries(lists.map((field, i) => [field.key, values[i]!]));
}

/** The page for a new thing (`thing` null) or a saved one, as the day page is laid out. */
export async function ThingPage({
  kind,
  thing,
  today,
  defaultDate,
}: {
  kind: Kind;
  thing: SavedThing | null;
  today: string;
  defaultDate: string;
}) {
  const [tags, lists] = await Promise.all([tagSuggestions(), listSuggestionsFor(kind)]);
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-12">
      <Link href="/" className="text-soft underline">
        Home
      </Link>
      <h1 className="mt-6 mb-4 flex items-start gap-2 text-[26px] leading-tight font-bold tracking-[-0.01em] [overflow-wrap:anywhere]">
        <KindIcon kind={kind} className="mt-1 h-6 w-6" />
        <span className="min-w-0">{thing ? thing.name : `Rate ${kind.article} ${kind.noun}`}</span>
      </h1>
      <ThingForm
        kind={kind}
        id={thing?.id ?? null}
        entry={thing}
        version={thing?.version ?? null}
        today={today}
        defaultDate={defaultDate}
        costText={thing?.cost ? costInputValue(thing.cost.minor, thing.cost.currency) : ""}
        defaultCurrency={getConfig().defaultCurrency}
        tagSuggestions={tags}
        listSuggestions={lists}
      />
      {thing && <DeleteThing id={thing.id} noun={kind.noun} />}
    </main>
  );
}
