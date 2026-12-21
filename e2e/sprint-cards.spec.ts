import { expect, test } from '@playwright/test';

interface MatrixCase {
  scenario: 'stress' | 'tiny' | 'empty' | 'one' | 'biggroup';
  format: 'post' | 'story';
  theme: 'dark' | 'neon' | 'pastel';
}

const CASES: MatrixCase[] = [
  ...(['stress', 'tiny', 'empty', 'one', 'biggroup'] as const).flatMap((scenario) =>
    (['post', 'story'] as const).map((format) => ({ scenario, format, theme: 'dark' as const }))
  ),
  ...(['neon', 'pastel'] as const).flatMap((theme) =>
    (['post', 'story'] as const).map((format) => ({ scenario: 'stress' as const, format, theme }))
  ),
];

test.describe('Sprint card layouts, hero markers, and clip checks', () => {
  for (const { scenario, format, theme } of CASES) {
    test(`/cards-check ${scenario} / ${format} / ${theme}`, async ({ page }) => {
      await page.goto(`/cards-check?scenario=${scenario}&format=${format}&theme=${theme}`);
      await expect(page.locator('[data-card]')).toHaveCount(6);
      await page.evaluate(() => document.fonts.ready);

      await expect(page.locator('[data-card-stamp]')).toHaveCount(6);

      const overflows = await page.evaluate(() => {
        const problems: string[] = [];
        const bodies = Array.from(document.querySelectorAll('[data-card-body]'));
        if (bodies.length !== 6) {
          return [`Expected 6 [data-card-body] elements, found ${bodies.length}`];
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
