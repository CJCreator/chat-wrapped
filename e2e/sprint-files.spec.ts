import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { rmSync } from 'node:fs';
import { createBigChatTempFile } from './helpers';

test.describe('Sprint progress counter and bad file handling', () => {
  test('Progress shows live Reading count above 0 on 300,000-line file without Web Worker jargon', async ({ page }) => {
    const tmpFile = createBigChatTempFile(300000, 'chat-wrapped-300k');

    try {
      await page.goto('/');
      await page.evaluate(() => {
        const readings: number[] = [];
        let sawWebWorker = false;
        const scan = () => {
          const text = document.body.innerText;
          if (/Web Worker/i.test(text)) {
            sawWebWorker = true;
          }
          const match = text.match(/Reading ([\d,]+) messages/);
          if (match) {
            const count = Number(match[1].replace(/,/g, ''));
            if (count > 0) readings.push(count);
          }
        };
        const observer = new MutationObserver(scan);
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        (window as unknown as { __progressAudit: () => { readings: number[]; sawWebWorker: boolean } }).__progressAudit = () => {
          observer.disconnect();
          return { readings, sawWebWorker };
        };
      });

      await page.getByTestId('chat-file-input').setInputFiles(tmpFile);
      await expect(page.locator('[data-card]')).toHaveCount(9, { timeout: 45_000 });

      const audit = await page.evaluate(() =>
        (window as unknown as { __progressAudit: () => { readings: number[]; sawWebWorker: boolean } }).__progressAudit()
      );
      expect(audit.sawWebWorker).toBe(false);
      expect(audit.readings.length).toBeGreaterThan(0);
    } finally {
      rmSync(tmpFile, { force: true });
    }
  });

  test('Bad zip files show plain ERROR_COPY text and UTF-16LE export parses into 9 cards', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'not-really.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('this is plain text pretending to be a zip archive', 'utf8'),
    });

    const alert = page.locator('p[role="alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("This zip file can't be opened");
    await expect(alert).not.toContainText(/zip \?|Corrupted/i);
    await page.getByRole('button', { name: 'Try again' }).click();

    const noTxtZip = new JSZip();
    noTxtZip.file('photo.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
    const noTxtBuf = await noTxtZip.generateAsync({ type: 'nodebuffer' });

    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'no-txt.zip',
      mimeType: 'application/zip',
      buffer: noTxtBuf,
    });

    await expect(alert).toBeVisible();
    await expect(alert).toContainText("We couldn't find the chat inside this zip");
    await expect(alert).not.toContainText(/zip \?|Corrupted/i);
    await page.getByRole('button', { name: 'Try again' }).click();

    const utf16Chat = [
      '15/03/24, 09:13 - Asha: Morning everyone',
      '15/03/24, 09:14 - Ravi: haha good morning 😂',
      '15/03/24, 09:20 - Meera: meeting at 5',
      '16/03/24, 18:05 - Ravi: on my way',
      '16/03/24, 22:40 - Asha: thanks all 👍',
    ].join('\n');
    const utf16Buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(utf16Chat, 'utf16le')]);

    await page.getByTestId('chat-file-input').setInputFiles({
      name: 'utf16-chat.txt',
      mimeType: 'text/plain',
      buffer: utf16Buf,
    });

    await expect(page.locator('[data-card]')).toHaveCount(9);
  });
});
