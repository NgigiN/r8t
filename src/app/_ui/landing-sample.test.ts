import { describe, expect, it } from "vitest";
import { KINDS } from "@/kinds";
import { MONTHS, SAMPLES, SHELF_RATINGS, SHELVES, SUBJECTS } from "./landing-sample";

describe("the public page's invented entries", () => {
  it("cover days and every kind of thing r8t has", () => {
    const kinds = KINDS.map((kind) => kind.key).sort();
    expect([...SUBJECTS].sort()).toEqual(["day", ...kinds].sort());
    expect(Object.keys(SAMPLES).sort()).toEqual(kinds);
    expect(SHELVES.map((shelf) => shelf.subject as string).sort()).toEqual(kinds);
  });

  it("are ratings in half stars, never more on a shelf than it counts", () => {
    for (const { subject, rated } of SHELVES) {
      expect(SHELF_RATINGS[subject].length).toBeGreaterThan(5);
      expect(SHELF_RATINGS[subject].length).toBeLessThanOrEqual(rated);
    }
    for (const stars of [...Object.values(SHELF_RATINGS).flat(), ...MONTHS.flat()])
      if (stars !== null) expect([2, 3, 4, 5, 6, 7, 8, 9, 10]).toContain(stars);
  });
});
