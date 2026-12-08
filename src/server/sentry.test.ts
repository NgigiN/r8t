import * as Sentry from "@sentry/node";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from "./config";
import { reportRequestError, scrubEvent, sentryOptions, startSentry } from "./sentry";

// The SDK as it is, with three functions the tests can watch or stand in for.
vi.mock("@sentry/node", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@sentry/node")>()),
  init: vi.fn(),
  captureException: vi.fn(),
  isInitialized: vi.fn(),
}));
const actual = await vi.importActual<typeof import("@sentry/node")>("@sentry/node");

beforeEach(() => {
  vi.mocked(Sentry.init).mockImplementation(actual.init);
  vi.mocked(Sentry.captureException).mockImplementation(actual.captureException);
  vi.mocked(Sentry.isInitialized).mockImplementation(actual.isInitialized);
});

const config = (fields: Partial<Config> = {}): Config => ({
  env: "production",
  appEnv: "staging",
  databaseUrl: "postgres://r8t:r8t@localhost/r8t",
  authSecret: "x".repeat(40),
  publicUrl: new URL("https://r8t.example.com"),
  timeZone: "Africa/Nairobi",
  defaultCurrency: "KES",
  sentryDsn: "https://key@o1.ingest.sentry.io/1",
  version: "1.0.0",
  ...fields,
});

afterEach(async () => {
  vi.clearAllMocks();
  await Sentry.close();
});

describe("sentryOptions", () => {
  it("stays off without a DSN, and outside production", () => {
    expect(sentryOptions(config({ sentryDsn: null }))).toBeNull();
    expect(sentryOptions(config({ env: "test" }))).toBeNull();
    expect(sentryOptions(config({ env: "development" }))).toBeNull();
  });

  it("sets the agreed options", () => {
    expect(sentryOptions(config())).toMatchObject({
      dsn: "https://key@o1.ingest.sentry.io/1",
      environment: "staging",
      release: "1.0.0",
      tracesSampleRate: 0.1,
      traceLifecycle: "static",
      sampleRate: 0.25,
      maxBreadcrumbs: 0,
      beforeSend: scrubEvent,
      beforeSendTransaction: scrubEvent,
    });
    expect(sentryOptions(config({ appEnv: "production" }))?.sampleRate).toBe(1);
  });

  it("collects no personal data: no user, cookies, headers, bodies, query values or variables", () => {
    expect(sentryOptions(config())?.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    });
  });
});

describe("startSentry", () => {
  it("starts only when SENTRY_DSN is set in production", () => {
    const init = vi.mocked(Sentry.init).mockImplementation(() => undefined);
    expect(startSentry(config({ sentryDsn: null }))).toBe(false);
    expect(startSentry(config({ env: "test" }))).toBe(false);
    expect(init).not.toHaveBeenCalled();
    expect(startSentry(config())).toBe(true);
    expect(init).toHaveBeenCalledOnce();
  });
});

describe("what reaches Sentry", () => {
  it("sends no request, user or breadcrumb", async () => {
    const MARKER = "a private entry";
    const envelopes: string[] = [];
    Sentry.init({
      ...sentryOptions(config())!,
      // Staging samples errors at 0.25; this test needs every one.
      sampleRate: 1,
      defaultIntegrations: false,
      transport: (options) =>
        Sentry.createTransport(options, async (request) => {
          envelopes.push(
            typeof request.body === "string" ? request.body : new TextDecoder().decode(request.body),
          );
          return { statusCode: 200 };
        }),
    });
    Sentry.captureEvent({
      message: "boom",
      level: "error",
      request: {
        url: "https://r8t.example.com/days/2026-12-01",
        data: MARKER,
        cookies: { r8t: MARKER },
        headers: { cookie: `r8t=${MARKER}` },
        query_string: MARKER,
      },
      user: { email: "owner@example.com" },
      breadcrumbs: [{ message: MARKER }],
      extra: { note: MARKER },
    });
    await Sentry.flush(2000);

    const sent = envelopes.join("\n");
    expect(sent).toContain("boom");
    expect(sent).toContain('"environment":"staging"');
    expect(sent).toContain('"release":"1.0.0"');
    expect(sent).not.toContain(MARKER);
    expect(sent).not.toContain("owner@example.com");
  });
});

describe("what a trace sends", () => {
  it("passes traces through the same scrub, so they carry no user", async () => {
    const envelopes: string[] = [];
    Sentry.init({
      ...sentryOptions(config())!,
      sampleRate: 1,
      tracesSampleRate: 1,
      defaultIntegrations: false,
      transport: (options) =>
        Sentry.createTransport(options, async (request) => {
          envelopes.push(
            typeof request.body === "string" ? request.body : new TextDecoder().decode(request.body),
          );
          return { statusCode: 200 };
        }),
    });
    Sentry.setUser({ email: "owner@example.com" });
    Sentry.startSpan({ name: "GET /reviews/[period]" }, () => undefined);
    await Sentry.flush(2000);
    Sentry.setUser(null);

    const sent = envelopes.join("\n");
    expect(sent).toContain("GET /reviews/[period]");
    expect(sent).toContain('"type":"transaction"');
    expect(sent).not.toContain("owner@example.com");
  });
});

describe("reportRequestError", () => {
  const where = { method: "POST", routePath: "/days/[date]", routeType: "action" };

  it("tags a request error with its route pattern only", () => {
    vi.mocked(Sentry.isInitialized).mockReturnValue(true);
    const capture = vi.mocked(Sentry.captureException).mockReturnValue("id");
    const error = new Error("boom");
    reportRequestError(error, where);
    expect(capture).toHaveBeenCalledWith(error, {
      tags: { method: "POST", route: "/days/[date]", route_type: "action" },
    });
  });

  it("never reports Next's redirects or 404s", () => {
    vi.mocked(Sentry.isInitialized).mockReturnValue(true);
    const capture = vi.mocked(Sentry.captureException).mockReturnValue("id");
    reportRequestError(
      Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/;303;" }),
      where,
    );
    reportRequestError(
      Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }),
      where,
    );
    expect(capture).not.toHaveBeenCalled();
    reportRequestError(new Error("boom"), where);
    expect(capture).toHaveBeenCalledOnce();
  });

  it("does nothing while Sentry is off", () => {
    vi.mocked(Sentry.isInitialized).mockReturnValue(false);
    const capture = vi.mocked(Sentry.captureException).mockReturnValue("id");
    reportRequestError(new Error("boom"), where);
    expect(capture).not.toHaveBeenCalled();
  });
});
