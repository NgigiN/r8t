import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-request-id": "req-123" }),
}));

const { log } = await import("./log");
const { timed } = await import("./timed");

afterEach(() => vi.restoreAllMocks());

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

  it("writes the status a route handler answered with", async () => {
    const info = vi.spyOn(log, "info").mockImplementation(() => undefined);
    await timed("GET /api/export", async () => new Response(null, { status: 401 }));
    expect(info.mock.calls[0]![0]).toMatchObject({ status: 401 });
  });

  it("hands the request id to the work, for its own log lines", async () => {
    vi.spyOn(log, "info").mockImplementation(() => undefined);
    await expect(timed("POST sign-in", async (requestId) => requestId)).resolves.toBe("req-123");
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
