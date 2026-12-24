import { expect, test, type Page } from "@playwright/test";
import { giveStars, seedDays, seedThing, signedInOwner, thingIdNamed } from "./owner";

/** A date in the app's time zone (TZ in .env.test), days from today. */
function dateFromToday(days: number): string {
  const now = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.TZ }).format(now);
}

/** Where a save or a delete lands. */
const LIBRARY = /\/library(\?saved=[0-9a-f-]{36})?$/;

/** Opens the fold that holds everything but the essentials. */
async function openMore(page: Page): Promise<void> {
  await page.getByText(/^More about this/).click();
}

/** Opens a page with a thing form and waits until it answers clicks. */
async function openForm(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
}

async function openThing(page: Page, name: string): Promise<void> {
  const id = await thingIdNamed(name);
  expect(id).not.toBeNull();
  await openForm(page, `/things/${id}/edit`);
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

test("rates a movie with a name and stars, then edits it", async ({ page }) => {
  await openForm(page, "/things/new/movie");
  await expect(page.getByRole("heading", { name: "Rate a movie" })).toBeVisible();
  await page.getByLabel("4 stars", { exact: true }).check();
  await expect(page.getByText("4 stars", { exact: true })).toBeVisible();
  await page.getByLabel("Title").fill("Past Lives");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Past Lives");
  await expect(page.getByRole("heading", { name: "Past Lives" })).toBeVisible();
  await openMore(page);
  await page.getByRole("button", { name: "New genre" }).click();
  await page.getByLabel("New genre").fill("Drama");
  await page.getByRole("button", { name: "Add genre" }).click();
  await page.getByLabel("Cinema").check();
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Past Lives");
  await expect(page.getByLabel("Title")).toHaveValue("Past Lives");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByRole("button", { name: "Drama", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Cinema")).toBeChecked();
});

test("shows a saved movie to read, with only what was filled in, then opens its form", async ({ page }) => {
  await openForm(page, "/things/new/movie");
  await giveStars(page, 4.5);
  await page.getByLabel("Title").fill("Aftersun");
  await page.getByLabel("Why").fill("The last dance");
  await openMore(page);
  await page.getByLabel("Cinema").check();
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.getByRole("link", { name: /Aftersun/ }).click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
  await expect(page.getByText("The last dance")).toBeVisible();
  await expect(page.getByText("Cinema", { exact: true })).toBeVisible();
  await expect(page.getByText("Watched with")).toHaveCount(0);
  await expect(page.locator("form")).toHaveCount(0);

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(/\/things\/[0-9a-f-]{36}\/edit$/);
  await expect(page.getByLabel("Title")).toHaveValue("Aftersun");
});

test("rates a meal with scores and a cost", async ({ page }) => {
  await openForm(page, "/things/new/food");
  await expect(page.getByRole("heading", { name: "Rate a meal" })).toBeVisible();
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Restaurant").fill("Mama Rocks");
  await openMore(page);
  await page.getByRole("group", { name: "Food", exact: true }).getByLabel("4 of 5").check();
  await page.getByLabel("Cost").fill("1,250");
  await expect(page.getByLabel("Currency")).toHaveValue("KES");
  await page.getByRole("button", { name: "Save this meal" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Mama Rocks");
  await expect(page.getByRole("group", { name: "Food", exact: true }).getByLabel("4 of 5")).toBeChecked();
  await expect(page.getByLabel("Cost")).toHaveValue("1250.00");
  await expect(page.getByLabel("Currency")).toHaveValue("KES");
});

test("a refused save keeps what was typed", async ({ page }) => {
  await openForm(page, "/things/new/movie");
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Title").fill("Past Lives");
  await openMore(page);
  await page.getByLabel("Cost").fill("abc");
  await page.getByRole("button", { name: "Save this movie" }).click();

  await expect(page.getByText("Enter the cost as a number, like 1250 or 1,250.50.")).toBeVisible();
  await expect(page).toHaveURL(/\/things\/new\/movie$/);
  await expect(page.getByLabel("Title")).toHaveValue("Past Lives");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Cost")).toHaveValue("abc");
});

test("refuses a future date", async ({ page }) => {
  await openForm(page, "/things/new/movie");
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Title").fill("Past Lives");
  await page.getByLabel("Date").fill(dateFromToday(2));
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page.getByText("Things in the future can't be rated yet.")).toBeVisible();
});

test("answers a malformed id, a missing thing and an unknown kind with 404", async ({ page }) => {
  for (const path of [
    "/things/not-a-uuid",
    "/things/not-a-uuid/edit",
    "/things/00000000-0000-4000-8000-000000000000/edit",
    "/things/00000000-0000-4000-8000-000000000000",
    "/things/new/book",
  ]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
  }
});

test("wraps a long title on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const title = "w".repeat(60);
  await openForm(page, "/things/new/movie");
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, title);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("deletes a thing", async ({ page }) => {
  await openForm(page, "/things/new/experience");
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("What it was").fill("Hell's Gate hike");
  await page.getByRole("button", { name: "Save this experience" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Hell's Gate hike");
  await page.getByRole("button", { name: "Delete this experience" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL(LIBRARY);
  expect(await thingIdNamed("Hell's Gate hike")).toBeNull();
});

test("adds a movie from a past day, and finds it there", async ({ page }) => {
  const past = dateFromToday(-10);
  await page.goto(`/days/${past}`);
  await page.getByRole("link", { name: "Add a movie" }).click();
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await expect(page.getByLabel("Date")).toHaveValue(past);
  await page.getByLabel("3 stars", { exact: true }).check();
  await page.getByLabel("Title").fill("Aftersun");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  const listed = page.getByRole("link", { name: /Aftersun/ });
  await expect(listed).toContainText("Movie");
  await listed.click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
});

test("lists a thing in the library under its date", async ({ page }) => {
  await openForm(page, `/things/new/movie?date=${dateFromToday(-4)}`);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Title").fill("Aftersun");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();
  const entry = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /Aftersun/ }) });
  await expect(entry).toHaveCount(1);
  await entry.getByRole("link", { name: /Aftersun/ }).click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
});

test("offers the kinds on home once something is rated", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "How was today?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Movie", exact: true })).toHaveCount(0);

  await seedDays([{ date: dateFromToday(-1), stars: 7 }]);
  await page.goto("/");
  await page.getByRole("link", { name: "Movie", exact: true }).click();
  await expect(page).toHaveURL(/\/things\/new\/movie$/);
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await giveStars(page, 4.5);
  await page.getByLabel("Title").fill("w".repeat(60));
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Meal", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("filters the library by kind, and Back returns to the filter", async ({ page }) => {
  await seedThing({ kind: "movie", name: "Aftersun", date: dateFromToday(-1), stars: 9 });
  await seedThing({ kind: "food", name: "Mama Rocks", date: dateFromToday(-2), stars: 8 });
  await page.goto("/library");
  await expect(page.getByRole("link", { name: /Mama Rocks/ })).toBeVisible();

  await page.getByRole("link", { name: "Movies", exact: true }).click();
  await expect(page).toHaveURL(/\/library\?show=movie$/);
  await expect(page.getByRole("link", { name: /Mama Rocks/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Aftersun/ }).click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/library\?show=movie$/);

  await page.getByRole("link", { name: "Hotels", exact: true }).click();
  await expect(page.getByText("No hotels rated yet.")).toBeVisible();
});

test("a thing saved far back shows on the library page it lands on", async ({ page }) => {
  await seedDays(Array.from({ length: 31 }, (_, i) => ({ date: dateFromToday(-i), stars: 7 })));
  await openForm(page, `/things/new/movie?date=${dateFromToday(-60)}`);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Title").fill("Aftersun");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);
  await expect(page.getByRole("link", { name: /Aftersun/ })).toBeVisible();
});

test("never lets the thing page be cached", async ({ page }) => {
  const response = await page.goto("/things/new/movie");
  expect(response?.headers()["cache-control"]).toContain("no-store");
});

test("a field reached by keyboard is not behind a phone's tab bar", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openForm(page, "/things/new/food");
  await openMore(page);
  await page.getByLabel("Restaurant").focus();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const hidden = await page.evaluate(() => {
      const bar = document.querySelector("nav[aria-label=Main]")!.getBoundingClientRect();
      const field = document.activeElement!.getBoundingClientRect();
      return field.top >= bar.top && field.top < bar.bottom;
    });
    expect(hidden, `field ${i + 1}`).toBe(false);
  }
});
