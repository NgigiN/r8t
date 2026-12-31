import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureAuthEvents,
  elapsed,
  enrolTwoFactor,
  form,
  pendingSignInCookie,
  redirectTarget,
  rightCode,
  wrongCode,
} from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { verifyCode } = await import("./actions");
const { CODES_LOCKED, WRONG_CODE } = await import("@/app/_ui/messages");

let secret = "";
let events: Record<string, unknown>[] = [];

/** A sign-in waiting for its code, from `address`. */
async function pendingFrom(address: string): Promise<void> {
  request.headers = new Headers({
    cookie: await pendingSignInCookie(),
    "x-forwarded-for": address,
    "x-request-id": "req-1",
  });
}

beforeEach(async () => {
  events = captureAuthEvents();
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: false });
  secret = await enrolTwoFactor();
});
afterAll(closeDatabase);

describe("verifyCode", () => {
  it("refuses even the right code after five wrong ones from a network", { timeout: 15_000 }, async () => {
    await pendingFrom("203.0.113.7");
    for (let i = 0; i < 5; i++)
      expect(await verifyCode({}, form({ code: wrongCode(secret) }))).toEqual({ error: WRONG_CODE });
    expect(await verifyCode({}, form({ code: rightCode(secret) }))).toEqual({
      error: expect.stringMatching(/^Too many tries/),
    });
  });

  it("lets the right code through from another network (positive control)", { timeout: 15_000 }, async () => {
    await pendingFrom("203.0.113.7");
    for (let i = 0; i < 5; i++) await verifyCode({}, form({ code: wrongCode(secret) }));
    await pendingFrom("198.51.100.9");
    expect(await redirectTarget(verifyCode({}, form({ code: rightCode(secret) })))).toBe("/");
  });

  it("lets the right code through on the last try, and clears the count", { timeout: 15_000 }, async () => {
    for (let round = 0; round < 2; round++) {
      await pendingFrom("203.0.113.7");
      for (let i = 0; i < 4; i++) await verifyCode({}, form({ code: wrongCode(secret) }));
      expect(await redirectTarget(verifyCode({}, form({ code: rightCode(secret) })))).toBe("/");
    }
  });

  it("checks 5 of 20 wrong codes that arrive together from a network", async () => {
    await pendingFrom("203.0.113.7");
    await Promise.all(Array.from({ length: 20 }, () => verifyCode({}, form({ code: wrongCode(secret) }))));
    expect(events.filter(({ event }) => event === "code_failed")).toHaveLength(5);
    expect(events.filter(({ event }) => event === "rate_limited")).toHaveLength(15);
  });

  it("says so when the account is locked, and does not count the try", { timeout: 15_000 }, async () => {
    for (const address of ["203.0.113.7", "203.0.113.8"]) {
      await pendingFrom(address);
      for (let i = 0; i < 5; i++) await verifyCode({}, form({ code: wrongCode(secret) }));
    }
    await pendingFrom("198.51.100.9");
    for (let i = 0; i < 6; i++)
      expect(await verifyCode({}, form({ code: rightCode(secret) }))).toEqual({ error: CODES_LOCKED });
    expect(events.at(-1)).toEqual({ event: "rate_limited", action: "totp", request_id: "req-1" });
  });

  it("takes at least 500 ms to refuse a wrong code", async () => {
    await pendingFrom("203.0.113.7");
    expect(await elapsed(verifyCode({}, form({ code: wrongCode(secret) })))).toBeGreaterThanOrEqual(500);
  });

  it("logs a wrong code, then a refusal by the limit", { timeout: 15_000 }, async () => {
    await pendingFrom("203.0.113.7");
    for (let i = 0; i < 5; i++) await verifyCode({}, form({ code: wrongCode(secret) }));
    await verifyCode({}, form({ code: rightCode(secret) }));
    expect(events[0]).toEqual({ event: "code_failed", request_id: "req-1" });
    expect(events.at(-1)).toEqual({ event: "rate_limited", action: "totp", request_id: "req-1" });
  });

  it("logs a completed sign-in", async () => {
    await pendingFrom("203.0.113.7");
    await redirectTarget(verifyCode({}, form({ code: rightCode(secret) })));
    expect(events).toEqual([{ event: "sign_in_succeeded", request_id: "req-1" }]);
  });
});
