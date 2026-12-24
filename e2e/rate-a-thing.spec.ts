import { expect, test, type Page } from "@playwright/test";
import { formatDay } from "../src/server/days/dates";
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
  await page.locator("summary").click();
}

/** On a phone a library row opens its page; a laptop previews it beside the list. */
async function asPhone(page: Page): Promise<void> {
  await page.setViewportSize({ width: 390, height: 780 });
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
  await expect(page.getByText("Good", { exact: true })).toBeVisible();
  await page.getByLabel("Movie", { exact: true }).fill("Past Lives");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Past Lives");
  await expect(page.getByRole("heading", { name: "Edit this movie" })).toBeVisible();
  await openMore(page);
  await page.getByRole("button", { name: "New genre" }).click();
  await page.getByLabel("New genre").fill("Drama");
  await page.getByRole("button", { name: "Add genre" }).click();
  await page.getByLabel("Cinema").check();
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await openThing(page, "Past Lives");
  await expect(page.getByLabel("Movie", { exact: true })).toHaveValue("Past Lives");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByRole("button", { name: "Drama", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Cinema")).toBeChecked();
});

test("shows a saved movie to read, with only what was filled in, then opens its form", async ({ page }) => {
  await asPhone(page);
  await openForm(page, "/things/new/movie");
  await giveStars(page, 4.5);
  await page.getByLabel("Movie", { exact: true }).fill("Aftersun");
  await page.getByLabel("Why").fill("The last dance");
  await openMore(page);
  await page.getByLabel("Cinema").check();
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.getByRole("link", { name: /Aftersun/ }).click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
  await expect(page.getByText("The last dance")).toBeVisible();
  await expect(page.getByText("4½ stars,")).toBeAttached();
  await expect(page.getByText("Between good and great")).toBeVisible();
  await expect(page.locator("dl")).toHaveText("Seen atCinema");
  await expect(page.getByRole("link", { name: "Add a line on why" })).toHaveCount(0);
  await expect(page.locator("form")).toHaveCount(0);

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(/\/things\/[0-9a-f-]{36}\/edit$/);
  await expect(page.getByLabel("Movie", { exact: true })).toHaveValue("Aftersun");
});

test("shows a thing on its day, beside the day's best other thing", async ({ page }) => {
  const date = dateFromToday(-3);
  await seedDays([{ date, stars: 7, bestMoment: "Long walk before the rain" }]);
  await seedThing({ kind: "food", name: "Corner Cafe", date, stars: 4 });
  await seedThing({ kind: "food", name: "Mango Yard", date, stars: 9 });
  const id = await seedThing({ kind: "movie", name: "Paper Lanterns", date, stars: 8 });

  await page.goto(`/things/${id}`);
  await expect(page.getByText("The same day as Mango Yard, which got 4½.")).toBeVisible();
  await expect(page.getByText("Corner Cafe")).toHaveCount(0);
  await page.getByRole("link", { name: /Long walk before the rain/ }).click();
  await expect(page).toHaveURL(new RegExp(`/days/${date}$`));
});

test("asks for the why when there is none, and starts there", async ({ page }) => {
  const id = await seedThing({ kind: "hotel", name: "Lakeside Inn", date: dateFromToday(-3), stars: 6 });
  await page.goto(`/things/${id}`);
  await expect(page.getByRole("link", { name: /Not rated yet/ })).toBeVisible();
  await expect(page.getByText("The same day as")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Add a line on why" }).click();
  await expect(page.getByLabel("Why")).toBeFocused();
  await page.getByLabel("Why").fill("Quiet at night");
  await page.getByRole("button", { name: "Save this hotel stay" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.goto(`/things/${id}`);
  await expect(page.getByText("Quiet at night")).toBeVisible();
  await expect(page.getByRole("link", { name: "Add a line on why" })).toHaveCount(0);
});

test("rates a meal with scores and a cost", async ({ page }) => {
  await openForm(page, "/things/new/food");
  await expect(page.getByRole("heading", { name: "Rate a meal" })).toBeVisible();
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Place", { exact: true }).fill("Mama Rocks");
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
  await page.getByLabel("Movie", { exact: true }).fill("Past Lives");
  await openMore(page);
  await page.getByLabel("Cost").fill("abc");
  await page.getByRole("button", { name: "Save this movie" }).click();

  await expect(page.getByText("Enter the cost as a number, like 1250 or 1,250.50.")).toBeVisible();
  await expect(page).toHaveURL(/\/things\/new\/movie$/);
  await expect(page.getByLabel("Movie", { exact: true })).toHaveValue("Past Lives");
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Cost")).toHaveValue("abc");
});

test("picks a date years back from the calendar, and saves it", async ({ page }) => {
  await openForm(page, "/things/new/movie?date=2024-03-31");
  await giveStars(page, 4);
  await page.getByLabel("Movie", { exact: true }).fill("Past Lives");
  await page.getByRole("button", { name: "Date Sunday 31 March 2024" }).click();
  await page.getByRole("button", { name: "Earlier month" }).click();
  await expect(page.getByRole("grid", { name: "February 2024" })).toBeVisible();
  await page.getByRole("button", { name: "February 2024, choose another month" }).click();
  await page.getByRole("button", { name: "Earlier year" }).click();
  await page.getByRole("button", { name: "July 2023" }).click();
  await page.getByRole("button", { name: "Friday 14 July 2023" }).click();

  const field = page.getByRole("button", { name: "Date Friday 14 July 2023" });
  await expect(field).toBeFocused();
  await expect(page.getByRole("grid")).toHaveCount(0);
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);
  await openThing(page, "Past Lives");
  await expect(field).toBeVisible();
});

test("picks a date by keyboard, and Escape leaves it as it was", async ({ page }) => {
  await openForm(page, "/things/new/movie?date=2024-03-31");
  const field = page.getByRole("button", { name: /^Date / });
  await field.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Sunday 31 March 2024", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("PageUp");
  await expect(page.getByRole("button", { name: "Saturday 24 February 2024", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(field).toBeFocused();
  await expect(field).toHaveText("Sunday 31 March 2024");

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(field).toHaveText("Saturday 30 March 2024");
  await expect(page).toHaveURL(/\/things\/new\/movie/);
});

test("offers no future day", async ({ page }) => {
  await openForm(page, "/things/new/movie");
  await page.getByRole("button", { name: /^Date / }).click();
  const today = page.getByRole("button", {
    name: formatDay(dateFromToday(0), dateFromToday(0)),
    exact: true,
  });
  await expect(today).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(today).toBeFocused();
  await expect(page.getByRole("button", { name: "Later month" })).toBeDisabled();
  const days = page.getByRole("grid").getByRole("button");
  const after = (await days.count()) - Number(dateFromToday(0).slice(8));
  await expect(page.getByRole("grid").locator("button:disabled")).toHaveCount(after);
});

test("names each kind's form and what its fold holds", async ({ page }) => {
  const forms = [
    ["movie", "Rate a movie", "Movie", "Where, who with, cost, tags"],
    ["food", "Rate a meal", "Place", "What you ate, who with, cost, tags"],
    ["hotel", "Rate a hotel stay", "Hotel", "Where, nights, scores, cost, tags"],
    ["experience", "Rate an experience", "What it was", "Where, who with, cost, tags"],
  ] as const;
  for (const [kind, heading, name, more] of forms) {
    await openForm(page, `/things/new/${kind}`);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    await expect(page.locator("summary")).toHaveText(more);
    await expect(page.locator("details")).not.toHaveAttribute("open");
  }
});

test("keeps the fold open while its only answer is cleared", async ({ page }) => {
  await asPhone(page);
  await openForm(page, "/things/new/food");
  await giveStars(page, 3.5);
  await expect(page.getByText("Between okay and good")).toBeVisible();
  await page.getByLabel("Place", { exact: true }).fill("Mama Rocks");
  await openMore(page);
  await page.getByLabel("Who with").fill("Amina");
  await page.getByRole("button", { name: "Save this meal" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.getByRole("link", { name: /Mama Rocks/ }).click();
  await expect(page.getByText("With", { exact: true })).toBeVisible();
  await expect(page.getByText("Amina")).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Who with")).toHaveValue("Amina");
  await page.getByLabel("Who with").fill("");
  await expect(page.getByLabel("Who with")).toBeVisible();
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
  await page.getByLabel("Movie", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  const id = await thingIdNamed(title);
  for (const path of [`/things/${id}`, `/things/${id}/edit`]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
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
  await asPhone(page);
  const past = dateFromToday(-10);
  await page.goto(`/days/${past}`);
  await page.getByRole("link", { name: "Add a movie" }).click();
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await expect(page.locator("input[name=date]")).toHaveValue(past);
  await page.getByLabel("3 stars", { exact: true }).check();
  await page.getByLabel("Movie", { exact: true }).fill("Aftersun");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  const listed = page.getByRole("link", { name: /Aftersun/ });
  await expect(listed).toContainText("Okay");
  await listed.click();
  await expect(page.getByRole("heading", { name: "Aftersun" })).toBeVisible();
});

test("lists a thing in the library under its date", async ({ page }) => {
  await asPhone(page);
  await openForm(page, `/things/new/movie?date=${dateFromToday(-4)}`);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Movie", { exact: true }).fill("Aftersun");
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "1 thing you rated" })).toBeVisible();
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
  await page.getByLabel("Movie", { exact: true }).fill("w".repeat(60));
  await page.getByRole("button", { name: "Save this movie" }).click();
  await expect(page).toHaveURL(LIBRARY);

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Meal", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("filters the library by kind, and Back returns to the filter", async ({ page }) => {
  await asPhone(page);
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
  await expect(page.getByRole("heading", { name: "No hotels yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Rate a hotel stay" })).toBeVisible();
});

test("a thing saved far back shows on the library page it lands on", async ({ page }) => {
  await seedDays(Array.from({ length: 31 }, (_, i) => ({ date: dateFromToday(-i), stars: 7 })));
  await openForm(page, `/things/new/movie?date=${dateFromToday(-60)}`);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Movie", { exact: true }).fill("Aftersun");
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
  await page.getByLabel("Place", { exact: true }).focus();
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
