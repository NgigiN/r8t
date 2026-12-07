"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { tooManyTries, WRONG_CODE } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { networkKey } from "@/server/network";
import { checkAllowed, clearFailures, recordFailure } from "@/server/rate-limit";
import { atLeast } from "@/server/slow-fail";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** The second step of sign-in: the code from the authenticator app. */
export async function verifyCode(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /sign-in/two-factor", async () => {
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await checkAllowed("totp", network);
    if (!gate.allowed) return { error: tooManyTries(gate.retryAfterSeconds) };
    const code = String(form.get("code") ?? "").replace(/\s/g, "");
    try {
      await atLeast(500, () => getAuth().api.verifyTOTP({ body: { code }, headers: requestHeaders }));
    } catch (error) {
      if (!(error instanceof APIError)) throw error;
      await recordFailure("totp", network);
      return { error: WRONG_CODE };
    }
    await clearFailures("totp", network);
    redirect("/");
  });
}
