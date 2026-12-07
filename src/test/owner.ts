import { getAuth } from "@/server/auth";
import { getDb } from "@/server/db";
import { createOwner, createSetupCode } from "@/server/setup";

export const OWNER = { email: "me@example.com", password: "a long good password" };

/** The owner, created through the real setup path, with two-factor on or off. */
export async function createTestOwner({ twoFactorEnabled }: { twoFactorEnabled: boolean }): Promise<string> {
  await createOwner({ code: await createSetupCode(), ...OWNER }, { isPwned: async () => false });
  const user = await getDb().selectFrom("user").select("id").executeTakeFirstOrThrow();
  if (twoFactorEnabled) await getDb().updateTable("user").set({ twoFactorEnabled: true }).execute();
  return user.id;
}

/** Request headers carrying a real session cookie for the owner. */
export async function signedInHeaders(): Promise<Headers> {
  const user = await getDb().selectFrom("user").select("twoFactorEnabled").executeTakeFirstOrThrow();
  // Sign in with two-factor off, so Better Auth opens a session straight away.
  await getDb().updateTable("user").set({ twoFactorEnabled: false }).execute();
  const response = await getAuth().api.signInEmail({ body: OWNER, asResponse: true });
  await getDb().updateTable("user").set({ twoFactorEnabled: user.twoFactorEnabled }).execute();
  const cookie = response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}
