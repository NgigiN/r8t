import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { getConfig } from "./config";
import { getPool } from "./db";
import { hashPassword, verifyPassword } from "./password";

/**
 * Called only from r8t's server actions and server components: the HTTP
 * handler is never mounted, so none of Better Auth's endpoints are reachable
 * and src/server/rate-limit.ts guards sign-in instead of its own limiter.
 */
function createAuth() {
  const config = getConfig();
  return betterAuth({
    appName: "r8t",
    database: getPool(),
    secret: config.authSecret,
    baseURL: config.publicUrl.origin,
    emailAndPassword: {
      enabled: true,
      // The one account is created by first-run setup (src/server/setup.ts).
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: false },
    advanced: { cookiePrefix: "r8t", useSecureCookies: config.env === "production" },
    plugins: [twoFactor({ issuer: "r8t" }), nextCookies()], // nextCookies must stay last
  });
}

type Auth = ReturnType<typeof createAuth>;
let auth: Auth | undefined;

export function getAuth(): Auth {
  auth ??= createAuth();
  return auth;
}
