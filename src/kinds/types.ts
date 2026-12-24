/**
 * A kind of thing, declared as data only (no functions, no React), so a
 * client component can take it as a prop. The form, the parser and the
 * details schema all come from it.
 */
export type FieldSpec =
  | { type: "text" | "longText"; key: string; label: string }
  | { type: "number"; key: string; label: string; min: number; max: number }
  | { type: "choice"; key: string; label: string; options: { value: string; label: string }[] }
  | { type: "list"; key: string; label: string; newLabel: string; addLabel: string };

export type Kind = {
  /** Stored in things.kind: lower case, at most 30 characters. */
  key: string;
  /** The button on home. */
  label: string;
  /** The library's filter. */
  plural: string;
  /** In buttons and messages: "Rate a meal", "This meal changed". */
  noun: string;
  article: "a" | "an";
  nameLabel: string;
  againLabel: string;
  /** On the form's fold: the gist of what is inside. */
  moreLabel: string;
  /** SVG path data for a 20 by 20 solid icon. */
  icon: string;
  fields: FieldSpec[];
  /** Each scored 1 to 5. */
  scores: { key: string; label: string }[];
};

/** A thing's own fields and scores, as its kind declares them. Empty values are left out. */
export type ThingDetails = {
  fields: Record<string, string | number | string[]>;
  scores: Record<string, number>;
};
