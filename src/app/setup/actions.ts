"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { passwordMessage, tooManyTries } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { logAuthEvent } from "@/server/log";
import { networkKey } from "@/server/network";
import { checkAllowed, clearFailures, recordFailure } from "@/server/rate-limit";
import { createOwner, SetupRefused } from "@/server/setup";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** Creates the owner from the setup code, signs them in, and moves on to two-factor. */
export async function startSetup(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /setup", async (requestId) => {
    const requestHeaders = await headers();
    const network = networkKey(requestHeaders);
    const gate = await checkAllowed("setup", network);
    if (!gate.allowed) {
      logAuthEvent("rate_limited", { requestId, action: "setup" });
      return { error: tooManyTries(gate.retryAfterSeconds) };
    }
    const code = String(form.get("code") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) return { error: "The two passwords don't match." };
    try {
      await createOwner({ code, email, password });
    } catch (error) {
      if (error instanceof SetupRefused) {
        await recordFailure("setup", network);
        logAuthEvent("setup_failed", { requestId });
      }
      const message = passwordMessage(error);
      if (message === null) throw error;
      return { error: message };
    }
    await clearFailures("setup", network);
    logAuthEvent("owner_created", { requestId });
    await getAuth().api.signInEmail({ body: { email, password }, headers: requestHeaders });
    redirect("/setup/two-factor");
  });
}
