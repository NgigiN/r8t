"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BUSY, tooManyTries, WRONG_SIGN_IN } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { networkKey } from "@/server/network";
import { SlotsBusy } from "@/server/password";
import { checkAllowed, clearFailures, recordFailure } from "@/server/rate-limit";
import { atLeast } from "@/server/slow-fail";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** Email and password. With two-factor on, Better Auth answers with a step to the code page. */
export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /sign-in", async () => {
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await checkAllowed("sign-in", network);
    if (!gate.allowed) return { error: tooManyTries(gate.retryAfterSeconds) };
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    let result: unknown;
    try {
      result = await atLeast(500, () =>
        getAuth().api.signInEmail({ body: { email, password }, headers: requestHeaders }),
      );
    } catch (error) {
      if (error instanceof SlotsBusy) return { error: BUSY };
      if (!(error instanceof APIError)) throw error;
      await recordFailure("sign-in", network);
      return { error: WRONG_SIGN_IN };
    }
    await clearFailures("sign-in", network);
    const needsCode = (result as { twoFactorRedirect?: boolean }).twoFactorRedirect === true;
    redirect(needsCode ? "/sign-in/two-factor" : "/");
  });
}
