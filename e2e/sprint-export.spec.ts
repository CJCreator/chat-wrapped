import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { readFileSync } from 'node:fs';
import { readPngDimensions } from './helpers';

test.describe('Sprint export, share, fonts, zoom, and link preview', () => {
  test('Download all disables Format buttons while running and exports 9 opaque PNGs in Post and Story', async ({ page, context }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await expect(page.locator('[data-card]')).toHaveCount(9);

    const formatGroup = page.getByRole('group', { name: 'Format' });
    const postBtn = formatGroup.getByRole('button', { name: 'Post' });
    const storyBtn = formatGroup.getByRole('button', { name: 'Story' });
    const downloadAllBtn = page.getByRole('button', { name: /^Download( all)? \d+ cards?$/ });

    const postZipPromise = page.waitForEvent('download');
    await downloadAllBtn.click();
    await expect(postBtn).toBeDisabled();
    await expect(storyBtn).toBeDisabled();
    const postZipDownload = await postZipPromise;

    await expect(storyBtn).toBeEnabled();
    const postZipPath = await postZipDownload.path();
    expect(postZipPath).toBeTruthy();

    const postZip = await JSZip.loadAsync(readFileSync(postZipPath!));
    let card1PngBytes: Buffer | null = null;
    for (let i = 1; i <= 9; i++) {
      const entry = postZip.file(`wrapped-${i}-post.png`);
      expect(entry, `Missing wrapped-${i}-post.png in zip`).toBeTruthy();
      const pngBuf = await entry!.async('nodebuffer');
      expect(readPngDimensions(pngBuf, `wrapped-${i}-post.png`)).toEqual({ width: 1080, height: 1350 });
      if (i === 1) card1PngBytes = pngBuf;
    }

    const blankPage = await context.newPage();
    try {
      await blankPage.goto('about:blank');
      const cornerAlpha = await blankPage.evaluate(async (bytes) => {
        const blob = new Blob([new Uint8Array(bytes)], { type: 'image/png' });
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, 1, 1).data[3];
      }, Array.from(card1PngBytes!));
      expect(cornerAlpha).toBe(255);
    } finally {
      await blankPage.close();
    }

    await storyBtn.click();
    await expect(page.locator('#card-1')).toHaveAttribute('data-format', 'story');

    const [storyZipDownload] = await Promise.all([
      page.waitForEvent('download'),
      downloadAllBtn.click(),
    ]);
    const storyZipPath = await storyZipDownload.path();
    expect(storyZipPath).toBeTruthy();

    const storyZip = await JSZip.loadAsync(readFileSync(storyZipPath!));
    for (let i = 1; i <= 9; i++) {
      const entry = storyZip.file(`wrapped-${i}-story.png`);
      expect(entry, `Missing wrapped-${i}-story.png in zip`).toBeTruthy();
      const pngBuf = await entry!.async('nodebuffer');
      expect(readPngDimensions(pngBuf, `wrapped-${i}-story.png`)).toEqual({ width: 1080, height: 1920 });
    }
  });

  test('Share handles AbortError without download, shows Shared on success, and Share all passes 9 files', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as {
        __shareMode: 'abort' | 'success';
        __shareCalls: Array<{ count: number; names: string[] }>;
      };
      w.__shareMode = 'abort';
      w.__shareCalls = [];

      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          w.__shareCalls.push({
            count: data.files?.length ?? 0,
            names: (data.files ?? []).map((file) => file.name),
          });
          if (w.__shareMode === 'abort') {
            throw new DOMException('Share cancelled', 'AbortError');
          }
        },
      });
    });

    let downloadTriggered = false;
    page.on('download', () => {
      downloadTriggered = true;
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await expect(page.locator('[data-card]')).toHaveCount(9);

    const shareOverviewBtn = page.getByRole('button', { name: 'Share Overview' });
    await shareOverviewBtn.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shareCalls: unknown[] }).__shareCalls.length)).toBe(1);
    await expect(shareOverviewBtn).toBeEnabled();
    expect(downloadTriggered).toBe(false);

    const statusTextsAfterAbort = await page.locator('[data-share-status]').allInnerTexts();
    expect(statusTextsAfterAbort.join(' ')).not.toMatch(/Saved|Shared/i);

    await page.evaluate(() => {
      const w = window as unknown as { __shareMode: string; __shareCalls: unknown[] };
      w.__shareMode = 'success';
      w.__shareCalls.length = 0;
    });

    await shareOverviewBtn.click();
    await expect(page.locator('[data-share-status]').first()).toHaveText('Shared');

    await page.evaluate(() => {
      (window as unknown as { __shareCalls: unknown[] }).__shareCalls.length = 0;
    });
    await page.getByRole('button', { name: /^Share( all)? \d+ cards?$/ }).click();

    await expect.poll(() => page.evaluate(() => (window as unknown as { __shareCalls: unknown[] }).__shareCalls.length)).toBe(1);
    const shareAllCalls = await page.evaluate(
      () => (window as unknown as { __shareCalls: Array<{ count: number; names: string[] }> }).__shareCalls
    );
    expect(shareAllCalls).toHaveLength(1);
    expect(shareAllCalls[0].count).toBe(9);
  });

  test('Card zoom dialog renders full-screen preview image and closes', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await expect(page.locator('[data-card]')).toHaveCount(9);

    await page.getByRole('button', { name: 'Open Overview full screen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Card preview' });
    await expect(dialog).toBeVisible();

    const previewImg = dialog.locator('img');
    await expect(previewImg).toBeVisible();
    await expect.poll(() => previewImg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  });

  test('Inter and Space Grotesk fonts are loaded and applied to card headings', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await expect(page.locator('#card-1 h2')).toBeVisible();

    const fontInfo = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = Array.from(document.fonts)
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family);
      const h2 = document.querySelector('#card-1 h2');
      const computedFamily = h2 ? getComputedStyle(h2).fontFamily : '';
      return { loaded, computedFamily };
    });

    expect(fontInfo.loaded.some((family) => /inter/i.test(family))).toBe(true);
    expect(fontInfo.loaded.some((family) => /space.?grotesk/i.test(family))).toBe(true);
    const primaryFont = fontInfo.computedFamily.split(',')[0]?.replace(/['"]/g, '').trim() ?? '';
    expect(primaryFont).toBeTruthy();
    expect(primaryFont).not.toMatch(/^(system-ui|ui-sans-serif|sans-serif|serif|arial|helvetica|times|times new roman|segoe ui|-apple-system|blinkmacsystemfont)$/i);
  });

  test('Open Graph meta tags respect NEXT_PUBLIC_SITE_URL', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    const ogImage = page.locator('meta[property="og:image"]');
    if ((process.env.NEXT_PUBLIC_SITE_URL ?? '').trim()) {
      await expect(ogImage).toHaveCount(1);
    } else {
      await expect(ogImage).toHaveCount(0);
    }
  });
});
