import { describe, expect, it } from "vitest";
import { parseSearch } from "./search";

describe("parseSearch", () => {
  it("splits what was asked for into words", () => {
    expect(parseSearch("  Mango \t fish ")).toEqual({ text: "Mango fish", words: ["Mango", "fish"] });
  });

  it("finds no words in nothing, or in a parameter given twice", () => {
    for (const value of [undefined, "", "   ", "\0", ["a", "b"]])
      expect(parseSearch(value)).toEqual({ text: "", words: [] });
  });

  it("takes a NUL for a space, as Postgres refuses it", () => {
    expect(parseSearch("man\0go").words).toEqual(["man", "go"]);
  });

  it("keeps at most 100 characters and 8 words, and no half of an emoji", () => {
    expect(parseSearch("x".repeat(500)).text).toHaveLength(100);
    expect(parseSearch("a b c d e f g h i j").words).toHaveLength(8);
    expect(parseSearch("🥭".repeat(200)).text).toBe("🥭".repeat(100));
  });
});
