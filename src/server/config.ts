import pg from "pg";
import { z } from "zod";
import type { Env } from "./env";
import { buildVersion } from "./version";

export type Config = {
  env: "development" | "test" | "production";
  /** Where this copy runs, for logs and error reports: production, staging, development. */
  appEnv: string;
  databaseUrl: string;
  authSecret: string;
  publicUrl: URL;
  timeZone: string;
  defaultCurrency: string;
  sentryDsn: string | null;
  version: string;
};

/** Names every bad variable. Never carries a value: it ends up in logs. */
export class ConfigError extends Error {
  constructor(readonly variables: string[]) {
    super(`Invalid configuration: ${variables.join(", ")}`);
    this.name = "ConfigError";
  }
}

const PLACEHOLDERS = ["change-me", "changeme", "changeit", "placeholder", "replace-me"];

/** The password in a database URL as the driver reads it, or null if it cannot read the URL. */
function readPassword(databaseUrl: string): { password: string } | null {
  try {
    return { password: new pg.Client({ connectionString: databaseUrl }).password ?? "" };
  } catch {
    return null;
  }
}

/** Whether the database still has the password .env.example once shipped with. */
export function usesExamplePassword(databaseUrl: string): boolean {
  return readPassword(databaseUrl)?.password === "change-me";
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  R8T_ENV: z.string().min(1).optional(),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\/.+/)
    .refine((value) => readPassword(value) !== null),
  AUTH_SECRET: z
    .string()
    .min(32)
    .refine((value) => !PLACEHOLDERS.some((p) => value.toLowerCase().includes(p))),
  PUBLIC_URL: z.url(),
  TZ: z.string().refine(isTimeZone),
  DEFAULT_CURRENCY: z.string().regex(/^[A-Z]{3}$/),
  SENTRY_DSN: z.url().optional(),
  R8T_VERSION: z.string().min(1).optional(),
});

export function loadConfig(raw: Env): Config {
  // An .env file leaves an unused variable as an empty string.
  const env = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ""));
  const parsed = schema.safeParse(env);
  const variables = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])));
  const nodeEnv = parsed.success ? parsed.data.NODE_ENV : env.NODE_ENV;
  if (nodeEnv === "production" && !env.R8T_VERSION && !buildVersion()) variables.add("R8T_VERSION");
  if (!parsed.success || variables.size > 0) throw new ConfigError([...variables]);

  const data = parsed.data;
  return {
    env: data.NODE_ENV,
    appEnv: data.R8T_ENV ?? data.NODE_ENV,
    databaseUrl: data.DATABASE_URL,
    authSecret: data.AUTH_SECRET,
    publicUrl: new URL(data.PUBLIC_URL),
    timeZone: data.TZ,
    defaultCurrency: data.DEFAULT_CURRENCY,
    sentryDsn: data.SENTRY_DSN ?? null,
    version: data.R8T_VERSION ?? buildVersion() ?? "dev",
  };
}

let cached: Config | undefined;

/** The validated configuration of this process. Read lazily, never at import. */
export function getConfig(): Config {
  cached ??= loadConfig(process.env);
  return cached;
}
