import * as Sentry from "@sentry/node";
import type { Config } from "./config";
import { controlFlowStatus } from "./control-flow";

/**
 * Drops everything about the request and the person: the body, cookies,
 * headers, query string, user, breadcrumbs and extra data could carry entry
 * text or an email address. What is left is the error, its stack, the route
 * tags, the environment and the release.
 */
export function scrubEvent<T extends Sentry.Event>(event: T): T {
  const { request: _request, user: _user, breadcrumbs: _breadcrumbs, extra: _extra, ...rest } = event;
  return rest as T;
}

/** Sentry's settings, or null to leave it off: no DSN, or not a production build. */
export function sentryOptions(config: Config): Sentry.NodeOptions | null {
  if (config.sentryDsn === null || config.env !== "production") return null;
  return {
    dsn: config.sentryDsn,
    environment: config.appEnv,
    release: config.version,
    // The SDK's defaults collect all of these; entry text could be in any of them.
    dataCollection: {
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
    },
    tracesSampleRate: 0.1,
    // Send traces as transactions, which pass through beforeSendTransaction.
    // The SDK's default streams spans, and streamed spans skip it.
    traceLifecycle: "static",
    // Staging shares the production project, so its errors are sampled down.
    sampleRate: config.appEnv === "production" ? 1 : 0.25,
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
  };
}

/** Starts Sentry when it is configured; says whether it did. */
export function startSentry(config: Config): boolean {
  const options = sentryOptions(config);
  if (options === null) return false;
  Sentry.init(options);
  return true;
}

/** Reports a server error with its route pattern (never the URL), skipping Next's redirects and 404s. */
export function reportRequestError(
  error: unknown,
  where: { method: string; routePath: string; routeType: string },
): void {
  if (!Sentry.isInitialized() || controlFlowStatus(error) !== null) return;
  Sentry.captureException(error, {
    tags: { method: where.method, route: where.routePath, route_type: where.routeType },
  });
}
