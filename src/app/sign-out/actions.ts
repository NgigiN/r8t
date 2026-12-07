"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/server/auth";
import { timed } from "@/server/timed";

export async function signOut(): Promise<void> {
  await timed("POST /sign-out", async () => {
    await getAuth().api.signOut({ headers: await headers() });
    redirect("/sign-in");
  });
}
