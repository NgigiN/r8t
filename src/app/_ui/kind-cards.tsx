import Link from "next/link";
import { KINDS } from "@/kinds";
import { KindIcon } from "./kind-icon";

/** One button per kind, in registry order, each opening a new thing of that kind. */
export function KindCards() {
  return (
    <ul className="grid grid-cols-4 gap-2">
      {KINDS.map((kind) => (
        <li key={kind.key} className="min-w-0">
          <Link
            href={`/things/new/${kind.key}`}
            className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-card bg-surface text-[13px] font-semibold active:opacity-60"
          >
            <KindIcon kind={kind} className="h-6 w-6" />
            {kind.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
