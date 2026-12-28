"use client";

import { useActionState, useId, useState } from "react";
import { FieldError, TEXTAREA } from "@/app/_ui/entry-fields";
import { FormError, Submit } from "@/app/_ui/form";
import { type NotesFormState, saveReviewNotesAction } from "../actions";

type Attempt = NotesFormState & { attempt: number };

/**
 * A review's notes, folded behind a quiet line. The text lives in React state,
 * so a refused save keeps it; the form is keyed on the attempt, as the day form is. `version` is the
 * saved notes', null before the first save.
 */
export function NotesForm({
  period,
  kind,
  notes,
  version,
}: {
  period: string;
  kind: string;
  notes: string | null;
  version: number | null;
}) {
  const [state, formAction] = useActionState(
    async (previous: Attempt, data: FormData): Promise<Attempt> => ({
      ...(await saveReviewNotesAction({}, data)),
      attempt: previous.attempt + 1,
    }),
    { attempt: 0 },
  );
  const [text, setText] = useState(notes ?? "");
  const id = useId();
  const errors = state.errors ?? {};

  return (
    <details>
      <summary className="link list-none [&::-webkit-details-marker]:hidden">
        {notes === null ? "Add a note" : "Change the note"}
      </summary>
      <form
        key={state.attempt}
        action={formAction}
        noValidate
        // Tells browser tests the form now answers clicks.
        ref={(node) => node?.setAttribute("data-ready", "true")}
      >
        <input type="hidden" name="period" value={period} />
        <input type="hidden" name="version" value={version ?? ""} />
        <p id={`${id}-hint`} className="mt-2 mb-2 text-soft">
          Anything to remember about this {kind}.
        </p>
        <textarea
          name="notes"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="Notes"
          aria-describedby={[`${id}-hint`, errors.notes ? `${id}-notes` : null].filter(Boolean).join(" ")}
          rows={5}
          className={TEXTAREA}
        />
        <FieldError id={`${id}-notes`} message={errors.notes} />
        <FormError message={errors.version} />
        <Submit>Save note</Submit>
      </form>
    </details>
  );
}
