import { Writable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-request-id": "req-123" }),
}));

const { createLogger, log, logRequest, timed } = await import("./log");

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

afterEach(() => vi.restoreAllMocks());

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

describe("timed", () => {
  it("writes a 200 request line with the request id and returns the result", async () => {
    const info = vi.spyOn(log, "info").mockImplementation(() => undefined);
    await expect(timed("POST sign-in", async () => "ok")).resolves.toBe("ok");
    expect(info.mock.calls[0]![0]).toMatchObject({
      request_id: "req-123",
      route: "POST sign-in",
      status: 200,
    });
  });

  it("writes a 500 request line and rethrows when the work throws", async () => {
    const error = vi.spyOn(log, "error").mockImplementation(() => undefined);
    await expect(
      timed("POST sign-in", async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow("down");
    expect(error.mock.calls[0]![0]).toMatchObject({ status: 500, error: "Error: down" });
  });

  it("logs a Next redirect as 303, not a failure, and rethrows it", async () => {
    const info = vi.spyOn(log, "info").mockImplementation(() => undefined);
    const error = vi.spyOn(log, "error").mockImplementation(() => undefined);
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/sign-in;303;",
    });
    await expect(
      timed("POST sign-in", async () => {
        throw redirect;
      }),
    ).rejects.toBe(redirect);
    expect(info.mock.calls[0]![0]).toMatchObject({ status: 303 });
    expect(error).not.toHaveBeenCalled();
  });
});
