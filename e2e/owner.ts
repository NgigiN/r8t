import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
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

/** Resets the install, then sets up the owner through the pages and enrols two-factor. Ends on the home page. */
export async function signedInOwner(page: Page): Promise<void> {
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
}

/** The id of the thing saved with `name`, or null, read straight from the database. */
export async function thingIdNamed(name: string): Promise<string | null> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM things WHERE name = $1", [name]);
  await pool.end();
  return rows[0]?.id ?? null;
}
