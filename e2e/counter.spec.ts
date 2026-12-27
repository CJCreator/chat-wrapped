import { expect, test, type Request } from '@playwright/test';
import path from 'node:path';
import { waitForResultsReady } from './helpers';

const CHAT = path.resolve(process.cwd(), 'fixtures/chats/android-24h-dmy.txt');

test('the counter gets "visit" once and "wrap" once per real file, with no cookie or referrer', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'id', value: 'secret', url: baseURL! }]);
  const sent: Request[] = [];
  page.on('request', (req) => { if (req.url().endsWith('/api/count')) sent.push(req); });
  const words = () => sent.map((req) => req.postData());

  await page.goto('/');
  await expect.poll(words).toEqual(['visit']);

  await page.getByRole('button', { name: 'Try with sample group chat' }).click();
  await waitForResultsReady(page, 9);
  await page.getByRole('button', { name: /Start over/ }).click();

  await page.getByTestId('chat-file-input').setInputFiles(CHAT);
  await waitForResultsReady(page, 9);
  await expect.poll(words).toEqual(['visit', 'wrap']);

  await page.getByLabel('Hide names').selectOption('first');
  await expect(page.locator('[data-cards-grid]')).toHaveAttribute('aria-busy', 'false');
  await page.getByRole('button', { name: /Start over/ }).click();
  await page.getByTestId('chat-file-input').setInputFiles(CHAT);
  await waitForResultsReady(page, 9);
  await expect.poll(words).toEqual(['visit', 'wrap', 'wrap']);

  for (const req of sent) {
    const headers = await req.allHeaders();
    expect(headers).not.toHaveProperty('cookie');
    expect(headers).not.toHaveProperty('referer');
  }
});

test('a broken counter never gets in the way of making cards', async ({ page }) => {
  await page.route('**/api/count', (route) => route.abort());
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.goto('/');
  await page.getByTestId('chat-file-input').setInputFiles(CHAT);
  await waitForResultsReady(page, 9);
  expect(pageErrors).toEqual([]);
});
