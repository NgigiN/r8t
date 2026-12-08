"use client";

export type YesNoValue = "" | "yes" | "no";

/** Yes, no, or not set, as three radio buttons. */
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
    <fieldset className="min-w-0 mb-3">
      <legend className="mb-1 font-semibold">{legend}</legend>
      <div className="flex gap-4">
        {(
          [
            ["yes", "Yes"],
            ["no", "No"],
            ["", "Not set"],
          ] as const
        ).map(([option, label]) => (
          <label key={label} className="flex items-center gap-1.5">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
