"use client";

import { useState } from "react";
import { StarPicker } from "./star-picker";
import { STAR_CLASSES, starBand } from "./stars";

// An invented month up to yesterday, in half stars. The visitor's rating is its last day.
const MONTH = [7, 6, 8, 5, 7, 9, 10, 6, 3, 5, 7, 8, 8, 9, 6, 7, 4, 2, 5, 7, 8, 10, 9, 7, 6, 8, 7];

/** The app's own stars over an invented month: rating the day colours its square. Nothing is saved. */
export function LandingDemo() {
  const [stars, setStars] = useState<number | null>(null);
  return (
    <div>
      <div aria-hidden className="mb-4 grid grid-cols-7 gap-1.5">
        {[...MONTH, stars].map((day, i) => (
          <span
            // A new key restarts the pop when the last square takes a colour.
            key={i === MONTH.length ? `today-${stars}` : i}
            className={`h-9 rounded-[10px] sm:h-11 ${
              day === null ? "border-2 border-dashed border-soft" : STAR_CLASSES[starBand(day)]
            } ${i === MONTH.length && day !== null ? "square-pop" : ""}`}
          />
        ))}
      </div>
      <StarPicker prompt="Try it. How was today?" value={stars} onChange={setStars} />
    </div>
  );
}
