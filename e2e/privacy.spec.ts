import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test.describe('Privacy, security, and offline guarantees', () => {
  test('4. Zero network requests during 100,001-line parse and completes within 15s', async ({ page, baseURL }) => {
    const tmpFile = path.join(os.tmpdir(), `chat-wrapped-big-${Date.now()}.txt`);
    execFileSync('node', [path.resolve(process.cwd(), 'scripts/make-big-chat.mjs'), tmpFile, '100001']);

    try {
      await page.goto('/');
      await expect(page.getByTestId('chat-file-input')).toBeAttached();
      await page.waitForLoadState('networkidle');

      const expectedOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
      const unexpectedRequests: string[] = [];

      const onRequest = (req: { url: () => string; method: () => string }) => {
        const url = new URL(req.url());
        const isSameOriginStatic =
          req.method() === 'GET' &&
          url.origin === expectedOrigin &&
          (/^\/(_next\/static|icons)\//.test(url.pathname) ||
            url.pathname === '/sw.js' ||
            url.pathname === '/manifest.webmanifest');
        if (!isSameOriginStatic) {
          unexpectedRequests.push(`${req.method()} ${req.url()}`);
        }
      };

      page.on('request', onRequest);
      const startedAt = performance.now();
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await expect(page.locator('#card-1')).toBeVisible({ timeout: 15_000 });
      const elapsedMs = Math.round(performance.now() - startedAt);
      page.off('request', onRequest);

      console.log(`[QA] 100,001-line parse time: ${elapsedMs} ms`);
      expect(unexpectedRequests).toEqual([]);
      expect(elapsedMs).toBeLessThanOrEqual(15_000);
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });

  test('5. Name hiding with Full mask hides all phone-number-looking text on every card', async ({ page }) => {
    const chatWithPhones = [
      '01/03/24, 08:00 - +91 98765 43210: good morning everyone',
      '01/03/24, 08:05 - +1 555 123 4567: haha good morning lol',
      '01/03/24, 08:08 - +91 98765 43210: please call +91 98765 43210 or 9876543210 later when you are free for the weekend planning meeting',
      '01/03/24, 16:30 - +44 7700 900123: back after a long day 😂',
      '01/03/24, 16:33 - +1 555 123 4567: nice one',
    ].join('\n');

    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'phone-test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(chatWithPhones, 'utf8'),
    });

    await expect(page.locator('[data-card]')).toHaveCount(6);
    await page.getByLabel('Hide names').selectOption('mask');

    const phonePattern = /(?:\+?\d[\d\s\-()]{5,}\d|\b\d{7,}\b)/;
    const cards = page.locator('[data-card]');
    for (let i = 0; i < 6; i++) {
      const text = await cards.nth(i).innerText();
      expect(text, `Card ${i + 1} leaked phone-number text`).not.toMatch(phonePattern);
    }
  });

  test('6. Offline reload renders landing screen after one successful load', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();

    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try with sample group chat' })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test('9. Page includes Content-Security-Policy meta tag', async ({ page }) => {
    await page.goto('/');
    const cspMeta = page.locator('meta[http-equiv="Content-Security-Policy"]');
    await expect(cspMeta).toHaveCount(1);
    const content = await cspMeta.getAttribute('content');
    expect(content).toContain("default-src 'self'");
    expect(content).toContain("connect-src 'self'");
  });
});
