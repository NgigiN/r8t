import { ConfigError, loadConfig } from "./config";
import type { Env } from "./env";
import { log } from "./log";

/**
 * Stops a copy with a bad configuration at start-up, naming the variables,
 * instead of letting it fail later on a request.
 */
export function bootCheck(env: Env = process.env): void {
  try {
    loadConfig(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    log.error({ variables: error.variables }, "configuration refused");
    process.exit(1);
  }
}
