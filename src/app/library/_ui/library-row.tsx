"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useTransition } from "react";
import { Sign } from "@/app/_ui/sign";
import { StarChip } from "@/app/_ui/star-chip";
import { starLabel } from "@/app/_ui/stars";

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
      className={`flex min-h-17 items-center gap-3 py-3 active:opacity-60 lg:-mx-3 lg:rounded-key lg:px-3 ${
        previewed ? "lg:bg-surface" : ""
      } ${opening ? "opacity-60" : ""}`}
    >
      <StarChip stars={stars} />
      <span className="sr-only">{starLabel(stars)},</span>
      {previewed && <span className="sr-only max-lg:hidden">shown in the preview,</span>}
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-bold">
            {icon}
            <span className="truncate">{title}</span>
          </span>
          <span className="shrink-0 text-s text-soft">{date}</span>
        </span>
        <span className="line-clamp-2 leading-snug [overflow-wrap:anywhere]">{line}</span>
      </span>
      <Sign name="open" />
    </Link>
  );
}
