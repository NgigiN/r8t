import { describe, expect, it } from "vitest";
import { getKind, KIND_KEYS, KINDS } from "./index";

describe("the kind registry", () => {
  it("lists movie, food, hotel and experience", () => {
    expect(KINDS.map((kind) => kind.key)).toEqual(["movie", "food", "hotel", "experience"]);
    expect(KIND_KEYS).toEqual(["movie", "food", "hotel", "experience"]);
  });

  it("gives each kind a unique lower-case key", () => {
    for (const kind of KINDS) expect(kind.key).toMatch(/^[a-z][a-z0-9-]{0,29}$/);
    expect(new Set(KIND_KEYS).size).toBe(KINDS.length);
  });

  it("gives each field and score a unique key within its kind", () => {
    for (const kind of KINDS) {
      const fields = kind.fields.map((field) => field.key);
      const scores = kind.scores.map((score) => score.key);
      expect(new Set(fields).size).toBe(fields.length);
      expect(new Set(scores).size).toBe(scores.length);
    }
  });

  it("finds a kind by key, and nothing for an unknown one", () => {
    expect(getKind("movie")?.label).toBe("Movie");
    expect(getKind("book")).toBeNull();
    expect(getKind("toString")).toBeNull();
  });
});
