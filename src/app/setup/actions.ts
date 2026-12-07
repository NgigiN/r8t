"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { passwordMessage } from "@/app/_ui/messages";
import { getAuth } from "@/server/auth";
import { createOwner } from "@/server/setup";
import { timed } from "@/server/timed";

export type FormState = { error?: string };

/** Creates the owner from the setup code, signs them in, and moves on to two-factor. */
export async function startSetup(_previous: FormState, form: FormData): Promise<FormState> {
  return timed("POST /setup", async () => {
    const code = String(form.get("code") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) return { error: "The two passwords don't match." };
    try {
      await createOwner({ code, email, password });
    } catch (error) {
      const message = passwordMessage(error);
      if (message === null) throw error;
      return { error: message };
    }
    await getAuth().api.signInEmail({ body: { email, password }, headers: await headers() });
    redirect("/setup/two-factor");
  });
}
