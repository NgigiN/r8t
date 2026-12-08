import { afterEach, describe, expect, it, vi } from "vitest";

const bootCheck = vi.hoisted(() => vi.fn());
vi.mock("./server/boot", () => ({ bootCheck }));
const sentry = vi.hoisted(() => ({ startSentry: vi.fn(), reportRequestError: vi.fn() }));
vi.mock("./server/sentry", () => sentry);
const config = vi.hoisted(() => ({ sentryDsn: "https://key@o1.ingest.sentry.io/1" }));
vi.mock("./server/config", () => ({ getConfig: () => config }));

const { onRequestError, register } = await import("./instrumentation");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("register", () => {
  it("runs the boot check, then starts Sentry, in the node runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(bootCheck).toHaveBeenCalledOnce();
    expect(sentry.startSentry).toHaveBeenCalledWith(config);
    expect(bootCheck.mock.invocationCallOrder[0]).toBeLessThan(
      sentry.startSentry.mock.invocationCallOrder[0]!,
    );
  });

  it("skips both in the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(bootCheck).not.toHaveBeenCalled();
    expect(sentry.startSentry).not.toHaveBeenCalled();
  });
});

describe("onRequestError", () => {
  const request = { path: "/days/2026-12-01?x=1", method: "POST", headers: { cookie: "r8t=secret" } };
  const context = { routerKind: "App Router", routePath: "/days/[date]", routeType: "action" } as const;

  it("reports the error with its method and route pattern only", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const error = new Error("boom");
    await onRequestError(error, request, context);
    expect(sentry.reportRequestError).toHaveBeenCalledWith(error, {
      method: "POST",
      routePath: "/days/[date]",
      routeType: "action",
    });
  });

  it("does nothing in the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await onRequestError(new Error("boom"), request, context);
    expect(sentry.reportRequestError).not.toHaveBeenCalled();
  });
});
