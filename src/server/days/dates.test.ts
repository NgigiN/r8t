import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDay,
  formatMonth,
  formatShortDay,
  formatTime,
  formatWeekday,
  monthBefore,
  parseDate,
  todayIn,
  yearBefore,
} from "./dates";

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

describe("monthBefore", () => {
  it("keeps the date, crossing the year", () => {
    expect(monthBefore("2026-12-24")).toBe("2026-11-24");
    expect(monthBefore("2027-01-05")).toBe("2026-12-05");
  });

  it("is null when the month before is too short", () => {
    expect(monthBefore("2026-12-31")).toBeNull();
    expect(monthBefore("2026-03-29")).toBeNull();
    expect(monthBefore("2028-03-29")).toBe("2028-02-29");
  });
});

describe("yearBefore", () => {
  it("keeps the date, except for a leap day", () => {
    expect(yearBefore("2026-12-24")).toBe("2025-12-24");
    expect(yearBefore("2028-02-29")).toBeNull();
  });
});

describe("formatTime", () => {
  it("reads the clock in the owner's time zone", () => {
    const moment = new Date("2026-12-24T21:05:00Z");
    expect(formatTime(moment, "Africa/Nairobi")).toBe("00:05");
    expect(formatTime(moment, "UTC")).toBe("21:05");
  });
});

describe("the library's dates", () => {
  it("writes a short day, with the year only when it is another one", () => {
    expect(formatShortDay("2026-12-23", "2026-12-24")).toBe("23 Dec");
    expect(formatShortDay("2025-03-14", "2026-12-24")).toBe("14 Mar 2025");
  });

  it("names the weekday and the month", () => {
    expect(formatWeekday("2026-12-23")).toBe("Wednesday");
    expect(formatMonth("2025-03-14")).toBe("March 2025");
  });
});
