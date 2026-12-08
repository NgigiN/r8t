/**
 * Next ends a request early by throwing: redirect() and notFound(). The
 * status that throw stands for, or null for a real error.
 */
export function controlFlowStatus(error: unknown): number | null {
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest !== "string") return null;
  if (digest.startsWith("NEXT_REDIRECT")) return 303;
  if (digest === "NEXT_NOT_FOUND" || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return 404;
  return null;
}
