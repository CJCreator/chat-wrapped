import { expect, test, type Page } from '@playwright/test';
import { waitForResultsReady } from './helpers';

/**
 * Reference pictures of the main screens. A change here is a design change: look at the diff, and if it is
 * meant, update the pictures on purpose with `npx playwright test e2e/visual.spec.ts --update-snapshots`.
 * Text is drawn differently on each system, so the pictures are for Linux and other systems skip this file.
 */
test.skip(process.platform !== 'linux', 'Reference pictures are for Linux.');

test.describe.configure({ mode: 'parallel' });

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };
/** The same build gives the same picture, so this only forgives stray edge pixels. Making button corners 4px rounder moves 60 or more. */
const STRAY_PIXELS = 20;

async function sample(page: Page) {
  await page.getByRole('button', { name: 'Try with sample group chat' }).click();
  await waitForResultsReady(page, 9);
}

const SCREENS: { name: string; device: typeof DESKTOP; scheme: 'dark' | 'light'; full?: boolean; open?: (page: Page) => Promise<void> }[] = [
  { name: 'landing-desktop-dark', device: DESKTOP, scheme: 'dark', full: true },
  { name: 'landing-phone-light', device: PHONE, scheme: 'light', full: true },
  { name: 'results-desktop-dark', device: DESKTOP, scheme: 'dark', open: sample },
  { name: 'results-desktop-light', device: DESKTOP, scheme: 'light', open: sample },
  { name: 'results-phone-dark', device: PHONE, scheme: 'dark', open: sample },
  {
    name: 'customize-phone-light', device: PHONE, scheme: 'light',
    open: async (page) => { await sample(page); await page.getByRole('button', { name: 'Customize' }).click(); await page.getByRole('dialog', { name: 'Customize cards' }).waitFor(); },
  },
  {
    name: 'story-phone-dark', device: PHONE, scheme: 'dark',
    open: async (page) => { await sample(page); await page.getByRole('button', { name: 'Play story' }).click(); await page.getByRole('dialog', { name: 'Story' }).waitFor(); },
  },
  {
    name: 'error-phone-light', device: PHONE, scheme: 'light',
    open: async (page) => {
      await page.getByTestId('chat-file-input').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('not a chat') });
      await page.getByRole('button', { name: 'Try again' }).waitFor();
    },
  },
];

for (const { name, device, scheme, full, open } of SCREENS) {
  test(name, async ({ browser }) => {
    // Reduced motion also stops the rotating cards and the story timer.
    const context = await browser.newContext({ ...device, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await open?.(page);
    await page.evaluate(async () => {
      // The address on the cards depends on NEXT_PUBLIC_SITE_URL, so leave it out.
      for (const card of document.querySelectorAll('[data-card], [data-card-story], [data-card-decorative]')) {
        for (const el of card.querySelectorAll('*')) {
          if (!el.children.length && /^(100% on-device|[a-z0-9-]+(\.[a-z0-9-]+)+)$/.test(el.textContent ?? '')) (el as HTMLElement).style.visibility = 'hidden';
        }
      }
      (document.activeElement as HTMLElement | null)?.blur();
      await document.fonts.ready;
    });
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: full, maxDiffPixels: STRAY_PIXELS });
    await context.close();
  });
}
