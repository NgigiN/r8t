"use client";

import { useId } from "react";
import { FieldError, INPUT } from "./entry-fields";

const SUGGESTED = 12;

const cleanName = (value: string) => value.trim().replace(/\s+/g, " ");
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type NamePickerValue = { names: string[]; draft: string };

/**
 * Names such as tags or genres: the chosen ones and the most used suggestions
 * as chips to toggle, and an input to add a new one. The input carries the
 * field's name too, so a name typed but not added is still saved. The draft
 * lives with the parent, so a form rebuilt after a refused save keeps it.
 */
export function NamePicker({
  legend,
  name,
  newLabel,
  addLabel,
  value,
  onChange,
  suggestions,
  error,
}: {
  legend: string;
  name: string;
  newLabel: string;
  addLabel: string;
  value: NamePickerValue;
  onChange: (value: NamePickerValue) => void;
  suggestions: string[];
  error?: string;
}) {
  const id = useId();
  const { names, draft } = value;

  const add = () => {
    const added = cleanName(draft);
    const known = added === "" || names.some((n) => sameName(n, added));
    onChange({ names: known ? names : [...names, added], draft: "" });
  };
  const toggle = (chip: string) =>
    onChange({
      draft,
      names: names.some((n) => sameName(n, chip))
        ? names.filter((n) => !sameName(n, chip))
        : [...names, chip],
    });

  const chips = [...names];
  for (const suggestion of suggestions.slice(0, SUGGESTED)) {
    if (!chips.some((c) => sameName(c, suggestion))) chips.push(suggestion);
  }

  return (
    <fieldset className="min-w-0 mb-2.5">
      <legend className="sr-only">{legend}</legend>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {chips.map((chip) => {
          const pressed = names.some((n) => sameName(n, chip));
          return (
            <button
              key={chip.toLowerCase()}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(chip)}
              className={`max-w-full rounded-full px-3 py-1.5 text-left text-sm [overflow-wrap:anywhere] ${
                pressed ? "bg-ink text-mist" : "bg-surface text-ink"
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>
      {names.map((chosen) => (
        <input key={chosen.toLowerCase()} type="hidden" name={name} value={chosen} />
      ))}
      <datalist id={`${id}-suggestions`}>
        {suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
      <div className="flex items-center gap-2">
        <label htmlFor={`${id}-new`} className="sr-only">
          {newLabel}
        </label>
        <input
          id={`${id}-new`}
          name={name}
          list={`${id}-suggestions`}
          autoComplete="off"
          placeholder={newLabel}
          aria-describedby={error ? `${id}-error` : undefined}
          value={draft}
          onChange={(e) => onChange({ names, draft: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className={`${INPUT} min-w-0 flex-1 bg-surface`}
        />
        <button type="button" onClick={add} aria-label={addLabel} className="font-semibold underline">
          Add
        </button>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}
