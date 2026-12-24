"use client";

import { formatMonth } from "@/server/days/dates";
import { Sign } from "./sign";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** An arrow to the earlier or later month or year. It keeps focus when there is nowhere further to go. */
export function Step({
  sign,
  label,
  off,
  onStep,
}: {
  sign: "back" | "open";
  label: string;
  off: boolean;
  onStep: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off}
      onClick={() => {
        if (!off) onStep();
      }}
      className={`flex h-11 w-11 items-center justify-center rounded-key ${off ? "cursor-default opacity-30" : "cursor-pointer active:opacity-60"}`}
    >
      <Sign name={sign} />
    </button>
  );
}

/** The twelve months of a year to pick from, with arrows to the years either side. Months are YYYY-MM. */
export function MonthGrid({
  year,
  shown,
  first,
  last,
  onYear,
  isOff,
  onPick,
}: {
  year: number;
  /** The month the page is on; `data-cursor` marks it for the keyboard. */
  shown: string;
  first: number;
  last: number;
  onYear: (year: number) => void;
  isOff: (month: string) => boolean;
  onPick: (month: string) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between">
        <p aria-live="polite" className="px-2 type-l">
          {year}
        </p>
        <span className="flex">
          <Step sign="back" label="Earlier year" off={year <= first} onStep={() => onYear(year - 1)} />
          <Step sign="open" label="Later year" off={year >= last} onStep={() => onYear(year + 1)} />
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 p-1">
        {MONTHS.map((short, i) => {
          const month = `${year}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={short}
              type="button"
              disabled={isOff(month)}
              data-cursor={month === shown ? "" : undefined}
              aria-label={formatMonth(`${month}-01`)}
              aria-pressed={month === shown}
              onClick={() => onPick(month)}
              className="chip px-1"
            >
              {short}
            </button>
          );
        })}
      </div>
    </>
  );
}
