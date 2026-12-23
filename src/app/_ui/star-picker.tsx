"use client";

import { type CSSProperties, useState } from "react";
import { rateClass, starLabel, starWord } from "./stars";

const STAR = "M24 5L30.1 17.1L43.5 19.2L33.9 28.7L36 42.1L24 35.9L12 42.1L14.1 28.7L4.5 19.2L17.9 17.1z";
const LEFT_HALF = "M24 5L24 35.9L12 42.1L14.1 28.7L4.5 19.2L17.9 17.1z";

function Star({ fill }: { fill: "none" | "half" | "full" }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-13 w-13 overflow-visible" strokeLinejoin="round">
      <path d={STAR} fill={fill === "full" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={3} />
      {fill === "half" && <path d={LEFT_HALF} fill="currentColor" />}
    </svg>
  );
}

function fillOf(star: number, value: number | null) {
  if ((value ?? 0) >= star * 2) return "full";
  return value === star * 2 - 1 ? "half" : "none";
}

/**
 * The rating panel: ten radio buttons, two on each star. A tap gives the whole
 * star and a second tap takes half of it off, so every target is a full star
 * wide; arrow keys move by half a star. The panel takes the rating's colour,
 * spreading from the tap: that change is the page's one motion.
 */
export function StarPicker({
  prompt,
  hidePrompt = false,
  value,
  onChange,
  describe = starWord,
}: {
  prompt: string;
  /** For a page whose heading already asks. */
  hidePrompt?: boolean;
  value: number | null;
  onChange: (halves: number) => void;
  /** The words under the stars: a day's ("A good day") unless given. */
  describe?: (halves: number) => string;
}) {
  const [tap, setTap] = useState<CSSProperties>();
  // The colour the new one spreads over; null until a star is given here.
  const [before, setBefore] = useState<string | null>(null);
  const colour = value === null ? "bg-surface text-ink" : rateClass(value);
  return (
    <fieldset
      className={`relative isolate mb-4 min-w-0 overflow-hidden rounded-day px-4 py-6 ${colour}`}
      onPointerDown={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        setTap({
          "--from-x": `${event.clientX - box.left}px`,
          "--from-y": `${event.clientY - box.top}px`,
        } as CSSProperties);
      }}
      onKeyDown={() => setTap(undefined)}
    >
      {before !== null && (
        <>
          <span aria-hidden className={`absolute inset-0 -z-10 ${before}`} />
          <span aria-hidden key={value} className={`flood absolute inset-0 -z-10 ${colour}`} style={tap} />
        </>
      )}
      <legend className={hidePrompt ? "sr-only" : "type-l float-left mb-4 w-full"}>{prompt}</legend>
      <div className="clear-left flex justify-between">
        {[1, 2, 3, 4, 5].map((star) => {
          const whole = star * 2;
          return (
            <span
              key={star}
              className="relative rounded-key has-focus-visible:outline-3 has-focus-visible:outline-current"
            >
              <Star fill={fillOf(star, value)} />
              {[whole - 1, whole].map((halves) => (
                <input
                  key={halves}
                  type="radio"
                  name="stars"
                  value={halves}
                  checked={value === halves}
                  onChange={() => {
                    setBefore(colour);
                    onChange(halves);
                  }}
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
      <p className={`mt-4 ${value === null ? "" : "type-xl"}`}>
        {value === null ? "Tap a star. Tap it again for half." : describe(value)}
      </p>
    </fieldset>
  );
}
