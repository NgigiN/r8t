import Link from "next/link";
import { notFound } from "next/navigation";
import { AppPage } from "@/app/_ui/app-page";
import { KindIcon } from "@/app/_ui/kind-icon";
import { rateClass, starLabel } from "@/app/_ui/stars";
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
      <div className={`mb-6 rounded-day px-5 py-6 ${rateClass(thing.stars)}`}>
        <p className="mb-8 flex items-center gap-2">
          <KindIcon kind={kind} />
          {kind.label}
        </p>
        <h1 className="type-xl [overflow-wrap:anywhere]">{thing.name}</h1>
        <p className="mt-2 font-semibold">{starLabel(thing.stars)}</p>
      </div>

      {thing.why && (
        <p className="mb-6 leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{thing.why}</p>
      )}

      <dl className="mb-6 divide-y-2 divide-line border-y-2 border-line">
        <div className="flex justify-between gap-6 py-3">
          <dt className="shrink-0 text-soft">Date</dt>
          <dd className="text-right font-semibold">{formatDay(thing.date, today)}</dd>
        </div>
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-6 py-3">
            <dt className="shrink-0 text-soft">{row.label}</dt>
            <dd className="min-w-0 text-right font-semibold whitespace-pre-line [overflow-wrap:anywhere]">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      <Link href={`/things/${thing.id}/edit`} className="btn btn-quiet w-full">
        Edit
      </Link>
    </AppPage>
  );
}
