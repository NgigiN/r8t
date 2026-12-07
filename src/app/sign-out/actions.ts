"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/server/auth";
import { logAuthEvent } from "@/server/log";
import { timed } from "@/server/timed";

export async function signOut(): Promise<void> {
  await timed("POST /sign-out", async (requestId) => {
    await getAuth().api.signOut({ headers: await headers() });
    logAuthEvent("signed_out", { requestId });
    redirect("/sign-in");
  });
}
