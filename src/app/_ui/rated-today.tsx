"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { saveDayNoteAction } from "@/app/days/actions";
import { FormError } from "./form";
import { StarPicker } from "./star-picker";

const PAUSE_MS = 800;
const FAILED = "That didn't save. Check your connection, then change it again.";

type Entry = { stars: number; note: string };
const same = (a: Entry, b: Entry) => a.stars === b.stars && a.note === b.note;

/**
 * Today once it is rated: the stars and one note, saved as they change. One
 * save runs at a time, because each must send the version the last one gave.
 */
export function RatedToday({
  date,
  heading,
  stars,
  note,
  version,
  savedAt,
  showWords,
}: {
  date: string;
  heading: string;
  stars: number;
  note: string;
  version: number;
  savedAt: string;
  showWords: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const [entry, setEntry] = useState<Entry>({ stars, note });
  const [status, setStatus] = useState<{ savedAt: string; dirty: boolean; error?: string }>({
    savedAt,
    dirty: false,
  });
  const latest = useRef<Entry>({ stars, note });
  const saved = useRef({ entry: { stars, note }, version });
  const running = useRef<Promise<boolean> | null>(null);
  // Another device saved the day: nothing sent from here can succeed until a reload.
  const outdated = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Saves until nothing is left unsaved. False when a save was refused or failed. */
  async function saveAll(): Promise<boolean> {
    while (!same(latest.current, saved.current.entry)) {
      if (outdated.current) return false;
      const sending = latest.current;
      const form = new FormData();
      form.set("date", date);
      form.set("stars", String(sending.stars));
      form.set("best_moment", sending.note);
      form.set("version", String(saved.current.version));
      const result = await saveDayNoteAction(form).catch(() => null);
      if (result === null || "errors" in result) {
        const errors = result?.errors;
        outdated.current = errors?.version !== undefined;
        const error = errors ? (errors.version ?? errors.best_moment ?? errors.date ?? errors.stars) : FAILED;
        setStatus((current) => ({ ...current, error }));
        return false;
      }
      saved.current = { entry: sending, version: result.version };
      setStatus({ savedAt: result.savedAt, dirty: !same(latest.current, sending) });
    }
    return true;
  }

  function save(): Promise<boolean> {
    clearTimeout(timer.current);
    running.current ??= saveAll().finally(() => {
      running.current = null;
    });
    return running.current;
  }

  function change(next: Partial<Entry>, wait: number) {
    latest.current = { ...latest.current, ...next };
    setEntry(latest.current);
    if (outdated.current) return;
    setStatus((current) => ({ savedAt: current.savedAt, dirty: true }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), wait);
  }

  const unsaved = () => running.current !== null || !same(latest.current, saved.current.entry);

  // Leaving the app on a phone may be the last this page hears.
  const onHide = useEffectEvent(() => {
    if (document.visibilityState === "hidden" && unsaved()) void save();
  });
  // The day's own form must open on what is typed here, not on the save before it.
  const onOpenDay = useEffectEvent((event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest(`a[href="/days/${date}"]`);
    if (link === null || !unsaved()) return;
    event.preventDefault();
    event.stopPropagation();
    void save().then((ok) => {
      if (ok) router.push(`/days/${date}`);
    });
  });
  useEffect(() => {
    const hide = () => onHide();
    const open = (event: MouseEvent) => onOpenDay(event);
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("click", open, true);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("click", open, true);
    };
  }, []);

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      // Tells browser tests the form now answers clicks.
      ref={(node) => node?.setAttribute("data-ready", "true")}
    >
      <StarPicker
        prompt="How was today?"
        hidePrompt
        value={entry.stars}
        onChange={(halves) => change({ stars: halves }, 0)}
        showWords={showWords}
        top={<h1 className="mb-4 font-bold">{heading}</h1>}
        className="top-tile"
      >
        <label htmlFor={id} className="mt-4 mb-2 block font-bold">
          Something to remember
        </label>
        <textarea
          id={id}
          rows={3}
          value={entry.note}
          onChange={(event) => change({ note: event.target.value }, PAUSE_MS)}
          onBlur={() => {
            if (unsaved()) void save();
          }}
          className="field w-full resize-none [overflow-wrap:anywhere]"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
          <p role="status" className="text-s font-bold">
            {status.error ? "Not saved" : status.dirty ? "Saving" : `Saved at ${status.savedAt}`}
          </p>
          <Link href={`/days/${date}`} className="link">
            More about this day
          </Link>
        </div>
      </StarPicker>
      <div className="mt-6 empty:hidden">
        <FormError message={status.error} />
      </div>
    </form>
  );
}
