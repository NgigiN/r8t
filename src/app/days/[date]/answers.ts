/** How the day form's taps become what a day stores. */

/**
 * Energy is stored 1 to 5 and asked in three words, the same three groups
 * the reviews compare. A 1 or a 5 saved before stays as it was until changed.
 */
export function energyOptions(saved: number | null): { value: string; label: string }[] {
  return [
    { value: saved === 1 ? "1" : "2", label: "Tired" },
    { value: "3", label: "Fine" },
    { value: saved === 5 ? "5" : "4", label: "Lively" },
  ];
}

/** `typed` marks a kind the owner writes in, rather than taps. */
export type Workout = { kind: string; minutes: string; typed?: boolean };

const COMMON = ["Walk", "Run", "Gym", "Swim"];
const MOST_OFFERED = 6;
const sameKind = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The kinds to offer: this day's, then the most used, then common ones while there is room. */
export function workoutChips(workouts: Workout[], used: string[]): string[] {
  const chips: string[] = [];
  const add = (kind: string) => {
    if (!chips.some((chip) => sameKind(chip, kind))) chips.push(kind);
  };
  for (const workout of workouts) if (!workout.typed) add(workout.kind);
  for (const kind of [...used, ...COMMON]) if (chips.length < MOST_OFFERED) add(kind);
  return chips;
}

export function isChosen(workouts: Workout[], kind: string): boolean {
  return workouts.some((workout) => !workout.typed && sameKind(workout.kind, kind));
}

/** Tapping a kind adds it, ready for its minutes; tapping it again takes it off. */
export function toggleWorkout(workouts: Workout[], kind: string): Workout[] {
  return isChosen(workouts, kind)
    ? workouts.filter((workout) => workout.typed || !sameKind(workout.kind, kind))
    : [...workouts, { kind, minutes: "" }];
}
