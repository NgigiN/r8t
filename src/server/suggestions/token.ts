import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getDb } from "@/server/db";

const hashToken = (token: string) => createHash("sha256").update(token).digest();

/** A new token for the owner's phone: 256 random bits, kept only as a hash. It replaces the one before. */
export async function makePhoneToken(): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const fresh = { hash: hashToken(token), made_at: new Date(), last_used: null };
  await getDb()
    .insertInto("phone_token")
    .values(fresh)
    .onConflict((conflict) => conflict.column("only_one").doUpdateSet(fresh))
    .execute();
  return token;
}

/** Turns the phone off: its token and everything it suggested are deleted. True if there was a token. */
export async function revokePhoneToken(): Promise<boolean> {
  return getDb()
    .transaction()
    .execute(async (tx) => {
      const result = await tx.deleteFrom("phone_token").executeTakeFirst();
      await tx.deleteFrom("day_suggestions").execute();
      return result.numDeletedRows > 0n;
    });
}

/** The phone's token, or null when none was made. */
export async function phoneToken(): Promise<{ hash: Buffer; lastUsed: Date | null } | null> {
  const row = await getDb()
    .selectFrom("phone_token")
    .select(["hash", "last_used as lastUsed"])
    .executeTakeFirst();
  return row ?? null;
}

export function tokenMatches(token: string, hash: Buffer): boolean {
  return timingSafeEqual(hashToken(token), hash);
}
