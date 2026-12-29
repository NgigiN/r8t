"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Choice } from "@/app/_ui/choice";
import { DotScale } from "@/app/_ui/dot-scale";
import { FieldError, INPUT, ROW, TextField } from "@/app/_ui/entry-fields";
import { FormError, Submit } from "@/app/_ui/form";
import { NamePicker, type NamePickerValue } from "@/app/_ui/name-picker";
import { Sign } from "@/app/_ui/sign";
import { StarPicker } from "@/app/_ui/star-picker";
import { YesNo } from "@/app/_ui/yes-no";
import type { DayInput } from "@/server/days/input";
import { type DayFormState, saveDayAction } from "../actions";
import { energyOptions, type Workout } from "./answers";
import { FromPhone } from "./from-phone";
import { Moved } from "./moved";

type Fields = {
  stars: number | null;
  energy: number | null;
  sleepHours: string;
  sleepMinutes: string;
  screenHours: string;
  screenMinutes: string;
  weight: string;
  workouts: Workout[];
  tags: NamePickerValue;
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
    tags: { names: entry?.tags ?? [], draft: "" },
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

const blank = (hours: string, minutes: string) => hours.trim() === "" && minutes.trim() === "";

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
  heading,
  isToday,
  entry,
  version,
  suggested,
  workoutKinds,
  tagSuggestions,
}: {
  date: string;
  heading: string;
  isToday: boolean;
  entry: DayInput | null;
  version: number | null;
  /** What the owner's phone worked out for the day; null without one. */
  suggested: { sleepMinutes: number | null; screenMinutes: number | null } | null;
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
  const sleepInput = useRef<HTMLInputElement>(null);
  const screenInput = useRef<HTMLInputElement>(null);
  const screenFromPhone = suggested?.screenMinutes != null && entry?.screenMinutes == null;

  const setGoodThing = (index: number, change: Partial<Fields["goodThings"][number]>) =>
    set(
      "goodThings",
      fields.goodThings.map((g, i) => (i === index ? { ...g, ...change } : g)),
    );

  // Set by the owner's own taps after that, so clearing a field never folds it away.
  const [moreOpen, setMoreOpen] = useState(
    fields.weight !== "" ||
      (!screenFromPhone && fields.screenHours !== "") ||
      fields.workProgress !== null ||
      fields.workSetback !== "" ||
      fields.workBlocker !== "" ||
      fields.goodThings.some((g) => g.what !== "" || g.why !== "") ||
      fields.did !== "" ||
      fields.better !== "",
  );
  const moreHasErrors = Boolean(
    errors.weight ||
    (!screenFromPhone && errors.screen) ||
    errors.work_progress ||
    errors.work_blocker ||
    errors.good_things ||
    errors.did ||
    errors.better,
  );

  const describedBy = (field: keyof typeof errors) => (errors[field] ? `${id}-${field}` : undefined);
  const screenDescribedBy = [!screenFromPhone && `${id}-screen-hint`, describedBy("screen")]
    .filter(Boolean)
    .join(" ");

  // The phone's screen time sits by its sleep, where it is seen; with none, the field stays under More.
  const screenTime = (
    <fieldset className={`min-w-0 ${ROW}`}>
      <legend className="sr-only">Screen time</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="font-bold">
          Screen time
        </span>
        <div className="flex items-center gap-2">
          <input
            ref={screenInput}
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
      {!screenFromPhone && (
        <p id={`${id}-screen-hint`} className="mt-1 text-s text-soft">
          From Digital Wellbeing on Android or Screen Time on iPhone.
        </p>
      )}
      {suggested?.screenMinutes != null && blank(fields.screenHours, fields.screenMinutes) && (
        <FromPhone
          minutes={suggested.screenMinutes}
          label="Screen time"
          onUse={(hours, minutes) => {
            setFields((current) => ({ ...current, screenHours: hours, screenMinutes: minutes }));
            screenInput.current?.focus();
          }}
        />
      )}
      <FieldError id={`${id}-screen`} message={errors.screen} />
    </fieldset>
  );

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
        hidePrompt
        value={fields.stars}
        onChange={(halves) => set("stars", halves)}
        top={<h1 className="mb-4 type-l">{heading}</h1>}
        className="mb-6"
      >
        <label htmlFor={`${id}-best-moment`} className="mt-4 mb-2 block font-bold">
          Something to remember
        </label>
        <textarea
          id={`${id}-best-moment`}
          name="best_moment"
          rows={3}
          aria-describedby={describedBy("best_moment")}
          value={fields.bestMoment}
          onChange={(e) => set("bestMoment", e.target.value)}
          className="field w-full resize-none [overflow-wrap:anywhere]"
        />
      </StarPicker>
      {(errors.stars || errors.best_moment) && (
        <div className="mb-6">
          <FieldError id={`${id}-stars`} message={errors.stars} />
          <FieldError id={`${id}-best_moment`} message={errors.best_moment} />
        </div>
      )}

      <h2 className="mb-4 type-l">If you like</h2>

      <fieldset className={`min-w-0 ${ROW}`}>
        <legend className="sr-only">Sleep</legend>
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden className="font-bold">
            Slept
          </span>
          <div className="flex items-center gap-2">
            <input
              name="sleep_hours"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Sleep hours"
              aria-describedby={describedBy("sleep")}
              value={fields.sleepHours}
              ref={sleepInput}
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
        {suggested?.sleepMinutes != null && blank(fields.sleepHours, fields.sleepMinutes) && (
          <FromPhone
            minutes={suggested.sleepMinutes}
            label="Sleep"
            onUse={(hours, minutes) => {
              setFields((current) => ({ ...current, sleepHours: hours, sleepMinutes: minutes }));
              sleepInput.current?.focus();
            }}
          />
        )}
        <FieldError id={`${id}-sleep`} message={errors.sleep} />
      </fieldset>

      {screenFromPhone && screenTime}

      <Choice
        legend="Energy"
        name="energy"
        options={energyOptions(entry?.energy ?? null)}
        value={fields.energy === null ? "" : String(fields.energy)}
        onChange={(value) => set("energy", value === "" ? null : Number(value))}
      />
      <FieldError id={`${id}-energy`} message={errors.energy} />

      <Moved
        value={fields.workouts}
        onChange={(workouts) => set("workouts", workouts)}
        used={workoutKinds}
        errorId={`${id}-workouts`}
        error={errors.workouts}
      />

      <p aria-hidden className="mb-2 font-bold">
        Tags
      </p>
      <NamePicker
        legend="Tags"
        name="tag"
        newLabel="New tag"
        addLabel="Add tag"
        value={fields.tags}
        onChange={(value) => set("tags", value)}
        suggestions={tagSuggestions}
        error={errors.tags}
      />

      <details
        open={moreOpen || moreHasErrors}
        onToggle={(e) => setMoreOpen(e.currentTarget.open)}
        className="group mt-6 mb-6 border-y-2 border-line"
      >
        <summary className="flex min-h-13 cursor-pointer items-center justify-between font-bold">
          More about this day
          <Sign name="fold" className="h-5 w-5 transition-transform duration-150 group-open:rotate-180" />
        </summary>
        <div className="mt-3">
          {!screenFromPhone && screenTime}
          <div className={ROW}>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`${id}-weight-input`} className="font-bold">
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

          <DotScale
            legend="Work progress"
            name="work_progress"
            value={fields.workProgress}
            onChange={(v) => set("workProgress", v)}
          />
          <FieldError id={`${id}-work_progress`} message={errors.work_progress} />

          <YesNo
            legend="A setback at work"
            name="work_setback"
            value={fields.workSetback}
            onChange={(value) => set("workSetback", value)}
          />

          <TextField
            id={`${id}-work_blocker`}
            label="What blocked me"
            name="work_blocker"
            value={fields.workBlocker}
            onChange={(v) => set("workBlocker", v)}
            error={errors.work_blocker}
          />

          <fieldset className="min-w-0 mb-3">
            <legend className="mb-1 font-bold">Three good things</legend>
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
