"use server";

import { redirect } from "next/navigation";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { type DayErrors, parseDayForm } from "@/server/days/input";
import { saveDay } from "@/server/days/store";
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
