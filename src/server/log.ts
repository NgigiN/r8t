import pino from "pino";
import type { Env } from "./env";
import { buildVersion } from "./version";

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
        version: env.R8T_VERSION ?? buildVersion() ?? (production ? "unknown" : "dev"),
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

/** The authentication decisions an operator needs to see to notice an attack. */
export type AuthEvent =
  | "owner_created"
  | "setup_failed"
  | "password_failed"
  | "password_accepted"
  | "sign_in_succeeded"
  | "code_failed"
  | "two_factor_enabled"
  | "rate_limited"
  | "signed_out"
  | "password_reset"
  | "two_factor_reset"
  | "phone_token_made"
  | "phone_token_revoked"
  | "phone_refused";

const REFUSALS: ReadonlySet<AuthEvent> = new Set([
  "setup_failed",
  "password_failed",
  "code_failed",
  "phone_refused",
  "rate_limited",
]);

/** One line per authentication decision. It never carries the account's email. */
export function logAuthEvent(
  event: AuthEvent,
  fields: { requestId?: string; action?: string } = {},
  logger: pino.Logger = log,
): void {
  const line = {
    event,
    ...(fields.requestId === undefined ? {} : { request_id: fields.requestId }),
    ...(fields.action === undefined ? {} : { action: fields.action }),
  };
  if (REFUSALS.has(event)) logger.warn(line, "auth");
  else logger.info(line, "auth");
}
