/** Pieces the day and thing forms share. */

export const ROW = "mb-4";
export const INPUT = "field";
export const TEXTAREA = "field min-h-24 w-full [overflow-wrap:anywhere]";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-s text-danger">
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
      <label htmlFor={`${id}-input`} className="mb-1.5 block font-bold">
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
