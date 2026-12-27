import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import {
  assertTouchTargets,
  createBigChatTempFile,
  createSolidPngBuffer,
  readPngFileDimensions,
  waitForResultsReady,
} from './helpers';

const ANDROID_FIXTURE = path.resolve(process.cwd(), 'fixtures/chats/android-24h-dmy.txt');
const TWO_PERSON_FIXTURE = path.resolve(process.cwd(), 'fixtures/chats/two-person.txt');
const EXPECTED_JSON_PATH = path.resolve(process.cwd(), 'fixtures/chats/expected.json');

interface ExpectedFixtureEntry {
  memberList: string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildForbiddenNamePatterns(memberList: string[]): RegExp[] {
  const patterns: RegExp[] = [];
  for (const rawName of memberList) {
    const trimmed = rawName.trim();
    if (!trimmed) continue;
    patterns.push(new RegExp(escapeRegExp(trimmed), 'i'));

    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 7) {
      patterns.push(new RegExp(escapeRegExp(digits)));
      patterns.push(new RegExp(escapeRegExp(digits.slice(-10))));
    }

    for (const part of trimmed.split(/\s+/)) {
      if (part.length >= 3 && !/^\+?\d+$/.test(part)) {
        patterns.push(new RegExp(`\\b${escapeRegExp(part)}\\b`, 'i'));
      }
    }
  }
  return patterns;
}

test.describe('Sprint v1.1 browser tests', () => {
  test('3. Sample bug: card 2 others row displays "9 people"', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    await expect(page.locator('#card-2 [data-others-row]')).toContainText('9 people');
  });

  test('4. Parse summary and date format re-parse behaviour', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    const summary = page.locator('[data-parse-summary]');
    await expect(summary).toBeVisible();
    await expect(summary).toContainText(/Read [\d,]+ messages from \d+ members/);
    await expect(summary).toContainText(/Skipped [\d,]+ system lines?/);
    await expect(page.getByRole('button', { name: 'Looks wrong? Change date format' })).toBeVisible();
    await expect(page.locator('[data-date-order-notice]')).not.toBeVisible();

    await page.getByRole('button', { name: /Start over/i }).click();
    await page.getByTestId('chat-file-input').setInputFiles(TWO_PERSON_FIXTURE);
    await waitForResultsReady(page, 9);

    await expect(page.locator('[data-date-order-notice]')).toBeVisible();
    const rangeEl = page.locator('header > p').first();
    const rangeBefore = (await rangeEl.innerText()).trim();

    await page.evaluate(() => {
      const grid = document.querySelector('[data-cards-grid]');
      const transitions: string[] = [];
      if (grid) {
        transitions.push(grid.getAttribute('aria-busy') ?? '');
        const observer = new MutationObserver(() => {
          transitions.push(grid.getAttribute('aria-busy') ?? '');
        });
        observer.observe(grid, { attributes: true, attributeFilter: ['aria-busy'] });
        (window as unknown as { __busyAudit: () => string[] }).__busyAudit = () => {
          observer.disconnect();
          return transitions;
        };
      }
    });

    const dateFormatGroup = page.getByRole('group', { name: 'Date format' });
    await dateFormatGroup.locator('label', { hasText: 'Month first (12/31/24)' }).click();

    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    await expect(rangeEl).not.toHaveText(rangeBefore);

    const transitions = await page.evaluate(() =>
      (window as unknown as { __busyAudit: () => string[] }).__busyAudit()
    );
    const trueIdx = transitions.indexOf('true');
    const falseAfterTrueIdx = transitions.indexOf('false', trueIdx + 1);
    expect(trueIdx).toBeGreaterThanOrEqual(0);
    expect(falseAfterTrueIdx).toBeGreaterThan(trueIdx);
    await expect(dateFormatGroup.getByRole('radio', { name: 'Month first (12/31/24)' })).toBeChecked();
  });

  test('5. People picker, Full mask preservation, range update, and Share my card', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as {
        __shareCalls: Array<{ count: number; names: string[] }>;
      };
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
            names: (data.files ?? []).map((f) => f.name),
          });
        },
      });
    });

    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    const chips = page.locator('[data-people-picker] [data-person-id]');
    const firstChip = chips.first();
    const personId = await firstChip.getAttribute('data-person-id');
    expect(personId).toBeTruthy();
    const chipName = ((await firstChip.getAttribute('title')) || (await firstChip.innerText())).trim();

    await firstChip.click();
    await waitForResultsReady(page, 10);
    await expect(page.locator('#card-10')).toBeVisible();
    await expect(page.locator('#card-10')).toContainText(chipName);

    const selectedChip = page.locator(`[data-people-picker] [data-person-id="${personId}"]`);
    await expect(selectedChip).toHaveAttribute('aria-pressed', 'true');

    await page.getByLabel('Hide names').selectOption('mask');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    await expect(selectedChip).toHaveAttribute('aria-pressed', 'true');

    const maskedChipTexts = await chips.allInnerTexts();
    expect(maskedChipTexts.length).toBeGreaterThan(0);
    for (const text of maskedChipTexts) {
      expect(text).toMatch(/Member \d+/);
    }
    await expect(page.locator('#card-10')).toContainText(/Member \d+/);

    const card10LatestYear = await page.locator('#card-10').innerText();
    await page.getByRole('group', { name: 'Date range' }).getByRole('button', { name: 'All time' }).click();
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    const card10AllTime = await page.locator('#card-10').innerText();
    expect(card10AllTime).not.toBe(card10LatestYear);

    await page.getByRole('button', { name: 'Share my card' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shareCalls: unknown[] }).__shareCalls.length)).toBe(1);
    const shareCalls = await page.evaluate(
      () => (window as unknown as { __shareCalls: Array<{ count: number; names: string[] }> }).__shareCalls
    );
    expect(shareCalls).toEqual([{ count: 1, names: ['wrapped-10-post.png'] }]);
  });

  test('6. Include toggles control bulk Download count and zip PNG entries', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    await page.locator('label:has([data-include-toggle="7"])').click();
    await expect(page.locator('[data-include-toggle="7"]')).not.toBeChecked();

    const download8Btn = page.getByRole('button', { name: 'Download 8 cards' });
    await expect(download8Btn).toBeVisible();
    const [zip8Download] = await Promise.all([page.waitForEvent('download'), download8Btn.click()]);
    const zip8Path = await zip8Download.path();
    expect(zip8Path).toBeTruthy();

    const zip8 = await JSZip.loadAsync(readFileSync(zip8Path!));
    const zip8Pngs = Object.keys(zip8.files).filter((name) => name.endsWith('.png'));
    expect(zip8Pngs).toHaveLength(8);
    expect(zip8.file('wrapped-7-post.png')).toBeNull();

    await page.locator('[data-people-picker] [data-person-id]').first().click();
    await waitForResultsReady(page, 10);

    const toggle10 = page.locator('[data-include-toggle="10"]');
    const toggle10Label = page.locator('label:has([data-include-toggle="10"])');
    if (await toggle10.isChecked()) {
      await toggle10Label.click();
      await expect(toggle10).not.toBeChecked();
    }
    await toggle10Label.click();
    await expect(toggle10).toBeChecked();

    const download9Btn = page.getByRole('button', { name: 'Download 9 cards' });
    await expect(download9Btn).toBeVisible();
    const [zip9Download] = await Promise.all([page.waitForEvent('download'), download9Btn.click()]);
    const zip9Path = await zip9Download.path();
    expect(zip9Path).toBeTruthy();

    const zip9 = await JSZip.loadAsync(readFileSync(zip9Path!));
    const zip9Pngs = Object.keys(zip9.files).filter((name) => name.endsWith('.png'));
    expect(zip9Pngs).toHaveLength(9);
    expect(zip9.file('wrapped-7-post.png')).toBeNull();
    expect(zip9.file('wrapped-10-post.png')).toBeTruthy();
  });

  test('7. Cover editor updates title, group photo, PNG export, and Pastel #FFFF00 contrast guard', async ({ page, context }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    await page.getByRole('button', { name: 'Edit cover card' }).click();
    await page.getByRole('textbox', { name: 'Group name on cards' }).fill('Weekend Trip Squad');
    await expect(page.locator('h1')).toHaveText('Weekend Trip Squad');
    await expect(page.locator('#card-1')).toContainText('Weekend Trip Squad');

    const pngBuffer = await createSolidPngBuffer(context);
    await page.getByTestId('cover-photo-input').setInputFiles({
      name: 'group-photo.png',
      mimeType: 'image/png',
      buffer: pngBuffer,
    });

    const coverImg = page.locator('#card-1 [data-cover-photo]');
    await expect(coverImg).toBeVisible();
    await expect.poll(async () => (await coverImg.getAttribute('src')) ?? '').toMatch(/^data:image\/jpeg/);

    const [card1Download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PNG: Overview' }).click(),
    ]);
    const card1Path = await card1Download.path();
    expect(card1Path).toBeTruthy();
    expect(readPngFileDimensions(card1Path!)).toEqual({ width: 1080, height: 1350 });

    await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Pastel' }).click();
    await page.locator('input[type="color"]').fill('#ffff00');
    await expect(page.locator('[data-accent-adjusted]')).toBeVisible();
  });

  test('8. Privacy: only the one-word counter is sent, zero console/page errors, and Full mask hides all fixture senders', async ({
    page,
    context,
    baseURL,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto('/');
    await expect(page.getByTestId('chat-file-input')).toBeAttached();
    await page.waitForLoadState('networkidle');

    const expectedOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
    const unexpectedRequests: string[] = [];
    const onRequest = (req: { url: () => string; method: () => string; postData: () => string | null }) => {
      const rawUrl = req.url();
      const url = new URL(rawUrl);
      const isLocalInBrowserUrl =
        req.method() === 'GET' &&
        (url.protocol === 'data:' || (url.protocol === 'blob:' && rawUrl.startsWith(`blob:${expectedOrigin}/`)));
      const isSameOriginStatic =
        req.method() === 'GET' &&
        url.origin === expectedOrigin &&
        (/^\/(_next\/static|icons)\//.test(url.pathname) ||
          url.pathname === '/sw.js' ||
          url.pathname === '/manifest.webmanifest');
      if (!isLocalInBrowserUrl && !isSameOriginStatic) {
        unexpectedRequests.push(`${req.method()} ${rawUrl} ${req.postData()}`);
      }
    };

    const pngBuffer = await createSolidPngBuffer(context);
    page.on('request', onRequest);

    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    await page.locator('[data-people-picker] [data-person-id]').first().click();
    await waitForResultsReady(page, 10);

    await page.getByRole('button', { name: 'Looks wrong? Change date format' }).click();
    await page.getByRole('group', { name: 'Date format' }).locator('label', { hasText: 'Month first (12/31/24)' }).click();
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');

    await page.getByRole('button', { name: 'Edit cover card' }).click();
    await page.getByTestId('cover-photo-input').setInputFiles({
      name: 'group-photo.png',
      mimeType: 'image/png',
      buffer: pngBuffer,
    });
    await expect(page.locator('#card-1 [data-cover-photo]')).toBeVisible();

    await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /^Download( all)? \d+ cards?$/ }).click(),
    ]);

    await page.getByLabel('Hide names').selectOption('mask');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    page.off('request', onRequest);

    // One word to the counter is all that may leave, however much is changed afterwards.
    expect(unexpectedRequests).toEqual([`POST ${expectedOrigin}/api/count wrap`]);

    const expectedJson = JSON.parse(readFileSync(EXPECTED_JSON_PATH, 'utf8')) as Record<string, ExpectedFixtureEntry>;
    const forbiddenPatterns = buildForbiddenNamePatterns(expectedJson['android-24h-dmy.txt'].memberList);

    const cards = page.locator('[data-card]');
    const cardCount = await cards.count();
    expect(cardCount).toBe(10);
    for (let i = 0; i < cardCount; i++) {
      const card = cards.nth(i);
      const innerText = await card.innerText();
      const ariaLabel = (await card.getAttribute('aria-label')) ?? '';
      for (const pattern of forbiddenPatterns) {
        expect(innerText, `Card ${i + 1} innerText matched ${pattern}`).not.toMatch(pattern);
        expect(ariaLabel, `Card ${i + 1} aria-label matched ${pattern}`).not.toMatch(pattern);
      }
    }

    const chipRowText = await page.locator('[data-people-picker]').innerText();
    for (const pattern of forbiddenPatterns) {
      expect(chipRowText, `Chip row matched ${pattern}`).not.toMatch(pattern);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('9. Speed: 100,001-line chat renders #card-1 within 4,000 ms', async ({ page }) => {
    const tmpFile = createBigChatTempFile(100001, 'chat-wrapped-speed');

    try {
      await page.goto('/');
      await expect(page.getByTestId('chat-file-input')).toBeAttached();
      await page.waitForLoadState('networkidle');

      const startedAt = performance.now();
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await expect(page.locator('#card-1')).toBeVisible({ timeout: 15_000 });
      const elapsedMs = Math.round(performance.now() - startedAt);

      console.log(`[PERF] 100,001-line pick to #card-1 visible: ${elapsedMs} ms`);
      expect(elapsedMs).toBeLessThanOrEqual(4_000);
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });

  test('10. Accessibility: touch targets, image alt rules, and zoom aria-describedby', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    try {
      await page.goto('/');
      await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
      await waitForResultsReady(page, 9);

      await page.getByRole('button', { name: 'Looks wrong? Change date format' }).click();
      await page.getByRole('button', { name: 'Edit cover card' }).click();

      const pngBuffer = await createSolidPngBuffer(context);
      await page.getByTestId('cover-photo-input').setInputFiles({
        name: 'group-photo.png',
        mimeType: 'image/png',
        buffer: pngBuffer,
      });
      await expect(page.locator('#card-1 [data-cover-photo]')).toBeVisible();

      await page.locator('[data-people-picker] [data-person-id]').first().click();
      await waitForResultsReady(page, 10);

      await assertTouchTargets(page, 'results-cover-editor-and-person');

      const imgProblems = await page.evaluate(() => {
        const problems: string[] = [];
        for (const img of Array.from(document.querySelectorAll('img'))) {
          const alt = img.getAttribute('alt');
          const card = img.closest('[data-card][role="img"]');
          if (card) {
            const cardLabel = card.getAttribute('aria-label')?.trim() ?? '';
            if (alt !== '' || !cardLabel) {
              problems.push(`Card img invalid: alt=${JSON.stringify(alt)}, card aria-label=${JSON.stringify(cardLabel)}`);
            }
          } else if (!alt || !alt.trim()) {
            problems.push(`Non-card img missing non-empty alt: src=${img.getAttribute('src')?.slice(0, 40)}`);
          }
        }
        return problems;
      });
      expect(imgProblems).toEqual([]);

      const zoomButtons = page.getByRole('button', { name: /^Open .+ full screen$/ });
      await expect(zoomButtons).toHaveCount(10);
      const describedByProblems = await page.evaluate(() => {
        const problems: string[] = [];
        const buttons = Array.from(document.querySelectorAll('button')).filter((btn) =>
          /^Open .+ full screen$/.test((btn.getAttribute('aria-label') || btn.textContent || '').trim())
        );
        for (const btn of buttons) {
          const id = btn.getAttribute('aria-describedby');
          if (!id) {
            problems.push(`Zoom button "${btn.getAttribute('aria-label')}" missing aria-describedby`);
            continue;
          }
          if (!document.getElementById(id)) {
            problems.push(`Zoom button "${btn.getAttribute('aria-label')}" aria-describedby="${id}" not found`);
          }
        }
        return problems;
      });
      expect(describedByProblems).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
