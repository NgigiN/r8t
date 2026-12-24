/** r8t's own icons, on a 20 by 20 grid. Solid shapes are filled; signs are drawn as a line. */
const SOLID = {
  today:
    "M6.4 1.5h7.2a2.4 2.4 0 0 1 2.4 2.4v1.2a2.4 2.4 0 0 1-2.4 2.4h-7.2a2.4 2.4 0 0 1-2.4-2.4v-1.2a2.4 2.4 0 0 1 2.4-2.4z M5.7 9h8.6a3.2 3.2 0 0 1 3.2 3.2v3.1a3.2 3.2 0 0 1-3.2 3.2h-8.6a3.2 3.2 0 0 1-3.2-3.2v-3.1a3.2 3.2 0 0 1 3.2-3.2z",
  library:
    "M3.5 2.5h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z M10.7 4h6.3a1.5 1.5 0 0 1 1.5 1.5v0a1.5 1.5 0 0 1-1.5 1.5h-6.3a1.5 1.5 0 0 1-1.5-1.5v-0a1.5 1.5 0 0 1 1.5-1.5z M3.5 11.5h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z M10.7 13h6.3a1.5 1.5 0 0 1 1.5 1.5v0a1.5 1.5 0 0 1-1.5 1.5h-6.3a1.5 1.5 0 0 1-1.5-1.5v-0a1.5 1.5 0 0 1 1.5-1.5z",
  reviews:
    "M9 1.5h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M15.3 1.5h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M2.7 7.6h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M9 7.6h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M15.3 7.6h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M2.7 13.7h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z M9 13.7h2a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1-1.6 1.6h-2a1.6 1.6 0 0 1-1.6-1.6v-1.8a1.6 1.6 0 0 1 1.6-1.6z",
  more: "M3.1 7.6h1.6a1.6 1.6 0 0 1 1.6 1.6v1.6a1.6 1.6 0 0 1-1.6 1.6h-1.6a1.6 1.6 0 0 1-1.6-1.6v-1.6a1.6 1.6 0 0 1 1.6-1.6z M9.2 7.6h1.6a1.6 1.6 0 0 1 1.6 1.6v1.6a1.6 1.6 0 0 1-1.6 1.6h-1.6a1.6 1.6 0 0 1-1.6-1.6v-1.6a1.6 1.6 0 0 1 1.6-1.6z M15.3 7.6h1.6a1.6 1.6 0 0 1 1.6 1.6v1.6a1.6 1.6 0 0 1-1.6 1.6h-1.6a1.6 1.6 0 0 1-1.6-1.6v-1.6a1.6 1.6 0 0 1 1.6-1.6z",
} as const;
const LINE = {
  back: "M12.5 4l-6 6 6 6",
  open: "M7.5 4l6 6-6 6",
  fold: "M4 7.5l6 6 6-6",
  search:
    "M6.7 2.5h2.6a4.2 4.2 0 0 1 4.2 4.2v2.6a4.2 4.2 0 0 1-4.2 4.2h-2.6a4.2 4.2 0 0 1-4.2-4.2v-2.6a4.2 4.2 0 0 1 4.2-4.2z M13.5 13.5l4 4",
  add: "M10 3.5v13M3.5 10h13",
} as const;

/** Decoration beside a word, so hidden from screen readers. */
export function Sign({
  name,
  className = "h-5 w-5",
}: {
  name: keyof typeof SOLID | keyof typeof LINE;
  className?: string;
}) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={`shrink-0 ${className}`}>
      {name in SOLID ? (
        <path fill="currentColor" d={SOLID[name as keyof typeof SOLID]} />
      ) : (
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          d={LINE[name as keyof typeof LINE]}
        />
      )}
    </svg>
  );
}
