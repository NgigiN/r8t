/** Pieces the day and thing forms share. */

export const ROW = "mb-2.5 rounded-card bg-surface px-4 py-3";
export const INPUT = "rounded-card border border-line bg-mist px-3 py-2 text-ink";
export const TEXTAREA = `${INPUT} block min-h-20 w-full [overflow-wrap:anywhere]`;

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm text-danger">
      {message}
    </p>
  );
}

/** A labelled textarea with its error under it. */
export function TextField({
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
