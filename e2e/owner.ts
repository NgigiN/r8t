import { execFileSync } from "node:child_process";
import { expect, type Cookie, type Page } from "@playwright/test";
import { TOTP } from "otpauth";
import pg from "pg";

export const OWNER = { email: "owner@example.com", password: "plum kettle under the stairs" };

/** A setup code from the server command, as the operator would run it. */
export function setupCode(): string {
  const out = execFileSync("node", ["dist/r8t.mjs", "setup-code"], { env: process.env }).toString();
  return out.match(/^ {2}(\S+)$/m)![1]!;
}

/** A fresh code for the secret, waiting out the current 30-second step so no code is reused. */
export async function freshCode(secret: string, previous?: string): Promise<string> {
  const totp = new TOTP({ secret, digits: 6, period: 30 });
  let code = totp.generate();
  while (code === previous) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    code = totp.generate();
  }
  return code;
}

/** A fresh install: no owner, no codes, no failed attempts, no entries. */
export async function resetInstall(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    DO $$
    DECLARE t text;
    BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations' LOOP
        EXECUTE format('TRUNCATE %I RESTART IDENTITY CASCADE', t);
      END LOOP;
    END $$;
  `);
  await pool.end();
}

/** No entries, reviews, setup codes or failed attempts; the owner and their sign-in stay. */
async function clearEntries(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    DO $$
    DECLARE t text;
    BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
        AND tablename NOT IN ('schema_migrations', 'user', 'session', 'account', 'verification', 'twoFactor') LOOP
        EXECUTE format('TRUNCATE %I RESTART IDENTITY CASCADE', t);
      END LOOP;
    END $$;
  `);
  await pool.end();
}

// Setting up the owner checks the password against the live leak list, so it
// runs once and later tests reuse its sign-in.
let ownerCookies: Cookie[] | null = null;

/**
 * The owner signed in with two-factor on, and no entries. Sets the owner up
 * through the pages the first time, and again whenever the saved sign-in no
 * longer works (another spec reset the install). Ends on the home page.
 */
export async function signedInOwner(page: Page): Promise<void> {
  if (ownerCookies !== null) {
    await clearEntries();
    await page.context().addCookies(ownerCookies);
    await page.goto("/");
    if (new URL(page.url()).pathname === "/") return;
  }
  await resetInstall();
  await page.goto("/setup");
  await page.getByLabel("Setup code").fill(setupCode());
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password", { exact: true }).fill(OWNER.password);
  await page.getByLabel("Password again").fill(OWNER.password);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page).toHaveURL(/\/setup\/two-factor$/);
  await page.getByLabel("Your password").fill(OWNER.password);
  await page.getByRole("button", { name: "Continue" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!;
  await page.getByLabel("Code from the app").fill(await freshCode(secret));
  await page.getByRole("button", { name: "Turn on two-factor" }).click();
  await expect(page).toHaveURL(/\/$/);
  ownerCookies = await page.context().cookies();
}

/** The id of the thing saved with `name`, or null, read straight from the database. */
export async function thingIdNamed(name: string): Promise<string | null> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM things WHERE name = $1", [name]);
  await pool.end();
  return rows[0]?.id ?? null;
}

export type SeedDay = {
  date: string;
  stars: number;
  energy?: number;
  sleepMinutes?: number;
  screenMinutes?: number;
  weightKg?: number;
  workProgress?: number;
  workSetback?: boolean;
  bestMoment?: string;
  tags?: string[];
  workouts?: { kind: string; minutes: number }[];
  goodThings?: { what: string; why?: string }[];
};

/** Writes days straight to the database, much faster than filling the form for each. */
export async function seedDays(days: SeedDay[]): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    for (const day of days) {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO days (date, stars, energy, sleep_minutes, screen_minutes, weight_kg, work_progress, work_setback, best_moment)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          day.date,
          day.stars,
          day.energy ?? null,
          day.sleepMinutes ?? null,
          day.screenMinutes ?? null,
          day.weightKg ?? null,
          day.workProgress ?? null,
          day.workSetback ?? null,
          day.bestMoment ?? null,
        ],
      );
      const id = rows[0]!.id;
      for (const name of day.tags ?? []) {
        await pool.query("INSERT INTO tags (name) VALUES ($1) ON CONFLICT (lower(name)) DO NOTHING", [name]);
        await pool.query(
          "INSERT INTO day_tags (day_id, tag_id) SELECT $1, id FROM tags WHERE lower(name) = lower($2)",
          [id, name],
        );
      }
      for (const [i, workout] of (day.workouts ?? []).entries()) {
        await pool.query("INSERT INTO workouts (day_id, position, kind, minutes) VALUES ($1, $2, $3, $4)", [
          id,
          i + 1,
          workout.kind,
          workout.minutes,
        ]);
      }
      for (const [i, good] of (day.goodThings ?? []).entries()) {
        await pool.query("INSERT INTO good_things (day_id, position, what, why) VALUES ($1, $2, $3, $4)", [
          id,
          i + 1,
          good.what,
          good.why ?? null,
        ]);
      }
    }
  } finally {
    await pool.end();
  }
}

/** Writes a thing with only its required fields straight to the database; gives its id. */
export async function seedThing(thing: {
  kind: string;
  name: string;
  date: string;
  stars: number;
}): Promise<string> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const { rows } = await pool.query<{ id: string }>(
      "INSERT INTO things (kind, name, date, stars) VALUES ($1, $2, $3, $4) RETURNING id",
      [thing.kind, thing.name, thing.date, thing.stars],
    );
    return rows[0]!.id;
  } finally {
    await pool.end();
  }
}

/** Give stars as a person does: tap the star, and tap it again for half. */
export async function giveStars(page: Page, stars: number): Promise<void> {
  const whole = Math.ceil(stars);
  await page.getByLabel(whole === 1 ? "1 star" : `${whole} stars`, { exact: true }).check();
  if (whole !== stars)
    await page.getByLabel(`${whole - 1 || ""}½ ${whole === 1 ? "star" : "stars"}`, { exact: true }).check();
}
