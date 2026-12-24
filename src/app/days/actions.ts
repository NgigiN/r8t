"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getConfig } from "@/server/config";
import { formatTime, parseDate, todayIn } from "@/server/days/dates";
import { DAY_CHANGED, type DayErrors, parseDayForm, parseDayNote } from "@/server/days/input";
import { deleteDay, saveDay, saveDayNote } from "@/server/days/store";
import { requireOwner } from "@/server/session";
import { timed } from "@/server/timed";

export type DayFormState = { errors?: DayErrors };

/**
 * Saves the day from its form and goes home, where today's square shows the
 * change. A form opened before the day last changed is refused, so it cannot
 * erase what another device saved.
 */
export async function saveDayAction(_previous: DayFormState, form: FormData): Promise<DayFormState> {
  return timed("POST /days", async () => {
    await requireOwner();
    const result = parseDayForm(form, todayIn(getConfig().timeZone));
    if (!result.ok) return { errors: result.errors };
    if (!(await saveDay(result.day, result.version))) return { errors: { version: DAY_CHANGED } };
    // Drops the browser's copy of the form, which holds the old version, so
    // going back to it shows the day as just saved.
    revalidatePath(`/days/${result.day.date}`);
    redirect("/");
  });
}

export type DayNoteResult = { errors: DayErrors } | { version: number; savedAt: string };

/**
 * Saves the stars and note Today shows for a day already saved, as they
 * change. It stays on the page and answers with the version the next save
 * must send.
 */
export async function saveDayNoteAction(form: FormData): Promise<DayNoteResult> {
  return timed("POST /days/note", async () => {
    await requireOwner();
    const { timeZone } = getConfig();
    const result = parseDayNote(form, todayIn(timeZone));
    if (!result.ok) return { errors: result.errors };
    const saved = await saveDayNote(result.note, result.version);
    if (saved === null) return { errors: { version: DAY_CHANGED } };
    revalidatePath("/");
    revalidatePath(`/days/${result.note.date}`);
    return { version: saved.version, savedAt: formatTime(saved.savedAt, timeZone) };
  });
}

/** Deletes the day named by the form's date, then shows the library. */
export async function deleteDayAction(form: FormData): Promise<void> {
  await timed("POST /days/delete", async () => {
    await requireOwner();
    const value = form.get("date");
    const date = typeof value === "string" ? parseDate(value) : null;
    if (date === null) notFound();
    await deleteDay(date);
    redirect("/library");
  });
}
