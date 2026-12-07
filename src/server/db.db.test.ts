import { sql } from "kysely";
import pg from "pg";
import { afterAll, describe, expect, it, vi } from "vitest";
import { checkDatabase, closeDb, getDb, getPool } from "./db";
import { log } from "./log";
import { closeDatabase } from "@/test/db";

afterAll(closeDatabase);

describe("checkDatabase", () => {
  it("answers true when the database answers", async () => {
    await expect(checkDatabase(2000)).resolves.toBe(true);
  });

  it("answers false, without throwing, when the database is unreachable", async () => {
    const broken = new pg.Pool({
      connectionString: "postgres://x@127.0.0.1:1/x",
      connectionTimeoutMillis: 500,
    });
    const started = Date.now();
    await expect(checkDatabase(2000, broken)).resolves.toBe(false);
    expect(Date.now() - started).toBeLessThan(2500);
    await broken.end();
  });
});

describe("the pool", () => {
  it("cuts off a statement that runs past 5 seconds", async () => {
    const { rows } = await sql<{ statement_timeout: string }>`show statement_timeout`.execute(getDb());
    expect(rows[0]?.statement_timeout).toBe("5s");
  });

  it("ends a transaction left idle for 10 seconds", async () => {
    const { rows } = await sql<{
      idle_in_transaction_session_timeout: string;
    }>`show idle_in_transaction_session_timeout`.execute(getDb());
    expect(rows[0]?.idle_in_transaction_session_timeout).toBe("10s");
  });

  it("logs an idle connection error instead of crashing the process", () => {
    const error = vi.spyOn(log, "error").mockImplementation(() => undefined);
    expect(() => getPool().emit("error", new Error("connection reset"))).not.toThrow();
    expect(error).toHaveBeenCalledWith({ error: "Error: connection reset" }, "database pool error");
    error.mockRestore();
  });
});

describe("closeDb", () => {
  it("is safe to call twice, and the next use opens a fresh pool", async () => {
    await closeDb();
    await closeDb();
    await expect(checkDatabase(2000)).resolves.toBe(true);
  });
});
