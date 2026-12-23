import Link from "next/link";
import { StarChip } from "./star-chip";
import { starLabel } from "./stars";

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
    <Link href={href} className="flex items-center gap-3 py-3 active:opacity-60">
      <StarChip stars={stars} />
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
