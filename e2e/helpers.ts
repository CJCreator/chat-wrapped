import { expect, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function readPngDimensions(buf: Buffer, label = 'PNG'): { width: number; height: number } {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`Invalid PNG header for ${label}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

export function readPngFileDimensions(filePath: string): { width: number; height: number } {
  return readPngDimensions(readFileSync(filePath), filePath);
}

export function createBigChatTempFile(lineCount: number, prefix = 'chat-wrapped-big'): string {
  const tmpFile = path.join(os.tmpdir(), `${prefix}-${lineCount}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.txt`);
  execFileSync('node', [path.resolve(process.cwd(), 'scripts/make-big-chat.mjs'), tmpFile, String(lineCount)]);
  return tmpFile;
}

export async function waitForResultsReady(page: Page, expectedCount = 9): Promise<void> {
  await expect(page.locator('[data-card]')).toHaveCount(expectedCount);
  await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
}

/** Headline and position live behind the Edit button under each card. */
export async function openCardEditor(page: Page, title: string): Promise<void> {
  const edit = page.getByRole('button', { name: `Edit ${title}`, exact: true });
  await edit.click();
  await expect(edit).toHaveAttribute('aria-expanded', 'true');
}

export async function createSolidPngBuffer(
  context: BrowserContext,
  width = 120,
  height = 120,
  fill = '#25D366'
): Promise<Buffer> {
  const blankPage = await context.newPage();
  try {
    await blankPage.goto('about:blank');
    const dataUrl = await blankPage.evaluate(
      ({ w, h, color }) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
        return canvas.toDataURL('image/png');
      },
      { w: width, h: height, color: fill }
    );
    return Buffer.from(dataUrl.split(',')[1], 'base64');
  } finally {
    await blankPage.close();
  }
}

export async function assertTouchTargets(page: Page, stage: string): Promise<void> {
  const undersized = await page.evaluate(() => {
    const failures: string[] = [];
    const controls = Array.from(
      document.querySelectorAll('button, a, select, [role="tab"], label:has(input), input[type="color"]')
    );
    for (const el of controls) {
      if (el.closest('[data-card]')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      if (el.getClientRects().length === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.width < 43.5 || rect.height < 43.5) {
        const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
        failures.push(`${el.tagName.toLowerCase()} "${label}" is ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return failures;
  });
  expect(undersized, `Undersized touch targets on ${stage}`).toEqual([]);
}
