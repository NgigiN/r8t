import "server-only";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { controlFlowStatus } from "./control-flow";
import { logRequest } from "./log";

/**
 * Runs a server action or route handler body and writes its request line.
 * The body gets the request id, for any line of its own.
 */
export async function timed<T>(route: string, fn: (requestId: string) => Promise<T>): Promise<T> {
  const start = performance.now();
  const requestId = (await headers()).get("x-request-id") ?? randomUUID();
  try {
    const result = await fn(requestId);
    const status = result instanceof Response ? result.status : 200;
    logRequest({ requestId, route, status, durationMs: performance.now() - start });
    return result;
  } catch (error) {
    const status = controlFlowStatus(error);
    const durationMs = performance.now() - start;
    if (status === null) logRequest({ requestId, route, status: 500, durationMs, error });
    else logRequest({ requestId, route, status, durationMs });
    throw error;
  }
}
