"use client";

import { useState } from "react";
import { deleteDayAction } from "../actions";

/** Deleting asks once more on the page itself, never in a browser dialog. */
export function DeleteDay({ date }: { date: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="mt-8 text-danger underline">
        Delete this day
      </button>
    );
  }
  return (
    <form action={deleteDayAction} className="mt-8 flex items-center gap-5">
      <input type="hidden" name="date" value={date} />
      <button type="submit" className="rounded-card bg-danger px-4 py-3 font-semibold text-surface">
        Yes, delete it
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-soft underline">
        Keep it
      </button>
    </form>
  );
}
