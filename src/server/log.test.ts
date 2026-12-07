import { Writable } from "node:stream";
import { describe, expect, it, vi } from "vitest";

import { createLogger, logAuthEvent, logRequest } from "./log";

function capture() {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      for (const line of String(chunk).split("\n").filter(Boolean)) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, stream };
}

const env = { NODE_ENV: "production", R8T_VERSION: "1.2.3" };

describe("createLogger", () => {
  it("writes one JSON line with the required fields", () => {
    const { lines, stream } = capture();
    createLogger(env, stream).info("hello");
    expect(lines).toHaveLength(1);
    const line = lines[0]!;
    expect(line.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(line).toMatchObject({
      level: "info",
      msg: "hello",
      service: "r8t",
      env: "production",
      version: "1.2.3",
    });
  });

  it("redacts secrets, tokens, passwords, codes and email addresses", () => {
    const { lines, stream } = capture();
    createLogger(env, stream).info(
      { password: "x", token: "y", email: "a@b.c", code: "1", secret: "s", nested: { password: "z" } },
      "attempt",
    );
    expect(lines[0]).toMatchObject({
      password: "[redacted]",
      token: "[redacted]",
      email: "[redacted]",
      code: "[redacted]",
      secret: "[redacted]",
      nested: { password: "[redacted]" },
    });
  });

  it("reports the version the build baked in", () => {
    vi.stubEnv("R8T_BUILD_VERSION", "0.1.0");
    const { lines, stream } = capture();
    createLogger({ NODE_ENV: "production" }, stream).info("hi");
    expect(lines[0]).toMatchObject({ version: "0.1.0" });
    vi.unstubAllEnvs();
  });

  it("reports version unknown when the build set none, so a bad config can still be logged", () => {
    const { lines, stream } = capture();
    createLogger({ NODE_ENV: "production" }, stream).error("configuration refused");
    expect(lines[0]).toMatchObject({ level: "error", version: "unknown" });
  });
});

describe("logRequest", () => {
  it("adds the request fields", () => {
    const { lines, stream } = capture();
    logRequest({ requestId: "r1", route: "GET /x", status: 200, durationMs: 12 }, createLogger(env, stream));
    expect(lines[0]).toMatchObject({
      msg: "request",
      request_id: "r1",
      route: "GET /x",
      status: 200,
      duration_ms: 12,
    });
  });

  it("logs a failure at error level with only the error's name and message", () => {
    const { lines, stream } = capture();
    const error = new TypeError("boom");
    logRequest(
      { requestId: "r1", route: "GET /x", status: 500, durationMs: 3, error },
      createLogger(env, stream),
    );
    expect(lines[0]).toMatchObject({ level: "error", status: 500, error: "TypeError: boom" });
    expect(JSON.stringify(lines[0])).not.toContain("at ");
  });
});

describe("logAuthEvent", () => {
  it("writes the event with its request id", () => {
    const { lines, stream } = capture();
    logAuthEvent("sign_in_succeeded", { requestId: "r1" }, createLogger(env, stream));
    expect(lines[0]).toMatchObject({
      level: "info",
      msg: "auth",
      event: "sign_in_succeeded",
      request_id: "r1",
    });
  });

  it("writes a refusal at warn level, with the action it refused", () => {
    const { lines, stream } = capture();
    logAuthEvent("rate_limited", { requestId: "r1", action: "sign-in" }, createLogger(env, stream));
    expect(lines[0]).toMatchObject({ level: "warn", event: "rate_limited", action: "sign-in" });
  });

  it("leaves out a request id when there is none, as for a server command", () => {
    const { lines, stream } = capture();
    logAuthEvent("password_reset", {}, createLogger(env, stream));
    expect(lines[0]).not.toHaveProperty("request_id");
  });
});
