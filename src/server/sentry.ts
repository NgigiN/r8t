import * as Sentry from "@sentry/node";
import type pino from "pino";
import type { Config } from "./config";
import { controlFlowStatus } from "./control-flow";
import { log } from "./log";

/**
 * Drops everything about the request and the person: the body, cookies,
 * headers, query string, user, breadcrumbs and extra data could carry entry
 * text or an email address, and the transaction name is the raw URL path.
 * What is left is the error, its stack, the route tags, the environment and
 * the release.
 */
export function scrubEvent<T extends Sentry.Event>(event: T): T {
  const {
    request: _request,
    user: _user,
    breadcrumbs: _breadcrumbs,
    extra: _extra,
    transaction: _transaction,
    ...rest
  } = event;
  return rest as T;
}

/**
 * At most this many errors a day leave the server. Sentry's free plan cannot
 * rate-limit a project's key, and its error quota is shared with the owner's
 * other projects, so a loop of errors here must not use it up.
 */
export const EVENTS_PER_DAY = 30;

/**
 * Says yes to the first `limit` calls of each UTC day, then no until the next,
 * calling `spent` the first time it says no. It counts in this process only: a
 * restart starts a fresh day's allowance, which leaves a crash loop to
 * Sentry's spike protection.
 */
export function dailyAllowance(
  limit: number,
  now: () => number = Date.now,
  spent: () => void = () => {},
): () => boolean {
  let day = -1;
  let used = 0;
  return () => {
    const today = Math.floor(now() / 86_400_000);
    if (today !== day) {
      day = today;
      used = 0;
    }
    used += 1;
    if (used === limit + 1) spent();
    return used <= limit;
  };
}

/** Sentry's settings, or null to leave it off: no DSN, or not a production build. */
export function sentryOptions(config: Config, logger: pino.Logger = log): Sentry.NodeOptions | null {
  if (config.sentryDsn === null || config.env !== "production") return null;
  // Next.js still logs every error; this line says why Sentry went quiet.
  const allowed = dailyAllowance(EVENTS_PER_DAY, Date.now, () =>
    logger.warn({ event: "allowance_spent", limit: EVENTS_PER_DAY }, "sentry"),
  );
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
    // Staging shares the production project, so its errors are sampled down.
    sampleRate: config.appEnv === "production" ? 1 : 0.25,
    maxBreadcrumbs: 0,
    // Sentry samples first, but an error it samples out can still pass through here
    // while a start-up session is open; that only makes the cap stricter.
    beforeSend: (event) => (allowed() ? scrubEvent(event) : null),
    // No tracesSampleRate: traces would carry every incoming and outgoing URL
    // path, and nothing reads them yet.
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
