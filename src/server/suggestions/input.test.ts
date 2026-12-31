import { describe, expect, it } from "vitest";
import { parseSuggestion } from "./input";

const today = "2026-12-29";
const good = { date: "2026-12-28", sleepMinutes: 440, screenMinutes: 200 };
const parse = (value: unknown) => parseSuggestion(JSON.stringify(value), today);

describe("parseSuggestion", () => {
  it("reads a day with both values, or one", () => {
    expect(parse(good)).toEqual(good);
    expect(parse({ ...good, screenMinutes: null })).toEqual({ ...good, screenMinutes: null });
    expect(parse({ ...good, sleepMinutes: 0, screenMinutes: 1440 })).not.toBeNull();
  });

  it("takes today and the 10 days before it, nothing outside", () => {
    expect(parse({ ...good, date: "2026-12-29" })).not.toBeNull();
    expect(parse({ ...good, date: "2026-12-19" })).not.toBeNull();
    expect(parse({ ...good, date: "2026-12-18" })).toBeNull();
    expect(parse({ ...good, date: "2026-12-30" })).toBeNull();
  });

  it.each([
    ["not JSON", "{"],
    ["not an object", "[]"],
    ["a date that doesn't exist", { ...good, date: "2026-12-32" }],
    ["no values", { ...good, sleepMinutes: null, screenMinutes: null }],
    ["a missing value", { date: good.date, sleepMinutes: 440 }],
    ["more than a day", { ...good, sleepMinutes: 1441 }],
    ["less than nothing", { ...good, sleepMinutes: -1 }],
    ["part of a minute", { ...good, sleepMinutes: 1.5 }],
    ["a number as text", { ...good, sleepMinutes: "440" }],
    ["a field it doesn't know", { ...good, stars: 10 }],
  ])("refuses %s", (_name, value) => {
    expect(parseSuggestion(typeof value === "string" ? value : JSON.stringify(value), today)).toBeNull();
  });
});
