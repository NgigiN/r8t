"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { NOTES_CHANGED, type NotesErrors, parseNotesForm } from "@/server/reviews/notes";
import { parsePeriod } from "@/server/reviews/periods";
import { saveReviewNotes } from "@/server/reviews/store";
import { requireOwner } from "@/server/session";
import { timed } from "@/server/timed";

export type NotesFormState = { errors?: NotesErrors };

/**
 * Saves a review's notes and shows the review again. Notes opened before
 * someone else saved are refused, so they cannot erase what another device
 * wrote.
 */
export async function saveReviewNotesAction(
  _previous: NotesFormState,
  form: FormData,
): Promise<NotesFormState> {
  return timed("POST /reviews/notes", async () => {
    await requireOwner();
    const value = form.get("period");
    const period = typeof value === "string" ? parsePeriod(value) : null;
    if (period === null || period.start > todayIn(getConfig().timeZone)) notFound();
    const result = parseNotesForm(form);
    if (!result.ok) return { errors: result.errors };
    if (!(await saveReviewNotes(period, result.notes, result.version))) {
      return { errors: { version: NOTES_CHANGED } };
    }
    revalidatePath(`/reviews/${period.slug}`);
    redirect(`/reviews/${period.slug}`);
  });
}
