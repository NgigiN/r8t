import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { giveStars, seedDays, signedInOwner } from "./owner";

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

/** Unfolds the details asked for less often. */
async function openMore(page: Page): Promise<void> {
  await page.locator("summary", { hasText: "More about this day" }).click();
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
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await expect(page.getByText(/^Saved at \d\d:\d\d$/)).toBeVisible();

  await openDay(page, today);
  await expect(page.getByLabel("4 stars", { exact: true })).toBeChecked();
  await giveStars(page, 3.5);
  await page.getByRole("group", { name: "Energy" }).getByLabel("Lively").check();
  await page.getByLabel("Sleep hours").fill("7");
  await page.getByLabel("Sleep minutes").fill("30");
  await openMore(page);
  await page.getByLabel("Screen time hours").fill("3");
  await page.getByLabel("Screen time minutes").fill("15");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByLabel("Run minutes").fill("40");
  await page.getByRole("button", { name: "New tag" }).click();
  await page.getByLabel("New tag").fill("family");
  await page.getByRole("button", { name: "Add tag" }).click();
  await page.getByLabel("Something to remember").fill("Tea on the balcony");
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, today);
  await expect(page.getByLabel("3½ stars", { exact: true })).toBeChecked();
  await expect(page.getByRole("group", { name: "Energy" }).getByLabel("Lively")).toBeChecked();
  await expect(page.getByLabel("Sleep hours")).toHaveValue("7");
  await expect(page.getByLabel("Sleep minutes")).toHaveValue("30");
  await expect(page.getByLabel("Screen time hours")).toHaveValue("3");
  await expect(page.getByLabel("Screen time minutes")).toHaveValue("15");
  await expect(page.getByLabel("Run minutes")).toHaveValue("40");
  await expect(page.getByRole("button", { name: "family", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Something to remember")).toHaveValue("Tea on the balcony");
});

/** Opens home and waits until its stars answer clicks. */
async function openHome(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
}

test("teaches the scale on the first ever visit, then keeps a note on the day", async ({ page }) => {
  await openHome(page);
  await expect(page.getByText("Tomorrow, today moves up here.")).toBeVisible();
  await expect(page.getByText("Only you can see this. It stays on your server.")).toBeVisible();
  await expect(page.getByText("okay", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save today" })).toHaveCount(0);

  await giveStars(page, 3.5);
  await expect(page.getByText("Between okay and good")).toBeVisible();
  await expect(page.getByText("A darker tile is a harder day.")).toBeVisible();
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page.getByText(/^Saved at/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Movie", exact: true })).toBeVisible();

  await page.getByLabel("Something to remember").fill("Tea on the balcony");
  await expect(page.getByRole("status")).toHaveText("Saving");
  await expect(page.getByText(/^Saved at/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Something to remember")).toHaveValue("Tea on the balcony");
  await expect(page.getByLabel("3½ stars", { exact: true })).toBeChecked();
});

test("changing today on home keeps the rest of the day", async ({ page }) => {
  await seedDays([{ date: today, stars: 8, energy: 4, sleepMinutes: 450, tags: ["family"] }]);
  await openHome(page);
  await giveStars(page, 2);
  await page.getByLabel("Something to remember").fill("Rain all day");
  // Straight from typing to the day's own form: it must open on what was typed.
  await page.getByRole("link", { name: "More about this day" }).click();
  await expect(page).toHaveURL(new RegExp(`/days/${today}$`));
  await expect(page.locator("form[data-ready='true']").first()).toBeVisible();
  await expect(page.getByLabel("Something to remember")).toHaveValue("Rain all day");
  await expect(page.getByLabel("2 stars", { exact: true })).toBeChecked();
  await expect(page.getByRole("group", { name: "Energy" }).getByLabel("Lively")).toBeChecked();
  await expect(page.getByLabel("Sleep hours")).toHaveValue("7");
  await expect(page.getByRole("button", { name: "family", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a note typed just before leaving Today is kept", async ({ page }) => {
  await seedDays([{ date: today, stars: 8 }]);
  await openHome(page);
  await page.getByLabel("Something to remember").fill("Caught the last bus");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(async () => {
    await openHome(page);
    await expect(page.getByLabel("Something to remember")).toHaveValue("Caught the last bus", {
      timeout: 500,
    });
  }).toPass({ timeout: 5000 });
});

test("a note typed just before closing the page is kept", async ({ page, context }) => {
  await seedDays([{ date: today, stars: 8 }]);
  const closing = await context.newPage();
  await openHome(closing);
  await closing.getByLabel("Something to remember").fill("Keys are with Amina");
  await closing.close({ runBeforeUnload: true });
  await expect(async () => {
    await openHome(page);
    await expect(page.getByLabel("Something to remember")).toHaveValue("Keys are with Amina", {
      timeout: 500,
    });
  }).toPass({ timeout: 5000 });
});

test("typing on while a slow save runs loses nothing", async ({ page }) => {
  await seedDays([{ date: today, stars: 8 }]);
  await openHome(page);
  await page.route("**/", async (route) => {
    if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  const note = page.getByLabel("Something to remember");
  await note.fill("One");
  await note.blur();
  await note.fill("One and two");
  await giveStars(page, 5);
  await expect(page.getByText(/^Saved at/)).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
  await page.reload();
  await expect(note).toHaveValue("One and two");
  await expect(page.getByLabel("5 stars", { exact: true })).toBeChecked();
});

test("Today opened before another device saved refuses to overwrite it", async ({ page, context }) => {
  await seedDays([{ date: today, stars: 8 }]);
  await openHome(page);
  const phone = await context.newPage();
  await openHome(phone);
  await phone.getByLabel("Something to remember").fill("From the phone");
  await phone.getByLabel("Something to remember").blur();
  await expect(phone.getByText(/^Saved at/)).toBeVisible();
  await phone.close();

  await page.getByLabel("Something to remember").fill("From the laptop");
  await expect(
    page.getByText("This day changed since you opened it. Reload to see the latest."),
  ).toBeVisible();
  await expect(page.getByText("Not saved")).toBeVisible();
  // Typing on can't save either, so the message must not blink away.
  await page.getByLabel("Something to remember").pressSequentially("!");
  await expect(page.getByLabel("Something to remember")).toHaveValue("From the laptop!");
  await expect(page.getByText("Not saved")).toBeVisible({ timeout: 100 });
  await openHome(page);
  await expect(page.getByLabel("Something to remember")).toHaveValue("From the phone");
});

test("shows an unrated yesterday as a whole box above today", async ({ page }) => {
  await seedDays([{ date: dateFromToday(-2), stars: 6 }]);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await openHome(page);
    const yesterday = (await page.getByRole("link", { name: /^Yesterday Not rated yet/ }).boundingBox())!;
    const now = (await page.locator(".top-tile").boundingBox())!;
    expect(yesterday.y + yesterday.height, `${width} px`).toBeLessThan(now.y - 6);
    expect([yesterday.x, yesterday.width], `${width} px`).toEqual([now.x, now.width]);
  }
});

test("puts yesterday above today, then a day to look back at", async ({ page }) => {
  await seedDays([{ date: dateFromToday(-2), stars: 6 }]);
  await openHome(page);
  await page.getByRole("link", { name: /^Yesterday Not rated yet/ }).click();
  await expect(page).toHaveURL(new RegExp(`/days/${dateFromToday(-1)}$`));

  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  await seedDays([
    { date: dateFromToday(-1), stars: 7, bestMoment: "Long walk before the rain" },
    ...(today.endsWith("-02-29") ? [] : [{ date: yearAgo, stars: 6, bestMoment: "Ate a mango" }]),
  ]);
  await openHome(page);
  await expect(page.getByRole("link", { name: /^Yesterday Long walk before the rain/ })).toBeVisible();
  await giveStars(page, 4);
  await page.getByRole("button", { name: "Save today" }).click();
  if (!today.endsWith("-02-29")) {
    await page.getByRole("link", { name: /^A year ago today Ate a mango/ }).click();
    await expect(page).toHaveURL(new RegExp(`/days/${yearAgo}$`));
  }
});

test("shows the month beside today on a laptop, and today lands in it", async ({ page }) => {
  await openHome(page);
  const month = page.getByRole("region", { name: /so far$/ });
  await expect(month.getByRole("link", { name: /, not rated$/ }).last()).toHaveAttribute(
    "href",
    `/days/${today}`,
  );
  await giveStars(page, 4.5);
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(month.locator(`a[href="/days/${today}"]`)).toHaveAccessibleName(/, 4½ stars$/);

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(month).toBeHidden();
  await page.getByLabel("Something to remember").fill("w".repeat(60));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("a refused save keeps what was typed", async ({ page }) => {
  await openDay(page, today);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Something to remember").fill("A long talk with my sister");
  await openMore(page);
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
  // Home has a form of its own, and the address changes before the page does.
  await expect(page.getByRole("button", { name: "Save this day" })).toBeVisible();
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
  await page.getByRole("button", { name: "New tag" }).click();
  await page.getByLabel("New tag").fill("t".repeat(40));
  await page.getByRole("button", { name: "Add tag" }).click();
  await page.getByLabel("Something to remember").fill("w".repeat(60));
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByLabel("Run minutes").fill("40");
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, today);
  await expect(page.getByLabel("Run minutes")).toHaveValue("40");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("takes a workout by a tap or by name, and offers it next time", async ({ page }) => {
  await openDay(page, today);
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByRole("button", { name: "Walk", exact: true }).click();
  await expect(page.getByLabel("Walk minutes")).toBeFocused();
  await page.getByLabel("Walk minutes").fill("20");
  await page.getByRole("button", { name: "Gym", exact: true }).click();
  await page.getByRole("button", { name: "Something else" }).click();
  await page.getByLabel("Workout 3 kind").fill("Climbing");
  await page.getByLabel("Workout 3 minutes").fill("60");
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page.getByText(/^Each workout needs a kind and 1 to 1440 minutes/)).toBeVisible();

  await page.getByRole("button", { name: "Gym", exact: true }).click();
  await expect(page.getByLabel("Gym minutes")).toHaveCount(0);
  await page.getByRole("button", { name: "Save today" }).click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, today);
  await expect(page.getByLabel("Walk minutes")).toHaveValue("20");
  await expect(page.getByLabel("Climbing minutes")).toHaveValue("60");
  await openDay(page, dateFromToday(-1));
  await expect(page.getByRole("button", { name: "Climbing", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("keeps an energy saved on the old scale until it is changed", async ({ page }) => {
  const date = dateFromToday(-2);
  await seedDays([{ date, stars: 8, energy: 5 }]);
  const energy = page.getByRole("group", { name: "Energy" });
  const save = page.getByRole("button", { name: "Save this day" });
  await openDay(page, date);
  await expect(energy.getByLabel("Lively")).toBeChecked();
  await expect(energy.getByLabel("Lively")).toHaveValue("5");
  await save.click();
  await expect(page).toHaveURL(/\/$/);

  await openDay(page, date);
  await expect(energy.getByLabel("Lively")).toHaveValue("5");
  await energy.getByLabel("Tired").check();
  await save.click();
  await expect(page).toHaveURL(/\/$/);
  await openDay(page, date);
  await expect(energy.getByLabel("Tired")).toBeChecked();
  await expect(energy.getByLabel("Tired")).toHaveValue("2");
});

test("clearing a detail does not fold the rest away", async ({ page }) => {
  await openDay(page, today);
  await expect(page.getByLabel("Weight")).toBeHidden();
  await openMore(page);
  await page.getByLabel("Weight").fill("7");
  await page.getByLabel("Weight").fill("");
  await expect(page.getByLabel("Weight")).toBeVisible();
  await expect(page.getByLabel("Weight")).toBeFocused();
});

test("adds a past day, finds it in the library, then deletes it", async ({ page }) => {
  const past = dateFromToday(-10);
  await openDay(page, past);
  await expect(page.getByRole("group", { name: "How was this day?" })).toBeVisible();
  await page.getByLabel("1 star", { exact: true }).check();
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/library");
  await page.locator(`a[href="/days/${past}"]:visible`).click();
  await expect(page).toHaveURL(new RegExp(`/days/${past}$`));
  await page.getByRole("button", { name: "Delete this day" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.locator(`a[href="/days/${past}"]`)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Nothing rated yet" })).toBeVisible();
});

test("keeps the library inside a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDay(page, dateFromToday(-3));
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByLabel("Something to remember").fill("w".repeat(60));
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/library");
  await expect(page.locator(`a[href="/days/${dateFromToday(-3)}"]:visible`)).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("offers what the phone worked out, and saves it only once it is taken", async ({ page, request }) => {
  const yesterday = dateFromToday(-1);
  const token = execFileSync("node", ["dist/r8t.mjs", "phone-token"], { env: process.env })
    .toString()
    .match(/^ {2}([\w-]{43})$/m)![1]!;
  const send = (data: object) =>
    request.post("/api/suggestions", { data, headers: { authorization: `Bearer ${token}` } });
  await page.goto("/settings");
  await expect(page.getByText("Your phone hasn't sent anything yet.")).toBeVisible();
  expect((await send({ date: yesterday, sleepMinutes: 440, screenMinutes: 195 })).status()).toBe(204);

  await page.setViewportSize({ width: 360, height: 740 });
  await openDay(page, yesterday);
  await expect(page.getByLabel("Sleep hours")).toHaveValue("");
  await expect(page.getByLabel("Screen time hours")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Use it: Sleep, 7 h 20 min" }).click();
  await expect(page.getByLabel("Sleep hours")).toBeFocused();
  await expect(page.getByLabel("Sleep hours")).toHaveValue("7");
  await expect(page.getByLabel("Sleep minutes")).toHaveValue("20");
  await page.getByLabel("4 stars", { exact: true }).check();
  await page.getByRole("button", { name: "Save this day" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Sleep was taken, so it is the owner's now; screen time was not, so nothing was saved for it.
  expect((await send({ date: yesterday, sleepMinutes: 300, screenMinutes: 195 })).status()).toBe(204);
  await openDay(page, yesterday);
  await expect(page.getByLabel("Sleep hours")).toHaveValue("7");
  await expect(page.getByText("From your phone: 5 h")).toHaveCount(0);
  await expect(page.getByLabel("Screen time hours")).toHaveValue("");
  await expect(page.getByText("From your phone: 3 h 15 min")).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByText(/^Your phone last sent sleep and screen time on /)).toBeVisible();
});
