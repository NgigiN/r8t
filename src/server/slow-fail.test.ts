import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { atLeast } from "./slow-fail";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("atLeast", () => {
  it("holds an instant failure until the minimum time has passed", async () => {
    let settled = false;
    const work = atLeast(500, async () => Promise.reject(new Error("wrong"))).catch((error: Error) => {
      settled = true;
      return error.message;
    });
    await vi.advanceTimersByTimeAsync(499);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(work).resolves.toBe("wrong");
  });

  it("returns a success at once", async () => {
    await expect(atLeast(500, async () => "ok")).resolves.toBe("ok");
  });
});
