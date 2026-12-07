import type { Env } from "./env";

/**
 * The version this build reports in logs and errors. The image sets
 * R8T_VERSION at build time; only development may run without it.
 */
export function appVersion(env: Env = process.env): string {
  if (env.R8T_VERSION) return env.R8T_VERSION;
  if (env.NODE_ENV === "production") throw new Error("R8T_VERSION is not set");
  return "dev";
}
