import { expect, test } from "@playwright/test";

// Runs against the production build: development leaves Trusted Types off.
for (const path of ["/sign-in", "/setup"]) {
  test.fixme(`${path} loads with no CSP or Trusted Types violation`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
  });
}
