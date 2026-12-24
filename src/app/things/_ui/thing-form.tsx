"use client";

import { useActionState, useId, useState } from "react";
import { Choice } from "@/app/_ui/choice";
import { DateField } from "@/app/_ui/date-field";
import { DotScale } from "@/app/_ui/dot-scale";
import { FieldError, INPUT, TextField } from "@/app/_ui/entry-fields";
import { FormError, Submit } from "@/app/_ui/form";
import { KindIcon } from "@/app/_ui/kind-icon";
import { NamePicker, type NamePickerValue } from "@/app/_ui/name-picker";
import { Sign } from "@/app/_ui/sign";
import { StarPicker } from "@/app/_ui/star-picker";
import { thingWord } from "@/app/_ui/stars";
import { YesNo, type YesNoValue } from "@/app/_ui/yes-no";
import type { FieldSpec, Kind } from "@/kinds/types";
import type { ThingInput } from "@/server/things/input";
import { saveThingAction, type ThingFormState } from "../actions";

type Fields = {
  stars: number | null;
  name: string;
  date: string;
  why: string;
  again: YesNoValue;
  cost: string;
  currency: string;
  tags: NamePickerValue;
  /** Text, long text, number and choice fields, as typed. */
  values: Record<string, string>;
  lists: Record<string, NamePickerValue>;
  scores: Record<string, number | null>;
};

type Attempt = ThingFormState & { attempt: number };

function initialFields(
  kind: Kind,
  entry: ThingInput | null,
  defaultDate: string,
  costText: string,
  defaultCurrency: string,
): Fields {
  const stored = entry?.details.fields ?? {};
  const values: Fields["values"] = {};
  const lists: Fields["lists"] = {};
  for (const field of kind.fields) {
    const value = stored[field.key];
    if (field.type === "list") lists[field.key] = { names: Array.isArray(value) ? value : [], draft: "" };
    else values[field.key] = value === undefined || Array.isArray(value) ? "" : String(value);
  }
  return {
    stars: entry?.stars ?? null,
    name: entry?.name ?? "",
    date: entry?.date ?? defaultDate,
    why: entry?.why ?? "",
    again: entry?.again == null ? "" : entry.again ? "yes" : "no",
    cost: costText,
    currency: entry?.cost?.currency ?? defaultCurrency,
    tags: { names: entry?.tags ?? [], draft: "" },
    values,
    lists,
    scores: Object.fromEntries(
      kind.scores.map((score) => [score.key, entry?.details.scores[score.key] ?? null]),
    ),
  };
}

/** A single-line input with its label above and its error under it. */
function LineField({
  id,
  label,
  name,
  value,
  onChange,
  error,
  inputMode,
  className = "w-full",
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: "numeric" | "decimal";
  className?: string;
}) {
  return (
    <div className="mb-3 min-w-0">
      <label htmlFor={`${id}-input`} className="mb-1 block font-bold">
        {label}
      </label>
      <input
        id={`${id}-input`}
        name={name}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        aria-describedby={error ? id : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} ${className}`}
      />
      <FieldError id={id} message={error} />
    </div>
  );
}

/**
 * A thing's entry, built from its kind's fields. As on the day form, every
 * field lives in React state and the form is rebuilt from it after a refused
 * save, so nothing typed or chosen is lost.
 */
export function ThingForm({
  kind,
  id: thingId,
  entry,
  version,
  today,
  defaultDate,
  costText,
  defaultCurrency,
  tagSuggestions,
  listSuggestions,
  startAtWhy = false,
}: {
  kind: Kind;
  id: string | null;
  entry: ThingInput | null;
  version: number | null;
  today: string;
  defaultDate: string;
  costText: string;
  defaultCurrency: string;
  tagSuggestions: string[];
  listSuggestions: Record<string, string[]>;
  /** Opened to add the why, so the keyboard starts there. */
  startAtWhy?: boolean;
}) {
  const [state, formAction] = useActionState(
    async (previous: Attempt, data: FormData): Promise<Attempt> => ({
      ...(await saveThingAction({}, data)),
      attempt: previous.attempt + 1,
    }),
    { attempt: 0 },
  );
  const errors = state.errors ?? {};
  const [fields, setFields] = useState<Fields>(() =>
    initialFields(kind, entry, defaultDate, costText, defaultCurrency),
  );
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }));
  const setIn = <K extends "values" | "lists" | "scores">(key: K, field: string, value: Fields[K][string]) =>
    setFields((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));
  const id = useId();

  // Set by the owner's own taps after that, so clearing a field never folds it away.
  const [moreOpen, setMoreOpen] = useState(
    entry !== null &&
      (entry.again !== null ||
        entry.cost !== null ||
        entry.tags.length > 0 ||
        Object.keys(entry.details.fields).length > 0 ||
        Object.keys(entry.details.scores).length > 0),
  );
  const mainFields = ["stars", "name", "why", "date", "version"];
  const moreHasErrors = Object.keys(errors).some((field) => !mainFields.includes(field));

  const kindField = (field: FieldSpec) => {
    const name = `field_${field.key}`;
    const error = errors[name];
    switch (field.type) {
      case "text":
      case "number":
        return (
          <LineField
            key={field.key}
            id={`${id}-${name}`}
            label={field.label}
            name={name}
            inputMode={field.type === "number" ? "numeric" : undefined}
            value={fields.values[field.key] ?? ""}
            onChange={(value) => setIn("values", field.key, value)}
            error={error}
          />
        );
      case "longText":
        return (
          <TextField
            key={field.key}
            id={`${id}-${name}`}
            label={field.label}
            name={name}
            value={fields.values[field.key] ?? ""}
            onChange={(value) => setIn("values", field.key, value)}
            error={error}
          />
        );
      case "choice":
        return (
          <div key={field.key}>
            <Choice
              legend={field.label}
              name={name}
              options={field.options}
              value={fields.values[field.key] ?? ""}
              onChange={(value) => setIn("values", field.key, value)}
            />
            <FieldError id={`${id}-${name}`} message={error} />
          </div>
        );
      case "list":
        return (
          <div key={field.key}>
            <p aria-hidden className="mb-1 font-bold">
              {field.label}
            </p>
            <NamePicker
              legend={field.label}
              name={name}
              newLabel={field.newLabel}
              addLabel={field.addLabel}
              value={fields.lists[field.key] ?? { names: [], draft: "" }}
              onChange={(value) => setIn("lists", field.key, value)}
              suggestions={listSuggestions[field.key] ?? []}
              error={error}
            />
          </div>
        );
    }
  };

  return (
    <form
      key={state.attempt}
      action={formAction}
      noValidate
      // Tells browser tests the form now answers clicks.
      ref={(node) => node?.setAttribute("data-ready", "true")}
    >
      <input type="hidden" name="kind" value={kind.key} />
      <input type="hidden" name="id" value={thingId ?? ""} />
      <input type="hidden" name="version" value={version ?? ""} />

      <StarPicker
        prompt="How was it?"
        hidePrompt
        value={fields.stars}
        onChange={(value) => set("stars", value)}
        describe={thingWord}
        className="mb-6"
        top={
          <>
            <h1 className="mb-4 flex items-center gap-2 type-l">
              <KindIcon kind={kind} />
              {entry === null ? `Rate ${kind.article} ${kind.noun}` : `Edit this ${kind.noun}`}
            </h1>
            <label htmlFor={`${id}-name-input`} className="mb-1.5 block font-bold">
              {kind.nameLabel}
            </label>
            <input
              id={`${id}-name-input`}
              name="name"
              type="text"
              autoComplete="off"
              aria-describedby={errors.name ? `${id}-name` : undefined}
              value={fields.name}
              onChange={(e) => set("name", e.target.value)}
              className={`${INPUT} mb-5 w-full`}
            />
          </>
        }
      >
        <label htmlFor={`${id}-why-input`} className="mt-4 mb-1.5 block font-bold">
          Why
        </label>
        <textarea
          id={`${id}-why-input`}
          name="why"
          autoFocus={startAtWhy}
          rows={2}
          aria-describedby={errors.why ? `${id}-why` : undefined}
          value={fields.why}
          onChange={(e) => set("why", e.target.value)}
          // Grows with the text where the browser can; the rest scroll.
          className={`${INPUT} field-sizing-content min-h-17 w-full resize-none [overflow-wrap:anywhere]`}
        />
      </StarPicker>
      {/* Under the tile, where the error colour reads on every rating. */}
      {(errors.name || errors.stars || errors.why) && (
        <div className="mb-6">
          <FieldError id={`${id}-name`} message={errors.name} />
          <FieldError id={`${id}-stars`} message={errors.stars} />
          <FieldError id={`${id}-why`} message={errors.why} />
        </div>
      )}

      <DateField
        label="Date"
        name="date"
        value={fields.date}
        onChange={(value) => set("date", value)}
        today={today}
        error={errors.date}
      />

      <details
        open={moreOpen || moreHasErrors}
        onToggle={(e) => setMoreOpen(e.currentTarget.open)}
        className="group mb-6 border-y-2 border-line"
      >
        <summary className="flex min-h-13 cursor-pointer items-center justify-between gap-3 font-bold">
          {kind.moreLabel}
          <Sign name="fold" className="h-5 w-5 transition-transform duration-150 group-open:rotate-180" />
        </summary>
        <div className="pt-2 pb-3">
          {kind.fields.map(kindField)}

          {kind.scores.length > 0 && (
            <fieldset className="min-w-0 mb-3">
              <legend className="mb-1 font-bold">Scores</legend>
              {kind.scores.map((score) => (
                <div key={score.key}>
                  <DotScale
                    legend={score.label}
                    name={`score_${score.key}`}
                    value={fields.scores[score.key] ?? null}
                    onChange={(value) => setIn("scores", score.key, value)}
                  />
                  <FieldError id={`${id}-score_${score.key}`} message={errors[`score_${score.key}`]} />
                </div>
              ))}
            </fieldset>
          )}

          <YesNo
            legend={kind.againLabel}
            name="again"
            value={fields.again}
            onChange={(value) => set("again", value)}
          />

          <div className="flex gap-3">
            <LineField
              id={`${id}-cost`}
              label="Cost"
              name="cost"
              inputMode="decimal"
              value={fields.cost}
              onChange={(value) => set("cost", value)}
              error={errors.cost}
            />
            <LineField
              id={`${id}-currency`}
              label="Currency"
              name="currency"
              value={fields.currency}
              onChange={(value) => set("currency", value)}
              error={errors.currency}
              className="w-20 uppercase"
            />
          </div>

          <p aria-hidden className="mb-1 font-bold">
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
        </div>
      </details>

      <FormError message={errors.version} />
      <Submit>{`Save this ${kind.noun}`}</Submit>
    </form>
  );
}
