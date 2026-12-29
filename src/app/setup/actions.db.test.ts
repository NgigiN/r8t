import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { captureAuthEvents, form, redirectTarget } from "@/test/actions";
import { busy } from "@/test/busy-password";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { OWNER } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));
vi.mock("@/server/pwned", async (original) => ({
  ...(await original<typeof import("@/server/pwned")>()),
  isPwned: async () => false,
}));
vi.mock("@/server/password", () => import("@/test/busy-password"));

const { startSetup } = await import("./actions");
const { createSetupCode, ownerExists } = await import("@/server/setup");
const { BUSY } = await import("@/app/_ui/messages");

const from = (address: string) =>
  (request.headers = new Headers({ "x-forwarded-for": address, "x-request-id": "req-1" }));
const setup = (code: string) => form({ code, ...OWNER, confirm: OWNER.password });

let code = "";
let events: Record<string, unknown>[] = [];

beforeEach(async () => {
  busy.on = false;
  await resetDatabase();
  code = await createSetupCode();
  events = captureAuthEvents();
});
afterAll(closeDatabase);

describe("startSetup", () => {
  it("refuses even the right code after five wrong ones from a network", async () => {
    from("203.0.113.7");
    for (let i = 0; i < 5; i++)
      expect(await startSetup({}, setup("wrong"))).toEqual({
        error: expect.stringMatching(/setup code is wrong/),
      });
    expect(await startSetup({}, setup(code))).toEqual({ error: expect.stringMatching(/^Too many tries/) });
    expect(await ownerExists()).toBe(false);
  });

  it("lets the right code through from another network (positive control)", async () => {
    from("203.0.113.7");
    for (let i = 0; i < 5; i++) await startSetup({}, setup("wrong"));
    from("198.51.100.9");
    expect(await redirectTarget(startSetup({}, setup(code)))).toBe("/setup/two-factor");
    expect(await ownerExists()).toBe(true);
  });

  it("checks 5 of 20 wrong codes that arrive together", async () => {
    from("203.0.113.7");
    await Promise.all(Array.from({ length: 20 }, () => startSetup({}, setup("wrong"))));
    expect(events.filter(({ event }) => event === "setup_failed")).toHaveLength(5);
    expect(events.filter(({ event }) => event === "rate_limited")).toHaveLength(15);
  });

  it("does not count two passwords that differ", async () => {
    from("203.0.113.7");
    const slip = form({ code, ...OWNER, confirm: "another" });
    for (let i = 0; i < 6; i++)
      expect(await startSetup({}, slip)).toEqual({ error: "The two passwords don't match." });
    expect(await redirectTarget(startSetup({}, setup(code)))).toBe("/setup/two-factor");
  });

  it("answers busy, not counted as a failure, when every hash slot is taken", async () => {
    from("203.0.113.7");
    busy.on = true;
    for (let i = 0; i < 5; i++) expect(await startSetup({}, setup(code))).toEqual({ error: BUSY });
    busy.on = false;
    expect(await redirectTarget(startSetup({}, setup(code)))).toBe("/setup/two-factor");
  });

  it("logs a wrong code, then a refusal by the limit", async () => {
    from("203.0.113.7");
    for (let i = 0; i < 6; i++) await startSetup({}, setup("wrong"));
    expect(events[0]).toEqual({ event: "setup_failed", request_id: "req-1" });
    expect(events.at(-1)).toEqual({ event: "rate_limited", action: "setup", request_id: "req-1" });
  });

  it("logs the owner created, never the email", async () => {
    from("203.0.113.7");
    await redirectTarget(startSetup({}, setup(code)));
    expect(events).toEqual([{ event: "owner_created", request_id: "req-1" }]);
    expect(JSON.stringify(events)).not.toContain(OWNER.email);
  });
});
