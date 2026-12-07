import { afterEach, describe, expect, it, vi } from "vitest";
import { appVersion } from "./version";

afterEach(() => vi.unstubAllEnvs());

describe("appVersion", () => {
  it("falls back to the version the build baked in from package.json", () => {
    vi.stubEnv("R8T_BUILD_VERSION", "0.1.0");
    expect(appVersion({ NODE_ENV: "production" })).toBe("0.1.0");
  });

  it("lets R8T_VERSION override the baked-in version", () => {
    vi.stubEnv("R8T_BUILD_VERSION", "0.1.0");
    expect(appVersion({ NODE_ENV: "production", R8T_VERSION: "0.1.0+abc" })).toBe("0.1.0+abc");
  });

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
