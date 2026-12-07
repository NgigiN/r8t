import { describe, expect, it } from "vitest";
import { summariseRecent } from "./recent";

const today = "2026-12-07";

describe("summariseRecent", () => {
  it("always gives 30 days, oldest first, ending today", () => {
    const { cells } = summariseRecent(today, []);
    expect(cells).toHaveLength(30);
    expect(cells[0]!.date).toBe("2026-11-08");
    expect(cells[29]!.date).toBe(today);
  });

  it("averages the logged days in stars, leaving the rest empty", () => {
    const summary = summariseRecent(today, [
      { date: "2026-12-06", stars: 7 },
      { date: today, stars: 8 },
    ]);
    expect(summary.average).toBe(3.75);
    expect(summary.logged).toBe(2);
    expect(summary.cells[29]).toEqual({ date: today, stars: 8 });
    expect(summary.cells[27]).toEqual({ date: "2026-12-05", stars: null });
  });

  it("has no average when nothing is logged", () => {
    expect(summariseRecent(today, [])).toMatchObject({ average: null, logged: 0 });
  });
});
