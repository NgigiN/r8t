import { cleanText, INVALID, text, wholeNumber } from "@/server/form-read";

export const NOTES_CHANGED = "These notes changed since you opened them. Reload to see the latest.";
const MAX_NOTES = 10_000;
const MAX_VERSION = 2_147_483_647;

export type NotesErrors = { notes?: string; version?: string };

/**
 * Reads a review's notes form, with the version the notes were opened at:
 * null when none were saved yet. A malformed value is an error, never an
 * exception.
 */
export function parseNotesForm(
  form: FormData,
): { ok: true; notes: string | null; version: number | null } | { ok: false; errors: NotesErrors } {
  const errors: NotesErrors = {};
  const version = wholeNumber(text(form, "version"), 1, MAX_VERSION);
  if (version === INVALID) errors.version = NOTES_CHANGED;
  const notes = cleanText(text(form, "notes"));
  if (notes !== null && notes.length > MAX_NOTES) errors.notes = `Keep this under ${MAX_NOTES} characters.`;
  if (version === INVALID || errors.notes) return { ok: false, errors };
  return { ok: true, notes, version };
}
