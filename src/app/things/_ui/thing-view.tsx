import { AppPage } from "@/app/_ui/app-page";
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
export async function ThingView({
  kind,
  thing,
  today,
  defaultDate,
  startAtWhy = false,
}: {
  kind: Kind;
  thing: SavedThing | null;
  today: string;
  defaultDate: string;
  startAtWhy?: boolean;
}) {
  const [tags, lists] = await Promise.all([tagSuggestions(), listSuggestionsFor(kind)]);
  return (
    <AppPage tab="library" back={thing ? `/things/${thing.id}` : "/library"}>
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
        startAtWhy={startAtWhy}
      />
      {thing && <DeleteThing id={thing.id} noun={kind.noun} />}
    </AppPage>
  );
}
