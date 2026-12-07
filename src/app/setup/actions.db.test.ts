import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { form, redirectTarget } from "@/test/actions";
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

const from = (address: string) => (request.headers = new Headers({ "x-forwarded-for": address }));
const setup = (code: string) => form({ code, ...OWNER, confirm: OWNER.password });

let code = "";

beforeEach(async () => {
  busy.on = false;
  await resetDatabase();
  code = await createSetupCode();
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

  it("answers busy, not counted as a failure, when every hash slot is taken", async () => {
    from("203.0.113.7");
    busy.on = true;
    for (let i = 0; i < 5; i++) expect(await startSetup({}, setup(code))).toEqual({ error: BUSY });
    busy.on = false;
    expect(await redirectTarget(startSetup({}, setup(code)))).toBe("/setup/two-factor");
  });
});
