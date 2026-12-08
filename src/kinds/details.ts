import { z } from "zod";
import type { FieldSpec, Kind, ThingDetails } from "./types";

/** Limits every kind's fields share. */
export const TEXT_MAX = 200;
export const LONG_TEXT_MAX = 500;
export const LIST_MAX = 10;
export const LIST_NAME_MAX = 40;

function fieldSchema(field: FieldSpec): z.ZodType {
  switch (field.type) {
    case "text":
      return z.string().min(1).max(TEXT_MAX);
    case "longText":
      return z.string().min(1).max(LONG_TEXT_MAX);
    case "number":
      return z.number().int().min(field.min).max(field.max);
    case "choice":
      return z.enum(field.options.map((option) => option.value) as [string, ...string[]]);
    case "list":
      return z.array(z.string().min(1).max(LIST_NAME_MAX)).min(1).max(LIST_MAX);
  }
}

/**
 * What a kind allows in a thing's details: only its own fields and scores,
 * each within its limits. Empty values are left out rather than stored.
 */
export function detailsSchema(kind: Kind): z.ZodType<ThingDetails> {
  const fields = Object.fromEntries(kind.fields.map((field) => [field.key, fieldSchema(field).optional()]));
  const scores = Object.fromEntries(
    kind.scores.map((score) => [score.key, z.number().int().min(1).max(5).optional()]),
  );
  return z.strictObject({
    fields: z.strictObject(fields),
    scores: z.strictObject(scores),
  }) as unknown as z.ZodType<ThingDetails>;
}

/** A save refused because the thing changed after its form was opened. */
export function staleMessage(kind: Kind): string {
  return `This ${kind.noun} changed since you opened it. Reload to see the latest.`;
}
