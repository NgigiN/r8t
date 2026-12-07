"use server";

import { notFound, redirect } from "next/navigation";
import { getConfig } from "@/server/config";
import { parseDate, todayIn } from "@/server/days/dates";
import { type DayErrors, parseDayForm } from "@/server/days/input";
import { deleteDay, saveDay } from "@/server/days/store";
import { requireOwner } from "@/server/session";
import { timed } from "@/server/timed";

export type DayFormState = { errors?: DayErrors };

/** Saves the day from its form and goes home, where today's square shows the change. */
export async function saveDayAction(_previous: DayFormState, form: FormData): Promise<DayFormState> {
  return timed("POST /days", async () => {
    await requireOwner();
    const result = parseDayForm(form, todayIn(getConfig().timeZone));
    if (!result.ok) return { errors: result.errors };
    await saveDay(result.day);
    redirect("/");
  });
}

/** Deletes the day named by the form's date, then shows past days. */
export async function deleteDayAction(form: FormData): Promise<void> {
  await timed("POST /days/delete", async () => {
    await requireOwner();
    const value = form.get("date");
    const date = typeof value === "string" ? parseDate(value) : null;
    if (date === null) notFound();
    await deleteDay(date);
    redirect("/days");
  });
}
