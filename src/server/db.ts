import "server-only";
import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import { getConfig } from "./config";
import { log } from "./log";

/** Tables, as later migrations add them. */
export interface Database {
  schema_migrations: { version: number; dirty: boolean };
}

let pool: pg.Pool | undefined;
let db: Kysely<Database> | undefined;

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: getConfig().databaseUrl,
      max: 10,
      connectionTimeoutMillis: 5000,
      statement_timeout: 5000,
      idle_in_transaction_session_timeout: 10000,
    });
    // An idle connection that drops emits here; unhandled, it would end the process.
    pool.on("error", (error) =>
      log.error({ error: `${error.name}: ${error.message}` }, "database pool error"),
    );
  }
  return pool;
}

export function getDb(): Kysely<Database> {
  db ??= new Kysely<Database>({ dialect: new PostgresDialect({ pool: getPool() }) });
  return db;
}

/** True when the database answers within the time allowed. Never throws. */
export async function checkDatabase(timeoutMs: number, target: pg.Pool = getPool()): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const query = target.query("select 1").then(
    () => true,
    () => false,
  );
  try {
    return await Promise.race([query, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
