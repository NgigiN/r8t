import { expect, test, type Page } from "@playwright/test";
import { type Period, periodContaining, periodTitle, shiftPeriod } from "../src/server/reviews/periods";
import { formatDay } from "../src/server/days/dates";
import { seedDays, seedThing, signedInOwner } from "./owner";

/** A date in the app's time zone (TZ in .env.test), days from today. */
function dateFromToday(days: number): string {
  const now = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.TZ }).format(now);
}

const today = dateFromToday(0);
const thisMonth = periodContaining("month", today);
const lastMonth = shiftPeriod(thisMonth, -1)!;
const dayOf = (period: Period, n: number) => `${period.slug}-${String(n).padStart(2, "0")}`;
const daysIn = (period: Period) => Number(period.end.slice(8, 10));

/** Twelve days at the start of last month: the first five rated high, slept little and tagged family. */
const STARS = [10, 9, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2];
async function seedLastMonth(): Promise<void> {
  await seedDays(
    STARS.map((stars, i) => ({
      date: dayOf(lastMonth, i + 1),
      stars,
      sleepMinutes: i < 5 ? 300 : 420,
      tags: i < 5 ? ["family"] : [],
      bestMoment: `Seeded moment ${i + 1}`,
    })),
  );
}

async function openReview(page: Page, slug: string): Promise<void> {
  await page.goto(`/reviews/${slug}`);
  await expect(page.locator("form[data-ready='true']")).toBeAttached();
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

test("reviews a past month", async ({ page }) => {
  await seedLastMonth();
  await openReview(page, lastMonth.slug);
  await expect(page.getByText(periodTitle(lastMonth, today), { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^4 of your 12 rated days in \w+ were good/,
  );
  await expect(page.getByText("Average day")).toBeHidden();
  await page.getByText("More numbers").click();
  await expect(page.getByRole("definition").nth(0)).toHaveText(`12 of ${daysIn(lastMonth)}`);
  await expect(page.getByRole("definition").nth(1)).toHaveText("3.1 stars");
  await expect(page.getByRole("definition").nth(2)).toHaveText("6 h 10 min a night");
  const firstDay = page.getByRole("list", { name: "Days in this month" }).getByRole("link").first();
  await expect(firstDay).toHaveAttribute("href", `/days/${dayOf(lastMonth, 1)}`);
});

test("stays quiet on a new install", async ({ page }) => {
  await openReview(page, thisMonth.slug);
  await expect(page.getByText(`${periodTitle(thisMonth, today)}, so far`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^No rated days in \w+\.$/);
  await expect(page.getByText("More numbers")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("NaN");
});

test("saves notes, and refuses a save from an older page", async ({ page }) => {
  const other = await page.context().newPage();
  await openReview(page, lastMonth.slug);
  await openReview(other, lastMonth.slug);

  await page.getByText("Add a note").click();
  await page.getByRole("textbox", { name: "Notes" }).fill("From the phone.");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator("input[name='version']")).toHaveValue("1");
  await expect(page.getByRole("paragraph").filter({ hasText: "From the phone." })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Notes" })).toBeHidden();

  await other.getByText("Add a note").click();
  await other.getByRole("textbox", { name: "Notes" }).fill("From the laptop.");
  await other.getByRole("button", { name: "Save note" }).click();
  await expect(
    other.getByText("These notes changed since you opened them. Reload to see the latest."),
  ).toBeVisible();
  await expect(other.getByRole("textbox", { name: "Notes" })).toHaveValue("From the laptop.");

  await openReview(page, lastMonth.slug);
  await page.getByText("Change the note").click();
  await expect(page.getByRole("textbox", { name: "Notes" })).toHaveValue("From the phone.");
});

test("moves between periods", async ({ page }) => {
  await openReview(page, thisMonth.slug);
  await expect(page.getByRole("link", { name: "Next month" })).toHaveCount(0);
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page).toHaveURL(new RegExp(`/reviews/${lastMonth.slug}$`));
  await expect(page.getByText(periodTitle(lastMonth, today), { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Next month" })).toBeVisible();
});

test("answers impossible and future periods with 404", async ({ page }) => {
  const nextYear = String(Number(today.slice(0, 4)) + 1);
  for (const slug of ["2026-13", "2025-W53", "2026-W5", nextYear]) {
    const response = await page.goto(`/reviews/${slug}`);
    expect(response?.status(), slug).toBe(404);
  }
});

test("never lets a review be cached", async ({ page }) => {
  const response = await page.goto(`/reviews/${lastMonth.slug}`);
  expect(response?.headers()["cache-control"]).toContain("no-store");
});

test("shows the month's best and worst days", async ({ page }) => {
  await seedLastMonth();
  await openReview(page, lastMonth.slug);
  await page.getByText("More numbers").click();
  const best = page.getByRole("region", { name: "Best days" }).getByRole("link");
  await expect(best).toHaveCount(3);
  await expect(best.first()).toContainText(formatDay(dayOf(lastMonth, 1), today));
  await expect(best.first()).toContainText("Seeded moment 1");
  const worst = page.getByRole("region", { name: "Worst days" }).getByRole("link");
  await expect(worst).toHaveCount(3);
  await expect(worst.first()).toContainText(formatDay(dayOf(lastMonth, 12), today));
});

test("shows what went with better days, and names what has too few", async ({ page }) => {
  await seedLastMonth();
  await openReview(page, lastMonth.slug);
  const sleep = page.getByRole("region", { name: "Less sleep went with better days" });
  await expect(sleep.getByRole("listitem").filter({ hasText: "Under 7 h" })).toContainText(
    /4\.2 stars.*5 days/,
  );
  await expect(sleep.getByRole("listitem").filter({ hasText: "7 h or more" })).toContainText(
    /2\.4 stars.*7 days/,
  );
  await expect(page.getByRole("region", { name: "Family went with better days" })).toBeVisible();
  await expect(
    page.getByText("Too few days to say anything about screen time, workouts, energy or work."),
  ).toBeVisible();
  const text = (await page.locator("main").textContent()) ?? "";
  expect(text).not.toMatch(/\bcaus/i);
  for (const phrase of ["because of", "leads to", "improves"]) expect(text).not.toContain(phrase);
});

test("shows a week without comparisons", async ({ page }) => {
  await seedDays([{ date: today, stars: 8 }]);
  await openReview(page, periodContaining("week", today).slug);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your one rated day this week was good or great.",
  );
  await expect(page.getByText(/^Too few days/)).toHaveCount(0);
});

test("shows favourites", async ({ page }) => {
  await seedLastMonth();
  await seedThing({ kind: "movie", name: "Aftersun", date: dayOf(lastMonth, 3), stars: 10 });
  await seedThing({ kind: "movie", name: "Dune", date: dayOf(lastMonth, 4), stars: 6 });
  await openReview(page, lastMonth.slug);
  const favourites = page.getByRole("region", { name: "Favourites" });
  await expect(favourites.getByRole("link")).toHaveCount(1);
  await expect(favourites.getByRole("link")).toContainText("Aftersun");
});

test("shows a year with its months", async ({ page }) => {
  await seedLastMonth();
  const year = periodContaining("year", lastMonth.start);
  await openReview(page, year.slug);
  const month = page
    .getByRole("list", { name: "Months in this year" })
    .locator(`a[href='/reviews/${lastMonth.slug}']`);
  await expect(month).toHaveAccessibleName(/^\w+, 12 days rated$/);
  await expect(page.getByText(/^Your longest good run was 4 days, from 1 \w+\.$/)).toBeVisible();
  await month.click();
  await expect(page).toHaveURL(new RegExp(`/reviews/${lastMonth.slug}$`));
});

test("keeps a review inside a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seedDays(
    STARS.map((stars, i) => ({
      date: dayOf(lastMonth, i + 1),
      stars,
      tags: i < 5 ? ["t".repeat(40)] : [],
      bestMoment: "m".repeat(60),
      goodThings: [{ what: "w".repeat(60), why: "y".repeat(60) }],
      workouts: [{ kind: "k".repeat(40), minutes: 30 }],
    })),
  );
  await seedThing({ kind: "food", name: "Long lunch ".repeat(10), date: dayOf(lastMonth, 3), stars: 9 });
  for (const slug of [lastMonth.slug, periodContaining("year", lastMonth.start).slug]) {
    await openReview(page, slug);
    await page.getByText("More numbers").click();
    await page.getByText("Add a note").click();
    // The page's 16 px margin stays clear on the right.
    const past = await page
      .locator("main :is(a, li, p, summary, textarea)")
      .evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().right > 344.5).length);
    expect(past, slug).toBe(0);
  }
});

test("shows this week and month above the earlier reviews", async ({ page }) => {
  await seedDays([{ date: today, stars: 8 }]);
  await page.goto("/");
  await page.getByRole("link", { name: "Reviews", exact: true }).click();
  await expect(page).toHaveURL(/\/reviews$/);
  const soFar = page.getByRole("region", { name: "So far" });
  for (const label of ["This week so far", "This month so far"]) {
    await expect(soFar.getByRole("link", { name: new RegExp(`^${label}`) })).toContainText("4.0");
  }
  await expect(soFar.getByRole("link", { name: /^This week so far/ })).toHaveAttribute(
    "href",
    `/reviews/${periodContaining("week", today).slug}`,
  );
});

test("lists earlier reviews by year and month", async ({ page }) => {
  await page.goto("/reviews");
  await expect(page.getByRole("heading", { name: "Reviews", level: 1 })).toBeVisible();
  await expect(page.getByText("Nothing to review yet.")).toBeVisible();

  await seedLastMonth();
  await page.reload();
  const year = periodContaining("year", lastMonth.start).slug;
  await expect(page.locator(`a[href='/reviews/${year}']`)).toContainText("12 days logged");
  await page.locator(`a[href='/reviews/${lastMonth.slug}']`).click();
  await expect(page).toHaveURL(new RegExp(`/reviews/${lastMonth.slug}$`));
});

test("ignores a year before 1900 in the list of reviews", async ({ page }) => {
  await seedLastMonth();
  const year = periodContaining("year", lastMonth.start).slug;
  for (const before of ["0000", "1899", "abcd"]) {
    const response = await page.goto(`/reviews?before=${before}`);
    expect(response?.status(), before).toBe(200);
    await expect(page.locator(`a[href='/reviews/${year}']`)).toBeVisible();
  }
});
