import Link from "next/link";
import { notFound } from "next/navigation";
import { AppPage } from "@/app/_ui/app-page";
import { KindIcon } from "@/app/_ui/kind-icon";
import { STAR_CLASSES, starBand, starLabel } from "@/app/_ui/stars";
import { getKind } from "@/kinds";
import { detailRows } from "@/kinds/details";
import { getConfig } from "@/server/config";
import { formatDay, todayIn } from "@/server/days/dates";
import { requireOwner } from "@/server/session";
import { formatCost } from "@/server/things/cost";
import { parseThingId } from "@/server/things/ids";
import { getThing } from "@/server/things/store";

/** A saved thing, to read: only what was filled in. A malformed id never reaches the database. */
export default async function ThingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const id = parseThingId((await params).id);
  if (id === null) notFound();
  const thing = await getThing(id);
  const kind = thing ? getKind(thing.kind) : null;
  if (thing === null || kind === null) notFound();
  const today = todayIn(getConfig().timeZone);

  const rows = detailRows(kind, thing.details);
  if (thing.again !== null) rows.push({ label: kind.againLabel, value: thing.again ? "Yes" : "No" });
  if (thing.cost) rows.push({ label: "Cost", value: formatCost(thing.cost.minor, thing.cost.currency) });
  if (thing.tags.length > 0) rows.push({ label: "Tags", value: thing.tags.join(", ") });

  return (
    <AppPage tab="library" back="/library">
      <div className={`mb-6 rounded-panel px-5 py-6 ${STAR_CLASSES[starBand(thing.stars)]}`}>
        <p className="mb-8 flex items-center gap-2">
          <KindIcon kind={kind} />
          {kind.label}
        </p>
        <h1 className="text-[34px] leading-[1.05] font-bold tracking-[-0.02em] [overflow-wrap:anywhere]">
          {thing.name}
        </h1>
        <p className="mt-2 text-[17px] font-semibold">{starLabel(thing.stars)}</p>
      </div>

      {thing.why && (
        <p className="mb-6 text-[19px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">
          {thing.why}
        </p>
      )}

      <dl className="mb-6 divide-y divide-line border-y border-line">
        <div className="flex justify-between gap-6 py-3">
          <dt className="shrink-0 text-soft">Date</dt>
          <dd className="text-right">{formatDay(thing.date, today)}</dd>
        </div>
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-6 py-3">
            <dt className="shrink-0 text-soft">{row.label}</dt>
            <dd className="min-w-0 text-right whitespace-pre-line [overflow-wrap:anywhere]">{row.value}</dd>
          </div>
        ))}
      </dl>

      <Link
        href={`/things/${thing.id}/edit`}
        className="flex min-h-12 items-center justify-center rounded-card bg-surface font-semibold active:opacity-60"
      >
        Edit
      </Link>
    </AppPage>
  );
}
