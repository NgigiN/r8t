/** Reading form values: text without NUL characters, cleaned names and whole numbers. */

/** Marks a value the owner must fix; the field's message says how. */
export const INVALID = Symbol("invalid");
export type Read<T> = T | typeof INVALID;

/**
 * A form value as text, without NUL characters, which Postgres text refuses.
 * A file, or anything else that is not text, reads as empty.
 */
function asText(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : "";
}

export function text(form: FormData, name: string): string {
  return asText(form.get(name));
}

export function texts(form: FormData, name: string): string[] {
  return form.getAll(name).map(asText);
}

/** Trimmed, with one kind of line break; blank is null. */
export function cleanText(value: string): string | null {
  const cleaned = value.replace(/\r\n?/g, "\n").trim();
  return cleaned === "" ? null : cleaned;
}

/** A tag, workout kind or other short name: trimmed, with runs of spaces collapsed. */
export function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** A whole number from `min` to `max`, null when blank. */
export function wholeNumber(value: string, min: number, max: number): Read<number | null> {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return INVALID;
  const number = Number(trimmed);
  return number >= min && number <= max ? number : INVALID;
}

/**
 * Names such as tags: cleaned, blanks skipped, and a name repeated in another
 * case dropped, keeping the first spelling. At most `max` names of at most
 * `maxLength` characters.
 */
export function readNames(values: string[], max: number, maxLength: number): Read<string[]> {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const name = cleanName(value);
    if (name === "") continue;
    if (name.length > maxLength) return INVALID;
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    names.push(name);
  }
  return names.length <= max ? names : INVALID;
}
