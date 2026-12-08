"use client";

import { STAR_CLASSES, starBand, starLabel, starWord } from "./stars";

const FILL = { none: "w-0", half: "w-1/2", full: "w-full" } as const;

function fill(star: number, value: number | null): keyof typeof FILL {
  const halves = value ?? 0;
  if (halves >= star * 2) return "full";
  return halves === star * 2 - 1 ? "half" : "none";
}

/**
 * The rating panel: ten radio buttons, two over each star, so a tap on the
 * left half gives a half star and arrow keys move by half a star. The panel
 * takes the colour of the rating; that change is the page's one motion.
 */
export function StarPicker({
  prompt,
  value,
  onChange,
  describe = starWord,
}: {
  prompt: string;
  value: number | null;
  onChange: (halves: number) => void;
  /** The words under the stars: a day's ("A good day") unless given. */
  describe?: (halves: number) => string;
}) {
  const colours = value === null ? "bg-surface text-ink" : STAR_CLASSES[starBand(value)];
  return (
    <fieldset className={`min-w-0 mb-4 rounded-panel px-5 py-5 transition-colors duration-200 ${colours}`}>
      <legend className="float-left mb-2 w-full text-[15px] opacity-85">{prompt}</legend>
      <div className="clear-left flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <div key={star} className="relative h-12 w-12 text-[44px] leading-12">
            <span aria-hidden className="absolute inset-0 opacity-35">
              ★
            </span>
            <span
              aria-hidden
              className={`absolute inset-y-0 left-0 overflow-hidden ${FILL[fill(star, value)]}`}
            >
              ★
            </span>
            {[star * 2 - 1, star * 2].map((halves) => (
              <label key={halves} className={`absolute inset-y-0 w-1/2 ${halves % 2 ? "left-0" : "right-0"}`}>
                <input
                  type="radio"
                  name="stars"
                  value={halves}
                  checked={value === halves}
                  onChange={() => onChange(halves)}
                  aria-label={starLabel(halves)}
                  className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0"
                />
                <span className="absolute inset-0 rounded-md peer-focus-visible:outline-3 peer-focus-visible:outline-current" />
              </label>
            ))}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[28px] leading-tight font-bold">
        {value === null ? "Tap a star" : describe(value)}
      </p>
    </fieldset>
  );
}
