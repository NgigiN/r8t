import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test } from "@playwright/test";

// Reachable signed out. Everything else must turn a signed-out visitor away.
const PUBLIC = new Set(["/sign-in", "/sign-in/two-factor", "/setup", "/api/health"]);

// A value for each dynamic segment, so the walk can request the page.
const SAMPLES: Record<string, string> = {
  "[date]": "2026-12-01",
  "[kind]": "movie",
  "[id]": "00000000-0000-4000-8000-000000000000",
  "[period]": "2026-11",
};

/** Every page.tsx and route.ts under src/app, as URL paths. */
function appRoutes(): { path: string; kind: "page" | "route" }[] {
  const found: { path: string; kind: "page" | "route" }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "page.tsx" || entry.name === "route.ts") {
        const segments = relative("src/app", dir)
          .split(sep)
          .filter((s) => s && !s.startsWith("(") && !s.startsWith("_"))
          .map((s) => SAMPLES[s] ?? s);
        found.push({ path: `/${segments.join("/")}`, kind: entry.name === "page.tsx" ? "page" : "route" });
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
      "/history",
      "/days/2026-12-01",
      "/things/new/movie",
      "/things/00000000-0000-4000-8000-000000000000",
      "/reviews",
      "/reviews/2026-11",
    ]),
  );
});

for (const { path, kind } of appRoutes()) {
  if (PUBLIC.has(path)) continue;
  test(`${path} turns a signed-out visitor away`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    if (kind === "route") {
      expect(response.status()).toBe(401);
    } else {
      expect(response.status()).toBe(307);
      expect(response.headers().location).toMatch(/^\/(sign-in|setup)$/);
    }
  });
}
