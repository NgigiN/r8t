import { describe, expect, it } from "vitest";
import { INVALID } from "@/server/form-read";
import { costInputValue, currencyDigits, formatCost, parseCost } from "./cost";

describe("parseCost", () => {
  it("reads commas before three digits as thousands", () => {
    expect(parseCost("1,250", "KES")).toEqual({ minor: 125000, currency: "KES" });
    expect(parseCost("1,250,000", "KES")).toEqual({ minor: 125000000, currency: "KES" });
  });

  it("reads a final comma before one or two digits as the decimal mark", () => {
    expect(parseCost("12,50", "KES")).toEqual({ minor: 1250, currency: "KES" });
    expect(parseCost("12,5", "KES")).toEqual({ minor: 1250, currency: "KES" });
  });

  it("reads spaces as nothing and a point as the decimal mark", () => {
    expect(parseCost("1 250.50", "KES")).toEqual({ minor: 125050, currency: "KES" });
    expect(parseCost("0", "KES")).toEqual({ minor: 0, currency: "KES" });
  });

  it("is empty when no amount is given, whatever the currency", () => {
    expect(parseCost("", "KES")).toBeNull();
    expect(parseCost("  ", "XYZ")).toBeNull();
  });

  it("refuses what is not an amount in the currency", () => {
    for (const amount of ["1,250.505", "1.2.3", "-5", "abc", "1,2345", "21474836.48"]) {
      expect(parseCost(amount, "KES")).toBe(INVALID);
    }
    expect(parseCost("21474836.47", "KES")).toEqual({ minor: 2147483647, currency: "KES" });
  });

  it("follows the currency's minor digits", () => {
    expect(parseCost("1250.5", "JPY")).toBe(INVALID);
    expect(parseCost("1250", "JPY")).toEqual({ minor: 1250, currency: "JPY" });
    expect(parseCost("1.250", "KWD")).toEqual({ minor: 1250, currency: "KWD" });
  });

  it("upper-cases the currency, and refuses one it doesn't know", () => {
    expect(parseCost("5", "kes")).toEqual({ minor: 500, currency: "KES" });
    expect(parseCost("5", "XYZ")).toBe(INVALID);
  });
});

describe("currencyDigits", () => {
  it("gives the minor digits of a known code, and null otherwise", () => {
    expect(currencyDigits("KES")).toBe(2);
    expect(currencyDigits("JPY")).toBe(0);
    expect(currencyDigits("XYZ")).toBeNull();
    expect(currencyDigits("kes")).toBeNull();
  });
});

describe("showing a cost", () => {
  it("formats it with its code", () => {
    expect(formatCost(125000, "KES")).toBe("KES 1,250.00");
    expect(formatCost(1250, "JPY")).toBe("JPY 1,250");
  });

  it("gives the amount to put back in the form", () => {
    expect(costInputValue(125050, "KES")).toBe("1250.50");
    expect(costInputValue(1250, "JPY")).toBe("1250");
  });
});
