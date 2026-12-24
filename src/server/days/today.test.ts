import { describe, expect, it } from "vitest";
import { earlierDates, earlierDay, sameThisMonth } from "./today";

const today = "2026-12-24";
const [yesterday, monthAgo, yearAgo] = [
  { date: "2026-12-23" },
  { date: "2026-11-24" },
  { date: "2025-12-24" },
];

describe("earlierDates", () => {
  it("is yesterday, a month ago and a year ago", () => {
    expect(earlierDates(today)).toEqual([yesterday.date, monthAgo.date, yearAgo.date]);
  });

  it("leaves out dates that don't exist", () => {
    expect(earlierDates("2026-12-31")).toEqual(["2026-12-30", "2025-12-31"]);
  });
});

describe("earlierDay", () => {
  const all = [yesterday, monthAgo, yearAgo];

  it("is yesterday until today is rated", () => {
    expect(earlierDay(today, all, { rated: false, anyBefore: true })).toEqual({
      label: "Yesterday",
      date: yesterday.date,
      day: yesterday,
    });
  });

  it("then looks back a year, else a month, else to yesterday", () => {
    const after = { rated: true, anyBefore: true };
    expect(earlierDay(today, all, after)?.label).toBe("A year ago today");
    expect(earlierDay(today, [yesterday, monthAgo], after)?.label).toBe("A month ago today");
    expect(earlierDay(today, [yesterday], after)?.label).toBe("Yesterday");
  });

  it("offers an unrated yesterday, but not to someone who has just started", () => {
    for (const rated of [false, true]) {
      expect(earlierDay(today, [], { rated, anyBefore: true })).toEqual({
        label: "Yesterday",
        date: yesterday.date,
        day: null,
      });
      expect(earlierDay(today, [], { rated, anyBefore: false })).toBeNull();
    }
  });
});

describe("sameThisMonth", () => {
  const rated = (stars: number, ...days: number[]) =>
    days.map((day) => ({ date: `2026-12-${String(day).padStart(2, "0")}`, stars }));
  const remark = (days: { date: string; stars: number }[]) =>
    sameThisMonth(today, days, (h) => String(h / 2));

  it("names the other days with the same stars", () => {
    expect(remark([...rated(9, 6, 19, 20, 24), ...rated(8, 1, 2)])).toBe(
      "Your fourth 4.5 this month. The others were the 6th, 19th and 20th.",
    );
    expect(remark(rated(8, 22, 24))).toBe("Your second 4 this month. The other was the 22nd.");
    expect(remark(rated(8, 11, 21, 24))).toBe("Your third 4 this month. The others were the 11th and 21st.");
  });

  it("only counts when there are too many to name", () => {
    expect(remark(rated(8, 1, 2, 3, 4, 5, 6, 24))).toBe("Your seventh 4 this month.");
    expect(remark(rated(8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 24))).toBe("Your 11th 4 this month.");
  });

  it("says nothing for the first of its kind, or before today is rated", () => {
    expect(remark([...rated(9, 24), ...rated(8, 1)])).toBeNull();
    expect(remark(rated(9, 6))).toBeNull();
  });
});
