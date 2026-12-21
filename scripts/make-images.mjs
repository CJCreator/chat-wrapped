// Generates the PNG icons and the social preview image from the SVG logo.
// Run once with: node scripts/make-images.mjs
// Needs the Playwright Chromium that is already installed for the E2E tests.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Mirrors `dark.bg` in lib/theme.ts.
const BG = '#0B141A';
const GREEN = '#25D366';

const logoSvg = await readFile(join(root, 'public/icons/icon.svg'), 'utf8');
const logoInline = logoSvg.replace(/<svg /, '<svg width="100%" height="100%" ');

const iconPage = (size, logoScale) => `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:${BG};display:flex;align-items:center;justify-content:center">
<div style="width:${size * logoScale}px;height:${size * logoScale}px">${logoInline}</div></body></html>`;

const ogPage = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:${BG};color:#E9EDEF;font-family:"Segoe UI",Arial,Helvetica,sans-serif;position:relative;overflow:hidden}
.logo{position:absolute;left:72px;top:64px;width:72px;height:72px}
.brand{position:absolute;left:160px;top:86px;font-size:28px;font-weight:700;color:#E9EDEF}
h1{position:absolute;left:72px;top:200px;margin:0;font-size:84px;line-height:1.05;font-weight:800;width:680px}
h1 span{color:${GREEN}}
p{position:absolute;left:72px;top:440px;margin:0;font-size:30px;line-height:1.4;color:#8696A0;width:640px}
.card{position:absolute;width:190px;height:260px;border-radius:24px;transform:rotate(var(--r))}
.c1{left:800px;top:150px;background:${GREEN};--r:-12deg}
.c2{left:880px;top:200px;background:#7C5CFF;--r:0deg}
.c3{left:960px;top:150px;background:#FFC93C;--r:12deg}
</style></head><body>
<div class="logo">${logoInline}</div>
<div class="brand">Chat Wrapped</div>
<h1>Your group chat, <span>Wrapped.</span></h1>
<p>Six shareable cards. Made on your phone. Nothing uploaded.</p>
<div class="card c1"></div><div class="card c2"></div><div class="card c3"></div>
</body></html>`;

const targets = [
  { file: 'public/icons/icon-192.png', width: 192, height: 192, html: iconPage(192, 1) },
  { file: 'public/icons/icon-512.png', width: 512, height: 512, html: iconPage(512, 1) },
  { file: 'public/icons/icon-maskable-512.png', width: 512, height: 512, html: iconPage(512, 0.8) },
  { file: 'public/icons/apple-touch-icon.png', width: 180, height: 180, html: iconPage(180, 1) },
  { file: 'public/og.png', width: 1200, height: 630, html: ogPage },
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
