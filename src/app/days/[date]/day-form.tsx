"use client";

import { useActionState, useId, useState } from "react";
import { FormError, Submit } from "@/app/_ui/form";
import type { DayInput } from "@/server/days/input";
import { type DayFormState, saveDayAction } from "../actions";
import { DotScale } from "../_ui/dot-scale";
import { StarPicker } from "../_ui/star-picker";

const MAX_WORKOUTS = 10;
const SUGGESTED_TAGS = 12;

const ROW = "mb-2.5 rounded-card bg-surface px-4 py-3";
const INPUT = "rounded-card border border-line bg-mist px-3 py-2 text-ink";
const TEXTAREA = `${INPUT} block min-h-20 w-full [overflow-wrap:anywhere]`;

type Fields = {
  stars: number | null;
  energy: number | null;
  sleepHours: string;
  sleepMinutes: string;
  screenHours: string;
  screenMinutes: string;
  weight: string;
  workouts: { kind: string; minutes: string }[];
  tags: string[];
  newTag: string;
  workProgress: number | null;
  workSetback: "" | "yes" | "no";
  workBlocker: string;
  goodThings: { what: string; why: string }[];
  bestMoment: string;
  did: string;
  better: string;
};

function initialFields(entry: DayInput | null): Fields {
  const sleep = entry?.sleepMinutes ?? null;
  const screen = entry?.screenMinutes ?? null;
  return {
    stars: entry?.stars ?? null,
    energy: entry?.energy ?? null,
    sleepHours: sleep === null ? "" : String(Math.floor(sleep / 60)),
    sleepMinutes: sleep === null ? "" : String(sleep % 60),
    screenHours: screen === null ? "" : String(Math.floor(screen / 60)),
    screenMinutes: screen === null ? "" : String(screen % 60),
    weight: entry?.weightKg == null ? "" : String(entry.weightKg),
    workouts: entry?.workouts.map((w) => ({ kind: w.kind, minutes: String(w.minutes) })) ?? [],
    tags: entry?.tags ?? [],
    newTag: "",
    workProgress: entry?.workProgress ?? null,
    workSetback: entry?.workSetback == null ? "" : entry.workSetback ? "yes" : "no",
    workBlocker: entry?.workBlocker ?? "",
    goodThings: [0, 1, 2].map((i) => ({
      what: entry?.goodThings[i]?.what ?? "",
      why: entry?.goodThings[i]?.why ?? "",
    })),
    bestMoment: entry?.bestMoment ?? "",
    did: entry?.did ?? "",
    better: entry?.better ?? "",
  };
}

const cleanTag = (value: string) => value.trim().replace(/\s+/g, " ");
const sameTag = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm text-danger">
      {message}
    </p>
  );
}

/** A save's answer, numbered, so each refused save rebuilds the form. */
type Attempt = DayFormState & { attempt: number };

/**
 * The day entry. Every field lives in React state, and the inputs carry the
 * names parseDayForm reads. After an action, React resets the form element,
 * which unticks radio buttons such as the stars; a refused save therefore
 * rebuilds the form from the state, so nothing typed or chosen is lost.
 * `version` is the saved day's, null for a new day; the save is refused if
 * the day changed after this form was opened.
 */
export function DayForm({
  date,
  isToday,
  entry,
  version,
  workoutKinds,
  tagSuggestions,
}: {
  date: string;
  isToday: boolean;
  entry: DayInput | null;
  version: number | null;
  workoutKinds: string[];
  tagSuggestions: string[];
}) {
  const [state, formAction] = useActionState(
    async (previous: Attempt, data: FormData): Promise<Attempt> => ({
      ...(await saveDayAction({}, data)),
      attempt: previous.attempt + 1,
    }),
    { attempt: 0 },
  );
  const errors = state.errors ?? {};
  const [fields, setFields] = useState<Fields>(() => initialFields(entry));
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }));
  const id = useId();

  const addTag = () => {
    const tag = cleanTag(fields.newTag);
    setFields((current) => ({
      ...current,
      newTag: "",
      tags: tag === "" || current.tags.some((t) => sameTag(t, tag)) ? current.tags : [...current.tags, tag],
    }));
  };
  const toggleTag = (tag: string) =>
    setFields((current) => ({
      ...current,
      tags: current.tags.some((t) => sameTag(t, tag))
        ? current.tags.filter((t) => !sameTag(t, tag))
        : [...current.tags, tag],
    }));
  const chips = [...fields.tags];
  for (const tag of tagSuggestions.slice(0, SUGGESTED_TAGS)) {
    if (!chips.some((t) => sameTag(t, tag))) chips.push(tag);
  }

  const setWorkout = (index: number, change: Partial<Fields["workouts"][number]>) =>
    set(
      "workouts",
      fields.workouts.map((w, i) => (i === index ? { ...w, ...change } : w)),
    );
  const setGoodThing = (index: number, change: Partial<Fields["goodThings"][number]>) =>
    set(
      "goodThings",
      fields.goodThings.map((g, i) => (i === index ? { ...g, ...change } : g)),
    );

  const moreHasValues =
    fields.workProgress !== null ||
    fields.workSetback !== "" ||
    fields.workBlocker !== "" ||
    fields.goodThings.some((g) => g.what !== "" || g.why !== "") ||
    fields.did !== "" ||
    fields.better !== "";
  const moreHasErrors = Boolean(
    errors.work_progress || errors.work_blocker || errors.good_things || errors.did || errors.better,
  );

  const describedBy = (field: keyof typeof errors) => (errors[field] ? `${id}-${field}` : undefined);
  const screenDescribedBy = [`${id}-screen-hint`, describedBy("screen")].filter(Boolean).join(" ");

  return (
    <form
      key={state.attempt}
      action={formAction}
      noValidate
      // Tells browser tests the form now answers clicks.
      ref={(node) => node?.setAttribute("data-ready", "true")}
    >
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="version" value={version ?? ""} />
      <FormError message={errors.date} />

      <StarPicker
        prompt={isToday ? "How was today?" : "How was this day?"}
        value={fields.stars}
        onChange={(halves) => set("stars", halves)}
      />
      <FieldError id={`${id}-stars`} message={errors.stars} />

      <DotScale legend="Energy" name="energy" value={fields.energy} onChange={(v) => set("energy", v)} />
      <FieldError id={`${id}-energy`} message={errors.energy} />

      <fieldset className={`min-w-0 ${ROW}`}>
        <legend className="sr-only">Sleep</legend>
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden className="font-semibold">
            Sleep
          </span>
          <div className="flex items-center gap-2">
            <input
              name="sleep_hours"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Sleep hours"
              aria-describedby={describedBy("sleep")}
              value={fields.sleepHours}
              onChange={(e) => set("sleepHours", e.target.value)}
              className={`${INPUT} w-14 text-right`}
            />
            <span className="text-soft">h</span>
            <input
              name="sleep_minutes"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Sleep minutes"
              aria-describedby={describedBy("sleep")}
              value={fields.sleepMinutes}
              onChange={(e) => set("sleepMinutes", e.target.value)}
              className={`${INPUT} w-14 text-right`}
            />
            <span className="text-soft">min</span>
          </div>
        </div>
        <FieldError id={`${id}-sleep`} message={errors.sleep} />
      </fieldset>

      <fieldset className={`min-w-0 ${ROW}`}>
        <legend className="sr-only">Screen time</legend>
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden className="font-semibold">
            Screen time
          </span>
          <div className="flex items-center gap-2">
            <input
              name="screen_hours"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Screen time hours"
              aria-describedby={screenDescribedBy}
              value={fields.screenHours}
              onChange={(e) => set("screenHours", e.target.value)}
              className={`${INPUT} w-14 text-right`}
            />
            <span className="text-soft">h</span>
            <input
              name="screen_minutes"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Screen time minutes"
              aria-describedby={screenDescribedBy}
              value={fields.screenMinutes}
              onChange={(e) => set("screenMinutes", e.target.value)}
              className={`${INPUT} w-14 text-right`}
            />
            <span className="text-soft">min</span>
          </div>
        </div>
        <p id={`${id}-screen-hint`} className="mt-1 text-sm text-soft">
          From Digital Wellbeing on Android or Screen Time on iPhone.
        </p>
        <FieldError id={`${id}-screen`} message={errors.screen} />
      </fieldset>

      <div className={ROW}>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={`${id}-weight-input`} className="font-semibold">
            Weight
          </label>
          <div className="flex items-center gap-2">
            <input
              id={`${id}-weight-input`}
              name="weight"
              inputMode="decimal"
              autoComplete="off"
              aria-describedby={describedBy("weight")}
              value={fields.weight}
              onChange={(e) => set("weight", e.target.value)}
              className={`${INPUT} w-20 text-right`}
            />
            <span className="text-soft">kg</span>
          </div>
        </div>
        <FieldError id={`${id}-weight`} message={errors.weight} />
      </div>

      <fieldset className={`min-w-0 ${ROW}`}>
        <legend className="float-left mb-2 w-full font-semibold">Workouts</legend>
        <datalist id={`${id}-workout-kinds`}>
          {workoutKinds.map((kind) => (
            <option key={kind} value={kind} />
          ))}
        </datalist>
        {fields.workouts.map((workout, i) => (
          <div key={i} className="clear-left mb-2 flex items-center gap-2">
            <input
              name="workout_kind"
              list={`${id}-workout-kinds`}
              autoComplete="off"
              aria-label={`Workout ${i + 1} kind`}
              aria-describedby={describedBy("workouts")}
              placeholder="Run"
              value={workout.kind}
              onChange={(e) => setWorkout(i, { kind: e.target.value })}
              className={`${INPUT} min-w-0 flex-1`}
            />
            <input
              name="workout_minutes"
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Workout ${i + 1} minutes`}
              aria-describedby={describedBy("workouts")}
              value={workout.minutes}
              onChange={(e) => setWorkout(i, { minutes: e.target.value })}
              className={`${INPUT} w-16 text-right`}
            />
            <span className="text-soft">min</span>
            <button
              type="button"
              aria-label={`Remove workout ${i + 1}`}
              onClick={() =>
                set(
                  "workouts",
                  fields.workouts.filter((_, j) => j !== i),
                )
              }
              className="text-sm text-soft underline"
            >
              Remove
            </button>
          </div>
        ))}
        {fields.workouts.length < MAX_WORKOUTS && (
          <button
            type="button"
            onClick={() => set("workouts", [...fields.workouts, { kind: "", minutes: "" }])}
            className="clear-left block font-semibold underline"
          >
            Add a workout
          </button>
        )}
        <FieldError id={`${id}-workouts`} message={errors.workouts} />
      </fieldset>

      <fieldset className="min-w-0 mb-2.5">
        <legend className="sr-only">Tags</legend>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {chips.map((tag) => {
            const pressed = fields.tags.some((t) => sameTag(t, tag));
            return (
              <button
                key={tag.toLowerCase()}
                type="button"
                aria-pressed={pressed}
                onClick={() => toggleTag(tag)}
                className={`max-w-full rounded-full px-3 py-1.5 text-left text-sm [overflow-wrap:anywhere] ${
                  pressed ? "bg-ink text-mist" : "bg-surface text-ink"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
        {fields.tags.map((tag) => (
          <input key={tag.toLowerCase()} type="hidden" name="tag" value={tag} />
        ))}
        <datalist id={`${id}-tags`}>
          {tagSuggestions.map((tag) => (
            <option key={tag} value={tag} />
          ))}
        </datalist>
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-new-tag`} className="sr-only">
            New tag
          </label>
          <input
            id={`${id}-new-tag`}
            // A tag typed but not added is still saved.
            name="tag"
            list={`${id}-tags`}
            autoComplete="off"
            placeholder="New tag"
            aria-describedby={describedBy("tags")}
            value={fields.newTag}
            onChange={(e) => set("newTag", e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag();
              }
            }}
            className={`${INPUT} min-w-0 flex-1 bg-surface`}
          />
          <button type="button" onClick={addTag} aria-label="Add tag" className="font-semibold underline">
            Add
          </button>
        </div>
        <FieldError id={`${id}-tags`} message={errors.tags} />
      </fieldset>

      <div className="mb-2.5">
        <label htmlFor={`${id}-best-moment`} className="mb-1 block font-semibold">
          Best moment
        </label>
        <textarea
          id={`${id}-best-moment`}
          name="best_moment"
          aria-describedby={describedBy("best_moment")}
          value={fields.bestMoment}
          onChange={(e) => set("bestMoment", e.target.value)}
          className={`${TEXTAREA} bg-surface`}
        />
        <FieldError id={`${id}-best_moment`} message={errors.best_moment} />
      </div>

      <details open={moreHasValues || moreHasErrors} className="mb-2.5 rounded-panel bg-surface px-4 py-3">
        <summary className="cursor-pointer font-semibold">
          {isToday ? "More about today" : "More about this day"}
        </summary>
        <div className="mt-3">
          <DotScale
            legend="Work progress"
            name="work_progress"
            value={fields.workProgress}
            onChange={(v) => set("workProgress", v)}
          />
          <FieldError id={`${id}-work_progress`} message={errors.work_progress} />

          <fieldset className="min-w-0 mb-3">
            <legend className="mb-1 font-semibold">A setback at work</legend>
            <div className="flex gap-4">
              {(
                [
                  ["yes", "Yes"],
                  ["no", "No"],
                  ["", "Not set"],
                ] as const
              ).map(([value, label]) => (
                <label key={label} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="work_setback"
                    value={value}
                    checked={fields.workSetback === value}
                    onChange={() => set("workSetback", value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <TextField
            id={`${id}-work_blocker`}
            label="What blocked me"
            name="work_blocker"
            value={fields.workBlocker}
            onChange={(v) => set("workBlocker", v)}
            error={errors.work_blocker}
          />

          <fieldset className="min-w-0 mb-3">
            <legend className="mb-1 font-semibold">Three good things</legend>
            {fields.goodThings.map((thing, i) => (
              <div key={i} className="mb-2 grid gap-1.5">
                <input
                  name={`good_what_${i + 1}`}
                  aria-label={`Good thing ${i + 1}: what went well`}
                  aria-describedby={describedBy("good_things")}
                  placeholder="What went well"
                  value={thing.what}
                  onChange={(e) => setGoodThing(i, { what: e.target.value })}
                  className={`${INPUT} w-full`}
                />
                <input
                  name={`good_why_${i + 1}`}
                  aria-label={`Good thing ${i + 1}: why it happened`}
                  aria-describedby={describedBy("good_things")}
                  placeholder="Why it happened"
                  value={thing.why}
                  onChange={(e) => setGoodThing(i, { why: e.target.value })}
                  className={`${INPUT} w-full`}
                />
              </div>
            ))}
            <FieldError id={`${id}-good_things`} message={errors.good_things} />
          </fieldset>

          <TextField
            id={`${id}-did`}
            label="What I did"
            name="did"
            value={fields.did}
            onChange={(v) => set("did", v)}
            error={errors.did}
          />
          <TextField
            id={`${id}-better`}
            label="What I could have done better"
            name="better"
            value={fields.better}
            onChange={(v) => set("better", v)}
            error={errors.better}
          />
        </div>
      </details>

      <FormError message={errors.version} />
      <Submit>{isToday ? "Save today" : "Save this day"}</Submit>
    </form>
  );
}

function TextField({
  id,
  label,
  name,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div className="mb-3">
      <label htmlFor={`${id}-input`} className="mb-1 block font-semibold">
        {label}
      </label>
      <textarea
        id={`${id}-input`}
        name={name}
        aria-describedby={error ? id : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={TEXTAREA}
      />
      <FieldError id={id} message={error} />
    </div>
  );
}
