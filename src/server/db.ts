import "server-only";
import { type ColumnType, type Generated, Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import type { ThingDetails } from "@/kinds/types";
import { getConfig } from "./config";
import { log } from "./log";

/** Better Auth's tables (migrations/000001_auth.up.sql), as r8t reads and writes them. */
export interface UserTable {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
  twoFactorEnabled: boolean | null;
}

export interface SessionTable {
  id: string;
  expiresAt: Date;
  token: string;
  createdAt: Generated<Date>;
  updatedAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  userId: string;
}

export interface AccountTable {
  id: string;
  accountId: string;
  providerId: string;
  userId: string;
  password: string | null;
  createdAt: Generated<Date>;
  updatedAt: Date;
}

export interface TwoFactorTable {
  id: string;
  secret: string;
  backupCodes: string;
  userId: string;
  verified: boolean | null;
}

export interface SetupCodeTable {
  id: Generated<string>;
  code_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

export interface RateLimitTable {
  key: string;
  failures: number;
  window_start: Date;
}

/** One entry per calendar date (migrations/000004_days.up.sql). */
export interface DayTable {
  id: Generated<string>;
  date: string;
  stars: number;
  energy: number | null;
  sleep_minutes: number | null;
  screen_minutes: number | null;
  // pg reads numeric as a string, so it is converted where it is read.
  weight_kg: ColumnType<string | null, number | null | undefined, number | null>;
  work_progress: number | null;
  work_setback: boolean | null;
  work_blocker: string | null;
  best_moment: string | null;
  did: string | null;
  better: string | null;
  version: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface GoodThingTable {
  id: Generated<string>;
  day_id: string;
  position: number;
  what: string;
  why: string | null;
}

export interface WorkoutTable {
  id: Generated<string>;
  day_id: string;
  position: number;
  kind: string;
  minutes: number;
}

export interface TagTable {
  id: Generated<string>;
  name: string;
}

export interface DayTagTable {
  day_id: string;
  tag_id: string;
}

/** A rated movie, meal, hotel stay or experience (migrations/000006_things.up.sql). */
export interface ThingTable {
  id: Generated<string>;
  kind: string;
  name: string;
  date: string;
  stars: number;
  why: string | null;
  again: boolean | null;
  cost_minor: number | null;
  currency: string | null;
  details: ColumnType<ThingDetails, ThingDetails | undefined, ThingDetails>;
  version: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface ThingTagTable {
  thing_id: string;
  tag_id: string;
}

/** The owner's notes on a week, month or year (migrations/000007_reviews.up.sql). */
export interface ReviewTable {
  id: Generated<string>;
  period: "week" | "month" | "year";
  starts_on: string;
  notes: string | null;
  version: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

/** The phone's one token (migrations/000008_phone.up.sql). */
export interface PhoneTokenTable {
  only_one: Generated<boolean>;
  hash: Buffer;
  made_at: Generated<Date>;
  last_used: Date | null;
}

/** What the phone suggested for a day, until the owner takes it over. */
export interface DaySuggestionTable {
  date: string;
  sleep_minutes: number | null;
  screen_minutes: number | null;
  received_at: Generated<Date>;
}

/** Tables, as the migrations add them. */
export interface Database {
  days: DayTable;
  good_things: GoodThingTable;
  workouts: WorkoutTable;
  tags: TagTable;
  day_tags: DayTagTable;
  things: ThingTable;
  thing_tags: ThingTagTable;
  reviews: ReviewTable;
  phone_token: PhoneTokenTable;
  day_suggestions: DaySuggestionTable;
  rate_limits: RateLimitTable;
  setup_codes: SetupCodeTable;
  schema_migrations: { version: number; dirty: boolean };
  user: UserTable;
  session: SessionTable;
  account: AccountTable;
  twoFactor: TwoFactorTable;
}

// A date column is a calendar date, not an instant: read it as the
// YYYY-MM-DD string it is, so the host's time zone can never shift it.
const DATE_OID = 1082;
const typeParser = ((oid: number, format?: "text" | "binary") =>
  oid === DATE_OID
    ? (value: string) => value
    : pg.types.getTypeParser(oid, format)) as typeof pg.types.getTypeParser;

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
      types: { getTypeParser: typeParser },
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

/** Ends the pool if one was opened, so a command can exit. */
export async function closeDb(): Promise<void> {
  if (db) await db.destroy();
  else if (pool) await pool.end();
  db = undefined;
  pool = undefined;
}
