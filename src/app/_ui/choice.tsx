"use client";

/** One of a few answers as pills, with "Clear" once one is chosen. No answer is a fine answer. */
export function Choice({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="mb-4 min-w-0">
      <legend className="mb-1.5 font-semibold">{legend}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
            />
            <span className="flex min-h-11 items-center rounded-full border border-line px-4 transition-colors duration-150 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-mist peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-star-2">
              {option.label}
            </span>
          </label>
        ))}
        {value !== "" && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Clear ${legend.toLowerCase()}`}
            className="min-h-11 px-2 text-sm text-soft underline"
          >
            Clear
          </button>
        )}
      </div>
    </fieldset>
  );
}
