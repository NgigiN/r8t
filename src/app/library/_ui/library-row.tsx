"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useTransition } from "react";
import { ENTRY_ROW, EntryRow } from "@/app/_ui/entry-row";

/** Where the library has room for the preview: Tailwind's lg. */
const PREVIEW_FITS = "(min-width: 64rem)";

/**
 * A rated day or thing in the library: its stars, its name and date, and the
 * owner's own line. It links to its page. Where the preview fits, a plain
 * click shows it there instead, and `previewHref` holds that choice.
 */
export function LibraryRow({
  href,
  previewHref,
  previewed,
  stars,
  icon,
  title,
  date,
  line,
}: {
  href: string;
  previewHref: string;
  previewed: boolean;
  stars: number;
  icon?: ReactNode;
  title: string;
  date: string;
  line: string;
}) {
  const router = useRouter();
  const [opening, startOpening] = useTransition();
  return (
    <Link
      href={href}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!window.matchMedia(PREVIEW_FITS).matches) return;
        event.preventDefault();
        startOpening(() => router.replace(previewHref, { scroll: false }));
      }}
      className={`${ENTRY_ROW} lg:-mx-3 lg:rounded-key lg:px-3 ${
        previewed ? "lg:bg-surface" : ""
      } ${opening ? "opacity-60" : ""}`}
    >
      <EntryRow
        stars={stars}
        note={previewed && <span className="sr-only max-lg:hidden">shown in the preview,</span>}
        icon={icon}
        title={title}
        date={date}
        line={line}
      />
    </Link>
  );
}
