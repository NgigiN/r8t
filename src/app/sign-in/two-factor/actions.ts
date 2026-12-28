"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BUSY, CODES_LOCKED, tooManyTries, WRONG_CODE } from "@/app/_ui/messages";
import { checkCode } from "@/server/check-code";
import { logAuthEvent } from "@/server/log";
import { networkKey } from "@/server/network";
import { SlotsBusy } from "@/server/password";
import { clearFailures, returnTry, takeTry } from "@/server/rate-limit";
import { atLeast } from "@/server/slow-fail";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** The second step of sign-in: the code from the authenticator app. */
export async function verifyCode(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /sign-in/two-factor", async (requestId) => {
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await takeTry("totp", network);
    if (!gate.allowed) {
      logAuthEvent("rate_limited", { requestId, action: "totp" });
      return { error: tooManyTries(gate.retryAfterSeconds) };
    }
    const code = String(form.get("code") ?? "").replace(/\s/g, "");
    try {
      await atLeast(500, () => checkCode(code, requestHeaders));
    } catch (error) {
      if (!(error instanceof APIError)) {
        await returnTry("totp", network);
        if (error instanceof SlotsBusy) return { error: BUSY };
        throw error;
      }
      if (error.body?.code === "ACCOUNT_TEMPORARILY_LOCKED") {
        await returnTry("totp", network);
        logAuthEvent("rate_limited", { requestId, action: "totp" });
        return { error: CODES_LOCKED };
      }
      logAuthEvent("code_failed", { requestId });
      return { error: WRONG_CODE };
    }
    await clearFailures("totp", network);
    logAuthEvent("sign_in_succeeded", { requestId });
    redirect("/");
  });
}
