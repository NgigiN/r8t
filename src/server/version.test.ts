import { describe, expect, it } from "vitest";
import { appVersion } from "./version";

describe("appVersion", () => {
  it("returns the version the build set", () => {
    expect(appVersion({ R8T_VERSION: "0.1.0" })).toBe("0.1.0");
  });

  it("returns dev in development when no version is set", () => {
    expect(appVersion({ NODE_ENV: "development" })).toBe("dev");
  });

  it("refuses to run in production without a version", () => {
    expect(() => appVersion({ NODE_ENV: "production" })).toThrow("R8T_VERSION is not set");
  });
});
