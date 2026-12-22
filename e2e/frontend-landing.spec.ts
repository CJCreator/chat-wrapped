import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { rmSync } from 'node:fs';
import { createBigChatTempFile, waitForResultsReady } from './helpers';

test.describe('Frontend sprint: landing, SEO, guide, errors, and progress', () => {
  test('1. Inline export guide has single #export-guide, arrow-key tabs, 3 steps each, and Without media emphasis', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#export-guide')).toHaveCount(1);
    const guideLink = page.getByRole('link', { name: 'How to export your WhatsApp chat' });
    await guideLink.click();

    const guide = page.locator('#export-guide');
    await expect(guide).toBeInViewport();

    const tablist = guide.getByRole('tablist', { name: 'Phone type' });
    await expect(tablist).toBeVisible();

    const iosTab = tablist.getByRole('tab', { name: 'iPhone' });
    const androidTab = tablist.getByRole('tab', { name: 'Android' });
    await expect(iosTab).toHaveAttribute('aria-selected', 'true');
    await expect(androidTab).toHaveAttribute('aria-selected', 'false');

    const steps = guide.locator('[data-guide-step]');
    await expect(steps).toHaveCount(3);
    const iosWithoutMedia = guide.locator('[data-without-media]');
    await expect(iosWithoutMedia).toBeVisible();
    await expect(iosWithoutMedia.locator('strong')).toContainText(/Without Media/i);

    await iosTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(androidTab).toBeFocused();
    await expect(androidTab).toHaveAttribute('aria-selected', 'true');
    await expect(iosTab).toHaveAttribute('aria-selected', 'false');
    await expect(steps).toHaveCount(3);
    const androidWithoutMedia = guide.locator('[data-without-media]');
    await expect(androidWithoutMedia).toBeVisible();
    await expect(androidWithoutMedia.locator('strong')).toContainText(/Without media/i);

    await page.keyboard.press('ArrowLeft');
    await expect(iosTab).toBeFocused();
    await expect(iosTab).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('End');
    await expect(androidTab).toBeFocused();
    await expect(androidTab).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Home');
    await expect(iosTab).toBeFocused();
    await expect(iosTab).toHaveAttribute('aria-selected', 'true');
  });

  test('2a. Landing above the fold at 1142x686 and 360x640, trust row under buttons, single h1, and decorative stack', async ({ page }) => {
    for (const viewport of [
      { width: 1142, height: 686 },
      { width: 360, height: 640 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');

      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(page.locator('h1')).toHaveCount(1);

      const h1 = page.locator('h1');
      const subline = page.locator('[data-hero-subline]');
      const chooseBtn = page.getByRole('button', { name: 'Choose chat file' });
      const sampleBtn = page.getByRole('button', { name: 'Try with sample group chat' });
      const trustRow = page.locator('[data-trust-row]');
      const guideLink = page.getByRole('link', { name: 'How to export your WhatsApp chat' });

      for (const loc of [h1, subline, chooseBtn, sampleBtn, trustRow]) {
        await expect(loc).toBeVisible();
        const box = await loc.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
      }

      const chooseBox = (await chooseBtn.boundingBox())!;
      const sampleBox = (await sampleBtn.boundingBox())!;
      const trustBox = (await trustRow.boundingBox())!;
      const guideBox = (await guideLink.boundingBox())!;
      expect(trustBox.y).toBeGreaterThanOrEqual(Math.max(chooseBox.y + chooseBox.height, sampleBox.y + sampleBox.height) - 1);
      expect(guideBox.y).toBeGreaterThanOrEqual(trustBox.y + trustBox.height - 1);

      const stack = page.locator('[data-card-stack]');
      await expect(stack).toBeVisible();
      await expect(stack.locator('[data-card-decorative]')).toHaveCount(3);
      await expect(page.locator('[data-card]')).toHaveCount(0);

      const hiddenWrapper = stack.locator('> div[aria-hidden="true"]');
      await expect(hiddenWrapper).toHaveCount(1);
      await expect(hiddenWrapper.locator('[data-card-decorative]')).toHaveCount(3);
      const focusableInsideStack = await hiddenWrapper.evaluate((el) =>
        el.querySelectorAll('a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])').length
      );
      expect(focusableInsideStack).toBe(0);

      const stackToggle = page.locator('[data-stack-toggle]');
      await expect(stackToggle).toHaveAccessibleName('Pause card preview');
      await stackToggle.click();
      await expect(stackToggle).not.toHaveAttribute('aria-pressed');
      await expect(stackToggle).toHaveAccessibleName('Play card preview');
    }
  });

  test('2b. No horizontal overflow on landing at 360, 768, and 1280', async ({ page }) => {
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(fits, `Horizontal overflow at ${viewport.width}x${viewport.height}`).toBe(true);
    }
  });

  test('3. Head SEO tags and FAQPage JSON-LD match the 5 visible FAQ questions and answers', async ({ page }) => {
    await page.goto('/');

    expect(await page.title()).toBe('Chat Wrapped: your WhatsApp group chat, wrapped');
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.trim().length).toBeGreaterThan(20);

    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'Chat Wrapped: your WhatsApp group chat, wrapped'
    );
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /^https?:\/\//);

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImage).toMatch(/\/og\.png$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

    expect(await page.locator('link[rel="icon"]').count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

    const jsonLdScripts = page.locator('script[type="application/ld+json"]');
    await expect(jsonLdScripts).toHaveCount(1);
    const rawJsonLd = await jsonLdScripts.textContent();
    expect(rawJsonLd).toBeTruthy();
    const parsed = JSON.parse(rawJsonLd!) as {
      '@type': string;
      mainEntity: Array<{ '@type': string; name: string; acceptedAnswer: { '@type': string; text: string } }>;
    };
    expect(parsed['@type']).toBe('FAQPage');
    expect(parsed.mainEntity).toHaveLength(5);

    const faqItems = page.locator('[data-faq] details');
    await expect(faqItems).toHaveCount(5);

    for (let i = 0; i < 5; i++) {
      const item = faqItems.nth(i);
      const summary = item.locator('summary');
      await summary.click();
      await expect(item).toHaveAttribute('open', '');

      const visibleQuestion = (await summary.locator('h3').innerText()).trim();
      const visibleAnswer = (await item.locator('p').innerText()).trim();

      expect(parsed.mainEntity[i]['@type']).toBe('Question');
      expect(parsed.mainEntity[i].name).toBe(visibleQuestion);
      expect(parsed.mainEntity[i].acceptedAnswer['@type']).toBe('Answer');
      expect(parsed.mainEntity[i].acceptedAnswer.text).toBe(visibleAnswer);
    }
  });

  test('4. Dropzone copy shows touch label on coarse pointer and pointer label on desktop', async ({ browser }) => {
    const touchCtx = await browser.newContext({
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    try {
      const touchPage = await touchCtx.newPage();
      await touchPage.goto('/');
      await expect(touchPage.locator('[data-drop-copy="touch"]')).toBeVisible();
      await expect(touchPage.locator('[data-drop-copy="touch"]')).toHaveText('Choose your chat export');
      await expect(touchPage.locator('[data-drop-copy="pointer"]')).toBeHidden();
    } finally {
      await touchCtx.close();
    }

    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const desktopPage = await desktopCtx.newPage();
      await desktopPage.goto('/');
      await expect(desktopPage.locator('[data-drop-copy="pointer"]')).toBeVisible();
      await expect(desktopPage.locator('[data-drop-copy="pointer"]')).toHaveText('Drop your chat export here');
      await expect(desktopPage.locator('[data-drop-copy="touch"]')).toBeHidden();
    } finally {
      await desktopCtx.close();
    }
  });

  test('5. Errors for .jpg, zip without chat, not-chat .txt, empty .txt, and broken zip show title, How to fix, and Try the sample instead', async ({ page }) => {
    await page.goto('/');

    // Inline error for .jpg
    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'photo.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    });

    const inlineError = page.locator('[data-dropzone] [data-error-help]');
    await expect(inlineError).toBeVisible();
    await expect(inlineError.locator('p[role="alert"]')).toHaveText("That's not a chat export.");
    await expect(inlineError.locator('[data-error-fix]')).toContainText('How to fix:');
    await inlineError.getByRole('button', { name: 'Try the sample instead' }).click();
    await waitForResultsReady(page, 9);

    await page.getByRole('button', { name: /Start over/i }).click();

    const noTxtZip = new JSZip();
    noTxtZip.file('photo.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
    const noTxtBuf = await noTxtZip.generateAsync({ type: 'nodebuffer' });

    const workerCases = [
      {
        file: { name: 'no-txt.zip', mimeType: 'application/zip', buffer: noTxtBuf },
        title: "We couldn't find the chat inside this zip.",
        loadSample: false,
      },
      {
        file: {
          name: 'empty.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('', 'utf8'),
        },
        title: 'This file is empty.',
        loadSample: false,
      },
      {
        file: {
          name: 'broken.zip',
          mimeType: 'application/zip',
          buffer: Buffer.from('not a real zip archive', 'utf8'),
        },
        title: "This zip file can't be opened.",
        loadSample: false,
      },
      {
        file: {
          name: 'not-chat.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('just some random text\nwithout whatsapp timestamps\n', 'utf8'),
        },
        title: "This file doesn't look like a WhatsApp chat export.",
        loadSample: true,
      },
    ];

    for (const item of workerCases) {
      await page.getByTestId('chat-file-input').setInputFiles(item.file);
      const help = page.locator('[data-error-help]');
      await expect(help).toBeVisible();
      await expect(help.locator('p[role="alert"]')).toHaveText(item.title);
      await expect(help.locator('[data-error-fix]')).toContainText('How to fix:');
      await expect(help.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(page.locator('#export-guide')).toBeVisible();

      if (item.loadSample) {
        await help.getByRole('button', { name: 'Try the sample instead' }).click();
        await waitForResultsReady(page, 9);
      } else {
        await help.getByRole('button', { name: 'Try again' }).click();
        await expect(page.locator('h1')).toContainText(/Your group chat/i);
      }
    }
  });

  test('6. Progress phases, monotonic progressbar, skeletons, responsive rAF heartbeat, and cap notice on 100,001-line chat', async ({ page }) => {
    const tmpFile = createBigChatTempFile(100001, 'chat-wrapped-fe-100k');

    try {
      await page.goto('/');
      await page.evaluate(() => {
        const progressValues: number[] = [];
        const phases: string[] = [];
        const statuses: string[] = [];
        let sawSkeletonsDuringCrunching = false;
        let sawProgress = false;
        let parsingActive = false;
        let maxGapMs = 0;
        let lastFrame = 0;

        const record = () => {
          const card = document.querySelector('[data-progress-phase]');
          if (card) {
            sawProgress = true;
            parsingActive = true;
            const phase = card.getAttribute('data-progress-phase') ?? '';
            if (phase && phases[phases.length - 1] !== phase) phases.push(phase);

            const statusEl = card.querySelector('[role="status"]');
            const statusText = (statusEl?.textContent ?? '').trim();
            if (statusText && statuses[statuses.length - 1] !== statusText) statuses.push(statusText);

            const bar = card.querySelector('[role="progressbar"]');
            const val = Number(bar?.getAttribute('aria-valuenow') ?? 'NaN');
            if (!Number.isNaN(val) && progressValues[progressValues.length - 1] !== val) {
              progressValues.push(val);
            }

            if (phase === 'crunching') {
              const skeletons = document.querySelectorAll('[data-card-skeleton]');
              const wrapper = skeletons[0]?.parentElement;
              if (skeletons.length === 3 && wrapper && getComputedStyle(wrapper).opacity === '1') {
                sawSkeletonsDuringCrunching = true;
              }
            }
          } else if (sawProgress) {
            parsingActive = false;
          }
        };

        const observer = new MutationObserver(record);
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: true,
        });

        const tick = (now: number) => {
          // The skeleton fades in with a CSS transition, which never fires a DOM mutation, so sample every frame too.
          record();
          if (parsingActive) {
            if (lastFrame > 0) {
              maxGapMs = Math.max(maxGapMs, now - lastFrame);
            }
            lastFrame = now;
          } else if (sawProgress && !document.querySelector('[data-progress-phase]')) {
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);

        (window as unknown as { __feProgressAudit: () => unknown }).__feProgressAudit = () => {
          observer.disconnect();
          return { progressValues, phases, statuses, sawSkeletonsDuringCrunching, maxGapMs };
        };
      });

      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await waitForResultsReady(page, 9);

      const audit = (await page.evaluate(() =>
        (window as unknown as { __feProgressAudit: () => unknown }).__feProgressAudit()
      )) as {
        progressValues: number[];
        phases: string[];
        statuses: string[];
        sawSkeletonsDuringCrunching: boolean;
        maxGapMs: number;
      };

      expect(audit.progressValues.length).toBeGreaterThan(1);
      for (let i = 1; i < audit.progressValues.length; i++) {
        expect(audit.progressValues[i]).toBeGreaterThanOrEqual(audit.progressValues[i - 1]);
      }
      expect(audit.progressValues[audit.progressValues.length - 1]).toBeGreaterThan(audit.progressValues[0]);

      expect(audit.phases).toContain('reading');
      expect(audit.phases).toContain('crunching');
      expect(audit.phases.indexOf('crunching')).toBeGreaterThan(audit.phases.indexOf('reading'));

      expect(audit.statuses.length).toBeLessThanOrEqual(3);
      expect(audit.statuses).toContain('Reading your chat on this device.');
      expect(audit.statuses).toContain('Crunching stats.');

      expect(audit.sawSkeletonsDuringCrunching).toBe(true);
      expect(audit.maxGapMs).toBeLessThanOrEqual(250);

      const capNotice = page.locator('[data-cap-notice]');
      await expect(capNotice).toBeVisible();
      await expect(capNotice).toContainText('1,00,001');
      await expect(capNotice).toContainText('latest 1,00,000');
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });
});
