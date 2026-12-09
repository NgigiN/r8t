import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, trustedTypesPolicy } from "@/lib/csp";

const REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;

/**
 * For every page: a fresh nonce in the Content-Security-Policy, on the
 * request (Next reads it there to tag its scripts) and on the response; a
 * request id for the logs; HSTS once the app is served over https. It reads
 * the environment directly so a bad configuration can never make it throw.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const https = (process.env.PUBLIC_URL ?? "").startsWith("https://");
  const csp = contentSecurityPolicy({ nonce, dev, https });

  const incoming = request.headers.get("x-request-id");
  const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  // Development leaves Trusted Types off: live reload writes scripts as strings.
  response.headers.set("Content-Security-Policy", dev ? csp : `${csp}, ${trustedTypesPolicy()}`);
  response.headers.set("x-request-id", requestId);
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  if (https) response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export const config = {
  matcher: [
    {
      // Everything but built files and icons.
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
