import type { Env } from "./env";

/**
 * The package.json version, baked in at build time: next.config.ts `env`
 * for the app, esbuild --define for the commands. It must stay this literal
 * expression for the build to replace it.
 */
export function buildVersion(): string | undefined {
  return process.env.R8T_BUILD_VERSION;
}

/**
 * The version this copy reports in logs and errors: R8T_VERSION when the
 * deploy sets one (a tag with its commit, say), else the baked-in version.
 * Only development may run without either.
 */
export function appVersion(env: Env = process.env): string {
  const version = env.R8T_VERSION ?? buildVersion();
  if (version) return version;
  if (env.NODE_ENV === "production") throw new Error("R8T_VERSION is not set");
  return "dev";
}
