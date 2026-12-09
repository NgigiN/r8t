import Link from "next/link";
import { KINDS } from "@/kinds";
import type { ThingSummary } from "@/server/things/store";
import { KindIcon } from "./kind-icon";
import { starValue } from "./stars";

/** One card per kind, in registry order, each opening a new thing of that kind. */
export function KindCards({ latest }: { latest: Record<string, ThingSummary> }) {
  return (
    <div className="mb-3.5 grid grid-cols-2 gap-2.5">
      {KINDS.map((kind) => {
        const last = latest[kind.key];
        return (
          <Link
            key={kind.key}
            href={`/things/new/${kind.key}`}
            className="flex min-h-[92px] min-w-0 flex-col justify-between gap-2 rounded-card bg-surface p-3.5"
          >
            <span className="flex items-center gap-2 text-[17px] font-[650]">
              <KindIcon kind={kind} />
              {kind.label}
            </span>
            <span className="line-clamp-2 text-[13px] text-soft [overflow-wrap:anywhere]">
              {last ? (
                <>
                  Last: {last.name}, {starValue(last.stars)}
                  <span className="sr-only"> stars</span>
                </>
              ) : (
                "Nothing yet"
              )}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
