import { formatMinutes } from "@/app/reviews/_ui/format";

/** A value the owner's phone worked out, which counts only once they take it. */
export function FromPhone({
  minutes,
  label,
  onUse,
}: {
  minutes: number;
  /** What it is, for a screen reader: "Sleep". */
  label: string;
  onUse: (hours: string, minutes: string) => void;
}) {
  return (
    <p className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
      <span className="text-soft">From your phone: {formatMinutes(minutes)}</span>
      <button
        type="button"
        className="link"
        aria-label={`Use it: ${label}, ${formatMinutes(minutes)}`}
        onClick={() => onUse(String(Math.floor(minutes / 60)), String(minutes % 60))}
      >
        Use it
      </button>
    </p>
  );
}
