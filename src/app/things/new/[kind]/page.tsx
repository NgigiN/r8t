import { notFound } from "next/navigation";
import { getKind } from "@/kinds";
import { getConfig } from "@/server/config";
import { parseDate, todayIn } from "@/server/days/dates";
import { requireOwner } from "@/server/session";
import { ThingPage } from "../../_ui/thing-page";

/** A new thing of one kind, dated by `?date=` when it is a real date up to today, else today. */
export default async function NewThingPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  await requireOwner();
  const kind = getKind((await params).kind);
  if (kind === null) notFound();
  const today = todayIn(getConfig().timeZone);
  const { date: raw } = await searchParams;
  const asked = typeof raw === "string" ? parseDate(raw) : null;
  const defaultDate = asked !== null && asked <= today ? asked : today;
  return <ThingPage kind={kind} thing={null} today={today} defaultDate={defaultDate} />;
}
