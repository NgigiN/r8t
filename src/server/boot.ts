import { ConfigError, loadConfig, usesExamplePassword } from "./config";
import type { Env } from "./env";
import { log } from "./log";

const FIX = "Correct these in .env, then run docker compose up -d. .env.example explains each one.";
const FIX_DATABASE_URL =
  "In DATABASE_URL, a password with / # or ? must be URL-encoded; openssl rand -hex 24 makes one without them.";

/**
 * Stops a copy with a bad configuration at start-up, naming the variables,
 * instead of letting it fail later on a request.
 */
export function bootCheck(env: Env = process.env): void {
  try {
    const config = loadConfig(env);
    if (usesExamplePassword(config.databaseUrl))
      log.warn(
        { variables: ["DATABASE_URL"] },
        "the database still has the example password: the README says how to change it",
      );
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    const fix = error.variables.includes("DATABASE_URL") ? `${FIX} ${FIX_DATABASE_URL}` : FIX;
    log.error({ variables: error.variables, fix }, "configuration refused");
    process.exit(1);
  }
}
