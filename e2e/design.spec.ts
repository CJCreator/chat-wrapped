import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { openCardEditor, waitForResultsReady } from './helpers';

test.describe.configure({ mode: 'parallel' });

const FIXTURE = path.resolve('fixtures/parse/android-dmy-24h.txt');

async function openSample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try with sample group chat' }).click();
  await waitForResultsReady(page, 9);
}

/** Standard CLS: the worst burst of shifts, leaving out those within half a second of a tap or key press. */
async function recordShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: { value: number; at: number; what: string }[] = [];
    (window as unknown as { __shifts: typeof shifts }).__shifts = shifts;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] };
        if (e.hadRecentInput) continue;
        const node = e.sources?.[0]?.node;
        shifts.push({ value: e.value, at: e.startTime, what: node instanceof Element ? node.outerHTML.slice(0, 90) : String(node?.nodeName) });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}
async function cls(page: Page) {
  const shifts = await page.evaluate(() => (window as unknown as { __shifts: { value: number; at: number; what: string }[] }).__shifts);
  let worst = 0, burst = 0, start = 0, last = -Infinity;
  for (const { value, at } of shifts) {
    if (at - last > 1000 || at - start > 5000) { burst = 0; start = at; }
    burst += value;
    last = at;
    worst = Math.max(worst, burst);
  }
  return { worst, shifts };
}

test.describe('Layout shift', () => {
  for (const { name, width, height, slow } of [
    { name: 'phone on slow 4G with a slow processor', width: 360, height: 740, slow: true },
    { name: 'desktop', width: 1280, height: 800, slow: false },
  ]) {
    test(`stays under 0.02 from first load to a saved card: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await recordShifts(page);
      if (slow) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 94_000 });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      }
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      // Not a tap, so the browser forgives nothing from here to the results.
      await page.getByTestId('chat-file-input').setInputFiles(FIXTURE);
      await waitForResultsReady(page, 9);
      await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Overview as PNG' }).click()]);
      await expect(page.locator('[data-share-status]').first()).toHaveText('Saved');
      await page.waitForTimeout(600);

      const { worst, shifts } = await cls(page);
      expect(worst, JSON.stringify(shifts, null, 1)).toBeLessThan(0.02);
    });
  }
});

/** Tabs through the page and reports every stop without a visible ring, or hidden under a bar or panel. */
async function auditFocus(page: Page, stops: number): Promise<{ problems: string[]; visited: number }> {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const id = (el.dataset.focusId ??= String(Math.random()));
      // A visually hidden checkbox or file input shows its ring on the label around it.
      const ringed = [el, el.closest('label')].find((e) => e && getComputedStyle(e).outlineStyle !== 'none' && parseFloat(getComputedStyle(e).outlineWidth) >= 2);
      const target = el.closest('label') ?? el;
      const box = target.getBoundingClientRect();
      const x = Math.min(innerWidth - 2, Math.max(1, box.left + box.width / 2));
      const visible = [0.15, 0.5, 0.85].some((part) => {
        const y = box.top + box.height * part;
        const hit = y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return !!hit && (target.contains(hit) || hit.contains(target));
      });
      return { id, name: `${el.tagName} "${(el.getAttribute('aria-label') || target.textContent || '').trim().slice(0, 40)}"`, ring: !!ringed, visible };
    });
    if (!stop) continue;
    if (seen.has(stop.id)) break;
    seen.add(stop.id);
    if (!stop.ring) problems.push(`no ring: ${stop.name}`);
    if (!stop.visible) problems.push(`covered: ${stop.name}`);
  }
  return { problems, visited: seen.size };
}

test.describe('Keyboard focus', () => {
  for (const mode of [
    { name: 'dark', colorScheme: 'dark' },
    { name: 'light', colorScheme: 'light' },
    { name: 'forced colours', colorScheme: 'dark', forcedColors: 'active' },
  ] as const) {
    // The last two are a 1280px window at 200% and 400% zoom.
    for (const viewport of [{ width: 1280, height: 800 }, { width: 360, height: 640 }, { width: 640, height: 400 }, { width: 320, height: 256 }]) {
      test(`always has a ring and is never covered: ${mode.name}, ${viewport.width}x${viewport.height}`, async ({ browser }) => {
        const context = await browser.newContext({
          viewport, colorScheme: mode.colorScheme, forcedColors: 'forcedColors' in mode ? mode.forcedColors : 'none', reducedMotion: 'reduce',
        });
        const page = await context.newPage();
        await page.goto('/');
        const landing = await auditFocus(page, 40);
        expect(landing.problems, 'landing').toEqual([]);
        expect(landing.visited).toBeGreaterThanOrEqual(14);

        await page.getByTestId('chat-file-input').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('not a chat') });
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
        const error = await auditFocus(page, 20);
        expect(error.problems, 'error').toEqual([]);
        expect(error.visited).toBeGreaterThanOrEqual(4);

        await openSample(page);
        await openCardEditor(page, 'Overview');
        await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        const results = await auditFocus(page, 110);
        expect(results.problems, 'results').toEqual([]);
        expect(results.visited).toBeGreaterThanOrEqual(50);

        // The box that opens after the first download lies over the page.
        await page.getByRole('button', { name: 'Download Overview as PNG' }).click();
        await expect(page.locator('[data-share-toast]')).toBeVisible();
        const withToast = await auditFocus(page, 110);
        expect(withToast.problems, 'results with the invite box').toEqual([]);
        await page.locator('[data-share-toast]').getByRole('button').first().click();

        if (viewport.width < 1024) {
          await page.getByRole('button', { name: 'Customize' }).click();
          await page.getByRole('button', { name: 'Edit cover card' }).click();
          const sheet = await auditFocus(page, 45);
          expect(sheet.problems, 'customize sheet').toEqual([]);
          expect(sheet.visited).toBeGreaterThanOrEqual(15);
          await page.keyboard.press('Escape');
        }

        await page.getByRole('button', { name: 'Play story' }).click();
        await expect(page.getByRole('dialog', { name: 'Story' })).toBeVisible();
        const story = await auditFocus(page, 10);
        expect(story.problems, 'story').toEqual([]);
        expect(story.visited).toBeGreaterThanOrEqual(3);
        await context.close();
      });
    }
  }

  test('skip link is the first stop and lands on the content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Choose chat file' })).toBeFocused();
  });

  test('the card preview keeps focus inside and gives it back', async ({ page }) => {
    await openSample(page);
    const open = page.getByRole('button', { name: 'Open Overview full screen' });
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'Card preview' });
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('dialog[open]'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });
});

/** Text cut off by its own box, controls outside the page, and sideways scrolling. */
async function auditReflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) problems.push(`page is ${root.scrollWidth}px wide in ${root.clientWidth}px`);
    for (const el of document.querySelectorAll<HTMLElement>('main *, [data-topbar] *, [data-action-bar] *, dialog[open] *, header *')) {
      if (el.closest('[data-card], [data-card-stack], [data-card-story], svg, .sr-only, [data-people-picker]')) continue;
      if (!el.getClientRects().length) continue;
      const css = getComputedStyle(el);
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
      const label = `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
      if (ownText && css.overflow !== 'visible' && css.webkitLineClamp === 'none' && css.position !== 'absolute' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
        problems.push(`cut off: ${label}`);
      }
      const slot = el.closest('[data-card-slot]');
      if (slot && el.getBoundingClientRect().right > slot.getBoundingClientRect().right + 1) problems.push(`spills out of its card: ${label}`);
      if (el.matches('button, a, select, input:not(.sr-only)') && !el.closest('[data-cards-grid]')) {
        const box = el.getBoundingClientRect();
        if (box.left < -1 || box.right > innerWidth + 1) problems.push(`off the side: ${label} (${Math.round(box.left)} to ${Math.round(box.right)})`);
      }
    }
    return problems;
  });
}

test.describe('Zoom and reflow', () => {
  for (const { name, width, height, textZoom, fontSize } of [
    { name: '200% zoom of a 1280px window', width: 640, height: 400 },
    { name: '400% zoom of a 1280px window', width: 320, height: 256 },
    { name: 'text-only zoom of 200% on a phone', width: 390, height: 844, textZoom: true },
    { name: 'text-only zoom of 200% on a desktop', width: 1280, height: 800, textZoom: true },
    { name: 'browser font size set to 32px on a phone', width: 390, height: 844, fontSize: 32 },
    { name: 'browser font size set to 32px on a desktop', width: 1280, height: 800, fontSize: 32 },
  ] as { name: string; width: number; height: number; textZoom?: boolean; fontSize?: number }[]) {
    test(`nothing is cut off or scrolls sideways, English and Hindi: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      // Text-only zoom leaves the breakpoints alone. The browser's own font size moves them too.
      if (textZoom) {
        await page.addInitScript(() => {
          document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%'; });
        });
      }
      if (fontSize) await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: fontSize } });
      for (const lang of ['en', 'hi']) {
        await page.goto('/');
        if (fontSize) expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${fontSize}px`);
        await page.locator(`[data-language-toggle] button[lang="${lang}"]`).click();
        await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
        expect(await auditReflow(page), `landing ${lang}`).toEqual([]);

        await page.getByTestId('chat-file-input').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('not a chat') });
        await expect(page.locator('[data-error-help]')).toBeVisible();
        expect(await auditReflow(page), `error ${lang}`).toEqual([]);
        await page.locator('[data-error-help] button').first().click();

        await page.getByTestId('chat-file-input').setInputFiles(FIXTURE);
        await waitForResultsReady(page, 9);
        await page.locator('[data-card-slot="1"] button[aria-expanded]').click();
        expect(await auditReflow(page), `results ${lang}`).toEqual([]);
        await page.goto('/');
      }
    });
  }
});

test.describe('States', () => {
  test('dragging a file anywhere over the page lights up the drop zone, and leaving puts it back', async ({ page }) => {
    await page.goto('/');
    const zone = page.locator('[data-dropzone]');
    const data = await page.evaluateHandle(() => new DataTransfer());
    // The page listens only once its script has started, so keep dragging until it does. People do too.
    await expect(async () => {
      await page.locator('footer').dispatchEvent('dragover', { dataTransfer: data });
      await expect(zone).toContainText('Let go to start', { timeout: 250 });
    }).toPass();
    await expect(zone).toHaveAttribute('data-dragging');
    await page.locator('#main').dispatchEvent('dragleave', { dataTransfer: data });
    await expect(zone).toContainText('Drop your chat export here');
  });

  test('a file dropped outside the zone still opens', async ({ page }) => {
    await page.goto('/');
    const data = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['hello'], 'holiday.jpg', { type: 'image/jpeg' }));
      return transfer;
    });
    await expect(async () => {
      await page.locator('footer').dispatchEvent('drop', { dataTransfer: data });
      await expect(page.locator('[data-dropzone] [data-error-help]')).toBeVisible({ timeout: 250 });
    }).toPass();
  });

  test('hiding every card explains itself and turns the page actions off', async ({ page }) => {
    await openSample(page);
    for (let n = 1; n <= 9; n++) await page.locator(`label:has([data-include-toggle="${n}"])`).click();
    await expect(page.locator('[data-snackbar]')).toHaveText('Pick at least one card.');
    await expect(page.getByRole('button', { name: 'Play story' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Share 0 cards' })).toBeDisabled();
    await page.locator('label:has([data-include-toggle="4"])').click();
    await expect(page.locator('[data-snackbar]')).toHaveText('');
    await expect(page.getByRole('button', { name: 'Share 1 card' })).toBeEnabled();
  });

  test('a failed image says so next to the card and above the page, and can be tried again', async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.toBlob;
      (window as unknown as { __broken: boolean }).__broken = true;
      HTMLCanvasElement.prototype.toBlob = function toBlob(...args: Parameters<typeof real>) {
        if ((window as unknown as { __broken: boolean }).__broken) args[0](null);
        else real.apply(this, args);
      };
    });
    await openSample(page);
    await page.getByRole('button', { name: 'Download Overview as PNG' }).click();
    await expect(page.locator('[data-card-slot="1"] [data-share-status]')).toHaveText('Could not make the image. Please try again.');
    await page.getByRole('button', { name: 'Download all 9 cards' }).click();
    await expect(page.locator('[data-snackbar]')).toHaveText('Could not make the images. Please try again.');

    await page.evaluate(() => { (window as unknown as { __broken: boolean }).__broken = false; });
    await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Overview as PNG' }).click()]);
    await expect(page.locator('[data-card-slot="1"] [data-share-status]')).toHaveText('Saved');
  });

  test('Reset can be undone, until something else changes', async ({ page }) => {
    await openSample(page);
    const theme = page.getByRole('group', { name: 'Theme' });
    await theme.getByRole('button', { name: 'Neon' }).click();
    await page.locator('label:has([data-include-toggle="3"])').click();
    await openCardEditor(page, 'Overview');
    await page.getByRole('textbox', { name: 'Headline' }).fill('Best year');

    await page.getByRole('button', { name: 'Reset settings' }).click();
    await expect(page.getByText('Back to the defaults.')).toBeVisible();
    await expect(theme.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(theme.getByRole('button', { name: 'Neon' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-include-toggle="3"]')).not.toBeChecked();
    await expect(page.locator('#card-1 [data-custom-headline]')).toHaveText('Best year');

    await page.getByRole('button', { name: 'Reset settings' }).click();
    await theme.getByRole('button', { name: 'Pastel' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  });
});

test.describe('Front-loading', () => {
  for (const lang of ['en', 'hi']) {
    test(`controls under different cards differ within their first 16 letters: ${lang}`, async ({ page }) => {
      await openSample(page);
      await page.locator(`[data-language-toggle] button[lang="${lang}"]`).click();
      const names = await page.locator('[data-card-slot] :is(button:not(dialog button), label > span.sr-only)').evaluateAll((els) =>
        els.map((el) => ({
          card: el.closest<HTMLElement>('[data-card-slot]')!.dataset.cardSlot,
          start: (el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 16),
        })));
      expect(names.length).toBe(9 * 5);
      expect(names.filter((a) => names.some((b) => a.card !== b.card && a.start === b.start))).toEqual([]);
    });
  }
});
