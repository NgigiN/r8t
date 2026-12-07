import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { createTestOwner, OWNER, signedInHeaders } from "@/test/owner";
import { getDb } from "./db";
import { NoOwner, resetPassword, resetTwoFactor } from "./owner-admin";
import { verifyPassword } from "./password";
import { PwnedCheckUnavailable } from "./pwned";
import { InvalidSetupInput, PwnedPassword } from "./setup";

const notPwned = async () => false;

async function storedHash(): Promise<string> {
  const account = await getDb().selectFrom("account").select("password").executeTakeFirstOrThrow();
  return account.password!;
}

const sessionCount = async () => (await getDb().selectFrom("session").select("id").execute()).length;

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe("resetPassword", () => {
  it("sets the new password and signs out every session", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    await signedInHeaders();
    expect(await sessionCount()).toBe(1);
    await resetPassword("a brand new password", { isPwned: notPwned });
    const hash = await storedHash();
    await expect(verifyPassword({ hash, password: "a brand new password" })).resolves.toBe(true);
    await expect(verifyPassword({ hash, password: OWNER.password })).resolves.toBe(false);
    expect(await sessionCount()).toBe(0);
  });

  it("refuses a leaked password and changes nothing", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    const before = await storedHash();
    await expect(resetPassword("a brand new password", { isPwned: async () => true })).rejects.toBeInstanceOf(
      PwnedPassword,
    );
    expect(await storedHash()).toBe(before);
  });

  it("fails closed when the leak check is down", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    const down = async () => {
      throw new PwnedCheckUnavailable();
    };
    await expect(resetPassword("a brand new password", { isPwned: down })).rejects.toBeInstanceOf(
      PwnedCheckUnavailable,
    );
  });

  it("refuses a password outside 8 to 128 characters", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    await expect(resetPassword("short", { isPwned: notPwned })).rejects.toBeInstanceOf(InvalidSetupInput);
  });

  it("refuses when there is no owner yet", async () => {
    await expect(resetPassword("a brand new password", { isPwned: notPwned })).rejects.toBeInstanceOf(
      NoOwner,
    );
  });
});

describe("resetTwoFactor", () => {
  it("turns two-factor off, removes its secret and signs out every session", async () => {
    const userId = await createTestOwner({ twoFactorEnabled: true });
    await getDb()
      .insertInto("twoFactor")
      .values({ id: "tf1", secret: "s", backupCodes: "b", userId, verified: true })
      .execute();
    await signedInHeaders();
    await resetTwoFactor();
    const user = await getDb().selectFrom("user").select("twoFactorEnabled").executeTakeFirstOrThrow();
    expect(user.twoFactorEnabled).toBe(false);
    expect(await getDb().selectFrom("twoFactor").select("id").execute()).toHaveLength(0);
    expect(await sessionCount()).toBe(0);
  });

  it("refuses when there is no owner yet", async () => {
    await expect(resetTwoFactor()).rejects.toBeInstanceOf(NoOwner);
  });
});
