"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import { StarRow } from "./star-row";
import { rateClass, starWord, WORDS } from "./stars";

/**
 * The rating panel. It takes the rating's colour, spreading from the tap:
 * that change is the page's one motion.
 */
export function StarPicker({
  prompt,
  hidePrompt = false,
  value,
  onChange,
  describe = starWord,
  hint = "Tap a star. Tap it again for a half.",
  showWords = false,
  top,
  children,
  className = "mb-4",
}: {
  prompt: string;
  /** For a page whose heading already asks. */
  hidePrompt?: boolean;
  value: number | null;
  onChange: (halves: number) => void;
  /** The words under the stars: a day's ("A good day") unless given. */
  describe?: (halves: number) => string;
  /** Shown until a star is given. */
  hint?: string;
  /** A word under each star, for someone new to the scale. */
  showWords?: boolean;
  /** Above the stars, on the rating's colour. */
  top?: ReactNode;
  /** Below the stars, on the rating's colour. */
  children?: ReactNode;
  className?: string;
}) {
  const [tap, setTap] = useState<CSSProperties>();
  // The colour the new one spreads over; null until a star is given here.
  const [before, setBefore] = useState<string | null>(null);
  const colour = value === null ? "bg-surface text-ink" : rateClass(value);
  return (
    <fieldset
      className={`relative isolate min-w-0 overflow-hidden rounded-day px-4 py-6 lg:px-6 ${colour} ${className}`}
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
      {top}
      <StarRow
        value={value}
        onChange={(halves) => {
          setBefore(colour);
          onChange(halves);
        }}
      />
      {showWords && (
        <div aria-hidden className="mt-2 flex max-w-[440px] justify-between text-s font-semibold">
          {WORDS.map((word) => (
            <span key={word} className="w-13 text-center">
              {word}
            </span>
          ))}
        </div>
      )}
      <p className={`mt-4 ${value === null ? "type-l" : "type-xl"}`}>
        {value === null ? hint : describe(value)}
      </p>
      {children}
    </fieldset>
  );
}
