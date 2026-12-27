import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { waitForResultsReady } from './helpers';

const CHAT = path.resolve(process.cwd(), 'fixtures/chats/android-24h-dmy.txt');
const PIXEL_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

const openSample = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try with sample group chat' }).click();
  await waitForResultsReady(page, 9);
};
const landing = (page: Page) => page.getByRole('button', { name: 'Choose chat file' });

test.describe('Share all on slow phones', () => {
  test('a tap that got too old offers Share now instead of downloading, until the deck changes', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __refuse: boolean; __shared: string[][] };
      w.__refuse = true;
      w.__shared = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          if (w.__refuse) throw new DOMException('Must be handling a user gesture', 'NotAllowedError');
          w.__shared.push((data.files ?? []).map((file) => file.name));
        },
      });
    });
    let downloads = 0;
    page.on('download', () => { downloads += 1; });
    await openSample(page);

    const shareAll = page.getByRole('button', { name: 'Share all 9 cards' });
    const shareNow = page.getByRole('button', { name: 'Share now' });
    await shareAll.click();
    await expect(page.getByRole('button', { name: /^Making \d of 9…$/ })).toBeVisible();
    await expect(shareNow).toBeEnabled();
    await expect(page.getByText('Your cards are ready. Tap Share now.')).toBeVisible();

    // The prepared cards belong to one look: changing it goes back to the start.
    const format = page.getByRole('group', { name: 'Format' });
    await format.getByRole('button', { name: 'Story' }).click();
    await expect(shareAll).toBeVisible();
    await format.getByRole('button', { name: 'Post' }).click();

    await page.evaluate(() => { (window as unknown as { __refuse: boolean }).__refuse = false; });
    await shareNow.click();
    await expect(page.getByText('Shared', { exact: true }).first()).toBeVisible();
    await expect(shareAll).toBeVisible();
    const shared = await page.evaluate(() => (window as unknown as { __shared: string[][] }).__shared);
    expect(shared).toEqual([Array.from({ length: 9 }, (_, i) => `wrapped-${i + 1}-post.png`)]);
    expect(downloads).toBe(0);
  });
});

test.describe('Back button', () => {
  test('asks before losing cards from a real file, and stays when the answer is no', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles(CHAT);
    await waitForResultsReady(page, 9);

    const answers = [false, true];
    const asked: string[] = [];
    page.on('dialog', (dialog) => {
      asked.push(dialog.message());
      return answers.shift() ? dialog.accept() : dialog.dismiss();
    });

    await page.evaluate(() => history.back());
    await expect.poll(() => asked.length).toBe(1);
    await expect(page.locator('[data-card]')).toHaveCount(9);

    await page.evaluate(() => history.back());
    await expect(landing(page)).toBeVisible();
    expect(asked).toHaveLength(2);
    expect(asked[0]).toContain('Leave your cards?');
  });

  test('closes what is open first, then returns from the sample without asking', async ({ page }) => {
    const asked: string[] = [];
    page.on('dialog', (dialog) => { asked.push(dialog.message()); return dialog.dismiss(); });
    await openSample(page);

    await page.getByRole('button', { name: 'Open Overview full screen' }).click();
    const zoom = page.getByRole('dialog', { name: 'Card preview' });
    await expect(zoom).toBeVisible();
    await page.evaluate(() => history.back());
    await expect(zoom).toBeHidden();
    await expect(page.locator('[data-card]')).toHaveCount(9);

    await page.getByRole('button', { name: 'Play story' }).click();
    await expect(page.locator('[data-story]')).toBeVisible();
    await page.evaluate(() => history.back());
    await expect(page.locator('[data-story]')).toHaveCount(0);
    await expect(page.locator('[data-card]')).toHaveCount(9);

    await page.evaluate(() => history.back());
    await expect(landing(page)).toBeVisible();
    expect(asked).toEqual([]);
  });

  test('Start over leaves no dead entry behind: the next Back leaves the site', async ({ page }) => {
    await page.goto('about:blank');
    await openSample(page);
    await page.getByRole('button', { name: /Start over/ }).click();
    await expect(landing(page)).toBeVisible();
    await page.waitForTimeout(300);
    await page.goBack();
    expect(page.url()).toBe('about:blank');
  });
});

test.describe('Export guide on Android', () => {
  test.use({ userAgent: PIXEL_UA });

  test('opens on the Android steps and says where to save the file', async ({ page }) => {
    await page.goto('/');
    const guide = page.locator('#export-guide');
    await expect(guide.getByRole('tab', { name: 'Android' })).toHaveAttribute('aria-selected', 'true');
    await expect(guide).toContainText('save it to Drive or Files');
    await guide.getByRole('tab', { name: 'iPhone' }).click();
    await expect(guide.getByRole('tab', { name: 'iPhone' })).toHaveAttribute('aria-selected', 'true');
  });
});
