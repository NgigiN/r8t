import { describe, expect, it } from "vitest";
import { defaultPolicyRules } from "./trusted-types";

const rules = defaultPolicyRules({ origin: "https://r8t.example.com", href: "https://r8t.example.com/days" });

describe("the default Trusted Types policy", () => {
  it("admits Next's own chunks from this origin, unchanged", () => {
    expect(rules.createScriptURL("/_next/static/chunks/app.js")).toBe("/_next/static/chunks/app.js");
  });

  it("refuses a script URL from any other origin", () => {
    expect(() => rules.createScriptURL("https://evil.example/_next/static/x.js")).toThrow(TypeError);
  });

  it("refuses a same-origin script outside Next's static files", () => {
    expect(() => rules.createScriptURL("/uploads/x.js")).toThrow(TypeError);
  });

  it("never admits HTML or script text", () => {
    expect(() => rules.createHTML("<img src=x onerror=alert(1)>")).toThrow(TypeError);
    expect(() => rules.createScript("alert(1)")).toThrow(TypeError);
  });
});
