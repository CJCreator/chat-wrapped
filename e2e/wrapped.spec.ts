import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  const signature = buf.subarray(0, 8);
  const expected = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!signature.equals(expected)) {
    throw new Error(`Downloaded file is not a valid PNG: ${filePath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test.describe('WhatsApp Chat Wrapped flows', () => {
  test('1. Sample flow renders nine cards and all results controls', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Try with sample group chat' }).click();

    const cards = page.locator('[data-card]');
    await expect(cards).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await expect(cards.nth(i)).toBeVisible();
    }

    await expect(page.getByRole('group', { name: 'Date range' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Format' })).toBeVisible();
    await expect(page.getByLabel('Hide names')).toBeVisible();
  });

  test('2. Upload flow parses android-dmy-24h.txt and displays nine cards with group title', async ({ page }) => {
    await page.goto('/');

    const fixturePath = path.resolve(process.cwd(), 'fixtures/parse/android-dmy-24h.txt');
    await page.getByTestId('chat-file-input').setInputFiles(fixturePath);

    const cards = page.locator('[data-card]');
    await expect(cards).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      await expect(cards.nth(i)).toBeVisible();
    }

    const heading = page.locator('h1');
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText(/Your Group Chat|android-dmy-24h/i);
    await expect(page.locator('#card-1')).toContainText(/Your Group Chat|android-dmy-24h/i);
  });

  test('3. PNG sizes export card 1 at exactly 1080x1350 (post) and 1080x1920 (story)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await expect(page.locator('#card-1')).toBeVisible();

    const downloadBtn = page.getByRole('button', { name: 'Download Overview as PNG' });

    const [postDownload] = await Promise.all([
      page.waitForEvent('download'),
      downloadBtn.click(),
    ]);
    const postPath = await postDownload.path();
    expect(postPath).toBeTruthy();
    expect(readPngDimensions(postPath!)).toEqual({ width: 1080, height: 1350 });

    await page.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'Story' }).click();
    await expect(page.locator('#card-1')).toHaveAttribute('data-format', 'story');

    const [storyDownload] = await Promise.all([
      page.waitForEvent('download'),
      downloadBtn.click(),
    ]);
    const storyPath = await storyDownload.path();
    expect(storyPath).toBeTruthy();
    expect(readPngDimensions(storyPath!)).toEqual({ width: 1080, height: 1920 });
  });

  test('7. Cancel stops 100,001-line parse and does not show cards afterwards', async ({ page }) => {
    const tmpFile = path.join(os.tmpdir(), `chat-wrapped-cancel-${Date.now()}.txt`);
    execFileSync('node', [path.resolve(process.cwd(), 'scripts/make-big-chat.mjs'), tmpFile, '100001']);

    try {
      await page.goto('/');
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);

      const cancelButton = page.getByRole('button', { name: 'Cancel' });
      await expect(cancelButton).toBeVisible();
      await cancelButton.click();

      await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();
      await page.waitForTimeout(2000);
      await expect(page.locator('[data-card]')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });

  test('8. Invalid file shows plain-English error and Try again returns to landing', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'not-a-chat.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello world just plain words\nnothing resembling whatsapp timestamps\n'),
    });

    const alert = page.locator('p[role="alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/whatsapp|export|supported|read/i);

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: /Your group chat/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try with sample group chat' })).toBeVisible();
  });
});
