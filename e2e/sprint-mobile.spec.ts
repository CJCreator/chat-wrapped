import { expect, test, type Page } from '@playwright/test';
import { rmSync } from 'node:fs';
import { createBigChatTempFile } from './helpers';

const INSTAGRAM_ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 Instagram 312.0.0.0.0';
const FBAN_IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21A329 [FBAN/FBIOS;FBAV/440.0.0.0.0]';

async function assertTouchTargets(page: Page, stage: string): Promise<void> {
  const undersized = await page.evaluate(() => {
    const failures: string[] = [];
    const controls = Array.from(document.querySelectorAll('button, a, select, [role="tab"]'));
    for (const el of controls) {
      if (el.closest('[data-card]')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      if (el.getClientRects().length === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.width < 43.5 || rect.height < 43.5) {
        const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
        failures.push(`${el.tagName.toLowerCase()} "${label}" is ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return failures;
  });
  expect(undersized, `Undersized touch targets on ${stage}`).toEqual([]);
}

test.describe('Sprint mobile layout, touch targets, and in-app banner', () => {
  for (const viewport of [
    { width: 360, height: 740 },
    { width: 430, height: 932 },
  ]) {
    test(`Mobile layout and >=44px touch targets at ${viewport.width}x${viewport.height}`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport,
        userAgent: INSTAGRAM_ANDROID_UA,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      const tmpFile = createBigChatTempFile(100001, `chat-wrapped-mobile-${viewport.width}`);

      try {
        await page.goto('/');
        await expect(page.locator('div[role="alert"]:not(#__next-route-announcer__)')).toBeVisible();
        await assertTouchTargets(page, 'landing');

        await page.getByRole('button', { name: /How to export/i }).click();
        const guideDialog = page.getByRole('dialog');
        await expect(guideDialog).toBeVisible();
        await assertTouchTargets(page, 'export-guide-modal');
        await guideDialog.getByRole('button', { name: /Close/i }).click();
        await expect(guideDialog).toBeHidden();

        await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
        const cancelBtn = page.getByRole('button', { name: 'Cancel' });
        await expect(cancelBtn).toBeVisible();
        await assertTouchTargets(page, 'progress-card');
        await cancelBtn.click();

        await page.getByRole('button', { name: 'Try with sample group chat' }).click();
        await expect(page.locator('[data-card]')).toHaveCount(6);

        const stickyBarHeight = await page.evaluate(() => {
          const customizeBtn = Array.from(document.querySelectorAll('button')).find((b) =>
            /Customize/i.test(b.textContent ?? '')
          );
          let current: HTMLElement | null = customizeBtn ?? null;
          while (current && current !== document.body) {
            if (getComputedStyle(current).position === 'sticky') {
              return current.getBoundingClientRect().height;
            }
            current = current.parentElement;
          }
          return null;
        });
        expect(stickyBarHeight).not.toBeNull();
        expect(stickyBarHeight!).toBeLessThanOrEqual(64);

        const actionBar = page.locator('[data-action-bar]');
        await expect(actionBar).toBeVisible();
        const actionBox = await actionBar.boundingBox();
        expect(actionBox).toBeTruthy();
        expect(actionBox!.y).toBeGreaterThanOrEqual(viewport.height * 0.75);

        await assertTouchTargets(page, 'results');

        await page.getByRole('button', { name: 'Customize' }).click();
        const customizeDialog = page.getByRole('dialog', { name: 'Customize cards' });
        await expect(customizeDialog).toBeVisible();
        await assertTouchTargets(page, 'customize-dialog');
      } finally {
        rmSync(tmpFile, { force: true });
        await context.close();
      }
    });
  }

  test('In-app browser banner shows Android Chrome intent link, iOS Safari link, and hides on desktop Chrome', async ({ browser, page }) => {
    const androidCtx = await browser.newContext({ userAgent: INSTAGRAM_ANDROID_UA });
    try {
      const androidPage = await androidCtx.newPage();
      await androidPage.goto('/');
      const banner = androidPage.locator('div[role="alert"]:not(#__next-route-announcer__)');
      await expect(banner).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Copy link' })).toBeVisible();
      const openChrome = banner.getByRole('link', { name: 'Open in Chrome' });
      await expect(openChrome).toBeVisible();
      const href = await openChrome.getAttribute('href');
      expect(href).toMatch(/^intent:\/\//);
    } finally {
      await androidCtx.close();
    }

    const iosCtx = await browser.newContext({ userAgent: FBAN_IPHONE_UA });
    try {
      const iosPage = await iosCtx.newPage();
      await iosPage.goto('/');
      const banner = iosPage.locator('div[role="alert"]:not(#__next-route-announcer__)');
      await expect(banner).toBeVisible();
      await expect(banner.getByRole('link', { name: 'Open in Safari' })).toBeVisible();
    } finally {
      await iosCtx.close();
    }

    await page.goto('/');
    await expect(page.locator('div[role="alert"]:not(#__next-route-announcer__)')).toHaveCount(0);
  });
});
