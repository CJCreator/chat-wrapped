import { expect, test } from '@playwright/test';
import { rmSync } from 'node:fs';
import { createBigChatTempFile, waitForResultsReady } from './helpers';

test.describe('Sprint privacy and pending controls', () => {
  test('Full mask removes names, phone numbers in any script, and wa.me links across title and all cards', async ({ page }) => {
    const leakChat = [
      '01/03/24, 09:00 - Ravi Kumar: ravi morning team',
      '01/03/24, 09:05 - Priya: haha ravi good morning 😂',
      '01/03/24, 09:06 - Ravi Kumar: ravi check notes',
      '01/03/24, 09:07 - ~ +91 98765 22222: ravi ok done',
      '01/03/24, 09:08 - Ravi Kumar: haha thanks',
      '01/03/24, 09:09 - प्रिया: ravi cool 😂',
      '01/03/24, 09:10 - Ravi Kumar: ravi ready',
      '01/03/24, 17:30 - Priya: ravi RAVI Kumar 98765.43210 ९८७६५४३२१० https://example.com/p/12345678 https://wa.me/919876543210 Priya प्रिया',
      '01/03/24, 17:35 - Ravi Kumar: got it haha 😂',
      '02/03/24, 10:00 - Priya: ravi see you soon',
      '02/03/24, 10:01 - Priya: ravi bringing snacks',
      '02/03/24, 10:02 - Priya: ravi on the way',
      '02/03/24, 10:05 - Ravi Kumar: awesome 😂',
    ].join('\n');

    await page.goto('/');
    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'WhatsApp Chat with +91 98765 43210.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(leakChat, 'utf8'),
    });

    await waitForResultsReady(page);
    await page.getByLabel('Hide names').selectOption('mask');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');

    const sevenDigitsAnyScript = new RegExp('\\p{Nd}{7,}', 'u');
    const titleText = await page.locator('h1').innerText();
    expect(titleText).not.toMatch(/ravi|kumar|priya|प्रिया/i);
    expect(titleText).not.toMatch(sevenDigitsAnyScript);
    expect(titleText).not.toMatch(/wa\.me/i);

    const cards = page.locator('[data-card]');
    for (let i = 0; i < 9; i++) {
      const cardText = await cards.nth(i).innerText();
      expect(cardText, `Card ${i + 1} leaked name`).not.toMatch(/ravi|kumar|priya|प्रिया/i);
      expect(cardText, `Card ${i + 1} leaked 7+ digits`).not.toMatch(sevenDigitsAnyScript);
      expect(cardText, `Card ${i + 1} leaked wa.me`).not.toMatch(/wa\.me/i);
      expect(cardText, `Card ${i + 1} leaked dotted phone`).not.toMatch(/98765\.43210/);
    }

    await page.getByLabel('Hide names').selectOption('off');
    await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('#card-6')).toContainText('example.com/p/12345678');
  });

  test('Export buttons stay disabled while Hide names change is pending and cards still show old names', async ({ page }) => {
    const tmpFile = createBigChatTempFile(30000, 'chat-wrapped-pending');

    try {
      await page.goto('/');
      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await waitForResultsReady(page);
      await expect(page.locator('#card-2')).toContainText('Asha');

      await page.getByLabel('Hide names').selectOption('mask');

      const violations = await page.evaluate(async () => {
        const bad: string[] = [];
        for (let i = 0; i < 10; i++) {
          const cardText = document.querySelector('#card-2')?.textContent ?? '';
          const stillShowsOld = /\bAsha\b/.test(cardText);
          if (stillShowsOld) {
            const exportButtons = Array.from(document.querySelectorAll('button')).filter((btn) =>
              /^(Share|Download)\b/.test((btn.textContent ?? '').trim())
            );
            const anyEnabled = exportButtons.some((btn) => !btn.disabled);
            if (anyEnabled) {
              bad.push(`Poll ${i}: old name visible while export button enabled`);
            }
          }
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        return bad;
      });

      expect(violations).toEqual([]);
      await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
      await expect(page.locator('#card-2')).not.toContainText(/\bAsha\b/);
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });
});
