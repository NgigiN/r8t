"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { BUSY, tooManyTries, WRONG_CODE } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { logAuthEvent } from "@/server/log";
import { networkKey } from "@/server/network";
import { SlotsBusy } from "@/server/password";
import { checkAllowed, clearFailures, recordFailure } from "@/server/rate-limit";
import { requireOwner } from "@/server/session";
import { atLeast } from "@/server/slow-fail";
import { timed } from "@/server/timed";

export type EnrolState = { error?: string; qr?: string; secret?: string };

/** Starts enrolment: a new authenticator secret, shown as a QR code and as text. */
export async function beginTwoFactor(_previous: EnrolState, form: FormData): Promise<EnrolState> {
  return timed("POST /setup/two-factor", async (requestId) => {
    await requireOwner({ allowTwoFactorOff: true });
    const password = String(form.get("password") ?? "");
    const requestHeaders = await headers();
    let totpURI: string;
    try {
      const result = await atLeast(500, () =>
        getAuth().api.enableTwoFactor({ body: { password }, headers: requestHeaders }),
      );
      if (result.method !== "totp") throw new Error("Expected an authenticator secret");
      totpURI = result.totpURI;
    } catch (error) {
      if (error instanceof APIError) {
        logAuthEvent("password_failed", { requestId });
        return { error: "That password is wrong." };
      }
      if (error instanceof SlotsBusy) return { error: BUSY };
      throw error;
    }
    const secret = new URL(totpURI).searchParams.get("secret") ?? "";
    return { qr: await QRCode.toDataURL(totpURI, { margin: 1, width: 240 }), secret };
  });
}

/** Turns two-factor on once the owner's app gives a matching code. */
export async function confirmTwoFactor(_previous: EnrolState, form: FormData): Promise<EnrolState> {
  return timed("POST /setup/two-factor/confirm", async (requestId) => {
    await requireOwner({ allowTwoFactorOff: true });
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await checkAllowed("totp", network);
    if (!gate.allowed) {
      logAuthEvent("rate_limited", { requestId, action: "totp" });
      return { error: tooManyTries(gate.retryAfterSeconds) };
    }
    const code = String(form.get("code") ?? "").replace(/\s/g, "");
    try {
      await atLeast(500, () => getAuth().api.verifyTOTP({ body: { code }, headers: requestHeaders }));
    } catch (error) {
      if (!(error instanceof APIError)) throw error;
      await recordFailure("totp", network);
      logAuthEvent("code_failed", { requestId });
      return {
        error: WRONG_CODE,
        qr: String(form.get("qr") ?? ""),
        secret: String(form.get("secret") ?? ""),
      };
    }
    await clearFailures("totp", network);
    logAuthEvent("two_factor_enabled", { requestId });
    redirect("/");
  });
}
