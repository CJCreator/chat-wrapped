import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { assertTouchTargets, openCardEditor, waitForResultsReady } from './helpers';

const ANDROID_FIXTURE = path.resolve(process.cwd(), 'fixtures/chats/android-24h-dmy.txt');
const EXPECTED_JSON_PATH = path.resolve(process.cwd(), 'fixtures/chats/expected.json');

interface ExpectedFixture {
  memberList: string[];
}

function getForbiddenStrings(): string[] {
  const expected = JSON.parse(readFileSync(EXPECTED_JSON_PATH, 'utf8')) as Record<string, ExpectedFixture>;
  return expected['android-24h-dmy.txt'].memberList;
}

test.describe('Frontend sprint: settings, names hint, share loop, PWA, i18n, privacy, and a11y', () => {
  test('10. Saved settings persist across reload, Reset clears look, and no chat data or edits leak to storage', async ({ page }) => {
    const typedCoverTitle = 'SecretCoverTitle2026';
    const typedHeadline = 'SecretHeadline2026';
    const forbiddenMembers = getForbiddenStrings();

    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Neon' }).click();
    await page.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'Story' }).click();
    await page.getByLabel('Hide names').selectOption('first');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');

    await page.locator('label:has([data-include-toggle="7"])').click();
    await openCardEditor(page, 'Night owl');
    await page.getByRole('button', { name: 'Move Night owl earlier' }).click();

    await page.locator('[data-people-picker] [data-person-id]').first().click();
    await waitForResultsReady(page, 10);

    await page.getByRole('button', { name: 'Edit cover card' }).click();
    await page.getByRole('textbox', { name: 'Group name on cards' }).fill(typedCoverTitle);

    await openCardEditor(page, 'Chatterbox');
    await page.locator('[data-card-slot="2"]').getByRole('textbox', { name: 'Headline' }).fill(typedHeadline);

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');

    // Audit all browser storage for strict whitelist and zero chat/user-typed content
    const audit = await page.evaluate(async (secrets) => {
      const localKeys = Object.keys(localStorage);
      const settingsRaw = localStorage.getItem('chat-wrapped:settings');
      const parsedSettings = settingsRaw ? JSON.parse(settingsRaw) : null;

      const sessionEntries = Object.entries(sessionStorage).map(([k, v]) => `${k}=${v}`);
      const idbList = 'databases' in indexedDB ? await indexedDB.databases() : [];
      const idbNames = idbList.map((d) => d.name ?? '');

      const cacheDump: string[] = [];
      for (const cacheName of await caches.keys()) {
        cacheDump.push(cacheName);
        const cache = await caches.open(cacheName);
        for (const req of await cache.keys()) {
          cacheDump.push(req.url);
        }
      }

      const haystack = [settingsRaw ?? '', ...sessionEntries, ...idbNames, ...cacheDump].join('\n').toLowerCase();
      const leaked = secrets.filter((secret) => {
        const s = secret.trim().toLowerCase();
        if (!s) return false;
        if (haystack.includes(s)) return true;
        const digits = s.replace(/\D/g, '');
        return digits.length >= 7 && haystack.includes(digits);
      });

      return { localKeys, parsedSettings, sessionLen: sessionStorage.length, idbLen: idbList.length, leaked };
    }, [...forbiddenMembers, typedCoverTitle, typedHeadline]);

    expect(audit.localKeys).toEqual(['chat-wrapped:settings']);
    expect(Object.keys(audit.parsedSettings).sort()).toEqual([
      'format',
      'hidden',
      'hideNames',
      'lang',
      'order',
      'theme',
      'v',
    ]);
    expect(audit.sessionLen).toBe(0);
    expect(audit.idbLen).toBe(0);
    expect(audit.leaked).toEqual([]);

    // Reload restores all persisted settings
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.locator('html')).toHaveAttribute('data-i18n-ready', '');

    await page.getByRole('button', { name: 'सैंपल ग्रुप चैट आज़माएँ' }).click();
    await waitForResultsReady(page, 9);

    // The page wrapper and every card scope carry data-theme, so check that card 1 sits inside a Neon scope.
    await expect(page.locator('[data-theme="neon"] #card-1')).toHaveCount(1);
    await expect(page.locator('#card-1')).toHaveAttribute('data-format', 'story');
    await expect(page.getByLabel('नाम छुपाएँ')).toHaveValue('first');
    await expect(page.locator('[data-include-toggle="7"]')).not.toBeChecked();
    const restoredOrder = await page.locator('[data-cards-grid] > [data-card-slot]').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-card-slot'))
    );
    expect(restoredOrder).toEqual(['1', '3', '2', '4', '5', '6', '7', '8', '9']);

    // Reset clears display settings back to defaults and keeps language
    await page.getByRole('button', { name: 'सेटिंग्स रीसेट करें' }).click();
    await expect(page.locator('[data-theme="neon"]')).toHaveCount(0);
    await expect(page.locator('#card-1')).toHaveAttribute('data-format', 'post');
    await expect(page.getByLabel('नाम छुपाएँ')).toHaveValue('off');
    await expect(page.locator('[data-include-toggle="7"]')).toBeChecked();
    const resetOrder = await page.locator('[data-cards-grid] > [data-card-slot]').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-card-slot'))
    );
    expect(resetOrder).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  });

  test('11. Names hint is visible with names off, never blocks first share, and Use first names switches mode', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shareCount: number };
      w.__shareCount = 0;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          w.__shareCount += 1;
        },
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Try with sample group chat' }).click();
    await waitForResultsReady(page, 9);

    const hint = page.locator('[data-names-hint]');
    await expect(hint).toBeVisible();
    const useFirstBtn = hint.getByRole('button', { name: 'Use first names' });
    await expect(useFirstBtn).toBeVisible();

    await page.getByRole('button', { name: 'Share Overview' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shareCount: number }).__shareCount)).toBe(1);

    await useFirstBtn.click();
    await expect(page.getByLabel('Hide names')).toHaveValue('first');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    await expect(hint).toBeHidden();
    await expect(page.getByText('First names only. Change it any time in Hide names.')).toBeVisible();
  });

  test('12. Share loop toast: caption, clipboard copy, WhatsApp link without chat names, cancelled share, and one-time auto-open', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      const w = window as unknown as { __abortShare: boolean };
      w.__abortShare = true;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          if (w.__abortShare) throw new DOMException('Cancelled', 'AbortError');
        },
      });
    });

    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    // Cancelled share does not show toast
    await page.getByRole('button', { name: 'Share Overview' }).click();
    await expect(page.locator('[data-share-toast]')).toHaveCount(0);

    // Successful download opens toast
    await page.getByRole('button', { name: 'Download Overview as PNG' }).click();
    const toast = page.locator('[data-share-toast]');
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute('role', 'region');
    await expect(toast).toHaveAccessibleName('Nice. Now get the group in on it.');

    const captionBox = toast.getByRole('textbox', { name: 'Caption to send to your group' });
    const caption = await captionBox.inputValue();
    expect(caption).toMatch(/^We got Wrapped 👀 Make yours \(free, stays on your phone\): https?:\/\/\S+$/);

    await toast.getByRole('button', { name: 'Copy caption' }).click();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toBe(caption);

    const waLink = toast.getByRole('link', { name: 'Open WhatsApp' });
    const waHref = await waLink.getAttribute('href');
    const waRel = await waLink.getAttribute('rel');
    expect(waHref).toBe(`https://wa.me/?text=${encodeURIComponent(caption)}`);
    expect(waRel).toContain('noopener');

    const decodedWaText = decodeURIComponent(new URL(waHref!).searchParams.get('text') ?? '');
    for (const member of getForbiddenStrings()) {
      expect(decodedWaText.toLowerCase()).not.toContain(member.toLowerCase());
    }
    expect(decodedWaText.toLowerCase()).not.toContain('android-24h-dmy');

    await toast.getByRole('button', { name: 'Close' }).click();
    await expect(toast).toBeHidden();

    // Subsequent download does not auto-open toast; Invite friends reopens it
    await page.getByRole('button', { name: 'Download Chatterbox as PNG' }).click();
    await expect(page.locator('[data-share-status]').first()).toHaveText('Saved');
    await expect(toast).toBeHidden();

    await page.getByRole('button', { name: 'Invite friends' }).click();
    await expect(toast).toBeVisible();
  });

  test('13. PWA manifest (no share_target) and synthetic beforeinstallprompt install button', async ({ page }) => {
    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBe(true);
    const manifest = (await manifestRes.json()) as {
      name: string;
      theme_color: string;
      display: string;
      icons: Array<{ sizes: string }>;
    };

    expect(manifest.name).toBeTruthy();
    expect(manifest.theme_color).toBeTruthy();
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((icon) => icon.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === '512x512')).toBe(true);
    expect(manifest).not.toHaveProperty('share_target');

    await page.goto('/');
    const installBtn = page.locator('[data-install-button]');
    await expect(installBtn).toHaveCount(0);

    const navHeightBefore = (await page.locator('header').first().boundingBox())!.height;

    await page.evaluate(() => {
      const w = window as unknown as { __promptCalled: number };
      w.__promptCalled = 0;
      const ev = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(ev, {
        prompt: async () => {
          w.__promptCalled += 1;
        },
        userChoice: Promise.resolve({ outcome: 'accepted' as const }),
      });
      window.dispatchEvent(ev);
    });

    await expect(installBtn).toBeVisible();
    await expect(installBtn).toHaveAccessibleName('Install app');
    const navHeightAfter = (await page.locator('header').first().boundingBox())!.height;
    expect(navHeightAfter).toBe(navHeightBefore);

    await installBtn.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __promptCalled: number }).__promptCalled)).toBe(1);
    await expect(installBtn).toHaveCount(0);
  });

  test('15. Hindi toggle switches UI, persists across reload, keeps cards lang="en", and has zero overflow or clipped buttons/tabs at 360x640', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const assertNoOverflowOrClippedControls = async (screen: string) => {
      const result = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const clipped: string[] = [];
        for (const el of Array.from(document.querySelectorAll('button, [role="tab"]'))) {
          if (el.closest('[data-card], [data-card-story], [data-card-decorative]')) continue;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          if (el.getClientRects().length === 0) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) continue;
          if (el.scrollWidth > el.clientWidth) {
            clipped.push(
              `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim()}" scroll=${el.scrollWidth} client=${el.clientWidth}`
            );
          }
        }
        return { overflow, scrollWidth: document.documentElement.scrollWidth, clipped };
      });
      expect(result.overflow, `Horizontal overflow (${result.scrollWidth}) on ${screen}`).toBe(false);
      expect(result.clipped, `Clipped buttons/tabs on ${screen}`).toEqual([]);
    };

    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const enH1 = (await page.locator('h1').innerText()).trim();

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.locator('html')).toHaveAttribute('data-i18n-ready', '');
    await expect(page.locator('h1')).not.toHaveText(enH1);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.locator('html')).toHaveAttribute('data-i18n-ready', '');
    await assertNoOverflowOrClippedControls('hindi-landing');

    await page.getByRole('button', { name: 'सैंपल ग्रुप चैट आज़माएँ' }).click();
    await waitForResultsReady(page, 9);
    await expect(page.locator('#card-1')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#card-1')).toContainText('Overview');
    await assertNoOverflowOrClippedControls('hindi-results');

    await page.getByRole('button', { name: 'कस्टमाइज़ करें' }).click();
    await expect(page.getByRole('dialog', { name: 'कार्ड कस्टमाइज़ करें' })).toBeVisible();
    await assertNoOverflowOrClippedControls('hindi-customize-sheet');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Story चलाएँ' }).click();
    await expect(page.getByRole('dialog', { name: 'Story' })).toBeVisible();
    await assertNoOverflowOrClippedControls('hindi-story');

    expect(consoleErrors).toEqual([]);
  });

  test('16 & 17. Privacy, zero console/page errors, dialog names, touch targets, and focus-visible rings across new flows', async ({
    page,
    baseURL,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    const expectedOrigin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
    const unexpectedRequests: string[] = [];
    const onRequest = (req: { url: () => string; method: () => string; postData: () => string | null }) => {
      const rawUrl = req.url();
      const url = new URL(rawUrl);
      const isLocalBlobOrData =
        req.method() === 'GET' &&
        (url.protocol === 'data:' || (url.protocol === 'blob:' && rawUrl.startsWith(`blob:${expectedOrigin}/`)));
      const isSameOriginStatic =
        req.method() === 'GET' &&
        url.origin === expectedOrigin &&
        (/^\/(_next\/static|icons)\//.test(url.pathname) ||
          url.pathname === '/sw.js' ||
          url.pathname === '/manifest.webmanifest' ||
          url.pathname === '/');
      if (!isLocalBlobOrData && !isSameOriginStatic) {
        unexpectedRequests.push(`${req.method()} ${rawUrl} ${req.postData()}`);
      }
    };

    const assertFocusVisibleOnFocusedElement = async (label: string) => {
      const outline = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), tag: el.tagName };
      });
      expect(outline, `No activeElement for ${label}`).not.toBeNull();
      expect(outline!.style, `Focus ring style missing on ${label}`).not.toBe('none');
      expect(outline!.width, `Focus ring width missing on ${label}`).toBeGreaterThanOrEqual(1);
    };

    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => undefined,
      });
    });

    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    page.on('request', onRequest);

    // Landing touch targets + focus-visible on guide tab and language toggle
    await assertTouchTargets(page, 'landing-with-guide-and-faq');
    await page.locator('#export-guide-title').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tab', { name: 'iPhone' })).toBeFocused();
    await assertFocusVisibleOnFocusedElement('export-guide iPhone tab');

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.getByRole('button', { name: 'English' }).click();

    await page.getByTestId('chat-file-input').setInputFiles(ANDROID_FIXTURE);
    await waitForResultsReady(page, 9);

    // Results: edit headline open, names hint, reorder, hide, share toast -> touch targets + focus-visible
    await openCardEditor(page, 'Overview');
    await page.getByRole('textbox', { name: 'Headline' }).fill('Trip 2026');
    await page.getByRole('button', { name: 'Move Overview later' }).click();
    await page.locator('label:has([data-include-toggle="7"])').click();
    await page.getByRole('button', { name: 'Share Overview' }).click();
    await expect(page.locator('[data-share-toast]')).toBeVisible();
    const waHref = await page.getByRole('link', { name: 'Open WhatsApp' }).getAttribute('href');
    expect(waHref).toMatch(/^https:\/\/wa\.me\/\?text=/);

    await assertTouchTargets(page, 'results-hint-toast-edit');

    await page.locator('[data-cards-grid]').focus();
    await page.keyboard.press('Shift+Tab');
    await assertFocusVisibleOnFocusedElement('results control before grid');

    await page.locator('[data-share-toast]').getByRole('button', { name: 'Close' }).click();

    // Customize sheet dialog name + touch targets
    // Open by keyboard: after a mouse click the browser rightly shows no focus ring on the sheet's first button.
    await page.getByRole('button', { name: 'Customize' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Customize cards' })).toBeVisible();
    await assertTouchTargets(page, 'customize-sheet');
    await assertFocusVisibleOnFocusedElement('customize sheet Done');
    await page.keyboard.press('Escape');

    // Card preview dialog name
    await page.getByRole('button', { name: 'Open Overview full screen' }).click();
    const previewDialog = page.getByRole('dialog', { name: 'Card preview' });
    await expect(previewDialog).toBeVisible();
    await previewDialog.getByRole('button', { name: 'Close' }).click();

    // Story viewer dialog name + touch targets + share inside story
    await page.getByRole('button', { name: 'Play story' }).click();
    const storyDialog = page.getByRole('dialog', { name: 'Story' });
    await expect(storyDialog).toBeVisible();
    await assertTouchTargets(page, 'story-viewer');
    await storyDialog.getByRole('button', { name: 'Share this card' }).click();
    await page.keyboard.press('Tab');
    await assertFocusVisibleOnFocusedElement('story viewer button');
    await storyDialog.getByRole('button', { name: 'Close story' }).click();

    await page.getByRole('button', { name: 'Reset headline' }).click();
    await page.getByRole('button', { name: 'Customize' }).click();
    await page.getByRole('dialog', { name: 'Customize cards' }).getByRole('button', { name: 'Reset' }).click();
    await page.keyboard.press('Escape');

    page.off('request', onRequest);
    // One word to the counter is all that may leave, however much is changed afterwards.
    expect(unexpectedRequests).toEqual([`POST ${expectedOrigin}/api/count wrap`]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
