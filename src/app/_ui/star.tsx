const STAR = "M24 5L30.1 17.1L43.5 19.2L33.9 28.7L36 42.1L24 35.9L12 42.1L14.1 28.7L4.5 19.2L17.9 17.1z";
const LEFT_HALF = "M24 5L24 35.9L12 42.1L14.1 28.7L4.5 19.2L17.9 17.1z";

/** The first to fifth star of a rating: whole, half or empty. Decoration beside its words. */
export function Star({
  star,
  value,
  className,
}: {
  star: number;
  /** Half stars, or null before a rating. */
  value: number | null;
  className: string;
}) {
  const full = (value ?? 0) >= star * 2;
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={`overflow-visible ${className}`} strokeLinejoin="round">
      <path d={STAR} fill={full ? "currentColor" : "none"} stroke="currentColor" strokeWidth={3} />
      {value === star * 2 - 1 && <path d={LEFT_HALF} fill="currentColor" />}
    </svg>
  );
}
