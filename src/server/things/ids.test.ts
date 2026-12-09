import { describe, expect, it } from "vitest";
import { parseThingId } from "./ids";

describe("parseThingId", () => {
  it("accepts a UUID", () => {
    expect(parseThingId("0b9e7c1a-4f3d-4c2e-9a8b-1d2e3f4a5b6c")).toBe("0b9e7c1a-4f3d-4c2e-9a8b-1d2e3f4a5b6c");
  });

  it("refuses anything else, so it never reaches Postgres", () => {
    for (const value of [
      "not-a-uuid",
      "",
      undefined,
      null,
      new Blob(["x"]),
      "0b9e7c1a-4f3d-4c2e-9a8b-1d2e3f4a5b6c ",
    ]) {
      expect(parseThingId(value)).toBeNull();
    }
  });
});
