"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getKind } from "@/kinds";
import { staleMessage } from "@/kinds/details";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { parseThingId } from "@/server/things/ids";
import { parseThingForm, type ThingErrors } from "@/server/things/input";
import { deleteThing, saveThing } from "@/server/things/store";
import { requireOwner } from "@/server/session";
import { timed } from "@/server/timed";

export type ThingFormState = { errors?: ThingErrors };

/**
 * Saves a thing from its form and goes to the library, which marks it. The form
 * names its kind, and an edit its id and version; an edit for another kind,
 * or one opened before the thing last changed, is refused.
 */
export async function saveThingAction(_previous: ThingFormState, form: FormData): Promise<ThingFormState> {
  return timed("POST /things", async () => {
    await requireOwner();
    const kindKey = form.get("kind");
    const kind = typeof kindKey === "string" ? getKind(kindKey) : null;
    if (kind === null) notFound();
    const idValue = form.get("id");
    const isNew = idValue === null || idValue === "";
    const id = isNew ? null : parseThingId(idValue);
    if (!isNew && id === null) notFound();

    const result = parseThingForm(form, kind, todayIn(getConfig().timeZone));
    if (!result.ok) return { errors: result.errors };
    const target = id === null ? null : { id, version: result.version ?? 0 };
    const saved = await saveThing(result.thing, target);
    if (saved === null) return { errors: { version: staleMessage(kind) } };

    // Drops the browser's copies of the form and the day, so going back shows the save.
    revalidatePath(`/things/${saved}`);
    revalidatePath(`/things/${saved}/edit`);
    revalidatePath(`/days/${result.thing.date}`);
    redirect(`/library?saved=${saved}`);
  });
}

/** Deletes the thing named by the form's id, then shows the library. */
export async function deleteThingAction(form: FormData): Promise<void> {
  await timed("POST /things/delete", async () => {
    await requireOwner();
    const id = parseThingId(form.get("id"));
    if (id === null) notFound();
    const deleted = await deleteThing(id);
    if (deleted === null) notFound();
    revalidatePath(`/days/${deleted.date}`);
    redirect("/library");
  });
}
