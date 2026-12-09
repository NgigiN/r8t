import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

function run(headers: Record<string, string> = {}) {
  return proxy(new NextRequest("http://localhost:3000/sign-in", { headers }));
}

describe("proxy", () => {
  it("sends the page policy and Trusted Types with the nonce it passes to Next", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = run();
    const nonce = response.headers.get("x-middleware-request-x-nonce");
    expect(nonce).toBeTruthy();
    const csp = response.headers.get("content-security-policy")!;
    expect(csp).toContain(`'nonce-${nonce}'`);
    expect(csp).toContain(", require-trusted-types-for 'script'");
    expect(response.headers.get("x-middleware-request-content-security-policy")).toContain(
      `'nonce-${nonce}'`,
    );
  });

  it("uses a fresh nonce for every request", () => {
    expect(run().headers.get("x-middleware-request-x-nonce")).not.toBe(
      run().headers.get("x-middleware-request-x-nonce"),
    );
  });

  it("generates a request id when none is given, and returns it", () => {
    const id = run().headers.get("x-request-id");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps a well-formed incoming request id", () => {
    expect(run({ "x-request-id": "edge-abc-123" }).headers.get("x-request-id")).toBe("edge-abc-123");
  });

  it("replaces a malformed incoming request id", () => {
    const id = run({ "x-request-id": "<script>" }).headers.get("x-request-id");
    expect(id).not.toBe("<script>");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sends HSTS only when the public URL is https", () => {
    vi.stubEnv("PUBLIC_URL", "https://r8t.example.com");
    expect(run().headers.get("strict-transport-security")).toBe("max-age=31536000");
    vi.stubEnv("PUBLIC_URL", "http://localhost:3000");
    expect(run().headers.get("strict-transport-security")).toBeNull();
  });

  it("keeps pages to their own origin", () => {
    const response = run();
    expect(response.headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(response.headers.get("cross-origin-resource-policy")).toBe("same-origin");
  });
});
