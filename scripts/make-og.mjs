// Generates public/og.png (the link-preview image) from the /og-check page of a served build.
// Run with: node scripts/make-og.mjs [baseUrl=http://127.0.0.1:4173]
// Needs the Playwright Chromium that is already installed for the E2E tests.
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const WIDTH = 1200;
const HEIGHT = 630;
// WhatsApp often drops link previews above roughly 300 KB.
const MAX_BYTES = 300 * 1024;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '');

const browser = await chromium.launch();
let png;
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await page.goto(`${baseUrl}/og-check`, { waitUntil: 'load' });
  await page.waitForSelector('[data-og-ready]');
  png = await page.locator('[data-og-frame]').screenshot({ type: 'png' });
} finally {
  await browser.close();
}

const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
const kb = (png.length / 1024).toFixed(1);
console.log(`public/og.png: ${width}x${height}, ${png.length} bytes (${kb} KB)`);

if (width !== WIDTH || height !== HEIGHT) {
  console.error(`Expected ${WIDTH}x${HEIGHT}. Not written.`);
  process.exit(1);
}
if (png.length > MAX_BYTES) {
  console.error(`Over the ${MAX_BYTES / 1024} KB budget. Not written.`);
  process.exit(1);
}
await writeFile(join(root, 'public/og.png'), png);
