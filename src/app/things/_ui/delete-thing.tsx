"use client";

import { useState } from "react";
import { deleteThingAction } from "../actions";

/** Deleting asks once more on the page itself, never in a browser dialog. */
export function DeleteThing({ id, noun }: { id: string; noun: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="mt-8 link text-danger">
        Delete this {noun}
      </button>
    );
  }
  return (
    <form action={deleteThingAction} className="mt-8 flex items-center gap-5">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn btn-danger">
        Yes, delete it
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="link text-soft">
        Keep it
      </button>
    </form>
  );
}
