"use client";

import { useState } from "react";
import { deleteThingAction } from "../actions";

/** Deleting asks once more on the page itself, never in a browser dialog. */
export function DeleteThing({ id, noun }: { id: string; noun: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="mt-8 text-danger underline">
        Delete this {noun}
      </button>
    );
  }
  return (
    <form action={deleteThingAction} className="mt-8 flex items-center gap-5">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="rounded-card bg-danger px-4 py-3 font-semibold text-surface">
        Yes, delete it
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-soft underline">
        Keep it
      </button>
    </form>
  );
}
