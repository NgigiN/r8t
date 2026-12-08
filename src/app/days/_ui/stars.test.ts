import { describe, expect, it } from "vitest";
import { STAR_CLASSES, starBand, starLabel, starValue, starWord } from "./stars";

describe("star helpers", () => {
  it("bands half stars into the five colours", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(starBand)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it("writes the value with a half sign", () => {
    expect([1, 2, 3, 9, 10].map(starValue)).toEqual(["½", "1", "1½", "4½", "5"]);
  });

  it("labels the value for screen readers", () => {
    expect([1, 2, 3, 10].map(starLabel)).toEqual(["½ star", "1 star", "1½ stars", "5 stars"]);
  });

  it("names the kind of day", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(starWord)).toEqual([
      "A hard day",
      "A hard day",
      "A rough day",
      "A rough day",
      "An okay day",
      "An okay day",
      "A good day",
      "A good day",
      "A great day",
      "A great day",
    ]);
  });

  it("gives every band its colour pair", () => {
    expect(STAR_CLASSES[1]).toBe("bg-star-1 text-on-star-1");
    expect(STAR_CLASSES[5]).toBe("bg-star-5 text-on-star-5");
  });
});
