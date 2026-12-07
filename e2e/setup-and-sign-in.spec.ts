import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { TOTP } from "otpauth";

const EMAIL = "owner@example.com";
const PASSWORD = "plum kettle under the stairs";

function setupCode(): string {
  const out = execFileSync("node", ["dist/r8t.mjs", "setup-code"], { env: process.env }).toString();
  return out.match(/^ {2}(\S+)$/m)![1]!;
}

/** A fresh code for the secret, waiting out the current 30-second step so no code is reused. */
async function freshCode(secret: string, previous?: string): Promise<string> {
  const totp = new TOTP({ secret, digits: 6, period: 30 });
  let code = totp.generate();
  while (code === previous) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    code = totp.generate();
  }
  return code;
}

async function signIn(page: Page, password: string) {
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("first-run setup, two-factor, sign-out and sign-in again", async ({ page }) => {
  test.setTimeout(90_000);
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
  });

  await page.goto("/");
  await expect(page).toHaveURL(/\/setup$/);

  await page.getByLabel("Setup code").fill("not-the-code");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Password again").fill(PASSWORD);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "That setup code is wrong or has expired. Make a new one.",
  );

  await page.getByLabel("Setup code").fill(setupCode());
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Password again").fill(PASSWORD);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page).toHaveURL(/\/setup\/two-factor$/);

  // Interrupted before enrolling: coming back to /setup resumes enrolment.
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/setup\/two-factor$/);

  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Continue" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!;
  const firstCode = await freshCode(secret);
  await page.getByLabel("Code from the app").fill(firstCode);
  await page.getByRole("button", { name: "Turn on two-factor" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "How was today?" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await signIn(page, "not my password at all");
  await expect(page.locator("form").getByRole("alert")).toHaveText("Email or password is wrong.");

  await signIn(page, PASSWORD);
  await expect(page).toHaveURL(/\/sign-in\/two-factor$/);
  await page.getByLabel("Code from your authenticator app").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "That code didn't match. Use the newest one in your authenticator app.",
  );
  await page.getByLabel("Code from your authenticator app").fill(await freshCode(secret, firstCode));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Setup is closed for good once the owner exists.
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/$/);

  expect(violations).toEqual([]);
});
