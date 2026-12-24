"use client";

import { useState } from "react";
import { FieldError, INPUT } from "@/app/_ui/entry-fields";
import { Sign } from "@/app/_ui/sign";
import { isChosen, toggleWorkout, type Workout, workoutChips } from "./answers";

const MAX_WORKOUTS = 10;

/** Workouts: tap a kind and give its minutes, or write in another kind. */
export function Moved({
  value,
  onChange,
  used,
  errorId,
  error,
}: {
  value: Workout[];
  onChange: (workouts: Workout[]) => void;
  /** Past kinds, most used first. */
  used: string[];
  errorId: string;
  error?: string;
}) {
  // The row just added takes the cursor; rows that were there do not.
  const [added, setAdded] = useState<number | null>(null);
  const change = (index: number, next: Partial<Workout>) =>
    onChange(value.map((workout, i) => (i === index ? { ...workout, ...next } : workout)));
  const full = value.length >= MAX_WORKOUTS;
  const describedBy = error ? errorId : undefined;

  return (
    <fieldset className="mb-6 min-w-0">
      <legend className="mb-2 font-bold">Moved</legend>
      <div className="flex flex-wrap gap-2">
        {workoutChips(value, used).map((kind) => {
          const chosen = isChosen(value, kind);
          return (
            <button
              key={kind.toLowerCase()}
              type="button"
              aria-pressed={chosen}
              disabled={full && !chosen}
              onClick={() => {
                setAdded(chosen ? null : value.length);
                onChange(toggleWorkout(value, kind));
              }}
              className="chip"
            >
              {kind}
            </button>
          );
        })}
        {!full && (
          <button
            type="button"
            onClick={() => {
              setAdded(value.length);
              onChange([...value, { kind: "", minutes: "", typed: true }]);
            }}
            className="chip"
          >
            <Sign name="add" />
            Something else
          </button>
        )}
      </div>
      {value.map((workout, i) => {
        const name = workout.typed ? `Workout ${i + 1}` : workout.kind;
        return (
          <div key={i} className="mt-3 flex items-center gap-2">
            {workout.typed ? (
              <input
                name="workout_kind"
                autoComplete="off"
                autoFocus={added === i}
                aria-label={`${name} kind`}
                aria-describedby={describedBy}
                placeholder="What you did"
                value={workout.kind}
                onChange={(event) => change(i, { kind: event.target.value })}
                className={`${INPUT} min-w-0 flex-1`}
              />
            ) : (
              <>
                <input type="hidden" name="workout_kind" value={workout.kind} />
                <span aria-hidden className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {workout.kind}
                </span>
              </>
            )}
            <input
              name="workout_minutes"
              inputMode="numeric"
              autoComplete="off"
              autoFocus={added === i && !workout.typed}
              aria-label={`${name} minutes`}
              aria-describedby={describedBy}
              value={workout.minutes}
              onChange={(event) => change(i, { minutes: event.target.value })}
              className={`${INPUT} w-16 text-right`}
            />
            <span className="text-soft">min</span>
            {workout.typed && (
              <button
                type="button"
                aria-label={`Remove workout ${i + 1}`}
                onClick={() => {
                  setAdded(null);
                  onChange(value.filter((_, j) => j !== i));
                }}
                className="link text-soft"
              >
                Remove
              </button>
            )}
          </div>
        );
      })}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}
