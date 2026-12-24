import { describe, expect, it } from "vitest";
import { DAY_CHANGED, type DayErrors, type DayInput, parseDayForm, parseDayNote } from "./input";

const today = "2026-12-07";

function form(fields: Record<string, string | string[] | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const item of value) data.append(name, item);
    else data.append(name, value);
  }
  return data;
}

function parsed(fields: Record<string, string | string[] | Blob>): DayInput {
  const result = parseDayForm(form({ date: today, stars: "7", ...fields }), today);
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  return result.day;
}

function errors(fields: Record<string, string | string[] | Blob>): DayErrors {
  const result = parseDayForm(form({ date: today, stars: "7", ...fields }), today);
  if (result.ok) throw new Error("expected errors");
  return result.errors;
}

describe("parseDayForm", () => {
  it("accepts stars alone, leaving every other field empty", () => {
    expect(parsed({})).toEqual({
      date: today,
      stars: 7,
      energy: null,
      sleepMinutes: null,
      screenMinutes: null,
      weightKg: null,
      workouts: [],
      tags: [],
      workProgress: null,
      workSetback: null,
      workBlocker: null,
      goodThings: [],
      bestMoment: null,
      did: null,
      better: null,
    });
  });

  it("asks for stars when they are missing or out of range", () => {
    expect(parseDayForm(form({ date: today }), today)).toEqual({
      ok: false,
      errors: { stars: "Choose how many stars the day gets." },
    });
    for (const stars of ["0", "11", "3.5", "abc"]) {
      expect(errors({ stars }).stars).toBe("Choose how many stars the day gets.");
    }
    expect(parsed({ stars: "10" }).stars).toBe(10);
  });

  it("refuses a future date and a date that doesn't exist", () => {
    expect(errors({ date: "2026-12-08" }).date).toBe("Days in the future can't be rated yet.");
    expect(errors({ date: "2026-02-30" }).date).toBe("That date doesn't exist.");
    expect(parsed({ date: "2026-12-06" }).date).toBe("2026-12-06");
  });

  it("reads energy and work progress as 1 to 5", () => {
    expect(parsed({ energy: "4", work_progress: "2" })).toMatchObject({ energy: 4, workProgress: 2 });
    expect(errors({ energy: "6" }).energy).toBe("Energy is 1 to 5.");
    expect(errors({ work_progress: "0" }).work_progress).toBe("Work progress is 1 to 5.");
  });

  it("reads screen time as minutes", () => {
    expect(parsed({ screen_hours: "3", screen_minutes: "15" }).screenMinutes).toBe(195);
    expect(parsed({ screen_hours: "2" }).screenMinutes).toBe(120);
    expect(parsed({ screen_hours: "", screen_minutes: "" }).screenMinutes).toBeNull();
    for (const [hours, minutes] of [
      ["25", ""],
      ["24", "1"],
    ]) {
      expect(errors({ screen_hours: hours!, screen_minutes: minutes! }).screen).toBe(
        "Screen time is between 0 and 24 hours.",
      );
    }
  });

  it("reads sleep as minutes", () => {
    expect(parsed({ sleep_hours: "7", sleep_minutes: "30" }).sleepMinutes).toBe(450);
    expect(parsed({ sleep_hours: "7", sleep_minutes: "" }).sleepMinutes).toBe(420);
    expect(parsed({ sleep_hours: "", sleep_minutes: "" }).sleepMinutes).toBeNull();
    expect(parsed({ sleep_hours: "24", sleep_minutes: "0" }).sleepMinutes).toBe(1440);
    for (const [hours, minutes] of [
      ["25", "0"],
      ["7", "60"],
      ["24", "30"],
      ["seven", ""],
    ]) {
      expect(errors({ sleep_hours: hours!, sleep_minutes: minutes! }).sleep).toBe(
        "Sleep is between 0 and 24 hours.",
      );
    }
  });

  it("reads weight in kg with a point or a comma", () => {
    expect(parsed({ weight: "72,5" }).weightKg).toBe(72.5);
    expect(parsed({ weight: "72.4" }).weightKg).toBe(72.4);
    expect(parsed({ weight: "80" }).weightKg).toBe(80);
    for (const weight of ["500", "72.55", "19", "abc"]) {
      expect(errors({ weight }).weight).toBe("Weight is between 20 and 400 kg, with one decimal at most.");
    }
  });

  it("pairs workout kinds with minutes, skipping blank rows", () => {
    expect(
      parsed({ workout_kind: ["  Long   run ", "", "Swim"], workout_minutes: ["40", "", "30"] }).workouts,
    ).toEqual([
      { kind: "Long run", minutes: 40 },
      { kind: "Swim", minutes: 30 },
    ]);
    const message = "Each workout needs a kind and 1 to 1440 minutes, up to 10 a day.";
    expect(errors({ workout_kind: ["Run"], workout_minutes: [""] }).workouts).toBe(message);
    expect(errors({ workout_kind: [""], workout_minutes: ["30"] }).workouts).toBe(message);
    expect(errors({ workout_kind: ["Run"], workout_minutes: ["0"] }).workouts).toBe(message);
    expect(
      errors({ workout_kind: Array(11).fill("Run"), workout_minutes: Array(11).fill("10") }).workouts,
    ).toBe(message);
  });

  it("cleans tags, keeping the first spelling of each", () => {
    expect(parsed({ tag: ["Family", " family ", "FAMILY", "deep  work", ""] }).tags).toEqual([
      "Family",
      "deep work",
    ]);
    const message = "Tags are 1 to 40 characters, up to 20 a day.";
    expect(errors({ tag: ["x".repeat(41)] }).tags).toBe(message);
    expect(errors({ tag: Array.from({ length: 21 }, (_, i) => `tag ${i}`) }).tags).toBe(message);
  });

  it("reads a work setback as yes, no or not set", () => {
    expect(parsed({ work_setback: "yes" }).workSetback).toBe(true);
    expect(parsed({ work_setback: "no" }).workSetback).toBe(false);
    expect(parsed({ work_setback: "" }).workSetback).toBeNull();
  });

  it("keeps good things in order, skipping empty ones", () => {
    expect(
      parsed({ good_what_1: "a walk", good_why_1: "the sun came out", good_what_3: "dinner" }).goodThings,
    ).toEqual([
      { what: "a walk", why: "the sun came out" },
      { what: "dinner", why: null },
    ]);
    expect(errors({ good_why_2: "because" }).good_things).toBe(
      "Add what went well, or clear why it happened.",
    );
    expect(errors({ good_what_1: "x".repeat(201) }).good_things).toBe(
      "Keep what went well under 200 characters, and why under 500.",
    );
  });

  it("caps the free text", () => {
    expect(errors({ best_moment: "x".repeat(5001) }).best_moment).toBe("Keep this under 5000 characters.");
    expect(errors({ did: "x".repeat(5001) }).did).toBe("Keep this under 5000 characters.");
    expect(errors({ better: "x".repeat(5001) }).better).toBe("Keep this under 5000 characters.");
    expect(errors({ work_blocker: "x".repeat(501) }).work_blocker).toBe("Keep this under 500 characters.");
    expect(parsed({ best_moment: "x".repeat(5000) }).bestMoment).toHaveLength(5000);
  });

  it("trims text, keeps one kind of line break, and stores blank text as empty", () => {
    expect(parsed({ did: "  a\r\nb  ", better: "   " })).toMatchObject({ did: "a\nb", better: null });
  });

  it("reads the version the form was opened with, blank for a new day", () => {
    expect(parseDayForm(form({ date: today, stars: "7" }), today)).toMatchObject({ ok: true, version: null });
    expect(parseDayForm(form({ date: today, stars: "7", version: "3" }), today)).toMatchObject({
      ok: true,
      version: 3,
    });
    for (const version of ["x", "0", "-1", "1.5", "99999999999"]) {
      expect(errors({ version }).version).toBe(
        "This day changed since you opened it. Reload to see the latest.",
      );
    }
    expect(DAY_CHANGED).toBe("This day changed since you opened it. Reload to see the latest.");
  });

  it("drops NUL characters, which Postgres text refuses", () => {
    expect(
      parsed({
        best_moment: "a\u0000b",
        tag: ["fa\u0000mily"],
        workout_kind: ["R\u0000un"],
        workout_minutes: ["40"],
        good_what_1: "te\u0000a",
      }),
    ).toMatchObject({
      bestMoment: "ab",
      tags: ["family"],
      workouts: [{ kind: "Run", minutes: 40 }],
      goodThings: [{ what: "tea", why: null }],
    });
  });

  it("reports every field that needs a fix at once", () => {
    expect(Object.keys(errors({ energy: "9", weight: "9" })).sort()).toEqual(["energy", "weight"]);
  });

  it("answers malformed values with errors, never by throwing", () => {
    const file = new Blob(["x"]);
    expect(() => parseDayForm(form({ date: today, stars: file, best_moment: file }), today)).not.toThrow();
    expect(parseDayForm(form({ date: today, stars: file }), today).ok).toBe(false);
    expect(parseDayForm(form({}), today).ok).toBe(false);
  });
});

describe("parseDayNote", () => {
  const read = (fields: Record<string, string>) =>
    parseDayNote(form({ date: today, stars: "7", version: "2", ...fields }), today);

  it("reads the stars, the note and the version", () => {
    expect(read({ best_moment: "  Tea on the balcony " })).toEqual({
      ok: true,
      version: 2,
      note: { date: today, stars: 7, bestMoment: "Tea on the balcony" },
    });
    expect(read({ best_moment: " " })).toMatchObject({ note: { bestMoment: null } });
  });

  it("refuses a day with no version, for it can only change a saved day", () => {
    expect(read({ version: "" })).toEqual({ ok: false, errors: { version: DAY_CHANGED } });
  });

  it("reports every field that needs a fix at once", () => {
    const result = read({ date: "2026-12-08", stars: "11", best_moment: "a".repeat(5001) });
    expect(result).toEqual({
      ok: false,
      errors: {
        date: "Days in the future can't be rated yet.",
        stars: "Choose how many stars the day gets.",
        best_moment: "Keep this under 5000 characters.",
      },
    });
  });
});
