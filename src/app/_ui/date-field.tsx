"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { FIRST_DATE, formatDay } from "@/server/days/dates";
import { addMonths, clampDate, keyMove, monthWeeks, WEEKDAYS } from "./calendar";
import { FieldError } from "./entry-fields";
import { Sign } from "./sign";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthTitle(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** An arrow to the earlier or later month or year. It keeps focus when there is nowhere further to go. */
function Step({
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

/**
 * A date up to today, written in words, that opens a calendar under itself.
 * The month's name opens the months, for a date years back. In the calendar
 * the arrow keys move by day and week, Page Up and Page Down by month (with
 * Shift, by year), and Escape closes it. `name` carries YYYY-MM-DD.
 */
export function DateField({
  label,
  name,
  value,
  onChange,
  today,
  error,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (date: string) => void;
  today: string;
  error?: string;
}) {
  const id = useId();
  const [view, setView] = useState<"closed" | "days" | "months">("closed");
  // The day the keyboard is on; its month is the one shown.
  const [cursor, setCursor] = useState(value);
  const field = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Set when the keyboard should follow the cursor once it is drawn.
  const follow = useRef(false);

  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    panel.current?.querySelector<HTMLElement>("[data-cursor]")?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [view, cursor]);

  const show = (next: "days" | "months", date: string) => {
    follow.current = true;
    setCursor(clampDate(date, today));
    setView(next);
  };
  const close = () => {
    setView("closed");
    field.current?.focus();
  };

  const onDayKey = (event: KeyboardEvent) => {
    const to = keyMove(cursor, event.key, event.shiftKey);
    if (to === null) return;
    event.preventDefault();
    const next = clampDate(to, today);
    if (next !== cursor) show("days", next);
  };

  const month = cursor.slice(0, 7);
  const year = cursor.slice(0, 4);
  const step = (months: number) => setCursor(clampDate(addMonths(cursor, months), today));

  return (
    <div
      className="mb-6"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || view === "closed") return;
        event.preventDefault();
        close();
      }}
    >
      <input type="hidden" name={name} value={value} />
      <span id={`${id}-label`} className="mb-1.5 block font-bold">
        {label}
      </span>
      <button
        ref={field}
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={view !== "closed"}
        aria-controls={`${id}-calendar`}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (view === "closed" ? show("days", value) : setView("closed"))}
        className="field flex w-full cursor-pointer items-center justify-between gap-3 text-left"
      >
        <span id={`${id}-value`}>{formatDay(value, today)}</span>
        <Sign
          name="fold"
          className={`h-4 w-4 transition-transform duration-150 ${view === "closed" ? "" : "rotate-180"}`}
        />
      </button>
      <FieldError id={`${id}-error`} message={error} />

      <div
        id={`${id}-calendar`}
        ref={panel}
        hidden={view === "closed"}
        role="group"
        aria-label={`Choose the ${label.toLowerCase()}`}
        className="reveal mt-2 rounded-key bg-surface p-2 shadow-[inset_0_0_0_2px_var(--edge)]"
      >
        {view === "days" && (
          <>
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label={`${monthTitle(cursor)}, choose another month`}
                onClick={() => show("months", cursor)}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-key px-2 text-left type-l active:opacity-60"
              >
                {monthTitle(cursor)}
                <Sign name="fold" className="h-4 w-4" />
              </button>
              <span className="flex">
                <Step
                  sign="back"
                  label="Earlier month"
                  off={month === FIRST_DATE.slice(0, 7)}
                  onStep={() => step(-1)}
                />
                <Step
                  sign="open"
                  label="Later month"
                  off={month === today.slice(0, 7)}
                  onStep={() => step(1)}
                />
              </span>
            </div>
            <p aria-live="polite" className="sr-only">
              {monthTitle(cursor)}
            </p>
            <table role="grid" aria-label={monthTitle(cursor)} className="w-full table-fixed text-center">
              <thead>
                <tr>
                  {WEEKDAYS.map((day) => (
                    <th key={day} scope="col" className="h-8 text-s font-semibold text-soft">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody onKeyDown={onDayKey}>
                {monthWeeks(cursor).map((week, i) => (
                  <tr key={i}>
                    {week.map((date, j) =>
                      date === null ? (
                        <td key={j} />
                      ) : (
                        <td key={j} aria-selected={date === value} className="p-0">
                          <button
                            type="button"
                            disabled={date > today}
                            data-cursor={date === cursor ? "" : undefined}
                            tabIndex={date === cursor ? 0 : -1}
                            aria-label={formatDay(date, today)}
                            aria-current={date === today ? "date" : undefined}
                            onClick={() => {
                              onChange(date);
                              close();
                            }}
                            className="calendar-day type-num"
                          >
                            {Number(date.slice(8))}
                          </button>
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {view === "months" && (
          <>
            <div className="flex items-center justify-between">
              <p aria-live="polite" className="px-2 type-l">
                {year}
              </p>
              <span className="flex">
                <Step
                  sign="back"
                  label="Earlier year"
                  off={year === FIRST_DATE.slice(0, 4)}
                  onStep={() => step(-12)}
                />
                <Step
                  sign="open"
                  label="Later year"
                  off={year === today.slice(0, 4)}
                  onStep={() => step(12)}
                />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1">
              {MONTHS.map((short, i) => {
                const first = `${year}-${String(i + 1).padStart(2, "0")}-01`;
                const shown = first.slice(0, 7) === month;
                return (
                  <button
                    key={short}
                    type="button"
                    disabled={first > today}
                    data-cursor={shown ? "" : undefined}
                    aria-label={monthTitle(first)}
                    aria-pressed={shown}
                    onClick={() => show("days", addMonths(cursor, i + 1 - Number(month.slice(5))))}
                    className="chip"
                  >
                    {short}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
