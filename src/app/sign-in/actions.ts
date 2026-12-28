"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BUSY, tooManyTries, WRONG_SIGN_IN } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { logAuthEvent } from "@/server/log";
import { networkKey } from "@/server/network";
import { SlotsBusy } from "@/server/password";
import { clearFailures, returnTry, takeTry } from "@/server/rate-limit";
import { atLeast } from "@/server/slow-fail";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** Email and password. With two-factor on, Better Auth answers with a step to the code page. */
export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /sign-in", async (requestId) => {
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await takeTry("sign-in", network);
    if (!gate.allowed) {
      logAuthEvent("rate_limited", { requestId, action: "sign-in" });
      return { error: tooManyTries(gate.retryAfterSeconds) };
    }
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    let result: unknown;
    try {
      result = await atLeast(500, () =>
        getAuth().api.signInEmail({ body: { email, password }, headers: requestHeaders }),
      );
    } catch (error) {
      if (!(error instanceof APIError)) {
        await returnTry("sign-in", network);
        if (error instanceof SlotsBusy) return { error: BUSY };
        throw error;
      }
      logAuthEvent("password_failed", { requestId });
      return { error: WRONG_SIGN_IN };
    }
    await clearFailures("sign-in", network);
    const needsCode = (result as { twoFactorRedirect?: boolean }).twoFactorRedirect === true;
    logAuthEvent(needsCode ? "password_accepted" : "sign_in_succeeded", { requestId });
    redirect(needsCode ? "/sign-in/two-factor" : "/");
  });
}
