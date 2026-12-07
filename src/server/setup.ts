import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import { z } from "zod";
import { getDb } from "./db";
import { hashPassword } from "./password";
import { isPwned as checkPwned } from "./pwned";

const CODE_LIFETIME_MS = 60 * 60 * 1000;

/** A setup code was wrong, used or expired, or the owner already exists. */
export class SetupRefused extends Error {
  constructor() {
    super("Setup refused");
    this.name = "SetupRefused";
  }
}

export class OwnerExists extends Error {
  constructor() {
    super("An owner already exists.");
    this.name = "OwnerExists";
  }
}

export class PwnedPassword extends Error {
  constructor() {
    super("The password appears in known data leaks");
    this.name = "PwnedPassword";
  }
}

export class InvalidSetupInput extends Error {
  constructor(readonly field: "email" | "password") {
    super(`Invalid ${field}`);
    this.name = "InvalidSetupInput";
  }
}

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export async function ownerExists(): Promise<boolean> {
  const row = await getDb().selectFrom("user").select("id").limit(1).executeTakeFirst();
  return row !== undefined;
}

/** A one-time code for first-run setup: 256 random bits, valid one hour, kept only as a hash. */
export async function createSetupCode(now: Date = new Date()): Promise<string> {
  if (await ownerExists()) throw new OwnerExists();
  const code = randomBytes(32).toString("base64url");
  await getDb()
    .insertInto("setup_codes")
    .values({ code_hash: hashCode(code), expires_at: new Date(now.getTime() + CODE_LIFETIME_MS) })
    .execute();
  return code;
}

type OwnerInput = { code: string; email: string; password: string };
type Options = { isPwned?: (password: string) => Promise<boolean>; now?: Date };

/** Whether `code` is a setup code that is unused and unexpired. */
async function codeIsValid(code: string, now: Date): Promise<boolean> {
  const row = await getDb()
    .selectFrom("setup_codes")
    .select("id")
    .where("code_hash", "=", hashCode(code))
    .where("used_at", "is", null)
    .where("expires_at", ">", now)
    .executeTakeFirst();
  return row !== undefined;
}

/**
 * Creates the one owner account. The cheap checks (no owner yet, a valid
 * code) come first, so a stranger posting to setup never costs a leak check
 * or a hash. Those two run before the transaction, so no connection is held
 * during the outbound call. Inside it, an advisory lock makes two setups at
 * once take turns, and the checks run again, so only one owner can ever be
 * created.
 */
export async function createOwner(input: OwnerInput, options: Options = {}): Promise<void> {
  const { isPwned = checkPwned, now = new Date() } = options;
  if (!z.email().safeParse(input.email).success) throw new InvalidSetupInput("email");
  if (input.password.length < 8 || input.password.length > 128) throw new InvalidSetupInput("password");
  if ((await ownerExists()) || !(await codeIsValid(input.code, now))) throw new SetupRefused();
  if (await isPwned(input.password)) throw new PwnedPassword();
  const passwordHash = await hashPassword(input.password);

  await getDb()
    .transaction()
    .execute(async (tx) => {
      await sql`select pg_advisory_xact_lock(hashtext('r8t-setup'))`.execute(tx);
      const existing = await tx.selectFrom("user").select("id").limit(1).executeTakeFirst();
      if (existing) throw new SetupRefused();
      const used = await tx
        .updateTable("setup_codes")
        .set({ used_at: now })
        .where("code_hash", "=", hashCode(input.code))
        .where("used_at", "is", null)
        .where("expires_at", ">", now)
        .returning("id")
        .executeTakeFirst();
      if (!used) throw new SetupRefused();

      const userId = randomUUID();
      await tx
        .insertInto("user")
        .values({
          id: userId,
          name: input.email,
          email: input.email.toLowerCase(),
          emailVerified: true,
          image: null,
          twoFactorEnabled: false,
        })
        .execute();
      await tx
        .insertInto("account")
        .values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
          updatedAt: now,
        })
        .execute();
    });
}
