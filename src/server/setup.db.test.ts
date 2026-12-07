import { createHash } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { getDb } from "./db";
import { PwnedCheckUnavailable } from "./pwned";
import {
  createOwner,
  createSetupCode,
  InvalidSetupInput,
  OwnerExists,
  ownerExists,
  PwnedPassword,
  SetupRefused,
} from "./setup";

const notPwned = async () => false;
const owner = { email: "me@example.com", password: "a long good password" };

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe("first-run setup", () => {
  it("creates the owner from a fresh code (positive control)", async () => {
    const code = await createSetupCode();
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    expect(await ownerExists()).toBe(true);
    const user = await getDb()
      .selectFrom("user")
      .select(["email", "twoFactorEnabled"])
      .executeTakeFirstOrThrow();
    expect(user).toEqual({ email: "me@example.com", twoFactorEnabled: false });
  });

  it("stores an argon2id hash, and no plain code", async () => {
    const code = await createSetupCode();
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    const account = await getDb()
      .selectFrom("account")
      .select(["password", "providerId"])
      .executeTakeFirstOrThrow();
    expect(account.providerId).toBe("credential");
    expect(account.password).toMatch(/^\$argon2id\$/);
    const rows = await getDb().selectFrom("setup_codes").select("code_hash").execute();
    expect(rows.map((r) => r.code_hash)).toEqual([createHash("sha256").update(code).digest("hex")]);
  });

  it("makes a code of at least 128 random bits", async () => {
    const code = await createSetupCode();
    expect(Buffer.from(code, "base64url").length).toBeGreaterThanOrEqual(16);
    expect(await createSetupCode()).not.toBe(code);
  });

  it("refuses a code used once already", async () => {
    const code = await createSetupCode();
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    await getDb().deleteFrom("user").execute();
    await expect(createOwner({ code, ...owner }, { isPwned: notPwned })).rejects.toBeInstanceOf(SetupRefused);
  });

  it("refuses a code older than an hour", async () => {
    const code = await createSetupCode();
    const later = new Date(Date.now() + 61 * 60 * 1000);
    await expect(createOwner({ code, ...owner }, { isPwned: notPwned, now: later })).rejects.toBeInstanceOf(
      SetupRefused,
    );
  });

  it("refuses a wrong code", async () => {
    await createSetupCode();
    await expect(createOwner({ code: "wrong", ...owner }, { isPwned: notPwned })).rejects.toBeInstanceOf(
      SetupRefused,
    );
  });

  it("never checks for leaks with a wrong code", async () => {
    await createSetupCode();
    const checked: string[] = [];
    const spy = async (password: string) => (checked.push(password), false);
    await expect(createOwner({ code: "wrong", ...owner }, { isPwned: spy })).rejects.toBeInstanceOf(
      SetupRefused,
    );
    expect(checked).toEqual([]);
  });

  it("never checks for leaks once the owner exists", async () => {
    const [code, second] = [await createSetupCode(), await createSetupCode()];
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    const checked: string[] = [];
    const spy = async (password: string) => (checked.push(password), false);
    await expect(createOwner({ code: second, ...owner }, { isPwned: spy })).rejects.toBeInstanceOf(
      SetupRefused,
    );
    expect(checked).toEqual([]);
  });

  it("refuses a second owner, and a new code once the owner exists", async () => {
    const code = await createSetupCode();
    const second = await createSetupCode();
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    await expect(
      createOwner({ code: second, ...owner, email: "b@example.com" }, { isPwned: notPwned }),
    ).rejects.toBeInstanceOf(SetupRefused);
    await expect(createSetupCode()).rejects.toBeInstanceOf(OwnerExists);
  });

  it("creates exactly one owner when two setups race", async () => {
    const [a, b] = [await createSetupCode(), await createSetupCode()];
    const results = await Promise.allSettled([
      createOwner({ code: a, ...owner }, { isPwned: notPwned }),
      createOwner({ code: b, ...owner, email: "b@example.com" }, { isPwned: notPwned }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(SetupRefused);
    expect(await getDb().selectFrom("user").select("id").execute()).toHaveLength(1);
  });

  it("refuses a leaked password and creates nothing", async () => {
    const code = await createSetupCode();
    await expect(createOwner({ code, ...owner }, { isPwned: async () => true })).rejects.toBeInstanceOf(
      PwnedPassword,
    );
    expect(await ownerExists()).toBe(false);
  });

  it("creates nothing and keeps the code when the leak check is down", async () => {
    const code = await createSetupCode();
    const down = async () => {
      throw new PwnedCheckUnavailable();
    };
    await expect(createOwner({ code, ...owner }, { isPwned: down })).rejects.toBeInstanceOf(
      PwnedCheckUnavailable,
    );
    expect(await ownerExists()).toBe(false);
    await createOwner({ code, ...owner }, { isPwned: notPwned });
    expect(await ownerExists()).toBe(true);
  });

  it("refuses a password shorter than 8 or longer than 128 characters", async () => {
    const code = await createSetupCode();
    await expect(
      createOwner({ code, ...owner, password: "short" }, { isPwned: notPwned }),
    ).rejects.toBeInstanceOf(InvalidSetupInput);
    await expect(
      createOwner({ code, ...owner, password: "x".repeat(129) }, { isPwned: notPwned }),
    ).rejects.toBeInstanceOf(InvalidSetupInput);
    await expect(
      createOwner({ code, ...owner, email: "not an email" }, { isPwned: notPwned }),
    ).rejects.toBeInstanceOf(InvalidSetupInput);
  });
});
