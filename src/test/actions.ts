import { TOTP } from "otpauth";
import { vi } from "vitest";
import { getAuth } from "@/server/auth";
import { log } from "@/server/log";
import { OWNER, signedInHeaders } from "./owner";

/** The target of the redirect `work` ends with; fails if it ends without one. */
export async function redirectTarget(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2]!;
    throw error;
  }
  throw new Error("expected a redirect");
}

export function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/** How long `work` takes to settle, in milliseconds. */
export async function elapsed(work: Promise<unknown>): Promise<number> {
  const started = Date.now();
  await work.catch(() => undefined);
  return Date.now() - started;
}

const totp = (secret: string) => new TOTP({ secret, digits: 6, period: 30 });

export const rightCode = (secret: string) => totp(secret).generate();

/** A code that matches none of the steps Better Auth accepts around now. */
export function wrongCode(secret: string): string {
  const near = new Set(
    [-1, 0, 1].map((step) => totp(secret).generate({ timestamp: Date.now() + step * 30_000 })),
  );
  for (let n = 0; ; n++) {
    const code = String(n).padStart(6, "0");
    if (!near.has(code)) return code;
  }
}

/**
 * Starts enrolment for an owner with two-factor off: returns the session
 * headers and the new authenticator secret, not yet confirmed.
 */
export async function startEnrolment(): Promise<{ headers: Headers; secret: string }> {
  const headers = await signedInHeaders();
  const result = await getAuth().api.enableTwoFactor({ body: { password: OWNER.password }, headers });
  if (result.method !== "totp") throw new Error("Expected an authenticator secret");
  return { headers, secret: new URL(result.totpURI).searchParams.get("secret")! };
}

/** Enrols two-factor for an owner who has it off, and returns the secret. */
export async function enrolTwoFactor(): Promise<string> {
  const { headers, secret } = await startEnrolment();
  await getAuth().api.verifyTOTP({ body: { code: rightCode(secret) }, headers });
  return secret;
}

/** The cookie of a sign-in whose password step passed and whose code step waits. */
export async function pendingSignInCookie(): Promise<string> {
  const response = await getAuth().api.signInEmail({ body: OWNER, asResponse: true });
  return response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
}

/** Collects every auth event line written from now on, and silences the log. */
export function captureAuthEvents(): Record<string, unknown>[] {
  const events: Record<string, unknown>[] = [];
  const keep = (line: unknown) => {
    if (typeof line === "object" && line !== null && "event" in line) events.push({ ...line });
  };
  vi.spyOn(log, "info").mockImplementation(keep as typeof log.info);
  vi.spyOn(log, "warn").mockImplementation(keep as typeof log.warn);
  return events;
}
