import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureAuthEvents,
  elapsed,
  form,
  redirectTarget,
  rightCode,
  startEnrolment,
  wrongCode,
} from "@/test/actions";
import { busy } from "@/test/busy-password";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, OWNER } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

vi.mock("@/server/password", () => import("@/test/busy-password"));

const { beginTwoFactor, confirmTwoFactor } = await import("./actions");
const { BUSY, WRONG_CODE } = await import("@/app/_ui/messages");

let session = new Headers();
let secret = "";
let events: Record<string, unknown>[] = [];

/** The owner's enrolling session, from `address`. */
function from(address: string): void {
  request.headers = new Headers(session);
  request.headers.set("x-forwarded-for", address);
  request.headers.set("x-request-id", "req-1");
}

beforeEach(async () => {
  busy.on = false;
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: false });
  ({ headers: session, secret } = await startEnrolment());
  events = captureAuthEvents();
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

  it("checks 5 of 20 wrong codes that arrive together from a network", async () => {
    from("203.0.113.7");
    await Promise.all(
      Array.from({ length: 20 }, () => confirmTwoFactor({}, form({ code: wrongCode(secret) }))),
    );
    expect(events.filter(({ event }) => event === "code_failed")).toHaveLength(5);
    expect(events.filter(({ event }) => event === "rate_limited")).toHaveLength(15);
  });

  it("sends the QR code and key back with a wrong code, so the page keeps them", async () => {
    from("203.0.113.7");
    const shown = { qr: "data:image/png;base64,AAAA", secret };
    expect(await confirmTwoFactor({}, form({ code: wrongCode(secret), ...shown }))).toEqual({
      error: WRONG_CODE,
      ...shown,
    });
  });

  it("logs a wrong code", async () => {
    from("203.0.113.7");
    await confirmTwoFactor({}, form({ code: wrongCode(secret) }));
    expect(events).toEqual([{ event: "code_failed", request_id: "req-1" }]);
  });

  it("logs two-factor turned on", async () => {
    from("203.0.113.7");
    await redirectTarget(confirmTwoFactor({}, form({ code: rightCode(secret) })));
    expect(events).toEqual([{ event: "two_factor_enabled", request_id: "req-1" }]);
  });
});

describe("beginTwoFactor", () => {
  it("answers busy when every hash slot is taken", async () => {
    from("203.0.113.7");
    busy.on = true;
    expect(await beginTwoFactor({}, form({ password: OWNER.password }))).toEqual({ error: BUSY });
    busy.on = false;
    expect(await beginTwoFactor({}, form({ password: OWNER.password }))).toMatchObject({
      secret: expect.any(String),
    });
  });

  it("logs a wrong password", async () => {
    from("203.0.113.7");
    await beginTwoFactor({}, form({ password: "not the password" }));
    expect(events).toEqual([{ event: "password_failed", request_id: "req-1" }]);
  });
});
