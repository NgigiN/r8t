import { describe, expect, it } from "vitest";
import { getKind } from "@/kinds";
import { parseThingForm, type ThingErrors, type ThingInput } from "./input";

const today = "2026-12-07";
const movie = getKind("movie")!;
const food = getKind("food")!;
const hotel = getKind("hotel")!;
type Kind = typeof movie;
type Fields = Record<string, string | string[] | Blob>;

function form(fields: Fields): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const item of value) data.append(name, item);
    else data.append(name, value);
  }
  return data;
}

const base = { name: "Past Lives", date: today, stars: "9", currency: "KES" };

function parsed(kind: Kind, fields: Fields = {}): ThingInput {
  const result = parseThingForm(form({ ...base, ...fields }), kind, today);
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  return result.thing;
}

function errors(kind: Kind, fields: Fields): ThingErrors {
  const result = parseThingForm(form({ ...base, ...fields }), kind, today);
  if (result.ok) throw new Error("expected errors");
  return result.errors;
}

describe("parseThingForm", () => {
  it("accepts a name and stars alone", () => {
    expect(parseThingForm(form({ name: "Past Lives", date: today, stars: "9" }), movie, today)).toEqual({
      ok: true,
      version: null,
      thing: {
        kind: "movie",
        name: "Past Lives",
        date: today,
        stars: 9,
        why: null,
        again: null,
        cost: null,
        tags: [],
        details: { fields: {}, scores: {} },
      },
    });
  });

  it("asks for a name and stars", () => {
    expect(errors(movie, { name: "  ", stars: "" })).toEqual({
      name: "Give it a name of up to 200 characters.",
      stars: "Choose how many stars it gets.",
    });
    expect(errors(movie, { name: "x".repeat(201) }).name).toBe("Give it a name of up to 200 characters.");
    expect(parsed(movie, { name: "x".repeat(200) }).name).toHaveLength(200);
    expect(errors(movie, { stars: "11" }).stars).toBe("Choose how many stars it gets.");
  });

  it("refuses a future date and a date that doesn't exist", () => {
    expect(errors(movie, { date: "2026-12-08" }).date).toBe("Things in the future can't be rated yet.");
    expect(errors(movie, { date: "2026-02-30" }).date).toBe("That date doesn't exist.");
    expect(errors(movie, { date: "" }).date).toBe("That date doesn't exist.");
    expect(parsed(movie, { date: "2026-12-01" }).date).toBe("2026-12-01");
  });

  it("reads the kind's fields into details, leaving empty ones out", () => {
    const thing = parsed(movie, {
      field_genres: ["Drama", " drama ", "Romance"],
      field_watched: "cinema",
      field_with: "",
    });
    expect(thing.details).toEqual({
      fields: { genres: ["Drama", "Romance"], watched: "cinema" },
      scores: {},
    });
  });

  it("reads text and number fields within their limits", () => {
    expect(parsed(hotel, { field_place: "  Mombasa ", field_nights: "3" }).details.fields).toEqual({
      place: "Mombasa",
      nights: 3,
    });
    expect(errors(hotel, { field_nights: "0" }).field_nights).toBe("Enter a whole number from 1 to 365.");
    expect(errors(hotel, { field_place: "x".repeat(201) }).field_place).toBe(
      "Keep this under 200 characters.",
    );
    expect(errors(food, { field_dishes: "x".repeat(501) }).field_dishes).toBe(
      "Keep this under 500 characters.",
    );
    expect(parsed(food, { field_dishes: "Pilau\r\nkachumbari" }).details.fields.dishes).toBe(
      "Pilau\nkachumbari",
    );
  });

  it("reads scores, leaving empty ones out", () => {
    expect(parsed(food, { score_food: "4", score_value: "" }).details.scores).toEqual({ food: 4 });
  });

  it("refuses a choice that is not an option", () => {
    expect(errors(movie, { field_watched: "drive-in" }).field_watched).toBe("Choose one of the options.");
  });

  it("refuses a score of 6", () => {
    expect(errors(food, { score_food: "6" }).score_food).toBe("Scores are 1 to 5.");
  });

  it("refuses a list that is too long", () => {
    const genres = Array.from({ length: 11 }, (_, i) => `genre ${i}`);
    expect(errors(movie, { field_genres: genres }).field_genres).toBe(
      "Genres are 1 to 40 characters, up to 10.",
    );
  });

  it("ignores fields the kind does not have", () => {
    expect(parsed(movie, { field_nights: "3", score_food: "4" }).details).toEqual({ fields: {}, scores: {} });
  });

  it("reads a cost in the given currency", () => {
    expect(parsed(food, { cost: "1,250", currency: "KES" }).cost).toEqual({ minor: 125000, currency: "KES" });
    expect(errors(food, { cost: "abc" }).cost).toBe("Enter the cost as a number, like 1250 or 1,250.50.");
    expect(parsed(food, { cost: "", currency: "XYZ" }).cost).toBeNull();
  });

  it("asks for a known currency", () => {
    expect(errors(food, { cost: "5", currency: "XYZ" })).toEqual({
      currency: "Currency is a three-letter code, like KES.",
    });
  });

  it("reads would go again as yes, no or empty", () => {
    expect(parsed(food, { again: "yes" }).again).toBe(true);
    expect(parsed(food, { again: "no" }).again).toBe(false);
    expect(parsed(food, { again: "" }).again).toBeNull();
    expect(parsed(food, { again: "maybe" }).again).toBeNull();
  });

  it("reads tags like a day's", () => {
    expect(parsed(movie, { tag: ["Family", "family"] }).tags).toEqual(["Family"]);
    const many = Array.from({ length: 21 }, (_, i) => `tag ${i}`);
    expect(errors(movie, { tag: many }).tags).toBe("Tags are 1 to 40 characters, up to 20.");
  });

  it("caps and cleans why", () => {
    expect(errors(movie, { why: "x".repeat(5001) }).why).toBe("Keep this under 5000 characters.");
    expect(parsed(movie, { why: "  a\r\nb " }).why).toBe("a\nb");
  });

  it("reads the version, and refuses a malformed one with the kind's stale message", () => {
    const result = parseThingForm(form({ ...base, version: "3" }), movie, today);
    expect(result).toMatchObject({ ok: true, version: 3 });
    expect(errors(movie, { version: "x" }).version).toBe(
      "This movie changed since you opened it. Reload to see the latest.",
    );
  });

  it("drops NUL characters", () => {
    expect(parsed(movie, { name: "Past\u0000 Lives" }).name).toBe("Past Lives");
  });

  it("answers malformed values with errors, never by throwing", () => {
    const file = new Blob(["x"]);
    const everything = Object.fromEntries(
      [
        "name",
        "date",
        "stars",
        "why",
        "again",
        "cost",
        "currency",
        "tag",
        "version",
        "field_genres",
        "field_watched",
      ].map((name) => [name, file]),
    );
    expect(() => parseThingForm(form(everything), movie, today)).not.toThrow();
    expect(parseThingForm(form(everything), movie, today).ok).toBe(false);
  });
});
