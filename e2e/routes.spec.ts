import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test } from "@playwright/test";
import { seedThing, signedInOwner } from "./owner";

// Reachable signed out. Everything else must turn a signed-out visitor away.
// The manifest holds nothing personal, and browsers fetch it without cookies.
// Home shows a signed-out visitor the public page; its own test is below.
const PUBLIC = new Set([
  "/",
  "/sign-in",
  "/sign-in/two-factor",
  "/setup",
  "/api/health",
  "/api/suggestions", // For the owner's phone, with its own token; its own test is below.
  "/manifest.webmanifest",
]);

// Next's metadata routes: code that answers at a fixed URL without a page.tsx
// or route.ts, so the walk names each file's URL itself.
const METADATA: Record<string, string> = {
  "manifest.ts": "manifest.webmanifest",
  "sitemap.ts": "sitemap.xml",
  "robots.ts": "robots.txt",
  "icon.ts": "icon",
  "icon.tsx": "icon",
  "apple-icon.ts": "apple-icon",
  "apple-icon.tsx": "apple-icon",
  "opengraph-image.ts": "opengraph-image",
  "opengraph-image.tsx": "opengraph-image",
  "twitter-image.ts": "twitter-image",
  "twitter-image.tsx": "twitter-image",
};

// A value for each dynamic segment, so the walk can request the page.
const SAMPLES: Record<string, string> = {
  "[date]": "2026-12-01",
  "[kind]": "movie",
  "[id]": "00000000-0000-4000-8000-000000000000",
  "[period]": "2026-11",
};

type Kind = "page" | "route" | "metadata";

/** Every page.tsx, route.ts and metadata route under src/app, as URL paths. */
function appRoutes(): { path: string; kind: Kind }[] {
  const found: { path: string; kind: Kind }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "page.tsx" || entry.name === "route.ts" || entry.name in METADATA) {
        const segments = relative("src/app", dir)
          .split(sep)
          .filter((s) => s && !s.startsWith("(") && !s.startsWith("_"))
          .map((s) => SAMPLES[s] ?? s);
        const kind: Kind =
          entry.name === "page.tsx" ? "page" : entry.name === "route.ts" ? "route" : "metadata";
        if (kind === "metadata") segments.push(METADATA[entry.name]!);
        found.push({ path: `/${segments.join("/")}`, kind });
      }
    }
  };
  walk("src/app");
  return found;
}

test("the walk finds the app's pages and routes", () => {
  const paths = appRoutes().map((r) => r.path);
  expect(paths).toEqual(
    expect.arrayContaining([
      "/",
      "/sign-in",
      "/setup",
      "/setup/two-factor",
      "/api/health",
      "/api/export",
      "/library",
      "/days/2026-12-01",
      "/things/new/movie",
      "/things/00000000-0000-4000-8000-000000000000",
      "/things/00000000-0000-4000-8000-000000000000/edit",
      "/reviews",
      "/reviews/2026-11",
      "/settings",
      "/manifest.webmanifest",
    ]),
  );
});

for (const { path, kind } of appRoutes()) {
  if (PUBLIC.has(path)) continue;
  test(`${path} turns a signed-out visitor away`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    if (kind === "route") {
      expect(response.status()).toBe(401);
    } else if (kind === "metadata") {
      // Answering at all would hand its content to anyone.
      expect([307, 401]).toContain(response.status());
    } else {
      expect(response.status()).toBe(307);
      expect(response.headers().location).toMatch(/^\/(sign-in|setup)$/);
    }
  });
}

test("the phone's address does not exist until a token is made", async ({ request }) => {
  const response = await request.post("/api/suggestions", { data: {} });
  expect(response.status()).toBe(404);
});

test("the owner downloads everything from Settings", async ({ page }) => {
  await signedInOwner(page);
  await seedThing({ kind: "food", name: "Mango Yard", date: "2026-12-01", stars: 9 });
  await page.goto("/");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^r8t-\d{4}-\d\d-\d\d\.json$/);
  const file = JSON.parse(readFileSync(await download.path(), "utf8"));
  expect(file.things).toMatchObject([{ name: "Mango Yard", stars: 4.5 }]);
});

test("home shows a signed-out visitor the public page, with none of the owner's entries", async ({
  browser,
  page,
}) => {
  await signedInOwner(page);
  await seedThing({ kind: "movie", name: "A private title", date: "2026-12-01", stars: 8 });
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "A private title" })).toBeVisible();

  const visitor = await (await browser.newContext({ timezoneId: "Pacific/Auckland" })).newPage();
  await visitor.clock.setFixedTime(new Date("2026-12-31T14:00:00Z"));
  const violations: string[] = [];
  visitor.on("console", (message) => {
    if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
  });
  const response = await visitor.goto("/");
  expect(response?.status()).toBe(200);
  expect(await response?.text()).not.toContain("A private title");
  await expect(visitor.getByRole("group", { name: "How was the meal?" })).toBeVisible();
  await visitor.getByLabel("4 stars", { exact: true }).check();
  await expect(visitor.getByText("Good. It’s on your wall now.")).toBeVisible();
  await expect(visitor.getByRole("listitem").filter({ hasText: "65 rated" })).toContainText("Meals");

  // The day is the visitor's own, wherever the server is.
  await visitor.getByRole("button", { name: "A day" }).click();
  await expect(visitor.getByText("Friday 1 January")).toBeVisible();
  await visitor.getByLabel("2 stars", { exact: true }).check();
  await expect(visitor.getByText("A low day. It’s on your wall now.")).toBeVisible();
  await expect(visitor.getByRole("listitem").first()).toContainText("Days");
  await visitor.setViewportSize({ width: 360, height: 740 });
  expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await visitor.getByRole("link", { name: "Sign in" }).click();
  await expect(visitor).toHaveURL(/\/sign-in$/);
  expect(violations).toEqual([]);
});
