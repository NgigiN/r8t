"use client";

import { useActionState, useState } from "react";
import { type DayFormState, saveDayAction } from "@/app/days/actions";
import { FormError, Submit } from "./form";
import { StarPicker } from "./star-picker";

/**
 * Today's stars, given and saved on home. `showWords` teaches the scale;
 * `first` is for someone who has rated nothing at all.
 */
export function QuickRate({ date, showWords, first }: { date: string; showWords: boolean; first: boolean }) {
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
      // Tells browser tests the form now answers clicks.
      ref={(node) => node?.setAttribute("data-ready", "true")}
    >
      <input type="hidden" name="date" value={date} />
      <StarPicker
        prompt="How was today?"
        hidePrompt
        value={stars}
        onChange={setStars}
        showWords={showWords}
        hint={first ? "Tap the star that fits. Okay is a fair answer." : undefined}
        className="today-tile"
      >
        {stars !== null && (
          <div className="reveal mt-2">
            <Submit>Save today</Submit>
          </div>
        )}
      </StarPicker>
      <div className="mt-6 empty:hidden">
        <FormError message={state.errors?.version ?? state.errors?.date ?? state.errors?.stars} />
        {first && (
          <p className="text-soft">
            {stars === null
              ? "Only you can see this. It stays on your server."
              : "A darker tile is a harder day. A brighter one is a better day."}
          </p>
        )}
      </div>
    </form>
  );
}
