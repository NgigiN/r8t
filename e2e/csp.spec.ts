import { expect, test } from "@playwright/test";
import { signedInOwner } from "./owner";

// Runs against the production build: development leaves Trusted Types off.
for (const path of ["/sign-in", "/setup"]) {
  test(`${path} loads with no CSP or Trusted Types violation`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
  });
}

test("answers an unmatched URL with the app's own 404", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
  });
  const response = await page.goto("/nope");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn't exist." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});

test("answers a malformed id inside a route with the same 404", async ({ page }) => {
  await signedInOwner(page);
  const response = await page.goto("/things/not-a-uuid");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn't exist." })).toBeVisible();
});
