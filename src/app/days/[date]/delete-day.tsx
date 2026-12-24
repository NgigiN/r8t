"use client";

import { useState } from "react";
import { deleteDayAction } from "../actions";

/** Deleting asks once more on the page itself, never in a browser dialog. */
export function DeleteDay({ date }: { date: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="btn btn-danger mt-8 w-full">
        Delete this day
      </button>
    );
  }
  return (
    <form action={deleteDayAction} className="mt-8 flex items-center gap-5">
      <input type="hidden" name="date" value={date} />
      <button type="submit" className="btn btn-danger">
        Yes, delete it
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="link text-soft">
        Keep it
      </button>
    </form>
  );
}
