import { describe, expect, it } from "vitest";
import { addMonths, clampDate, keyMove, monthWeeks } from "./calendar";

describe("monthWeeks", () => {
  it("starts weeks on Monday and leaves blanks outside the month", () => {
    const weeks = monthWeeks("2026-12-24"); // 1 December 2026 is a Tuesday.
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(weeks[4]!.slice(3)).toEqual(["2026-12-31", null, null, null]);
  });

  it("fits a month of exactly four weeks", () => {
    const weeks = monthWeeks("2021-02-10"); // Starts on a Monday, 28 days.
    expect(weeks).toHaveLength(4);
    expect(weeks.flat()).not.toContain(null);
  });
});

describe("addMonths", () => {
  it("crosses years and stops at a shorter month's last day", () => {
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2024-02-29", -12)).toBe("2023-02-28");
  });
});

describe("clampDate", () => {
  it("keeps a date between 1900 and the last one allowed", () => {
    expect(clampDate("2026-12-25", "2026-12-24")).toBe("2026-12-24");
    expect(clampDate("1899-12-31", "2026-12-24")).toBe("1900-01-01");
    expect(clampDate("2026-12-01", "2026-12-24")).toBe("2026-12-01");
  });
});

describe("keyMove", () => {
  it("moves by day, week, month and year", () => {
    const from = "2026-12-24"; // A Thursday.
    const move = (key: string, shift = false) => keyMove(from, key, shift);
    expect(move("ArrowLeft")).toBe("2026-12-23");
    expect(move("ArrowRight")).toBe("2026-12-25");
    expect(move("ArrowUp")).toBe("2026-12-17");
    expect(move("ArrowDown")).toBe("2026-12-31");
    expect(move("Home")).toBe("2026-12-21");
    expect(move("End")).toBe("2026-12-27");
    expect(move("PageUp")).toBe("2026-11-24");
    expect(move("PageDown", true)).toBe("2027-12-24");
    expect(move("a")).toBeNull();
  });
});
