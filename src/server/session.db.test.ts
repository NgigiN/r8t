import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { redirectTarget } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, OWNER, signedInHeaders } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { getDb } = await import("./db");
const { getOwnerForRoute, ownerOrVisitor, requireOwner } = await import("./session");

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

describe("ownerOrVisitor", () => {
  it("is null for a signed-out visitor once the owner exists, and sends a fresh install to setup", async () => {
    expect(await redirectTarget(ownerOrVisitor())).toBe("/setup");
    await createTestOwner({ twoFactorEnabled: true });
    await expect(ownerOrVisitor()).resolves.toBeNull();
  });

  it("sends an owner without two-factor to enrol it", async () => {
    await createTestOwner({ twoFactorEnabled: false });
    request.headers = await signedInHeaders();
    expect(await redirectTarget(ownerOrVisitor())).toBe("/setup/two-factor");
  });

  it("returns the owner when signed in", async () => {
    const id = await createTestOwner({ twoFactorEnabled: true });
    request.headers = await signedInHeaders();
    await expect(ownerOrVisitor()).resolves.toEqual({ id, email: OWNER.email });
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
