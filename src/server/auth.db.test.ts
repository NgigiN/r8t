import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, resetDatabase } from "@/test/db";
import { getAuth } from "./auth";
import { getDb } from "./db";

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe("getAuth", () => {
  it("refuses sign-up, so the only account is the one first-run setup creates", async () => {
    await expect(
      getAuth().api.signUpEmail({
        body: { email: "stranger@example.com", password: "a good long password", name: "stranger" },
      }),
    ).rejects.toThrow();
    const users = await getDb().selectFrom("user").select("id").execute();
    expect(users).toHaveLength(0);
  });
});
