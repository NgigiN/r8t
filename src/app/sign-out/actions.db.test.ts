import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { captureAuthEvents, redirectTarget } from "@/test/actions";
import { closeDatabase, resetDatabase } from "@/test/db";
import { request } from "@/test/next-headers";
import { createTestOwner, signedInHeaders } from "@/test/owner";

vi.mock("next/headers", () => import("@/test/next-headers"));

const { signOut } = await import("./actions");
const { getDb } = await import("@/server/db");

let events: Record<string, unknown>[] = [];

beforeEach(async () => {
  await resetDatabase();
  await createTestOwner({ twoFactorEnabled: true });
  request.headers = await signedInHeaders();
  request.headers.set("x-request-id", "req-1");
  events = captureAuthEvents();
});
afterAll(closeDatabase);

describe("signOut", () => {
  it("ends the session and sends the owner to sign-in", async () => {
    expect(await redirectTarget(signOut())).toBe("/sign-in");
    expect(await getDb().selectFrom("session").select("id").execute()).toHaveLength(0);
  });

  it("logs the sign-out", async () => {
    await redirectTarget(signOut());
    expect(events).toEqual([{ event: "signed_out", request_id: "req-1" }]);
  });
});
