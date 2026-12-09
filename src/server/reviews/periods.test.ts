import { describe, expect, it } from "vitest";
import { daysSoFar, isCurrent, parsePeriod, periodContaining, periodTitle, shiftPeriod } from "./periods";

const parse = (slug: string) => {
  const period = parsePeriod(slug);
  if (!period) throw new Error(`${slug} did not parse`);
  return period;
};

describe("parsePeriod", () => {
  it("reads a year, a month and a week", () => {
    expect(parsePeriod("2026")).toEqual({
      kind: "year",
      slug: "2026",
      start: "2026-01-01",
      end: "2026-12-31",
    });
    expect(parsePeriod("2026-12")).toEqual({
      kind: "month",
      slug: "2026-12",
      start: "2026-12-01",
      end: "2026-12-31",
    });
    expect(parse("2024-02").end).toBe("2024-02-29");
    expect(parse("2026-02").end).toBe("2026-02-28");
    expect(parsePeriod("2026-W01")).toEqual({
      kind: "week",
      slug: "2026-W01",
      start: "2025-12-29",
      end: "2026-01-04",
    });
    expect(parse("2026-W50").start).toBe("2026-12-07");
    expect(parse("2026-W53")).toMatchObject({ start: "2026-12-28", end: "2027-01-03" });
    expect(parse("1900-W01").start).toBe("1900-01-01");
  });

  it("refuses anything else", () => {
    for (const slug of [
      "2025-W53",
      "2026-W54",
      "2026-W00",
      "2026-W5",
      "2026-13",
      "2026-00",
      "1899",
      "10000",
      "2026-12-01",
      " 2026",
      "２０２６",
      "",
    ]) {
      expect(parsePeriod(slug), slug).toBeNull();
    }
  });
});

describe("periodContaining", () => {
  it("finds the period containing a date", () => {
    expect(periodContaining("week", "2027-01-02").slug).toBe("2026-W53");
    expect(periodContaining("week", "2026-12-08")).toEqual(parse("2026-W50"));
    expect(periodContaining("week", "2026-12-07").slug).toBe("2026-W50");
    expect(periodContaining("week", "2026-12-13").slug).toBe("2026-W50");
    expect(periodContaining("month", "2026-12-08")).toEqual(parse("2026-12"));
    expect(periodContaining("year", "2026-12-08")).toEqual(parse("2026"));
  });
});

describe("shiftPeriod", () => {
  it("steps to the period before and after", () => {
    expect(shiftPeriod(parse("2026-W01"), -1)).toEqual(parse("2025-W52"));
    expect(parse("2025-W52").start).toBe("2025-12-22");
    expect(shiftPeriod(parse("2026-W53"), 1)).toEqual(parse("2027-W01"));
    expect(parse("2027-W01").start).toBe("2027-01-04");
    expect(shiftPeriod(parse("2026-01"), -1)).toEqual(parse("2025-12"));
    expect(shiftPeriod(parse("2026-12"), 1)).toEqual(parse("2027-01"));
    expect(shiftPeriod(parse("2026"), 1)).toEqual(parse("2027"));
    expect(shiftPeriod(parse("1900"), -1)).toBeNull();
    expect(shiftPeriod(parse("1900-W01"), -1)).toBeNull();
    expect(shiftPeriod(parse("9999"), 1)).toBeNull();
  });
});

describe("periodTitle", () => {
  it("titles a period", () => {
    const today = "2026-12-08";
    expect(periodTitle(parse("2026-W50"), today)).toBe("Week of 7 December");
    expect(periodTitle(parse("2025-W52"), today)).toBe("Week of 22 December 2025");
    expect(periodTitle(parse("2026-12"), today)).toBe("December 2026");
    expect(periodTitle(parse("2026"), today)).toBe("2026");
  });
});

describe("daysSoFar and isCurrent", () => {
  it("counts the days so far", () => {
    const today = "2026-12-09";
    expect(daysSoFar(parse("2026-W50"), today)).toBe(3);
    expect(daysSoFar(parse("2026-12"), today)).toBe(9);
    expect(daysSoFar(parse("2025"), today)).toBe(365);
    expect(daysSoFar(parse("2024"), today)).toBe(366);
    expect(daysSoFar(parse("2027"), today)).toBe(0);
    expect(isCurrent(parse("2026-W50"), today)).toBe(true);
    expect(isCurrent(parse("2026-W49"), today)).toBe(false);
    expect(isCurrent(parse("2027"), today)).toBe(false);
  });
});
