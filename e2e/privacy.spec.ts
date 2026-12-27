import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test.describe('Privacy, security, and offline guarantees', () => {
  test('4. Only the one-word counter is sent during 100,001-line parse and completes within 15s', async ({ page, baseURL }) => {
    const tmpFile = path.join(os.tmpdir(), `chat-wrapped-big-${Date.now()}.txt`);
    execFileSync('node', [path.resolve(process.cwd(), 'scripts/make-big-chat.mjs'), tmpFile, '100001']);

    try {
      await page.goto('/');
      await expect(page.getByTestId('chat-file-input')).toBeAttached();
      await page.waitForLoadState('networkidle');

      const expectedOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
      const unexpectedRequests: string[] = [];

      const onRequest = (req: { url: () => string; method: () => string; postData: () => string | null }) => {
        const url = new URL(req.url());
        const isSameOriginStatic =
          req.method() === 'GET' &&
          url.origin === expectedOrigin &&
          (/^\/(_next\/static|icons)\//.test(url.pathname) ||
            url.pathname === '/sw.js' ||
            url.pathname === '/manifest.webmanifest');
        if (!isSameOriginStatic) {
          unexpectedRequests.push(`${req.method()} ${req.url()} ${req.postData()}`);
        }
      };

      page.on('request', onRequest);
      const startedAt = performance.now();
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await expect(page.locator('#card-1')).toBeVisible({ timeout: 15_000 });
      const elapsedMs = Math.round(performance.now() - startedAt);
      page.off('request', onRequest);

      console.log(`[QA] 100,001-line parse time: ${elapsedMs} ms`);
      // One word to the counter is all that may leave, however much is changed afterwards.
      expect(unexpectedRequests).toEqual([`POST ${expectedOrigin}/api/count wrap`]);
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

    await expect(page.locator('[data-card]')).toHaveCount(9);
    await page.getByLabel('Hide names').selectOption('mask');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');

    const phonePattern = /(?:\+?\d[\d\s\-()]{5,}\d|\b\d{7,}\b)/;
    const cards = page.locator('[data-card]');
    for (let i = 0; i < 9; i++) {
      const text = await cards.nth(i).innerText();
      expect(text, `Card ${i + 1} leaked phone-number text`).not.toMatch(phonePattern);
    }
  });

  test('6. Offline reload works after service worker caches app shell and static assets', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();

    await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) {
        throw new Error('Service Worker API is unavailable');
      }
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
        });
      }
    });
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    const swRes = await page.request.get('/sw.js');
    expect(swRes.ok()).toBe(true);
    const swText = await swRes.text();
    expect(swText).not.toContain("'dev'");
    expect(swText).toContain('/_next/static/');

    const cacheAudit = await page.evaluate(async () => {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const urls = Array.from(
        new Set(
          entries
            .map((entry) => entry.name)
            .filter((name) => {
              try {
                const parsed = new URL(name);
                return (
                  parsed.origin === location.origin &&
                  /\.(js|mjs|css|woff2?|ttf)$/i.test(parsed.pathname)
                );
              } catch {
                return false;
              }
            })
        )
      );

      const missing: string[] = [];
      for (const url of urls) {
        const cached = await caches.match(url);
        if (!cached) {
          missing.push(url);
        }
      }
      return { total: urls.length, missing };
    });

    expect(cacheAudit.total).toBeGreaterThan(0);
    expect(cacheAudit.missing).toEqual([]);

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();
      await page.getByRole('button', { name: 'Try with sample group chat' }).click();
      await expect(page.locator('[data-card]')).toHaveCount(9);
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
