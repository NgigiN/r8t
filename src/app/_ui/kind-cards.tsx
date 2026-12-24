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
            className="btn btn-quiet min-h-17 w-full flex-col gap-1 px-0 text-s font-stretch-[86%]"
          >
            <KindIcon kind={kind} className="h-5 w-5" />
            {kind.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
