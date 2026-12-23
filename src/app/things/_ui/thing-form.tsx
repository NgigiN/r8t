"use client";

import { useActionState, useId, useState } from "react";
import { Choice } from "@/app/_ui/choice";
import { DotScale } from "@/app/_ui/dot-scale";
import { FieldError, INPUT, TextField } from "@/app/_ui/entry-fields";
import { FormError, Submit } from "@/app/_ui/form";
import { NamePicker, type NamePickerValue } from "@/app/_ui/name-picker";
import { StarPicker } from "@/app/_ui/star-picker";
import { starLabel } from "@/app/_ui/stars";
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
  type = "text",
  inputMode,
  max,
  className = "w-full",
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "date";
  inputMode?: "numeric" | "decimal";
  max?: string;
  className?: string;
}) {
  return (
    <div className="mb-3 min-w-0">
      <label htmlFor={`${id}-input`} className="mb-1 block font-semibold">
        {label}
      </label>
      <input
        id={`${id}-input`}
        name={name}
        type={type}
        inputMode={inputMode}
        max={max}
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

  // Open when it holds something saved or something to fix. A new thing asks
  // only for its stars, name, why and date.
  const mainFields = ["stars", "name", "why", "date", "version"];
  const moreOpen =
    (entry !== null &&
      (entry.again !== null ||
        entry.cost !== null ||
        entry.tags.length > 0 ||
        Object.keys(entry.details.fields).length > 0 ||
        Object.keys(entry.details.scores).length > 0)) ||
    Object.keys(errors).some((field) => !mainFields.includes(field));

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
            <p aria-hidden className="mb-1 font-semibold">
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
        value={fields.stars}
        onChange={(value) => set("stars", value)}
        describe={starLabel}
      />
      <FieldError id={`${id}-stars`} message={errors.stars} />

      <LineField
        id={`${id}-name`}
        label={kind.nameLabel}
        name="name"
        value={fields.name}
        onChange={(value) => set("name", value)}
        error={errors.name}
      />
      <TextField
        id={`${id}-why`}
        label="Why"
        name="why"
        value={fields.why}
        onChange={(value) => set("why", value)}
        error={errors.why}
      />

      <LineField
        id={`${id}-date`}
        label="Date"
        name="date"
        type="date"
        max={today}
        value={fields.date}
        onChange={(value) => set("date", value)}
        error={errors.date}
        className="w-full max-w-56"
      />

      <details open={moreOpen} className="group mb-4 border-y border-line">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between font-semibold">
          More about this {kind.noun}
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5 text-soft transition-transform duration-150 group-open:rotate-180"
          >
            <path d="M6 9.5l6 6 6-6" />
          </svg>
        </summary>
        <div className="pt-2 pb-3">
          {kind.fields.map(kindField)}

          {kind.scores.length > 0 && (
            <fieldset className="min-w-0 mb-3">
              <legend className="mb-1 font-semibold">Scores</legend>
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

          <p aria-hidden className="mb-1 font-semibold">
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
