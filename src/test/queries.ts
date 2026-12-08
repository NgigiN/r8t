import pg from "pg";
import { vi } from "vitest";

/** How many queries `work` sends to Postgres. Counts at the driver, so production code needs no hook. */
export async function countQueries(work: () => Promise<unknown>): Promise<number> {
  const spy = vi.spyOn(pg.Client.prototype, "query");
  try {
    await work();
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}
