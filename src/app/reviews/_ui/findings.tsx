import { rateClass } from "@/app/_ui/stars";
import type { ReviewFigures, Side } from "@/server/reviews/figures";
import { averageHalves, formatAverage, orList } from "./format";

function FindingSide({ side }: { side: Side }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-key type-l type-num ${rateClass(averageHalves(side.average))}`}
      >
        {formatAverage(side.average)}
        <span className="sr-only"> stars</span>
      </span>
      <span className="min-w-0 leading-snug">
        <span className="block font-bold [overflow-wrap:anywhere]">{side.label}</span>
        <span className="text-soft">{side.days} days</span>
      </span>
    </li>
  );
}

/** What went with the better or harder days, and one line for what cannot be said. */
export function Findings({
  findings,
  tooFew,
  current,
}: { current: boolean } & Pick<ReviewFigures, "findings" | "tooFew">) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {findings.map(({ title, sides }) => (
        <section key={title} aria-label={title}>
          <h2 className="mb-3 type-l [overflow-wrap:anywhere]">{title}</h2>
          <ul className="grid grid-cols-2 gap-3">
            {sides.map((side) => (
              <FindingSide key={side.label} side={side} />
            ))}
          </ul>
        </section>
      ))}
      {tooFew.length > 0 && (
        <p className="text-soft">
          Too few days {current ? "yet " : ""}to say anything about {orList(tooFew)}.
        </p>
      )}
    </div>
  );
}
