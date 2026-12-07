import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import pino from "pino";
import type { Env } from "./env";

const REDACT = ["password", "token", "email", "code", "secret"];

/**
 * One JSON object per line. It reads the environment directly, not the
 * validated config, so it can still report a configuration that fails.
 */
export function createLogger(env: Env, destination?: pino.DestinationStream): pino.Logger {
  const production = env.NODE_ENV === "production";
  return pino(
    {
      level: production ? "info" : "debug",
      messageKey: "msg",
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: { level: (label) => ({ level: label }) },
      base: {
        service: "r8t",
        env: env.R8T_ENV ?? env.NODE_ENV ?? "development",
        version: env.R8T_VERSION ?? (production ? "unknown" : "dev"),
      },
      redact: { paths: [...REDACT, ...REDACT.map((key) => `*.${key}`)], censor: "[redacted]" },
    },
    destination,
  );
}

export const log = createLogger(process.env);

type RequestFields = {
  requestId: string;
  route: string;
  status: number;
  durationMs: number;
  error?: unknown;
};

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

export function logRequest(fields: RequestFields, logger: pino.Logger = log): void {
  const line = {
    request_id: fields.requestId,
    route: fields.route,
    status: fields.status,
    duration_ms: Math.round(fields.durationMs),
    ...(fields.error === undefined ? {} : { error: describeError(fields.error) }),
  };
  if (fields.status >= 500) logger.error(line, "request");
  else logger.info(line, "request");
}

/** Next ends a request early by throwing: redirect() and notFound(). */
function controlFlowStatus(error: unknown): number | null {
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest !== "string") return null;
  if (digest.startsWith("NEXT_REDIRECT")) return 303;
  if (digest === "NEXT_NOT_FOUND" || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return 404;
  return null;
}

/** Runs a server action or route handler body and writes its request line. */
export async function timed<T>(route: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const requestId = (await headers()).get("x-request-id") ?? randomUUID();
  try {
    const result = await fn();
    logRequest({ requestId, route, status: 200, durationMs: performance.now() - start });
    return result;
  } catch (error) {
    const status = controlFlowStatus(error);
    const durationMs = performance.now() - start;
    if (status === null) logRequest({ requestId, route, status: 500, durationMs, error });
    else logRequest({ requestId, route, status, durationMs });
    throw error;
  }
}
