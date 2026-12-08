// Draws r8t's icons from one mark: a 3 by 3 grid of the light star colours
// on ink, read like the home strip. Writes src/app/icon.svg and renders the
// PNGs with Playwright's Chromium. Run with `node scripts/icons.mjs` after
// changing the mark, and commit what it writes.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const INK = "#1c2433";
const ROWS = [
  ["#267a66", "#e2b33c", "#f28c28"],
  ["#2f6c9c", "#267a66", "#e2b33c"],
  ["#4b4f9c", "#2f6c9c", "#267a66"],
];
// On the 512 canvas the grid spans the central 280 px, inside the maskable
// safe zone (a circle of radius 204.8): its corners sit 198 px from the centre.
const START = 116;
const SQUARE = 80;
const STEP = 100;

/** The mark; `rounded` gives the "any" icons their corners, maskable ones stay square. */
function mark({ rounded }) {
  const squares = ROWS.flatMap((row, r) =>
    row.map(
      (colour, c) =>
        `<rect x="${START + c * STEP}" y="${START + r * STEP}" width="${SQUARE}" height="${SQUARE}" rx="18" fill="${colour}"/>`,
    ),
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${INK}"/>${squares}</svg>\n`;
}

const OUTPUTS = [
  { path: "src/app/apple-icon.png", size: 180, rounded: false },
  { path: "public/icons/icon-192.png", size: 192, rounded: true },
  { path: "public/icons/icon-512.png", size: 512, rounded: true },
  { path: "public/icons/icon-maskable-512.png", size: 512, rounded: false },
];

writeFileSync("src/app/icon.svg", mark({ rounded: true }));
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
