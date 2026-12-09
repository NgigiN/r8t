import {
  detailsSchema,
  LIST_MAX,
  LIST_NAME_MAX,
  LONG_TEXT_MAX,
  staleMessage,
  TEXT_MAX,
} from "@/kinds/details";
import type { Kind, ThingDetails } from "@/kinds/types";
import { parseDate } from "@/server/days/dates";
import { cleanName, cleanText, INVALID, readNames, text, texts, wholeNumber } from "@/server/form-read";
import { currencyDigits, parseCost } from "./cost";

/** A thing as the owner entered it, cleaned and checked. Only the name and stars are required. */
export type ThingInput = {
  kind: string;
  name: string;
  date: string;
  /** Half stars, 1 to 10. */
  stars: number;
  why: string | null;
  again: boolean | null;
  cost: { minor: number; currency: string } | null;
  tags: string[];
  details: ThingDetails;
};

/** Messages by form name: name, date, stars, why, cost, currency, tags, version, field_<key>, score_<key>. */
export type ThingErrors = Record<string, string>;

const NAME_MAX = 200;
const WHY_MAX = 5000;
const MAX_TAGS = 20;
const MAX_TAG = 40;
const MAX_VERSION = 2_147_483_647;

/** Reads the kind's own fields and scores; anything else in the form is ignored. */
function readDetails(form: FormData, kind: Kind, errors: ThingErrors): ThingDetails {
  const fields: ThingDetails["fields"] = {};
  for (const field of kind.fields) {
    const name = `field_${field.key}`;
    switch (field.type) {
      case "text":
      case "longText": {
        const value = field.type === "text" ? cleanName(text(form, name)) : cleanText(text(form, name));
        const max = field.type === "text" ? TEXT_MAX : LONG_TEXT_MAX;
        if (!value) break;
        if (value.length > max) errors[name] = `Keep this under ${max} characters.`;
        else fields[field.key] = value;
        break;
      }
      case "number": {
        const value = wholeNumber(text(form, name), field.min, field.max);
        if (value === INVALID) errors[name] = `Enter a whole number from ${field.min} to ${field.max}.`;
        else if (value !== null) fields[field.key] = value;
        break;
      }
      case "choice": {
        const value = text(form, name).trim();
        if (value === "") break;
        if (field.options.some((option) => option.value === value)) fields[field.key] = value;
        else errors[name] = "Choose one of the options.";
        break;
      }
      case "list": {
        const values = readNames(texts(form, name), LIST_MAX, LIST_NAME_MAX);
        if (values === INVALID)
          errors[name] = `${field.label} are 1 to ${LIST_NAME_MAX} characters, up to ${LIST_MAX}.`;
        else if (values.length > 0) fields[field.key] = values;
        break;
      }
    }
  }
  const scores: ThingDetails["scores"] = {};
  for (const score of kind.scores) {
    const name = `score_${score.key}`;
    const value = wholeNumber(text(form, name), 1, 5);
    if (value === INVALID) errors[name] = "Scores are 1 to 5.";
    else if (value !== null) scores[score.key] = value;
  }
  return { fields, scores };
}

function readCost(form: FormData, errors: ThingErrors): ThingInput["cost"] {
  const amount = text(form, "cost");
  if (amount.trim() === "") return null;
  if (currencyDigits(text(form, "currency").trim().toUpperCase()) === null) {
    errors.currency = "Currency is a three-letter code, like KES.";
    return null;
  }
  const cost = parseCost(amount, text(form, "currency"));
  if (cost === INVALID) {
    errors.cost = "Enter the cost as a number, like 1250 or 1,250.50.";
    return null;
  }
  return cost;
}

/**
 * Reads a thing's form for its kind, with the version it was opened on: null
 * for a new thing. Every field that needs a fix gets its message at once; a
 * malformed value is an error, never an exception.
 */
export function parseThingForm(
  form: FormData,
  kind: Kind,
  today: string,
): { ok: true; thing: ThingInput; version: number | null } | { ok: false; errors: ThingErrors } {
  const errors: ThingErrors = {};

  const version = wholeNumber(text(form, "version"), 1, MAX_VERSION);
  if (version === INVALID) errors.version = staleMessage(kind);

  const name = cleanName(text(form, "name"));
  if (name === "" || name.length > NAME_MAX) errors.name = "Give it a name of up to 200 characters.";

  const date = parseDate(text(form, "date").trim());
  if (date === null) errors.date = "That date doesn't exist.";
  else if (date > today) errors.date = "Things in the future can't be rated yet.";

  const stars = wholeNumber(text(form, "stars"), 1, 10);
  if (stars === INVALID || stars === null) errors.stars = "Choose how many stars it gets.";

  const why = cleanText(text(form, "why"));
  if (why !== null && why.length > WHY_MAX) errors.why = "Keep this under 5000 characters.";

  const againText = text(form, "again");
  const again = againText === "yes" ? true : againText === "no" ? false : null;

  const cost = readCost(form, errors);

  const tags = readNames(texts(form, "tag"), MAX_TAGS, MAX_TAG);
  if (tags === INVALID) errors.tags = "Tags are 1 to 40 characters, up to 20.";

  const details = readDetails(form, kind, errors);

  if (
    Object.keys(errors).length > 0 ||
    version === INVALID ||
    date === null ||
    stars === INVALID ||
    stars === null ||
    tags === INVALID
  ) {
    return { ok: false, errors };
  }

  // The fields were read from the kind, so this only fails on a bug here.
  detailsSchema(kind).parse(details);

  return {
    ok: true,
    version,
    thing: { kind: kind.key, name, date, stars, why, again, cost, tags, details },
  };
}
