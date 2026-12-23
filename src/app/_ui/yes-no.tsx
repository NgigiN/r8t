"use client";

import { Choice } from "./choice";

export type YesNoValue = "" | "yes" | "no";

const OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

/** Yes, no, or no answer. */
export function YesNo({
  legend,
  name,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  value: YesNoValue;
  onChange: (value: YesNoValue) => void;
}) {
  return (
    <Choice
      legend={legend}
      name={name}
      options={OPTIONS}
      value={value}
      onChange={(chosen) => onChange(chosen as YesNoValue)}
    />
  );
}
