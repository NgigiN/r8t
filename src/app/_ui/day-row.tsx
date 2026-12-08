import Link from "next/link";
import { STAR_CLASSES, starBand, starLabel, starValue } from "./stars";

/** A rated day in a list: its stars as a coloured chip, a title, and the first line of a note. */
export function DayRow({
  href,
  stars,
  title,
  detail,
}: {
  href: string;
  stars: number;
  title: string;
  detail: string | null;
}) {
  return (
    <Link href={href} className="flex items-start gap-3 rounded-card bg-surface px-4 py-3">
      <span
        aria-hidden
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-card font-bold ${
          STAR_CLASSES[starBand(stars)]
        }`}
      >
        {starValue(stars)}
      </span>
      <span className="sr-only">{starLabel(stars)},</span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {detail && (
          <span className="line-clamp-1 text-soft [overflow-wrap:anywhere]">{detail.split("\n")[0]}</span>
        )}
      </span>
    </Link>
  );
}
