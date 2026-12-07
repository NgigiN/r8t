import { describe, expect, it, vi } from "vitest";

const checkDatabase = vi.hoisted(() => vi.fn<(ms: number) => Promise<boolean>>());
vi.mock("@/server/db", () => ({ checkDatabase }));
vi.mock("@/server/timed", () => ({ timed: (_route: string, fn: () => Promise<unknown>) => fn() }));

const { GET } = await import("./route");

describe("GET /api/health", () => {
  it("answers 200 ok when the database answers", async () => {
    checkDatabase.mockResolvedValue(true);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(checkDatabase).toHaveBeenCalledWith(2000);
  });

  it("answers 503 unavailable, with no error text, when it does not", async () => {
    checkDatabase.mockResolvedValue(false);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
  });

  it("is never cached", async () => {
    checkDatabase.mockResolvedValue(true);
    expect((await GET()).headers.get("cache-control")).toBe("no-store");
  });
});
