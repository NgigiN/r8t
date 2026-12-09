import type { Kind } from "@/kinds/types";

/** A kind's outline icon, beside its name: decoration, so hidden from screen readers. */
export function KindIcon({ kind, className = "h-5 w-5" }: { kind: Kind; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={kind.icon} />
    </svg>
  );
}
