import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { enrolTwoFactor, pendingSignInCookie, rightCode, wrongCode } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { createTestOwner } from "@/test/owner";
import { checkCode } from "./check-code";
import { getPool } from "./db";

let secret = "";

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: false });
  secret = await enrolTwoFactor();
});
afterAll(closeDatabase);

const pending = async () => new Headers({ cookie: await pendingSignInCookie() });

/** Wrong codes that reached the comparison since the last right one. */
async function wrongCodesChecked(): Promise<number> {
  const { rows } = await getPool().query('SELECT "failedVerificationCount" AS n FROM "twoFactor"');
  return rows[0].n;
}

describe("checkCode", () => {
  it("stops at the account's 10 wrong codes when they arrive together", { timeout: 15_000 }, async () => {
    const signIns: Headers[] = [];
    for (let i = 0; i < 30; i++) signIns.push(await pending());
    const code = wrongCode(secret);
    const results = await Promise.allSettled(signIns.map((headers) => checkCode(code, headers)));
    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(await wrongCodesChecked()).toBe(10);
    await expect(checkCode(rightCode(secret), await pending())).rejects.toThrow(/locked/);
  });

  it("accepts the right code after a wrong one (positive control)", async () => {
    await expect(checkCode(wrongCode(secret), await pending())).rejects.toThrow();
    await expect(checkCode(rightCode(secret), await pending())).resolves.toBeUndefined();
    expect(await wrongCodesChecked()).toBe(0);
  });
});
