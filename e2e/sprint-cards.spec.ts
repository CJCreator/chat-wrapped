import { expect, test } from '@playwright/test';

interface MatrixCase {
  scenario: 'stress' | 'tiny' | 'empty' | 'one' | 'biggroup' | 'longname';
  format: 'post' | 'story';
  theme: 'dark' | 'neon' | 'pastel';
  photo?: boolean;
  title?: string;
  accent?: string;
  headline?: 'max' | 'max-hi';
}

const SIXTY_CHAR_TITLE = 'Engineering Squad Weekend Trip Planning Group Chat 2026 Edit';

const CASES: MatrixCase[] = [
  ...(['stress', 'tiny', 'empty', 'one', 'biggroup', 'longname'] as const).flatMap((scenario) =>
    (['post', 'story'] as const).map((format) => ({ scenario, format, theme: 'dark' as const }))
  ),
  ...(['stress', 'longname'] as const).flatMap((scenario) =>
    (['neon', 'pastel'] as const).flatMap((theme) =>
      (['post', 'story'] as const).map((format) => ({ scenario, format, theme }))
    )
  ),
  ...(['post', 'story'] as const).map((format) => ({
    scenario: 'longname' as const,
    format,
    theme: 'pastel' as const,
    photo: true,
    title: SIXTY_CHAR_TITLE,
    accent: '#FFFF00',
  })),
  ...(['stress', 'longname'] as const).flatMap((scenario) =>
    (['dark', 'pastel'] as const).flatMap((theme) =>
      (['post', 'story'] as const).flatMap((format) =>
        (['max', 'max-hi'] as const).map((headline) => ({ scenario, format, theme, headline }))
      )
    )
  ),
];

test.describe('Sprint card layouts, hero markers, and clip checks', () => {
  for (const { scenario, format, theme, photo, title, accent, headline } of CASES) {
    const labelSuffix = [
      photo ? 'cover photo + 60-char title + #FFFF00' : '',
      headline ? `headline=${headline}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    test(`/cards-check ${scenario} / ${format} / ${theme}${labelSuffix ? ` (${labelSuffix})` : ''}`, async ({ page }) => {
      const queryParts = [
        `scenario=${scenario}`,
        `format=${format}`,
        `theme=${theme}`,
      ];
      if (photo) queryParts.push('photo=1');
      if (title) queryParts.push(`title=${encodeURIComponent(title)}`);
      if (accent) queryParts.push(`accent=${encodeURIComponent(accent)}`);
      if (headline) queryParts.push(`headline=${encodeURIComponent(headline)}`);

      await page.goto(`/cards-check?${queryParts.join('&')}`);
      await expect(page.locator('[data-card]')).toHaveCount(10);
      await page.evaluate(() => document.fonts.ready);

      await expect(page.locator('[data-card-stamp]')).toHaveCount(10);

      const labelledCards = page.locator('[data-card][role="img"]');
      await expect(labelledCards).toHaveCount(10);
      for (let i = 0; i < 10; i++) {
        const ariaLabel = await labelledCards.nth(i).getAttribute('aria-label');
        expect(ariaLabel?.trim().length, `Card ${i + 1} has empty aria-label`).toBeGreaterThan(0);
      }

      if (photo) {
        const coverImg = page.locator('#card-1 [data-cover-photo]');
        await expect(coverImg).toBeVisible();
        await expect(coverImg).toHaveAttribute('alt', '');
        expect((await coverImg.getAttribute('src')) ?? '').toMatch(/^data:/);
      }

      if (title) {
        await expect(page.locator('#card-1')).toContainText(title);
      }

      if (headline) {
        await expect(page.locator('h2[data-custom-headline]')).toHaveCount(10);
        const headlineOverflows = await page.evaluate(() => {
          const problems: string[] = [];
          for (const h2 of Array.from(document.querySelectorAll('h2[data-custom-headline]'))) {
            const card = h2.closest('[data-card]');
            if (!card) continue;
            const hRect = h2.getBoundingClientRect();
            const cRect = card.getBoundingClientRect();
            if (hRect.right > cRect.right + 0.5) {
              problems.push(`Custom headline right overflow (+${(hRect.right - cRect.right).toFixed(1)}px)`);
            }
          }
          return problems;
        });
        expect(headlineOverflows).toEqual([]);
      }

      const overflows = await page.evaluate(() => {
        const problems: string[] = [];
        const bodies = Array.from(document.querySelectorAll('[data-card-body]'));
        if (bodies.length !== 10) {
          return [`Expected 10 [data-card-body] elements, found ${bodies.length}`];
        }

        bodies.forEach((body, idx) => {
          const bodyRect = body.getBoundingClientRect();
          if (bodyRect.width <= 0 || bodyRect.height <= 0) {
            problems.push(`Card ${idx + 1} [data-card-body] has zero size`);
            return;
          }

          const descendants = Array.from(body.querySelectorAll('*'));
          for (const el of descendants) {
            if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') {
              continue;
            }
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;

            if (rect.right > bodyRect.right + 0.5) {
              problems.push(
                `Card ${idx + 1} right overflow (+${(rect.right - bodyRect.right).toFixed(1)}px): <${el.tagName.toLowerCase()}> "${(el.textContent ?? '').trim().slice(0, 40)}"`
              );
            }
            if (rect.bottom > bodyRect.bottom + 0.5) {
              problems.push(
                `Card ${idx + 1} bottom overflow (+${(rect.bottom - bodyRect.bottom).toFixed(1)}px): <${el.tagName.toLowerCase()}> "${(el.textContent ?? '').trim().slice(0, 40)}"`
              );
            }
          }
        });
        return problems;
      });

      expect(overflows).toEqual([]);

      if (scenario === 'stress') {
        await expect(page.locator('#card-1 [data-kinetic]')).toBeVisible();
        await expect(page.locator('#card-2 [data-others-row]')).toBeVisible();
        await expect(page.locator('#card-3 [data-heat-cell]')).toHaveCount(168);
        await expect(page.locator('#card-4 [data-podium]')).toBeVisible();
        await expect(page.locator('#card-5 [data-vs]')).toBeVisible();
        await expect(page.locator('#card-6 [data-bubble]')).toBeVisible();
        await expect(page.locator('#card-7 [data-awards]')).toBeVisible();
        await expect(page.locator('#card-7 [data-award]')).toHaveCount(5);
        await expect(page.locator('#card-8 [data-duo]')).toBeVisible();
        await expect(page.locator('#card-9 [data-months]')).toBeVisible();
        await expect(page.locator('#card-9 [data-busiest]')).toBeVisible();
        await expect(page.locator('#card-10 [data-personal]')).toBeVisible();
      }

      if (scenario === 'longname') {
        await expect(page.locator('#card-7 [data-awards]')).toBeVisible();
        await expect(page.locator('#card-8 [data-duo]')).toBeVisible();
        await expect(page.locator('#card-9 [data-months]')).toBeVisible();
        await expect(page.locator('#card-9 [data-busiest]')).toBeVisible();
        await expect(page.locator('#card-10 [data-personal]')).toBeVisible();
      }

      if (scenario === 'biggroup') {
        await expect(page.locator('#card-2 [data-others-row]')).toBeVisible();
      }

      if (scenario === 'tiny') {
        const allCardsText = (await page.locator('[data-card]').allInnerTexts()).join('\n');
        expect(allCardsText).not.toMatch(/\b0s\b/i);
        expect(allCardsText).not.toMatch(/Laugh score 0/i);
        expect(allCardsText).not.toMatch(/\b0 hrs?\b/i);
        expect(allCardsText).not.toMatch(/Media omitted/i);
      }
    });
  }
});
