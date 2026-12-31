import { Star } from "./star";
import { starLabel } from "./stars";

/**
 * Ten radio buttons, two on each star. A tap gives the whole star and a
 * second tap takes half of it off, so every target is a full star wide; arrow
 * keys move by half a star.
 */
export function StarRow({
  value,
  onChange,
  size = "h-13 w-13",
}: {
  value: number | null;
  onChange: (halves: number) => void;
  size?: string;
}) {
  return (
    <div className="clear-left flex max-w-[440px] justify-between">
      {[1, 2, 3, 4, 5].map((star) => {
        const whole = star * 2;
        return (
          <span
            key={star}
            className="relative rounded-key has-focus-visible:outline-3 has-focus-visible:outline-current"
          >
            <Star star={star} value={value} className={size} />
            {[whole - 1, whole].map((halves) => (
              <input
                key={halves}
                type="radio"
                name="stars"
                value={halves}
                checked={value === halves}
                onChange={() => onChange(halves)}
                aria-label={starLabel(halves)}
                // The whole star is on top until it is the one given; then its half is.
                className={`absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 ${
                  halves === whole ? "z-10" : value === whole ? "z-20" : "z-0"
                }`}
              />
            ))}
          </span>
        );
      })}
    </div>
  );
}
