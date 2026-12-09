/**
 * The Content-Security-Policy for every page. Scripts run only with the
 * request's nonce (Next puts it on its own scripts) and whatever those load.
 * Style attributes stay allowed: React sets some inline, and a style
 * attribute cannot run code.
 */
export function contentSecurityPolicy({
  nonce,
  dev,
  https,
}: {
  nonce: string;
  dev: boolean;
  https: boolean;
}): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "style-src-attr 'unsafe-inline'",
    // data: carries the two-factor QR code, drawn on the server.
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Trusted Types, sent as a second policy: a DOM sink given a plain string
 * goes through a named policy or throws. Next's two policies and the narrow
 * default one (src/lib/trusted-types.ts) are the only ones allowed.
 */
export function trustedTypesPolicy(): string {
  return ["require-trusted-types-for 'script'", "trusted-types nextjs nextjs#bundler default"].join("; ");
}
