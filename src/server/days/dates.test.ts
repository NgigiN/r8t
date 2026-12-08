import { describe, expect, it } from "vitest";
import { addDays, formatDay, parseDate, todayIn } from "./dates";

describe("todayIn", () => {
  it("follows the configured time zone across midnight", () => {
    const lateUtc = new Date("2026-12-07T21:30:00Z");
    expect(todayIn("Africa/Nairobi", lateUtc)).toBe("2026-12-08");
    expect(todayIn("UTC", lateUtc)).toBe("2026-12-07");
  });
});

describe("parseDate", () => {
  it("keeps a real calendar date", () => {
    expect(parseDate("2026-12-07")).toBe("2026-12-07");
    expect(parseDate("2028-02-29")).toBe("2028-02-29");
  });

  it("refuses anything else", () => {
    for (const value of ["2026-02-30", "2026-2-3", "2026-12-07T00:00", "1899-12-31", "abc", ""]) {
      expect(parseDate(value)).toBeNull();
    }
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("formatDay", () => {
  it("names the day, adding the year only when it is not this year's", () => {
    expect(formatDay("2026-12-07", "2026-12-07")).toBe("Monday 7 December");
    expect(formatDay("2025-12-01", "2026-12-07")).toBe("Monday 1 December 2025");
  });
});
