import Link from "next/link";
import { KindIcon } from "@/app/_ui/kind-icon";
import { StarChip } from "@/app/_ui/star-chip";
import { starLabel } from "@/app/_ui/stars";
import type { Kind } from "@/kinds/types";
import type { ThingSummary } from "@/server/things/store";

/** A thing in a list: its stars as a coloured chip, its name, its kind, and its date where the list has none. */
export function ThingRow({ thing, kind, date }: { thing: ThingSummary; kind: Kind; date?: string }) {
  return (
    <Link href={`/things/${thing.id}`} className="flex items-center gap-3 py-3 active:opacity-60">
      <StarChip stars={thing.stars} />
      <span className="sr-only">{starLabel(thing.stars)},</span>
      <span className="min-w-0">
        <span className="block font-semibold [overflow-wrap:anywhere]">{thing.name}</span>
        <span className="flex items-center gap-1.5 text-soft">
          <KindIcon kind={kind} className="h-4 w-4" />
          <span className="sr-only">{kind.label}</span>
          {date ?? <span aria-hidden>{kind.label}</span>}
        </span>
      </span>
    </Link>
  );
}
