import { describe, expect, it } from "vitest";
import { INVALID, readNames } from "./form-read";

describe("readNames", () => {
  it("cleans names, skips blanks, and keeps the first spelling of each", () => {
    expect(readNames(["Family", " family ", "deep  work", ""], 20, 40)).toEqual(["Family", "deep work"]);
  });

  it("refuses too many names, or one too long", () => {
    expect(
      readNames(
        Array.from({ length: 21 }, (_, i) => `tag ${i}`),
        20,
        40,
      ),
    ).toBe(INVALID);
    expect(readNames(["x".repeat(41)], 20, 40)).toBe(INVALID);
    expect(readNames(["x".repeat(40)], 20, 40)).toEqual(["x".repeat(40)]);
  });
});
