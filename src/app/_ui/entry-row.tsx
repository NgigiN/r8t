import type { ReactNode } from "react";
import { Sign } from "./sign";
import { StarChip } from "./star-chip";
import { starLabel } from "./stars";

export const ENTRY_ROW = "flex min-h-17 items-center gap-3 py-3 active:opacity-60";

/** What a link to a rated day or thing holds: its stars, its name and date, and the owner's own line. */
export function EntryRow({
  stars,
  note,
  icon,
  title,
  date,
  line,
}: {
  stars: number;
  /** Something only a screen reader is told, after the stars. */
  note?: ReactNode;
  icon?: ReactNode;
  title: string;
  date?: string;
  line: string;
}) {
  return (
    <>
      <StarChip stars={stars} />
      <span className="sr-only">{starLabel(stars)},</span>
      {note}
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-bold">
            {icon}
            <span className="truncate">{title}</span>
          </span>
          {date && <span className="shrink-0 text-s text-soft">{date}</span>}
        </span>
        <span className="line-clamp-2 leading-snug [overflow-wrap:anywhere]">{line}</span>
      </span>
      <Sign name="open" />
    </>
  );
}
