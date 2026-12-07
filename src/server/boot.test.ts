import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const logError = vi.hoisted(() => vi.fn());
vi.mock("./log", () => ({ log: { error: logError } }));

const { bootCheck } = await import("./boot");

const good = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://r8t:pw@db:5432/r8t",
  AUTH_SECRET: "test-only-key-not-for-production-use-0001",
  PUBLIC_URL: "https://r8t.example.com",
  TZ: "Africa/Nairobi",
  DEFAULT_CURRENCY: "KES",
  R8T_VERSION: "0.1.0",
};

let exit: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  logError.mockReset();
});

describe("bootCheck", () => {
  it("stops the server with exit 1 and names the bad variable when the config is refused", () => {
    bootCheck({ ...good, AUTH_SECRET: "change-me" });
    expect(exit).toHaveBeenCalledWith(1);
    expect(logError).toHaveBeenCalledWith({ variables: ["AUTH_SECRET"] }, "configuration refused");
    expect(JSON.stringify(logError.mock.calls)).not.toContain("change-me");
  });

  it("lets a valid config start", () => {
    bootCheck(good);
    expect(exit).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });
});
