/** Runs once when the server starts. Node only: the Edge bundle has no boot check. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { bootCheck } = await import("./server/boot");
  bootCheck();
  const [{ getConfig }, { startSentry }] = await Promise.all([
    import("./server/config"),
    import("./server/sentry"),
  ]);
  startSentry(getConfig());
}

type RequestErrorContext = { routerKind: string; routePath: string; routeType: string };

/**
 * Next calls this for every error a server request throws. Only the method
 * and the route pattern (such as /days/[date]) go on: the URL, headers and
 * body stay here.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
  context: RequestErrorContext,
): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportRequestError } = await import("./server/sentry");
  reportRequestError(error, {
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
  });
}
