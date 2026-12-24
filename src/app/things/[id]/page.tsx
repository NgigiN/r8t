import { notFound } from "next/navigation";
import { AppPage } from "@/app/_ui/app-page";
import { getKind } from "@/kinds";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { requireOwner } from "@/server/session";
import { parseThingId } from "@/server/things/ids";
import { getThing } from "@/server/things/store";
import { ThingCard } from "../_ui/thing-card";

/** A saved thing's own page. A malformed id never reaches the database. */
export default async function ThingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const id = parseThingId((await params).id);
  if (id === null) notFound();
  const thing = await getThing(id);
  const kind = thing ? getKind(thing.kind) : null;
  if (thing === null || kind === null) notFound();
  const today = todayIn(getConfig().timeZone);

  return (
    <AppPage tab="library" back="/library">
      <ThingCard thing={thing} kind={kind} today={today} />
    </AppPage>
  );
}
