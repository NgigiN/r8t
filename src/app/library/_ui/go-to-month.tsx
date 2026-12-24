"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MonthGrid } from "@/app/_ui/month-grid";
import { Sign } from "@/app/_ui/sign";
import { formatMonth } from "@/server/days/dates";

/**
 * Jumps the library to a month. Only months that hold something can be
 * picked. `base` is the library's address with its filter; the month is added
 * to it.
 */
export function GoToMonth({ months, shown, base }: { months: string[]; shown: string; base: string }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(shown.slice(0, 4)));
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const rated = new Set(months);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>("[data-cursor]")?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        close();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-months`}
        onClick={() => {
          setYear(Number(shown.slice(0, 4)));
          setOpen(!open);
        }}
        className="link"
      >
        Go to a month
        <Sign
          name="fold"
          className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={`${id}-months`}
        ref={panel}
        hidden={!open}
        role="group"
        aria-label="Go to a month"
        className="reveal mt-2 rounded-key bg-surface p-2 shadow-[inset_0_0_0_2px_var(--edge)]"
      >
        <MonthGrid
          year={year}
          shown={shown}
          first={Number(months.at(-1)!.slice(0, 4))}
          last={Number(months[0]!.slice(0, 4))}
          onYear={setYear}
          isOff={(month) => !rated.has(month)}
          onPick={(month) => {
            close();
            router.push(`${base}${base.includes("?") ? "&" : "?"}month=${month}`);
          }}
        />
      </div>
      <p className="mt-1 text-s text-soft max-lg:hidden">Showing {formatMonth(`${shown}-01`)}</p>
    </div>
  );
}
