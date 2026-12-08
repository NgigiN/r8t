/** A thing's own fields and scores, as its kind declares them. */
export type ThingDetails = {
  fields: Record<string, string | number | string[]>;
  scores: Record<string, number>;
};
