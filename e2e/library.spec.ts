import { expect, test } from "@playwright/test";
import { addDays, formatDay, formatMonth } from "../src/server/days/dates";
import { seedDays, seedThing, signedInOwner } from "./owner";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: process.env.TZ }).format(new Date());

test.beforeEach(async ({ page }) => signedInOwner(page));

test("counts what was rated, and each kind of it", async ({ page }) => {
  await seedDays([{ date: today, stars: 7 }]);
  await seedThing({ kind: "movie", name: "Paper Lanterns", date: today, stars: 8 });
  await seedThing({ kind: "movie", name: "Low Tide", date: today, stars: 10 });
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "3 things you rated" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Movies 2" })).toBeVisible();
  await page.getByRole("link", { name: "Movies 2" }).click();
  await expect(page.getByRole("heading", { name: "2 movies" })).toBeVisible();
});

test("a laptop previews the row picked, and Back from its form returns to it", async ({ page }) => {
  await seedDays([{ date: today, stars: 7, bestMoment: "Long walk before the rain" }]);
  const id = await seedThing({ kind: "movie", name: "Paper Lanterns", date: addDays(today, -3), stars: 8 });
  await page.goto("/library");
  const preview = page.getByRole("complementary", { name: "Preview" });
  await expect(preview.getByRole("heading", { name: formatDay(today, today) })).toBeVisible();
  await expect(preview.getByRole("link", { name: "Open this day" })).toBeVisible();

  const row = page.getByRole("link", { name: /Paper Lanterns/ });
  await row.click();
  await expect(preview.getByRole("heading", { name: "Paper Lanterns" })).toBeVisible();
  await expect(row).toContainText("shown in the preview");
  await expect(page).toHaveURL(new RegExp(`/library\\?open=${id}$`));
  await preview.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/things/${id}/edit$`));
  await page.getByRole("link", { name: "Back", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Paper Lanterns" })).toBeVisible();
});

test("a phone shows no preview and opens the thing's page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const id = await seedThing({ kind: "experience", name: "w".repeat(60), date: today, stars: 8 });
  await page.goto("/library");
  await expect(page.getByRole("complementary", { name: "Preview" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: /www/ }).click();
  await expect(page).toHaveURL(new RegExp(`/things/${id}$`));
});

test("goes to a month that holds something, and back to the newest", async ({ page }) => {
  await seedDays([{ date: today, stars: 7 }]);
  await seedThing({ kind: "hotel", name: "Acacia House", date: "2025-03-14", stars: 4 });
  await seedThing({ kind: "food", name: "Mango Yard", date: "2024-11-02", stars: 6 });
  await page.goto("/library");
  await page.getByRole("button", { name: "Go to a month" }).click();
  await expect(page.getByRole("button", { name: formatMonth(today) })).toBeFocused();
  while (!(await page.getByRole("button", { name: "March 2025" }).isVisible()))
    await page.getByRole("button", { name: "Earlier year" }).click();
  await expect(page.getByRole("button", { name: "April 2025" })).toBeDisabled();
  await page.getByRole("button", { name: "March 2025" }).click();

  await expect(page).toHaveURL(/\/library\?month=2025-03$/);
  await expect(page.getByRole("heading", { name: "March 2025" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "November 2024" })).toBeVisible();
  await expect(page.getByRole("heading", { name: formatMonth(today) })).toHaveCount(0);
  await page.getByRole("link", { name: "Newest" }).click();
  await expect(page.getByRole("heading", { name: formatMonth(today) })).toBeVisible();
});

test("ignores a month, a date or a preview that makes no sense", async ({ page }) => {
  await seedDays([{ date: today, stars: 7 }]);
  for (const query of ["month=2026-13", "month=x", "before=x", "open=x", "open=2020-01-01", "show=book"]) {
    const response = await page.goto(`/library?${query}`);
    expect(response?.status(), query).toBe(200);
    await expect(page.getByRole("heading", { name: "1 thing you rated" })).toBeVisible();
  }
});
