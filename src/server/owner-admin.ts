import "server-only";
import { getDb } from "./db";
import { hashPassword } from "./password";
import { isPwned as checkPwned } from "./pwned";
import { InvalidSetupInput, PwnedPassword } from "./setup";

export class NoOwner extends Error {
  constructor() {
    super("There is no owner yet. Run setup-code first.");
    this.name = "NoOwner";
  }
}

async function ownerId(): Promise<string> {
  const user = await getDb().selectFrom("user").select("id").executeTakeFirst();
  if (!user) throw new NoOwner();
  return user.id;
}

/** For a forgotten password, run on the server: sets a new one and signs out every session. */
export async function resetPassword(
  password: string,
  { isPwned = checkPwned }: { isPwned?: (password: string) => Promise<boolean> } = {},
): Promise<void> {
  const userId = await ownerId();
  if (password.length < 8 || password.length > 128) throw new InvalidSetupInput("password");
  if (await isPwned(password)) throw new PwnedPassword();
  const hash = await hashPassword(password);
  await getDb()
    .transaction()
    .execute(async (tx) => {
      await tx
        .updateTable("account")
        .set({ password: hash, updatedAt: new Date() })
        .where("userId", "=", userId)
        .where("providerId", "=", "credential")
        .execute();
      await tx.deleteFrom("session").where("userId", "=", userId).execute();
    });
}

/**
 * For a lost authenticator, run on the server: turns two-factor off and
 * signs out every session, so the next sign-in goes to enrolment.
 */
export async function resetTwoFactor(): Promise<void> {
  const userId = await ownerId();
  await getDb()
    .transaction()
    .execute(async (tx) => {
      await tx.updateTable("user").set({ twoFactorEnabled: false }).where("id", "=", userId).execute();
      await tx.deleteFrom("twoFactor").where("userId", "=", userId).execute();
      await tx.deleteFrom("session").where("userId", "=", userId).execute();
    });
}
