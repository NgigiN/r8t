import { expect, test, type Page } from "@playwright/test";
import { type Period, periodContaining, periodTitle, shiftPeriod } from "../src/server/reviews/periods";
import { seedDays, signedInOwner } from "./owner";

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
  await expect(page.locator("form[data-ready='true']")).toBeVisible();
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(periodTitle(lastMonth, today));
  await expect(page.getByRole("region", { name: "Average day" })).toContainText("3.1");
  await expect(page.getByRole("region", { name: "Logged" })).toContainText(`12 of ${daysIn(lastMonth)} days`);
  const firstDay = page.getByRole("list", { name: "Days in this month" }).getByRole("link").first();
  await expect(firstDay).toHaveAttribute("href", `/days/${dayOf(lastMonth, 1)}`);
});

test("says not enough entries yet on a new install", async ({ page }) => {
  await openReview(page, thisMonth.slug);
  await expect(page.getByText(`This month so far`)).toBeVisible();
  await expect(page.getByRole("region", { name: "Average day" })).toContainText("Not enough entries yet.");
  await expect(page.locator("main")).not.toContainText("NaN");
});

test("saves notes, and refuses a save from an older page", async ({ page }) => {
  const other = await page.context().newPage();
  await openReview(page, lastMonth.slug);
  await openReview(other, lastMonth.slug);

  await page.getByRole("textbox", { name: "Notes" }).fill("From the phone.");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.locator("input[name='version']")).toHaveValue("1");

  await other.getByRole("textbox", { name: "Notes" }).fill("From the laptop.");
  await other.getByRole("button", { name: "Save notes" }).click();
  await expect(
    other.getByText("These notes changed since you opened them. Reload to see the latest."),
  ).toBeVisible();
  await expect(other.getByRole("textbox", { name: "Notes" })).toHaveValue("From the laptop.");

  await openReview(page, lastMonth.slug);
  await expect(page.getByRole("textbox", { name: "Notes" })).toHaveValue("From the phone.");
});

test("moves between periods", async ({ page }) => {
  await openReview(page, thisMonth.slug);
  await expect(page.getByRole("link", { name: "Next month" })).toHaveCount(0);
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page).toHaveURL(new RegExp(`/reviews/${lastMonth.slug}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(periodTitle(lastMonth, today));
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
