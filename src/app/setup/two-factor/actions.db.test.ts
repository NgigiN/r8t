import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { elapsed, form, redirectTarget, rightCode, startEnrolment, wrongCode } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { confirmTwoFactor } = await import("./actions");
const { WRONG_CODE } = await import("@/app/_ui/messages");

let session = new Headers();
let secret = "";

/** The owner's enrolling session, from `address`. */
function from(address: string): void {
  request.headers = new Headers(session);
  request.headers.set("x-forwarded-for", address);
}

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: false });
  ({ headers: session, secret } = await startEnrolment());
});
afterAll(closeDatabase);

describe("confirmTwoFactor", () => {
  it("refuses even the right code after five wrong ones from a network", { timeout: 15_000 }, async () => {
    from("203.0.113.7");
    for (let i = 0; i < 5; i++)
      expect(await confirmTwoFactor({}, form({ code: wrongCode(secret) }))).toMatchObject({
        error: WRONG_CODE,
      });
    expect(await confirmTwoFactor({}, form({ code: rightCode(secret) }))).toEqual({
      error: expect.stringMatching(/^Too many tries/),
    });
  });

  it("lets the right code through from another network (positive control)", { timeout: 15_000 }, async () => {
    from("203.0.113.7");
    for (let i = 0; i < 5; i++) await confirmTwoFactor({}, form({ code: wrongCode(secret) }));
    from("198.51.100.9");
    expect(await redirectTarget(confirmTwoFactor({}, form({ code: rightCode(secret) })))).toBe("/");
  });

  it("takes at least 500 ms to refuse a wrong code", async () => {
    from("203.0.113.7");
    expect(await elapsed(confirmTwoFactor({}, form({ code: wrongCode(secret) })))).toBeGreaterThanOrEqual(
      500,
    );
  });
});
