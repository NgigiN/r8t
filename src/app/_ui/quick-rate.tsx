"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { type DayFormState, saveDayAction } from "@/app/days/actions";
import { FormError, Submit } from "./form";
import { StarPicker } from "./star-picker";

/** Today's stars, given and saved on home. The rest of the day's form is one link away and keeps them. */
export function QuickRate({ date }: { date: string }) {
  const [stars, setStars] = useState<number | null>(null);
  // Rebuilt after a refused save: React resets the form, which unticks the stars.
  const [state, formAction] = useActionState(
    async (previous: DayFormState & { attempt: number }, data: FormData) => ({
      ...(await saveDayAction({}, data)),
      attempt: previous.attempt + 1,
    }),
    { attempt: 0 },
  );
  return (
    <form
      key={state.attempt}
      action={formAction}
      className="mb-8"
      // Tells browser tests the form now answers clicks.
      ref={(node) => node?.setAttribute("data-ready", "true")}
    >
      <input type="hidden" name="date" value={date} />
      <StarPicker prompt="How was today?" hidePrompt value={stars} onChange={setStars} />
      <FormError message={state.errors?.version ?? state.errors?.date ?? state.errors?.stars} />
      {stars !== null && (
        <div className="reveal">
          <Submit>Save today</Submit>
          <Link
            href={`/days/${date}?stars=${stars}`}
            className="mt-1 flex min-h-11 items-center justify-center text-soft underline"
          >
            Add more first
          </Link>
        </div>
      )}
    </form>
  );
}
