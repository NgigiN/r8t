import type { Band } from "@/server/reviews/figures";
import { Average } from "./average";
import { NOT_ENOUGH } from "./format";

/** Average stars on the days in each band, or why there is no number yet. */
export function BandList({ bands }: { bands: Band[] }) {
  return (
    <ul className="grid gap-2">
      {bands.map((band) => (
        <li
          key={band.label}
          className="flex items-center justify-between gap-3 rounded-card bg-surface px-4 py-3"
        >
          <span className="font-semibold">{band.label}</span>
          {band.average === null ? (
            <span className="text-right text-soft">{NOT_ENOUGH}</span>
          ) : (
            <span className="text-right">
              <Average stars={band.average} />
              <span className="block text-[13px] text-soft">over {band.days} days</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
