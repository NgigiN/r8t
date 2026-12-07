import { openSync } from "node:fs";

/**
 * The file descriptor the server commands write their log lines to. Run with
 * `docker compose exec`, their own output goes to the operator's terminal, so
 * they write to the app's: the standard output of the container's first
 * process, which Docker collects. Anywhere else, standard error.
 */
export function cliLogFd(path = "/proc/1/fd/1"): number {
  try {
    return openSync(path, "a");
  } catch {
    return 2;
  }
}
