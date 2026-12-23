"use client";

/** A 1-to-5 scale as five keys, with "Clear" once a value is set. */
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
    <fieldset className="mb-4 min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span aria-hidden className="font-bold">
          {legend}
        </span>
        {value !== null && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Clear ${legend.toLowerCase()}`}
            className="link -my-3 text-soft"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="relative">
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={`${n} of 5`}
              className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
            />
            <span aria-hidden className="chip w-full">
              {n}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
