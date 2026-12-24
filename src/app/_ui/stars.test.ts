import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rateClass, starLabel, starValue, starWord, thingWord } from "./stars";

const css = readFileSync("src/app/globals.css", "utf8");

/** WCAG contrast between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const [light, dark] = [a, b]
    .map((hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    })
    .sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

describe("star helpers", () => {
  it("writes the value with a half sign", () => {
    expect([1, 2, 3, 9, 10].map(starValue)).toEqual(["½", "1", "1½", "4½", "5"]);
  });

  it("labels the value for screen readers", () => {
    expect([1, 2, 3, 10].map(starLabel)).toEqual(["½ star", "1 star", "1½ stars", "5 stars"]);
  });

  it("names the kind of day", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(starWord)).toEqual([
      "Harder than hard",
      "A hard day",
      "Between hard and low",
      "A low day",
      "Between low and okay",
      "An okay day",
      "Between okay and good",
      "A good day",
      "Between good and great",
      "A great day",
    ]);
  });

  it("names how good a thing was", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(thingWord)).toEqual([
      "Worse than bad",
      "Bad",
      "Between bad and poor",
      "Poor",
      "Between poor and okay",
      "Okay",
      "Between okay and good",
      "Good",
      "Between good and great",
      "Great",
    ]);
  });

  it("gives every half star its own colour, and half a star the first one", () => {
    expect([1, 2, 7, 10].map(rateClass)).toEqual([
      "tile rate-2",
      "tile rate-2",
      "tile rate-7",
      "tile rate-10",
    ]);
  });

  it("keeps text readable on every colour, in light and in dark", () => {
    const [light, dark] = [css.slice(0, css.indexOf("@media")), css.slice(css.indexOf("@media"))];
    for (const scheme of [light, dark]) {
      const colours = new Map(
        [...scheme.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]),
      );
      const colour = (name: string) => colours.get(name)!;
      for (let halves = 2; halves <= 10; halves++) {
        expect(contrast(colour(`rate-${halves}`), colour(`on-rate-${halves}`))).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(colour("soft"), colour("mist"))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour("danger"), colour("mist"))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour("edge"), colour("surface"))).toBeGreaterThanOrEqual(3);
    }
  });
});
