import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ConfigError, loadConfig, usesExamplePassword } from "./config";

const valid = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://r8t:pw@db:5432/r8t",
  AUTH_SECRET: "test-only-key-not-for-production-use-0001",
  PUBLIC_URL: "https://r8t.example.com",
  TZ: "Africa/Nairobi",
  DEFAULT_CURRENCY: "KES",
  R8T_VERSION: "0.1.0",
};

function refused(env: Record<string, string | undefined>): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error("expected loadConfig to refuse");
}

describe("loadConfig", () => {
  it("accepts a valid production environment", () => {
    const config = loadConfig(valid);
    expect(config).toMatchObject({
      env: "production",
      appEnv: "production",
      databaseUrl: valid.DATABASE_URL,
      authSecret: valid.AUTH_SECRET,
      timeZone: "Africa/Nairobi",
      defaultCurrency: "KES",
      sentryDsn: null,
      version: "0.1.0",
    });
    expect(config.publicUrl.href).toBe("https://r8t.example.com/");
  });

  it("refuses the placeholder secret and never echoes its value", () => {
    const error = refused({ ...valid, AUTH_SECRET: "change-me" });
    expect(error.variables).toEqual(["AUTH_SECRET"]);
    expect(error.message).not.toContain("change-me");
  });

  it("refuses a 31-character secret and accepts a 32-character one", () => {
    expect(refused({ ...valid, AUTH_SECRET: "a".repeat(31) }).variables).toEqual(["AUTH_SECRET"]);
    expect(loadConfig({ ...valid, AUTH_SECRET: "x7".repeat(16) }).authSecret).toHaveLength(32);
  });

  it.each([
    "CHANGE-ME-change-me-change-me-12345",
    "changeme-0123456789-0123456789-01",
    "placeholder-placeholder-placeholder",
  ])("refuses a long secret that is still a placeholder: %s", (secret) => {
    expect(refused({ ...valid, AUTH_SECRET: secret }).variables).toEqual(["AUTH_SECRET"]);
  });

  it("refuses a misspelt time zone and accepts a real one", () => {
    expect(refused({ ...valid, TZ: "Africa/Nairobbi" }).variables).toEqual(["TZ"]);
    expect(loadConfig({ ...valid, TZ: "Europe/London" }).timeZone).toBe("Europe/London");
  });

  it.each(["kes", "KESH", "K3S"])("refuses the currency %s", (currency) => {
    expect(refused({ ...valid, DEFAULT_CURRENCY: currency }).variables).toEqual(["DEFAULT_CURRENCY"]);
  });

  it("refuses a public URL that is not a URL", () => {
    expect(refused({ ...valid, PUBLIC_URL: "not a url" }).variables).toEqual(["PUBLIC_URL"]);
  });

  it("refuses a database URL that is not postgres", () => {
    expect(refused({ ...valid, DATABASE_URL: "mysql://x@y/z" }).variables).toEqual(["DATABASE_URL"]);
  });

  const databaseUrl = (between: string) => `postgres://r8t:${between}@db:5432/r8t`;

  it.each(["a/b", "a#b", "a?b"])("refuses a database URL its password %s breaks", (password) => {
    expect(refused({ ...valid, DATABASE_URL: databaseUrl(password) }).variables).toEqual(["DATABASE_URL"]);
  });

  it.each([
    databaseUrl("plain"),
    databaseUrl("a%2Fb%23c"),
    databaseUrl("a b"),
    databaseUrl("not-change-me"),
    databaseUrl("change-me"),
    "postgres://r8t:pw@/r8t?host=/run/postgresql",
  ])("accepts %s, which the database driver can read", (url) => {
    expect(loadConfig({ ...valid, DATABASE_URL: url }).databaseUrl).toBe(url);
  });

  it("accepts production with only the version the build baked in", () => {
    vi.stubEnv("R8T_BUILD_VERSION", "0.1.0");
    expect(loadConfig({ ...valid, R8T_VERSION: undefined }).version).toBe("0.1.0");
    vi.unstubAllEnvs();
  });

  it("refuses production without a build version", () => {
    expect(refused({ ...valid, R8T_VERSION: undefined }).variables).toEqual(["R8T_VERSION"]);
  });

  it("lists every bad variable at once", () => {
    const error = refused({ ...valid, AUTH_SECRET: "short", TZ: "Nowhere/Land" });
    expect(error.variables.sort()).toEqual(["AUTH_SECRET", "TZ"]);
  });

  it("names the deploy environment from R8T_ENV, so staging logs as staging", () => {
    expect(loadConfig({ ...valid, R8T_ENV: "staging" }).appEnv).toBe("staging");
  });

  it("treats an empty variable as unset, as an .env file leaves it", () => {
    expect(loadConfig({ ...valid, SENTRY_DSN: "", R8T_ENV: "" })).toMatchObject({
      sentryDsn: null,
      appEnv: "production",
    });
  });

  it("keeps an optional Sentry DSN", () => {
    expect(loadConfig({ ...valid, SENTRY_DSN: "https://k@o1.ingest.sentry.io/1" }).sentryDsn).toBe(
      "https://k@o1.ingest.sentry.io/1",
    );
  });
});

function readEnvFile(path: string): Record<string, string> {
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
  );
}

describe("the env files", () => {
  it(".env.test loads", () => {
    expect(loadConfig(readEnvFile(".env.test")).env).toBe("test");
  });

  it(".env.example is refused until its placeholders are replaced", () => {
    expect(refused({ ...readEnvFile(".env.example"), R8T_VERSION: "0.1.0" }).variables).toContain(
      "AUTH_SECRET",
    );
  });
});

describe("usesExamplePassword", () => {
  it("spots .env.example's own password and no other", () => {
    const uses = (password: string) => usesExamplePassword(`postgres://r8t:${password}@db:5432/r8t`);
    expect(uses("change-me")).toBe(true);
    expect(uses("not-change-me")).toBe(false);
    expect(uses("plain")).toBe(false);
  });
});
