import { createServer, type IncomingMessage, type ServerResponse, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Writable } from "node:stream";
import * as Sentry from "@sentry/node";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from "./config";
import { createLogger } from "./log";
import { EVENTS_PER_DAY, dailyAllowance, reportRequestError, sentryOptions, startSentry } from "./sentry";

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

  it("sets the agreed options, and sends no traces", () => {
    const options = sentryOptions(config())!;
    expect(options).toMatchObject({
      dsn: "https://key@o1.ingest.sentry.io/1",
      environment: "staging",
      release: "1.0.0",
      sampleRate: 0.25,
      maxBreadcrumbs: 0,
    });
    expect(options.beforeSend).toBeTypeOf("function");
    // Traces carry every incoming and outgoing URL path; nothing reads them yet.
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.tracesSampler).toBeUndefined();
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

describe("dailyAllowance", () => {
  it("says yes to the first ones of a UTC day, then no until the next day", () => {
    let now = Date.UTC(2026, 11, 10, 23, 0);
    const allowed = dailyAllowance(3, () => now);
    expect([allowed(), allowed(), allowed(), allowed(), allowed()]).toEqual([true, true, true, false, false]);
    now = Date.UTC(2026, 11, 10, 23, 59, 59);
    expect(allowed()).toBe(false);
    now = Date.UTC(2026, 11, 11, 0, 0, 1);
    expect([allowed(), allowed(), allowed(), allowed()]).toEqual([true, true, true, false]);
  });

  it("tells once a day, the first time it says no", () => {
    let now = Date.UTC(2026, 11, 10, 23, 0);
    const spent = vi.fn();
    const allowed = dailyAllowance(2, () => now, spent);
    allowed();
    allowed();
    expect(spent).not.toHaveBeenCalled();
    allowed();
    allowed();
    expect(spent).toHaveBeenCalledOnce();
    now = Date.UTC(2026, 11, 11, 0, 0, 1);
    allowed();
    allowed();
    expect(spent).toHaveBeenCalledOnce();
    allowed();
    allowed();
    expect(spent).toHaveBeenCalledTimes(2);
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
      transaction: `GET /days/${MARKER}`,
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

describe("how many errors reach Sentry", () => {
  it(`sends at most ${EVENTS_PER_DAY} a day, and still scrubs the ones it sends`, async () => {
    const MARKER = "a private entry";
    const events: string[] = [];
    Sentry.init({
      ...sentryOptions(config({ appEnv: "production" }))!,
      defaultIntegrations: false,
      transport: (options) =>
        Sentry.createTransport(options, async (request) => {
          const body =
            typeof request.body === "string" ? request.body : new TextDecoder().decode(request.body);
          if (body.includes('"type":"event"')) events.push(body);
          return { statusCode: 200 };
        }),
    });
    for (let i = 0; i < EVENTS_PER_DAY + 5; i++) {
      Sentry.captureEvent({ message: `boom ${i}`, level: "error", user: { email: MARKER } });
    }
    await Sentry.flush(2000);

    expect(EVENTS_PER_DAY).toBe(30);
    expect(events).toHaveLength(EVENTS_PER_DAY);
    expect(events.join("\n")).toContain("boom 0");
    expect(events.join("\n")).not.toContain(MARKER);
  });

  it("writes one log line when the day's allowance runs out, so a quiet Sentry is explained", () => {
    const lines: Record<string, unknown>[] = [];
    const stream = new Writable({
      write(chunk, _encoding, done) {
        for (const line of String(chunk).split("\n").filter(Boolean)) lines.push(JSON.parse(line));
        done();
      },
    });
    const { beforeSend } = sentryOptions(config(), createLogger({ NODE_ENV: "production" }, stream))!;
    for (let i = 0; i < EVENTS_PER_DAY + 5; i++) beforeSend!({ type: undefined, message: `boom ${i}` }, {});

    expect(lines).toEqual([
      expect.objectContaining({
        level: "warn",
        msg: "sentry",
        event: "allowance_spent",
        limit: EVENTS_PER_DAY,
      }),
    ]);
  });
});

describe("what a request error sends", () => {
  const listen = (server: Server) =>
    new Promise<number>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)),
    );

  it("sends no URL path: neither the request's nor an outbound call's", async () => {
    const IN_PATH = "marker-in-path";
    const OUT_PATH = "marker-out-path";
    const target = createServer((_request, response) => response.end("ok"));
    const targetPort = await listen(target);
    // Next's server exists before Sentry starts, so this one does too.
    const answer = async (request: IncomingMessage, response: ServerResponse) => {
      await fetch(`http://127.0.0.1:${targetPort}/range/${OUT_PATH}`);
      reportRequestError(new Error("boom"), {
        method: request.method ?? "GET",
        routePath: "/days/[date]",
        routeType: "render",
      });
      response.statusCode = 500;
      response.end();
    };
    const app = createServer((request, response) => void answer(request, response));
    const appPort = await listen(app);

    const envelopes: string[] = [];
    // The real options, default integrations and all; production sends every error.
    Sentry.init({
      ...sentryOptions(config({ appEnv: "production" }))!,
      transport: (options) =>
        Sentry.createTransport(options, async (request) => {
          envelopes.push(
            typeof request.body === "string" ? request.body : new TextDecoder().decode(request.body),
          );
          return { statusCode: 200 };
        }),
    });
    try {
      for (let i = 0; i < 20; i++) await fetch(`http://127.0.0.1:${appPort}/days/${IN_PATH}`);
      await Sentry.flush(2000);
    } finally {
      app.close();
      target.close();
    }

    const sent = envelopes.join("\n");
    expect(sent).toContain("boom");
    expect(sent).toContain('"route":"/days/[date]"');
    expect(sent).not.toContain(IN_PATH);
    expect(sent).not.toContain(OUT_PATH);
    expect(sent).not.toMatch(/"type":"(transaction|span)"/);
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
