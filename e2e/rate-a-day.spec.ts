import { expect, test, type Page } from "@playwright/test";
import { giveStars, signedInOwner } from "./owner";

/** A date in the app's time zone (TZ in .env.test), days from today. */
function dateFromToday(days: number): string {
  const now = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.TZ }).format(now);
}

const today = dateFromToday(0);

/** Opens a day and waits until its form answers clicks. */
async function openDay(page: Page, date: string): Promise<void> {
  await page.goto(`/days/${date}`);
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
}

let violations: string[] = [];

test.beforeEach(async ({ page }) => {
  violations = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
  });
  await signedInOwner(page);
});

test.afterEach(() => {
  expect(violations).toEqual([]);
});

test("rates today with stars alone, then adds more", async ({ page }) => {
  await openDay(page, today);
  await page.getByLabel("4 stars", { exact: true }).check();
  await expect(page.getByText("A good day")).toBeVisible();
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Last 30 days: 4.0 stars on average, 1 day logged")).toBeVisible();
  await expect(page.getByText(/^Today: 4 stars/)).toBeVisible();

  await openDay(page, today);
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await giveStars(page, 3.5);
  await page.getByRole("group", { name: "Energy" }).getByLabel("4 of 5").check();
  await page.getByLabel("Sleep hours").fill("7");
  await page.getByLabel("Sleep minutes").fill("30");
  await page.getByLabel("Screen time hours").fill("3");
  await page.getByLabel("Screen time minutes").fill("15");
  await page.getByRole("button", { name: "Add a workout" }).click();
  await page.getByLabel("Workout 1 kind").fill("Run");
  await page.getByLabel("Workout 1 minutes").fill("40");
  await page.getByLabel("New tag").fill("family");
  await page.getByRole("button", { name: "Add tag" }).click();
  await page.getByLabel("Something to remember").fill("Tea on the balcony");
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, today);
  await expect(page.getByLabel("3½ stars", { exact: true })).toBeChecked();
  await expect(page.getByRole("group", { name: "Energy" }).getByLabel("4 of 5")).toBeChecked();
  await expect(page.getByLabel("Sleep hours")).toHaveValue("7");
  await expect(page.getByLabel("Sleep minutes")).toHaveValue("30");
  await expect(page.getByLabel("Screen time hours")).toHaveValue("3");
  await expect(page.getByLabel("Screen time minutes")).toHaveValue("15");
  await expect(page.getByLabel("Workout 1 kind")).toHaveValue("Run");
  await expect(page.getByLabel("Workout 1 minutes")).toHaveValue("40");
  await expect(page.getByRole("button", { name: "family", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Something to remember")).toHaveValue("Tea on the balcony");
});

test("rates today on home, or carries the stars to the full form", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Save today" })).toHaveCount(0);
  await giveStars(page, 3.5);
  await page.getByRole("link", { name: "Add more first" }).click();
  await expect(page).toHaveURL(new RegExp(`/days/${today}\\?stars=7$`));
  await expect(page.getByLabel("3½ stars", { exact: true })).toBeChecked();

  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page.getByText(/^Today: 4 stars/)).toBeVisible();
});

test("a refused save keeps what was typed", async ({ page }) => {
  await openDay(page, today);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Something to remember").fill("A long talk with my sister");
  await page.getByLabel("Weight").fill("500");
  await page.getByRole("button", { name: "Save today" }).click();

  await expect(page.getByText("Weight is between 20 and 400 kg, with one decimal at most.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/days/${today}$`));
  await expect(page.getByLabel("Something to remember")).toHaveValue("A long talk with my sister");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Weight")).toHaveValue("500");
});

test("refuses a save from a page opened before another device saved", async ({ page, context }) => {
  const date = dateFromToday(-6);
  await openDay(page, date);

  const phone = await context.newPage();
  await openDay(phone, date);
  await phone.getByLabel("4 stars", { exact: true }).check();
  await phone.getByLabel("Something to remember").fill("Lunch outside");
  await phone.getByRole("button", { name: "Save this day" }).click();
  await expect(phone).toHaveURL(/\/$/);
  await phone.close();

  await page.getByLabel("2 stars", { exact: true }).check();
  await page.getByLabel("Something to remember").fill("Typed on the laptop");
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(
    page.getByText("This day changed since you opened it. Reload to see the latest."),
  ).toBeVisible();
  await expect(page.getByLabel("Something to remember")).toHaveValue("Typed on the laptop");

  await openDay(page, date);
  await expect(page.getByLabel("Something to remember")).toHaveValue("Lunch outside");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
});

test("saves again after going back to a day just saved", async ({ page }) => {
  const date = dateFromToday(-7);
  await openDay(page, date);
  await page.getByLabel("3 stars", { exact: true }).check();
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goBack();
  // Home has a form of its own, so wait for the day before giving stars.
  await expect(page).toHaveURL(new RegExp(`/days/${date}$`));
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await page.getByLabel("5 stars", { exact: true }).check();
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, date);
  await expect(page.getByLabel("5 stars", { exact: true })).toBeChecked();
});

test("refuses a future date, and does not find a date that doesn't exist", async ({ page }) => {
  await page.goto(`/days/${dateFromToday(2)}`);
  await expect(page.getByText("Days in the future can't be rated yet.")).toBeVisible();
  const missing = await page.goto("/days/2026-02-30");
  expect(missing?.status()).toBe(404);
});

test("never lets the day page be cached", async ({ page }) => {
  const response = await page.goto(`/days/${today}`);
  expect(response?.headers()["cache-control"]).toContain("no-store");
});

test("wraps long words on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDay(page, today);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("New tag").fill("t".repeat(40));
  await page.getByRole("button", { name: "Add tag" }).click();
  await page.getByLabel("Something to remember").fill("w".repeat(60));
  await page.getByRole("button", { name: "Add a workout" }).click();
  await page.getByLabel("Workout 1 kind").fill("Run");
  await page.getByLabel("Workout 1 minutes").fill("40");
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, today);
  await expect(page.getByLabel("Workout 1 kind")).toHaveValue("Run");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("adds a past day, finds it in the library, then deletes it", async ({ page }) => {
  const past = dateFromToday(-10);
  await openDay(page, past);
  await expect(page.getByText("How was this day?")).toBeVisible();
  await page.getByLabel("1 star", { exact: true }).check();
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/library");
  await page.locator(`a[href="/days/${past}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/days/${past}$`));
  await page.getByRole("button", { name: "Delete this day" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.locator(`a[href="/days/${past}"]`)).toHaveCount(0);
  await expect(page.getByText("Nothing rated yet.")).toBeVisible();
});

test("keeps the library inside a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDay(page, dateFromToday(-3));
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Something to remember").fill("w".repeat(60));
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/library");
  await expect(page.locator(`a[href="/days/${dateFromToday(-3)}"]`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
