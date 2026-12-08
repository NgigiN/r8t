import { expect, test } from "@playwright/test";

/** Width and height from a PNG's header: big-endian at bytes 16 and 20. */
function pngSize(body: Buffer): { width: number; height: number } {
  expect(body.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20) };
}

type Manifest = {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};

// Signed out: a browser fetches the manifest and icons without the session cookie.
test("serves the manifest", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("manifest+json");
  const manifest = (await response.json()) as Manifest;
  expect(manifest).toMatchObject({
    name: "r8t",
    short_name: "r8t",
    description: "Rate your days and the things you experience.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#eef1f4",
    theme_color: "#eef1f4",
  });
  expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose ?? "any"}`)).toEqual([
    "192x192 any",
    "512x512 any",
    "512x512 maskable",
  ]);
});

test("serves each icon at its size", async ({ request }) => {
  const manifest = (await (await request.get("/manifest.webmanifest")).json()) as Manifest;
  const icons = [
    ...manifest.icons.map(({ src, sizes }) => ({ src, size: Number(sizes.split("x")[0]) })),
    { src: "/apple-icon.png", size: 180 },
  ];
  for (const { src, size } of icons) {
    const response = await request.get(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["content-type"], src).toBe("image/png");
    expect(pngSize(await response.body()), src).toEqual({ width: size, height: size });
  }
  const svg = await request.get("/icon.svg");
  expect(svg.status()).toBe(200);
  expect(svg.headers()["content-type"]).toContain("image/svg+xml");
});

test("links the manifest and icons from every page", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Trusted Type/i.test(message.text())) violations.push(message.text());
  });
  await page.goto("/sign-in");
  await expect(page.locator("link[rel='manifest']")).toHaveAttribute("href", /^\/manifest\.webmanifest/);
  await expect(page.locator("link[rel='apple-touch-icon']")).toHaveAttribute("href", /^\/apple-icon\.png/);
  await expect(page.locator("link[rel='icon'][type='image/svg+xml']")).toHaveAttribute(
    "href",
    /^\/icon\.svg/,
  );
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});
