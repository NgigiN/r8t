import { parseDate } from "./dates";

/** A day as the owner entered it, cleaned and checked. Only the stars are required. */
export type DayInput = {
  date: string;
  /** Half stars, 1 to 10. */
  stars: number;
  energy: number | null;
  sleepMinutes: number | null;
  /** Typed in from the phone's own screen-time page. */
  screenMinutes: number | null;
  weightKg: number | null;
  workouts: { kind: string; minutes: number }[];
  tags: string[];
  workProgress: number | null;
  workSetback: boolean | null;
  workBlocker: string | null;
  goodThings: { what: string; why: string | null }[];
  bestMoment: string | null;
  did: string | null;
  better: string | null;
};

export type DayField =
  | "date"
  | "stars"
  | "energy"
  | "sleep"
  | "screen"
  | "weight"
  | "workouts"
  | "tags"
  | "work_progress"
  | "work_blocker"
  | "good_things"
  | "best_moment"
  | "did"
  | "better"
  | "version";

export type DayErrors = Partial<Record<DayField, string>>;

const MAX_WORKOUTS = 10;
const MAX_TAGS = 20;
const MAX_NAME = 40;
const LONG_TEXT = 5000;
const SHORT_TEXT = 500;
const GOOD_WHAT = 200;
const MAX_VERSION = 2_147_483_647;

/** A save refused because the day changed after its form was opened. */
export const DAY_CHANGED = "This day changed since you opened it. Reload to see the latest.";

/** Marks a value the owner must fix; the field's message says how. */
const INVALID = Symbol("invalid");
type Read<T> = T | typeof INVALID;

/**
 * A form value as text, without NUL characters, which Postgres text refuses.
 * A file, or anything else that is not text, reads as empty.
 */
function asText(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : "";
}

function text(form: FormData, name: string): string {
  return asText(form.get(name));
}

function texts(form: FormData, name: string): string[] {
  return form.getAll(name).map(asText);
}

/** Trimmed, with one kind of line break; blank is null. */
function cleanText(value: string): string | null {
  const cleaned = value.replace(/\r\n?/g, "\n").trim();
  return cleaned === "" ? null : cleaned;
}

/** A tag or workout kind: trimmed, with runs of spaces collapsed. */
function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** A whole number from `min` to `max`, null when blank. */
function wholeNumber(value: string, min: number, max: number): Read<number | null> {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return INVALID;
  const number = Number(trimmed);
  return number >= min && number <= max ? number : INVALID;
}

/** Hours and minutes as minutes, at most a day; both blank is empty, one blank counts as 0. */
function readDuration(hoursText: string, minutesText: string): Read<number | null> {
  if (hoursText.trim() === "" && minutesText.trim() === "") return null;
  const hours = wholeNumber(hoursText, 0, 24);
  const minutes = wholeNumber(minutesText, 0, 59);
  if (hours === INVALID || minutes === INVALID) return INVALID;
  const total = (hours ?? 0) * 60 + (minutes ?? 0);
  return total <= 1440 ? total : INVALID;
}

function readWeight(value: string): Read<number | null> {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^\d{1,3}([.,]\d)?$/.test(trimmed)) return INVALID;
  const kg = Number(trimmed.replace(",", "."));
  return kg >= 20 && kg <= 400 ? kg : INVALID;
}

function readWorkouts(kinds: string[], minutes: string[]): Read<DayInput["workouts"]> {
  const workouts: DayInput["workouts"] = [];
  const rows = Math.max(kinds.length, minutes.length);
  for (let i = 0; i < rows; i++) {
    const kind = cleanName(kinds[i] ?? "");
    const minutesText = (minutes[i] ?? "").trim();
    if (kind === "" && minutesText === "") continue;
    const length = wholeNumber(minutesText, 1, 1440);
    if (kind === "" || kind.length > MAX_NAME || length === INVALID || length === null) return INVALID;
    workouts.push({ kind, minutes: length });
  }
  return workouts.length <= MAX_WORKOUTS ? workouts : INVALID;
}

function readTags(values: string[]): Read<string[]> {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const tag = cleanName(value);
    if (tag === "") continue;
    if (tag.length > MAX_NAME) return INVALID;
    if (seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    tags.push(tag);
  }
  return tags.length <= MAX_TAGS ? tags : INVALID;
}

type GoodThingsRead = DayInput["goodThings"] | "missing-what" | "too-long";

function readGoodThings(form: FormData): GoodThingsRead {
  const things: DayInput["goodThings"] = [];
  for (const position of [1, 2, 3]) {
    const what = cleanText(text(form, `good_what_${position}`));
    const why = cleanText(text(form, `good_why_${position}`));
    if (what === null && why === null) continue;
    if (what === null) return "missing-what";
    if (what.length > GOOD_WHAT || (why?.length ?? 0) > SHORT_TEXT) return "too-long";
    things.push({ what, why });
  }
  return things;
}

function readSetback(value: string): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

/**
 * Reads the day form, with the version of the day it was opened on: null for
 * a date with no day yet. Every field that needs a fix gets its message at
 * once; a malformed value is an error, never an exception.
 */
export function parseDayForm(
  form: FormData,
  today: string,
): { ok: true; day: DayInput; version: number | null } | { ok: false; errors: DayErrors } {
  const errors: DayErrors = {};

  const version = wholeNumber(text(form, "version"), 1, MAX_VERSION);
  if (version === INVALID) errors.version = DAY_CHANGED;

  const date = parseDate(text(form, "date").trim());
  if (date === null) errors.date = "That date doesn't exist.";
  else if (date > today) errors.date = "Days in the future can't be rated yet.";

  const stars = wholeNumber(text(form, "stars"), 1, 10);
  if (stars === INVALID || stars === null) errors.stars = "Choose how many stars the day gets.";

  const energy = wholeNumber(text(form, "energy"), 1, 5);
  if (energy === INVALID) errors.energy = "Energy is 1 to 5.";

  const sleepMinutes = readDuration(text(form, "sleep_hours"), text(form, "sleep_minutes"));
  if (sleepMinutes === INVALID) errors.sleep = "Sleep is between 0 and 24 hours.";

  const screenMinutes = readDuration(text(form, "screen_hours"), text(form, "screen_minutes"));
  if (screenMinutes === INVALID) errors.screen = "Screen time is between 0 and 24 hours.";

  const weightKg = readWeight(text(form, "weight"));
  if (weightKg === INVALID) errors.weight = "Weight is between 20 and 400 kg, with one decimal at most.";

  const workouts = readWorkouts(texts(form, "workout_kind"), texts(form, "workout_minutes"));
  if (workouts === INVALID)
    errors.workouts = "Each workout needs a kind and 1 to 1440 minutes, up to 10 a day.";

  const tags = readTags(texts(form, "tag"));
  if (tags === INVALID) errors.tags = "Tags are 1 to 40 characters, up to 20 a day.";

  const workProgress = wholeNumber(text(form, "work_progress"), 1, 5);
  if (workProgress === INVALID) errors.work_progress = "Work progress is 1 to 5.";

  const goodThings = readGoodThings(form);
  if (goodThings === "missing-what") errors.good_things = "Add what went well, or clear why it happened.";
  if (goodThings === "too-long")
    errors.good_things = "Keep what went well under 200 characters, and why under 500.";

  const capped = (field: DayField, name: string, limit: number): string | null => {
    const value = cleanText(text(form, name));
    if (value !== null && value.length > limit) errors[field] = `Keep this under ${limit} characters.`;
    return value;
  };
  const workBlocker = capped("work_blocker", "work_blocker", SHORT_TEXT);
  const bestMoment = capped("best_moment", "best_moment", LONG_TEXT);
  const did = capped("did", "did", LONG_TEXT);
  const better = capped("better", "better", LONG_TEXT);

  if (
    Object.keys(errors).length > 0 ||
    version === INVALID ||
    date === null ||
    stars === INVALID ||
    stars === null ||
    energy === INVALID ||
    sleepMinutes === INVALID ||
    screenMinutes === INVALID ||
    weightKg === INVALID ||
    workouts === INVALID ||
    tags === INVALID ||
    workProgress === INVALID ||
    typeof goodThings === "string"
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    version,
    day: {
      date,
      stars,
      energy,
      sleepMinutes,
      screenMinutes,
      weightKg,
      workouts,
      tags,
      workProgress,
      workSetback: readSetback(text(form, "work_setback")),
      workBlocker,
      goodThings,
      bestMoment,
      did,
      better,
    },
  };
}
