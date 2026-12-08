"use client";

/** A 1-to-5 scale as five dots, with "Clear" once a value is set. */
export function DotScale({
  legend,
  name,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <fieldset className="min-w-0 mb-2.5 rounded-card bg-surface px-4 py-2">
      <legend className="sr-only">{legend}</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="font-semibold">
          {legend}
        </span>
        <div className="flex items-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="relative flex h-9 w-8 items-center justify-center">
              <input
                type="radio"
                name={name}
                value={n}
                checked={value === n}
                onChange={() => onChange(n)}
                aria-label={`${n} of 5`}
                className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0"
              />
              <span
                aria-hidden
                className={`h-3.5 w-3.5 rounded-full peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-star-2 ${
                  value !== null && n <= value ? "bg-ink" : "bg-line"
                }`}
              />
            </label>
          ))}
          {value !== null && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={`Clear ${legend.toLowerCase()}`}
              className="ml-2 text-sm text-soft underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </fieldset>
  );
}
