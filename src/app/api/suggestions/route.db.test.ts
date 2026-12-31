import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, todayIn } from "@/server/days/dates";
import { getConfig } from "@/server/config";
import { getDb } from "@/server/db";
import { saveSuggestion, suggestionFor } from "@/server/suggestions/store";
import { makePhoneToken, phoneToken, revokePhoneToken } from "@/server/suggestions/token";
import { closeDatabase, resetDatabase } from "@/test/db";

vi.mock("@/server/timed", () => ({ timed: (_: string, fn: (id: string) => Promise<unknown>) => fn("id") }));

const { POST } = await import("./route");

beforeEach(resetDatabase);
afterAll(closeDatabase);

const today = todayIn(getConfig().timeZone);
const yesterday = addDays(today, -1);
const day = { date: yesterday, sleepMinutes: 440, screenMinutes: 200 };

async function send(token: string | null, body: string = JSON.stringify(day), network = "203.0.113.7") {
  const headers: Record<string, string> = { "x-forwarded-for": network };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  const response = await POST(
    new Request("http://r8t.test/api/suggestions", { method: "POST", headers, body }),
  );
  return response.status;
}

describe("POST /api/suggestions", () => {
  it("does not exist until a token is made, nor after it is revoked", async () => {
    expect(await send("anything")).toBe(404);
    const token = await makePhoneToken();
    expect(await send(token)).toBe(204);
    expect(await revokePhoneToken()).toBe(true);
    expect(await send(token)).toBe(404);
    expect(await suggestionFor(yesterday, today)).toBeNull();
    expect(await revokePhoneToken()).toBe(false);
  });

  it("keeps what the phone sends and when, and no day appears", async () => {
    const token = await makePhoneToken();
    expect((await phoneToken())!.lastUsed).toBeNull();
    expect(await send(token)).toBe(204);
    expect(await suggestionFor(yesterday, today)).toEqual({ sleepMinutes: 440, screenMinutes: 200 });
    expect((await phoneToken())!.lastUsed).toBeInstanceOf(Date);
    expect(await getDb().selectFrom("days").selectAll().execute()).toEqual([]);
  });

  it("refuses a wrong token, none, and one that a newer token replaced", async () => {
    const old = await makePhoneToken();
    const token = await makePhoneToken();
    expect(await send(old)).toBe(401);
    expect(await send(null)).toBe(401);
    expect(await suggestionFor(yesterday, today)).toBeNull();
    expect(await send(token)).toBe(204);
  });

  it("stops checking tokens from a network after 5 wrong ones, and leaves others alone", async () => {
    const token = await makePhoneToken();
    for (let i = 0; i < 5; i++) expect(await send("wrong")).toBe(401);
    expect(await send(token)).toBe(429);
    expect(await send(token, undefined, "198.51.100.4")).toBe(204);
  });

  it("refuses a body that is too long or wrong, writing nothing", async () => {
    const token = await makePhoneToken();
    expect(await send(token, " ".repeat(1025))).toBe(413);
    expect(await send(token, "{}")).toBe(400);
    expect(await suggestionFor(yesterday, today)).toBeNull();
  });

  it("stores the token only as a hash", async () => {
    const token = await makePhoneToken();
    const row = await getDb().selectFrom("phone_token").selectAll().executeTakeFirstOrThrow();
    expect(row.hash).toHaveLength(32);
    expect(JSON.stringify(row)).not.toContain(token);
    await expect(getDb().insertInto("phone_token").values({ hash: row.hash }).execute()).rejects.toThrow();
  });
});

describe("saveSuggestion", () => {
  it("replaces a value sent again, and keeps one the phone leaves out", async () => {
    await saveSuggestion({ date: today, sleepMinutes: 400, screenMinutes: null }, today);
    await saveSuggestion({ date: today, sleepMinutes: 420, screenMinutes: null }, today);
    await saveSuggestion({ date: today, sleepMinutes: null, screenMinutes: 90 }, today);
    expect(await suggestionFor(today, today)).toEqual({ sleepMinutes: 420, screenMinutes: 90 });
  });

  const dates = async () =>
    (await getDb().selectFrom("day_suggestions").select("date").orderBy("date").execute()).map((r) => r.date);

  it("deletes suggestions after 14 days when a new one arrives", async () => {
    await saveSuggestion({ ...day, date: "2026-12-01" }, "2026-12-01");
    await saveSuggestion({ ...day, date: "2026-12-15" }, "2026-12-15");
    expect(await dates()).toEqual(["2026-12-01", "2026-12-15"]);
    await saveSuggestion({ ...day, date: "2026-12-16" }, "2026-12-16");
    expect(await dates()).toEqual(["2026-12-15", "2026-12-16"]);
  });

  it("deletes them when a day is opened too, so they go even if the phone stops sending", async () => {
    await saveSuggestion({ ...day, date: "2026-12-01" }, "2026-12-01");
    await suggestionFor("2026-12-15", "2026-12-15");
    expect(await dates()).toEqual(["2026-12-01"]);
    await suggestionFor("2026-12-16", "2026-12-16");
    expect(await dates()).toEqual([]);
  });
});
