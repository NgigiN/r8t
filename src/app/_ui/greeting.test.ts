import { describe, expect, it } from "vitest";
import { greeting } from "./greeting";

describe("greeting", () => {
  it("follows the hour where the owner lives", () => {
    expect(greeting("Africa/Nairobi", new Date("2026-12-07T03:00:00Z"))).toBe("Good morning.");
    expect(greeting("Africa/Nairobi", new Date("2026-12-07T10:00:00Z"))).toBe("Good afternoon.");
    expect(greeting("Africa/Nairobi", new Date("2026-12-07T20:00:00Z"))).toBe("Good evening.");
    expect(greeting("Africa/Nairobi", new Date("2026-12-07T01:00:00Z"))).toBe("Good evening.");
  });
});
