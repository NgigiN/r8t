// Draws r8t's icons from one mark: an 8 made of two days, an earlier one above
// today, on night. Writes src/app/icon.svg and renders the PNGs with
// Playwright's Chromium. Run with `node scripts/icons.mjs` after changing the
// mark, and commit what it writes.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const NIGHT = "#25245a";
const EARLIER = "#fdcf48";
const TODAY = "#f28c28";

// On the 512 canvas the mark stays inside the maskable safe zone.
const EARLIER_TILE =
  "M190 59H322A72 72 0 0 1 394 131V199A72 72 0 0 1 378.34 243.83A80 80 0 0 0 346 237H166A80 80 0 0 0 133.66 243.83A72 72 0 0 1 118 199V131A72 72 0 0 1 190 59zM222 118a22 22 0 0 0 -22 22v16a22 22 0 0 0 22 22h68a22 22 0 0 0 22 -22v-16a22 22 0 0 0 -22 -22z";
const TODAY_TILE =
  "M166 249h180a68 68 0 0 1 68 68v68a68 68 0 0 1 -68 68h-180a68 68 0 0 1 -68 -68v-68a68 68 0 0 1 68 -68zM210 317a22 22 0 0 0 -22 22v24a22 22 0 0 0 22 22h92a22 22 0 0 0 22 -22v-24a22 22 0 0 0 -22 -22z";

/** The mark; `rounded` gives the "any" icons their corners, maskable ones stay square. */
function mark({ rounded }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${NIGHT}"/><path fill="${EARLIER}" d="${EARLIER_TILE}"/><path fill="${TODAY}" d="${TODAY_TILE}"/></svg>\n`;
}

/** The browser tab's icon: the same mark, larger in its frame and on whole pixels at 32. */
const TAB_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${NIGHT}"/><path fill="${EARLIER}" fill-rule="evenodd" d="M11 3h10a4 4 0 0 1 4 4v2a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4v-2a4 4 0 0 1 4 -4zM12 6h8v4h-8z"/><path fill="${TODAY}" fill-rule="evenodd" d="M10.2 15h11.6a4.2 4.2 0 0 1 4.2 4.2v5.6a4.2 4.2 0 0 1 -4.2 4.2h-11.6a4.2 4.2 0 0 1 -4.2 -4.2v-5.6a4.2 4.2 0 0 1 4.2 -4.2zM12 20h8v4h-8z"/></svg>\n`;

const OUTPUTS = [
  { path: "src/app/apple-icon.png", size: 180, rounded: false },
  { path: "public/icons/icon-192.png", size: 192, rounded: true },
  { path: "public/icons/icon-512.png", size: 512, rounded: true },
  { path: "public/icons/icon-maskable-512.png", size: 512, rounded: false },
];

writeFileSync("src/app/icon.svg", TAB_ICON);
mkdirSync("public/icons", { recursive: true });

const browser = await chromium.launch();
try {
  for (const { path, size, rounded } of OUTPUTS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const source = Buffer.from(mark({ rounded })).toString("base64");
    await page.setContent(
      `<body style="margin:0"><img src="data:image/svg+xml;base64,${source}" width="${size}" height="${size}" style="display:block"></body>`,
    );
    await page.locator("img").evaluate((img) => img.decode());
    await page.screenshot({ path, omitBackground: true });
    await page.close();
  }
} finally {
  await browser.close();
}
