import { notFound } from "next/navigation";
import { getKind } from "@/kinds";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { requireOwner } from "@/server/session";
import { parseThingId } from "@/server/things/ids";
import { getThing } from "@/server/things/store";
import { ThingView } from "../../_ui/thing-view";

/** A saved thing's form, to edit or delete it; `?add=why` starts at its why. A malformed id never reaches the database. */
export default async function ThingEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ add?: string | string[] }>;
}) {
  await requireOwner();
  const id = parseThingId((await params).id);
  if (id === null) notFound();
  const thing = await getThing(id);
  const kind = thing ? getKind(thing.kind) : null;
  if (thing === null || kind === null) notFound();
  const today = todayIn(getConfig().timeZone);
  const startAtWhy = (await searchParams).add === "why";
  return (
    <ThingView kind={kind} thing={thing} today={today} defaultDate={thing.date} startAtWhy={startAtWhy} />
  );
}
