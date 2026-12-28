import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { readFileSync, rmSync } from 'node:fs';
import { createBigChatTempFile, openCardEditor, readPngDimensions, readPngFileDimensions, waitForResultsReady } from './helpers';

test.describe('Frontend sprint: results, mobile carousel, story viewer, and per-card actions', () => {
  test('1b. Show {title} checkbox label and Share primary button styling', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    const showOverview = page.getByRole('checkbox', { name: 'Show Overview' });
    await expect(showOverview).toHaveAttribute('data-include-toggle', '1');
    await expect(showOverview).toBeChecked();

    const shareBtn = page.getByRole('button', { name: 'Share Overview' });
    const downloadBtn = page.getByRole('button', { name: 'Download Overview as PNG' });
    const shareBg = await shareBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    const downloadBg = await downloadBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(shareBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(downloadBg).toBe('rgba(0, 0, 0, 0)');
  });

  test('7a. Mobile results at 360x640: snap carousel, dots, Previous/Next, swipe, Customize sheet focus trap & inert action bar', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

    const slot1Box = await page.locator('[data-card-slot="1"]').boundingBox();
    const slot2Box = await page.locator('[data-card-slot="2"]').boundingBox();
    expect(slot1Box).not.toBeNull();
    expect(slot2Box).not.toBeNull();
    expect(slot1Box!.width).toBeLessThanOrEqual(360);
    expect(slot2Box!.x).toBeGreaterThanOrEqual(350);

    const dotsWrap = page.locator('[data-card-dots]');
    await expect(dotsWrap).toBeVisible();
    await expect(dotsWrap.locator('[data-card-dot]')).toHaveCount(9);
    await expect(dotsWrap).toContainText('1 of 9');
    await expect(dotsWrap.locator('[data-card-dot]').nth(0)).toHaveAttribute('data-current', 'true');

    await page.getByRole('button', { name: 'Next card' }).click();
    await expect(dotsWrap).toContainText('2 of 9');
    await expect(dotsWrap.locator('[data-card-dot]').nth(1)).toHaveAttribute('data-current', 'true');

    await page.getByRole('button', { name: 'Previous card' }).click();
    await expect(dotsWrap).toContainText('1 of 9');

    await page.locator('[data-cards-grid]').evaluate((el) => {
      el.scrollBy({ left: 360, behavior: 'instant' });
    });
    await expect(dotsWrap).toContainText('2 of 9');

    const customizeBtn = page.getByRole('button', { name: 'Customize' });
    await customizeBtn.click();

    const sheet = page.getByRole('dialog', { name: 'Customize cards' });
    await expect(sheet).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

    await expect(page.locator('[data-action-bar]')).toHaveAttribute('inert', '');

    const insideInitial = await page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      return Boolean(dialog && dialog.contains(document.activeElement));
    });
    expect(insideInitial).toBe(true);

    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      // A native modal dialog hands focus to the browser's own UI after its last control (document.body here),
      // then wraps back in. What must never happen is focus landing on a page element behind the sheet.
      const reachedBehindSheet = await page.evaluate(() => {
        const dialog = document.querySelector('dialog[open]');
        const active = document.activeElement;
        return !dialog || (active !== document.body && !dialog.contains(active));
      });
      expect(reachedBehindSheet, `Tab ${i + 1} reached the page behind the Customize sheet`).toBe(false);
    }

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(customizeBtn).toBeFocused();
    await expect(page.locator('[data-action-bar]')).not.toHaveAttribute('inert', '');
  });

  test('7b. Desktop results at 1280x800 keep grid and 360x640 has no overflow on 100,001-line chat', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    const gridDisplay = await page.locator('[data-cards-grid]').evaluate((el) => getComputedStyle(el).display);
    expect(gridDisplay).toBe('grid');
    await expect(page.locator('[data-card-dots]')).toBeHidden();
    await expect(page.locator('[data-action-bar]')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 1280)).toBe(true);

    const tmpFile = createBigChatTempFile(100001, 'chat-wrapped-fe-mobile-100k');
    try {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.goto('/');
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await waitForResultsReady(page, 9);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });

  test('8a. Story viewer: Story format, progressbar, keyboard & stage taps, overflow lock, and Esc/Close focus return', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    const playBtn = page.getByRole('button', { name: 'Play story' });
    await playBtn.click();

    const dialog = page.getByRole('dialog', { name: 'Story' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-card-story]')).toHaveAttribute('data-format', 'story');
    await expect(page.locator('[data-card]')).toHaveCount(9);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

    const bar = dialog.locator('[data-story-progress]');
    await expect(bar).toHaveAttribute('role', 'progressbar');
    await expect(bar).toHaveAttribute('aria-valuemin', '1');
    await expect(bar).toHaveAttribute('aria-valuemax', '9');
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    await page.keyboard.press('ArrowRight');
    await expect(bar).toHaveAttribute('aria-valuenow', '2');
    await page.keyboard.press('ArrowLeft');
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    const stageBox = (await dialog.locator('> div').nth(1).boundingBox())!;
    await page.mouse.click(stageBox.x + stageBox.width * 0.8, stageBox.y + stageBox.height * 0.5);
    await expect(bar).toHaveAttribute('aria-valuenow', '2');

    await page.mouse.click(stageBox.x + stageBox.width * 0.15, stageBox.y + stageBox.height * 0.5);
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(playBtn).toBeFocused();

    await playBtn.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close story' }).click();
    await expect(dialog).toBeHidden();
    await expect(playBtn).toBeFocused();
  });

  test('8b. Story viewer: pointer hold pauses, Pause button pauses and resumes, and auto-advance works after ~6s', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    await page.getByRole('button', { name: 'Play story' }).click();
    const dialog = page.getByRole('dialog', { name: 'Story' });
    const bar = dialog.locator('[data-story-progress]');
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    // Hold pointer (> 250 ms) pauses without advancing on release
    const stageBox = (await dialog.locator('> div').nth(1).boundingBox())!;
    await page.mouse.move(stageBox.x + stageBox.width * 0.5, stageBox.y + stageBox.height * 0.5);
    await page.mouse.down();
    await page.waitForTimeout(400);
    const heldStates = await page.evaluate(() => document.getAnimations().map((a) => a.playState));
    expect(heldStates).toContain('paused');
    await page.mouse.up();
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    // Visible Pause button pauses and prevents auto-advance
    const pauseBtn = dialog.getByRole('button', { name: 'Pause' });
    await pauseBtn.click();
    const resumeBtn = dialog.getByRole('button', { name: 'Resume' });
    await expect(resumeBtn).not.toHaveAttribute('aria-pressed');
    await page.waitForTimeout(6500);
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    // Resume allows ~6s auto-advance
    await resumeBtn.click();
    await expect(bar).toHaveAttribute('aria-valuenow', '2', { timeout: 8000 });
  });

  test('8c. Story viewer: skips hidden cards and follows custom card order', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    await page.locator('label:has([data-include-toggle="2"])').click();
    await openCardEditor(page, 'Night owl');
    await page.getByRole('button', { name: 'Move Night owl earlier' }).click();

    await page.getByRole('button', { name: 'Play story' }).click();
    const dialog = page.getByRole('dialog', { name: 'Story' });
    const bar = dialog.locator('[data-story-progress]');
    const live = dialog.locator('p[role="status"]');

    await expect(bar).toHaveAttribute('aria-valuemax', '8');
    await expect(live).toHaveText('Overview, card 1 of 8');

    await page.keyboard.press('ArrowRight');
    await expect(live).toHaveText('Night owl, card 2 of 8');

    const seen: string[] = [];
    for (let i = 2; i <= 8; i++) {
      seen.push((await live.innerText()).trim());
      if (i < 8) await page.keyboard.press('ArrowRight');
    }
    expect(seen.join('\n')).not.toContain('Chatterbox');
  });

  test('8d. Story viewer: reducedMotion does not auto-advance and hides Pause button', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.goto('/');
      await page.getByRole('button', { name: 'Try with sample group chat' }).click();
      await waitForResultsReady(page, 9);

      await page.getByRole('button', { name: 'Play story' }).click();
      const dialog = page.getByRole('dialog', { name: 'Story' });
      const bar = dialog.locator('[data-story-progress]');
      await expect(dialog.getByRole('button', { name: /Pause|Resume/i })).toHaveCount(0);

      await page.waitForTimeout(7000);
      await expect(bar).toHaveAttribute('aria-valuenow', '1');

      await dialog.getByRole('button', { name: 'Next' }).click();
      await expect(bar).toHaveAttribute('aria-valuenow', '2');
    } finally {
      await context.close();
    }
  });

  test('9. Per-card actions: hide, move later (grid, zip, share order, live announcer, focus), edit and reset headline', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shareFiles: string[] };
      w.__shareFiles = [];
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          w.__shareFiles = (data.files ?? []).map((f) => f.name);
        },
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    // Edit headline on card 2 (max 32 graphemes enforced, group label includes position/total, PNG size, reset)
    await expect(page.locator('[data-card-slot="2"]')).toHaveAttribute('aria-label', 'Chatterbox, card 2 of 9');
    await openCardEditor(page, 'Chatterbox');
    const headlineInput = page.getByRole('textbox', { name: 'Headline' });
    await headlineInput.fill('W'.repeat(45));
    const expectedHeadline = 'W'.repeat(32);
    await expect(page.locator('#card-2 h2[data-custom-headline]')).toHaveText(expectedHeadline);
    expect(await page.locator('#card-2').getAttribute('aria-label')).toContain(`Headline: "${expectedHeadline}"`);

    const [card2Download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download Chatterbox as PNG' }).click(),
    ]);
    const card2Path = await card2Download.path();
    expect(card2Path).toBeTruthy();
    expect(readPngFileDimensions(card2Path!)).toEqual({ width: 1080, height: 1350 });

    await page.getByRole('button', { name: 'Reset headline' }).click();
    await expect(page.locator('#card-2 h2[data-custom-headline]')).toHaveCount(0);

    // Hide card 7 -> dimmed + Hidden chip + bulk count drops + zip excludes card 7
    const showAwards = page.getByRole('checkbox', { name: 'Show Group awards' });
    await expect(showAwards).toHaveAttribute('data-include-toggle', '7');
    await expect(showAwards).toBeChecked();
    await page.locator('label:has([data-include-toggle="7"])').click();
    await expect(showAwards).not.toBeChecked();
    await expect(page.locator('[data-card-slot="7"]')).toContainText('Hidden');
    await expect(page.locator('[data-card-slot="7"] .opacity-50')).toHaveCount(1);

    const download8Btn = page.getByRole('button', { name: 'Download 8 cards' });
    await expect(download8Btn).toBeVisible();
    const [zip8Download] = await Promise.all([page.waitForEvent('download'), download8Btn.click()]);
    const zip8 = await JSZip.loadAsync(readFileSync((await zip8Download.path())!));
    expect(zip8.file('wrapped-7-post.png')).toBeNull();
    expect(Object.keys(zip8.files).filter((n) => n.endsWith('.png'))).toHaveLength(8);

    // Move card 1 later -> grid order, live announcer, focus preserved on move button, zip & share order follow
    await openCardEditor(page, 'Overview');
    const moveLaterBtn = page.getByRole('button', { name: 'Move Overview later' });
    await moveLaterBtn.click();

    const slotOrder = await page.locator('[data-cards-grid] > [data-card-slot]').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-card-slot'))
    );
    expect(slotOrder).toEqual(['2', '1', '3', '4', '5', '6', '7', '8', '9']);
    await expect(page.locator('[data-deck-announcer]')).toHaveText('Overview moved to position 2 of 8.');
    await expect(moveLaterBtn).toBeFocused();

    const [zipReorderedDownload] = await Promise.all([page.waitForEvent('download'), download8Btn.click()]);
    const zipReordered = await JSZip.loadAsync(readFileSync((await zipReorderedDownload.path())!));
    const zipEntries = Object.keys(zipReordered.files).filter((n) => n.endsWith('.png'));
    expect(zipEntries).toEqual([
      'wrapped-2-post.png',
      'wrapped-1-post.png',
      'wrapped-3-post.png',
      'wrapped-4-post.png',
      'wrapped-5-post.png',
      'wrapped-6-post.png',
      'wrapped-8-post.png',
      'wrapped-9-post.png',
    ]);
    const card1ReorderedPng = await zipReordered.file('wrapped-1-post.png')!.async('nodebuffer');
    expect(readPngDimensions(card1ReorderedPng)).toEqual({ width: 1080, height: 1350 });

    await page.getByRole('button', { name: 'Share 8 cards' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shareFiles: string[] }).__shareFiles)).toEqual(zipEntries);
  });
});
