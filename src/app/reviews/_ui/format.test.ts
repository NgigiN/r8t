import { describe, expect, it } from "vitest";
import { averageHalves, formatAverage, formatDate, formatKg, formatMinutes } from "./format";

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
