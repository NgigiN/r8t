import { parsePeriod } from "@/server/reviews/periods";
import { describe, expect, it } from "vitest";
import {
  averageHalves,
  formatAverage,
  formatDate,
  formatKg,
  formatMinutes,
  headline,
  orList,
  whenOf,
} from "./format";

describe("review numbers", () => {
  it("shows an average with one decimal, rounding half up", () => {
    expect(formatAverage(25 / 6)).toBe("4.2");
    expect(formatAverage(3.125)).toBe("3.1");
    expect(formatAverage(4.25)).toBe("4.3");
    expect(formatAverage(87 / 20)).toBe("4.4");
    expect(formatAverage(4)).toBe("4.0");
  });

  it("shows minutes as hours and minutes", () => {
    expect(formatMinutes(195)).toBe("3 h 15 min");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(0)).toBe("0 min");
    expect(formatMinutes(179.6)).toBe("3 h");
  });

  it("shows weight with one decimal", () => {
    expect(formatKg(82)).toBe("82.0 kg");
    expect(formatKg(81.9)).toBe("81.9 kg");
  });

  it("shows a date as day and month", () => {
    expect(formatDate("2026-11-01")).toBe("1 November");
  });

  it("colours an average by the star it rounds to", () => {
    expect(averageHalves(4.2)).toBe(8);
    expect(averageHalves(4.25)).toBe(9);
    expect(averageHalves(0.6)).toBe(1);
  });
});

describe("headline", () => {
  it.each([
    [10, 21, "10 of your 21 rated days in December were good or great."],
    [1, 3, "1 of your 3 rated days in December was good or great."],
    [4, 4, "All 4 of your rated days in December were good or great."],
    [1, 1, "Your one rated day in December was good or great."],
    [0, 3, "You rated 3 days in December."],
    [0, 1, "You rated 1 day in December."],
    [0, 0, "No rated days in December."],
  ])("%i good of %i", (good, rated, sentence) => {
    expect(headline(good, rated, "in December")).toBe(sentence);
  });
});

describe("orList", () => {
  it("joins with commas and an or", () => {
    expect([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(orList)).toEqual(["", "a", "a or b", "a, b or c"]);
  });
});

describe("whenOf", () => {
  it.each([
    ["2026-W50", true, "this week"],
    ["2026-W50", false, "that week"],
    ["2026-12", true, "in December"],
    ["2026", false, "in 2026"],
  ])("%s", (slug, current, when) => {
    expect(whenOf(parsePeriod(slug)!, current)).toBe(when);
  });
});
