import "server-only";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { logRequest } from "./log";

/** Next ends a request early by throwing: redirect() and notFound(). */
function controlFlowStatus(error: unknown): number | null {
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest !== "string") return null;
  if (digest.startsWith("NEXT_REDIRECT")) return 303;
  if (digest === "NEXT_NOT_FOUND" || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return 404;
  return null;
}

/**
 * Runs a server action or route handler body and writes its request line.
 * The body gets the request id, for any line of its own.
 */
export async function timed<T>(route: string, fn: (requestId: string) => Promise<T>): Promise<T> {
  const start = performance.now();
  const requestId = (await headers()).get("x-request-id") ?? randomUUID();
  try {
    const result = await fn(requestId);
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
