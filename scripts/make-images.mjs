// Generates the PNG icons from the SVG logo. The social preview image is made by scripts/make-og.mjs.
// Run once with: node scripts/make-images.mjs
// Needs the Playwright Chromium that is already installed for the E2E tests.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Mirrors `dark.bg` in lib/theme.ts.
const BG = '#0B141A';

const logoSvg = await readFile(join(root, 'public/icons/icon.svg'), 'utf8');
const logoInline = logoSvg.replace(/<svg /, '<svg width="100%" height="100%" ');

const iconPage = (size, logoScale) => `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:${BG};display:flex;align-items:center;justify-content:center">
<div style="width:${size * logoScale}px;height:${size * logoScale}px">${logoInline}</div></body></html>`;

const targets = [
  { file: 'public/icons/icon-192.png', width: 192, height: 192, html: iconPage(192, 1) },
  { file: 'public/icons/icon-512.png', width: 512, height: 512, html: iconPage(512, 1) },
  { file: 'public/icons/icon-maskable-512.png', width: 512, height: 512, html: iconPage(512, 0.8) },
  { file: 'public/icons/apple-touch-icon.png', width: 180, height: 180, html: iconPage(180, 1) },
];

const browser = await chromium.launch();
try {
  for (const t of targets) {
    const page = await browser.newPage({ viewport: { width: t.width, height: t.height }, deviceScaleFactor: 1 });
    await page.setContent(t.html);
    await page.evaluate(() => document.fonts.ready);
    const buf = await page.screenshot({ type: 'png', omitBackground: false, fullPage: false });
    await writeFile(join(root, t.file), buf);
    await page.close();
  }
} finally {
  await browser.close();
}

for (const t of targets) {
  const head = await readFile(join(root, t.file));
  const w = head.readUInt32BE(16);
  const h = head.readUInt32BE(20);
  console.log(`${t.file}: ${w}x${h}`);
}
