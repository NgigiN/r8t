import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { createTestOwner, OWNER, signedInHeaders } from "@/test/owner";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({
    get: () => undefined,
    getAll: () => [],
    set: () => undefined,
    delete: () => undefined,
  }),
}));

const { getDb } = await import("./db");
const { getOwnerForRoute, requireOwner } = await import("./session");

async function redirectTarget(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2]!;
    throw error;
  }
  throw new Error("expected a redirect");
}

beforeEach(async () => {
  await resetDatabase();
  request.headers = new Headers();
});
afterAll(closeDatabase);

describe("requireOwner", () => {
  it("sends a fresh install to setup", async () => {
    expect(await redirectTarget(requireOwner())).toBe("/setup");
  });

  it("sends a signed-out visitor to sign-in once the owner exists", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    expect(await redirectTarget(requireOwner())).toBe("/sign-in");
  });

  it("sends an owner without two-factor to enrol it", async () => {
    await createTestOwner({ twoFactorEnabled: false });
    request.headers = await signedInHeaders();
    expect(await redirectTarget(requireOwner())).toBe("/setup/two-factor");
  });

  it("lets the enrolment page through with two-factor still off", async () => {
    const id = await createTestOwner({ twoFactorEnabled: false });
    request.headers = await signedInHeaders();
    await expect(requireOwner({ allowTwoFactorOff: true })).resolves.toEqual({ id, email: OWNER.email });
  });

  it("revokes a session past the 30-day limit and sends the owner to sign in", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    request.headers = await signedInHeaders();
    await getDb()
      .updateTable("session")
      .set({ createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .execute();
    expect(await redirectTarget(requireOwner())).toBe("/sign-in");
    expect(await getDb().selectFrom("session").select("id").execute()).toHaveLength(0);
  });

  it("returns the owner for a fresh, fully set-up session (positive control)", async () => {
    const id = await createTestOwner({ twoFactorEnabled: true });
    request.headers = await signedInHeaders();
    await expect(requireOwner()).resolves.toEqual({ id, email: OWNER.email });
  });
});

describe("getOwnerForRoute", () => {
  it("is null when signed out", async () => {
    await createTestOwner({ twoFactorEnabled: true });
    await expect(getOwnerForRoute()).resolves.toBeNull();
  });

  it("is null while two-factor is off", async () => {
    await createTestOwner({ twoFactorEnabled: false });
    request.headers = await signedInHeaders();
    await expect(getOwnerForRoute()).resolves.toBeNull();
  });

  it("is the owner for a fully set-up session", async () => {
    const id = await createTestOwner({ twoFactorEnabled: true });
    request.headers = await signedInHeaders();
    await expect(getOwnerForRoute()).resolves.toEqual({ id, email: OWNER.email });
  });
});
