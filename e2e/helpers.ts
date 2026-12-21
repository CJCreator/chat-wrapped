import { expect, type Page } from '@playwright/test';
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

export async function waitForResultsReady(page: Page): Promise<void> {
  await expect(page.locator('[data-card]')).toHaveCount(6);
  await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
}
