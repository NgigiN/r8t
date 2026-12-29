import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { captureAuthEvents, elapsed, form, redirectTarget } from "@/test/actions";
import { busy } from "@/test/busy-password";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, OWNER } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

vi.mock("@/server/password", () => import("@/test/busy-password"));

const { signIn } = await import("./actions");
const { BUSY, WRONG_SIGN_IN } = await import("@/app/_ui/messages");

const from = (address: string) =>
  (request.headers = new Headers({ "x-forwarded-for": address, "x-request-id": "req-1" }));
const wrong = form({ email: OWNER.email, password: "not the password" });
const right = form(OWNER);
let events: Record<string, unknown>[] = [];

beforeEach(async () => {
  busy.on = false;
  events = captureAuthEvents();
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: true });
});
afterAll(closeDatabase);

describe("signIn", () => {
  it(
    "refuses even the right password after five wrong ones from a network",
    { timeout: 15_000 },
    async () => {
      from("203.0.113.7");
      for (let i = 0; i < 5; i++) expect(await signIn({}, wrong)).toEqual({ error: WRONG_SIGN_IN });
      expect(await signIn({}, right)).toEqual({ error: expect.stringMatching(/^Too many tries/) });
      expect(events.at(-1)).toEqual({ event: "rate_limited", action: "sign-in", request_id: "req-1" });
    },
  );

  it(
    "lets the right password through from another network (positive control)",
    { timeout: 15_000 },
    async () => {
      from("203.0.113.7");
      for (let i = 0; i < 5; i++) await signIn({}, wrong);
      from("198.51.100.9");
      expect(await redirectTarget(signIn({}, right))).toBe("/sign-in/two-factor");
    },
  );

  it(
    "lets the right password through on the last try, and clears the count",
    { timeout: 15_000 },
    async () => {
      from("203.0.113.7");
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < 4; i++) await signIn({}, wrong);
        expect(await redirectTarget(signIn({}, right))).toBe("/sign-in/two-factor");
      }
    },
  );

  it("checks 5 of 20 wrong passwords that arrive together", async () => {
    from("203.0.113.7");
    await Promise.all(Array.from({ length: 20 }, () => signIn({}, wrong)));
    expect(events.filter(({ event }) => event === "password_failed")).toHaveLength(5);
    expect(events.filter(({ event }) => event === "rate_limited")).toHaveLength(15);
  });

  it("takes at least 500 ms to refuse a wrong password", async () => {
    from("203.0.113.7");
    expect(await elapsed(signIn({}, wrong))).toBeGreaterThanOrEqual(500);
  });

  it("answers busy, not counted as a failure, when every hash slot is taken", async () => {
    from("203.0.113.7");
    busy.on = true;
    for (let i = 0; i < 5; i++) expect(await signIn({}, right)).toEqual({ error: BUSY });
    busy.on = false;
    expect(await redirectTarget(signIn({}, right))).toBe("/sign-in/two-factor");
  });

  it("logs a wrong password with the request id, never the email", async () => {
    from("203.0.113.7");
    await signIn({}, wrong);
    expect(events).toEqual([{ event: "password_failed", request_id: "req-1" }]);
    expect(JSON.stringify(events)).not.toContain(OWNER.email);
  });

  it("logs an accepted password", async () => {
    from("203.0.113.7");
    await redirectTarget(signIn({}, right));
    expect(events).toEqual([{ event: "password_accepted", request_id: "req-1" }]);
  });
});
