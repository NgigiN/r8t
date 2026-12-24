import { describe, expect, it } from "vitest";
import { detailRows, detailsSchema, staleMessage } from "./details";
import { food } from "./food";
import { getKind } from "./index";
import { movie } from "./movie";
import type { Kind } from "./types";

// A kind that is not in the registry: a new kind needs nothing outside its file.
const book: Kind = {
  key: "book",
  label: "Book",
  plural: "Books",
  noun: "book",
  article: "a",
  nameLabel: "Title",
  againLabel: "Would read again",
  moreLabel: "Author, pages, cost, tags",
  icon: "M4 4h16v16H4z",
  fields: [
    { type: "text", key: "author", label: "Author" },
    { type: "number", key: "pages", label: "Pages", min: 1, max: 5000 },
    { type: "list", key: "formats", label: "Formats", newLabel: "New format", addLabel: "Add format" },
  ],
  scores: [{ key: "writing", label: "Writing" }],
};

const valid = (details: unknown) => detailsSchema(book).safeParse(details).success;

describe("detailsSchema", () => {
  it("accepts the kind's own fields and scores", () => {
    expect(
      valid({ fields: { author: "Ursula", pages: 310, formats: ["paper"] }, scores: { writing: 5 } }),
    ).toBe(true);
    expect(valid({ fields: {}, scores: {} })).toBe(true);
  });

  it("refuses values outside the kind's limits", () => {
    expect(valid({ fields: { pages: 0 }, scores: {} })).toBe(false);
    expect(valid({ fields: { pages: 1.5 }, scores: {} })).toBe(false);
    expect(valid({ fields: { author: "x".repeat(201) }, scores: {} })).toBe(false);
    expect(valid({ fields: { author: "x".repeat(200) }, scores: {} })).toBe(true);
    expect(valid({ fields: { formats: Array.from({ length: 11 }, (_, i) => `f${i}`) }, scores: {} })).toBe(
      false,
    );
    expect(valid({ fields: { formats: ["x".repeat(41)] }, scores: {} })).toBe(false);
    expect(valid({ fields: {}, scores: { writing: 6 } })).toBe(false);
    expect(valid({ fields: {}, scores: { writing: 0 } })).toBe(false);
  });

  it("refuses keys the kind does not have", () => {
    expect(valid({ fields: { colour: "red" }, scores: {} })).toBe(false);
    expect(valid({ fields: {}, scores: { plot: 4 } })).toBe(false);
    expect(valid({ fields: {}, scores: {}, extra: 1 })).toBe(false);
  });

  it("checks a choice against its options", () => {
    const movie = getKind("movie")!;
    expect(detailsSchema(movie).safeParse({ fields: { watched: "cinema" }, scores: {} }).success).toBe(true);
    expect(detailsSchema(movie).safeParse({ fields: { watched: "drive-in" }, scores: {} }).success).toBe(
      false,
    );
  });
});

describe("staleMessage", () => {
  it("names the kind's noun", () => {
    expect(staleMessage(getKind("hotel")!)).toBe(
      "This hotel stay changed since you opened it. Reload to see the latest.",
    );
  });
});

describe("detailRows", () => {
  it("lists what was filled in, in the kind's order, in words", () => {
    expect(
      detailRows(movie, {
        fields: { with: "Wanjiru", watched: "cinema", genres: ["Drama", "Romance"] },
        scores: {},
      }),
    ).toEqual([
      { label: "Genres", value: "Drama, Romance" },
      { label: "Where you watched it", value: "Cinema" },
      { label: "Watched with", value: "Wanjiru" },
    ]);
    expect(detailRows(food, { fields: {}, scores: { value: 3, food: 4 } })).toEqual([
      { label: "Food", value: "4 of 5" },
      { label: "Value", value: "3 of 5" },
    ]);
  });
});
