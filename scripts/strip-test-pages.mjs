import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

// /cards-check is the card stress-test page the browser tests use, and /og-check is the page
// scripts/make-og.mjs screenshots. Both stay in local builds and are removed from builds made
// on Vercel, so they never reach the public site.
const TEST_PAGE_FILES = [
  'cards-check', 'cards-check.html', 'cards-check.txt', '__next.cards-check',
  'og-check', 'og-check.html', 'og-check.txt', '__next.og-check',
];

if (process.env.VERCEL) {
  const removed = TEST_PAGE_FILES.map((name) => join('out', name)).filter(existsSync);
  for (const path of removed) rmSync(path, { recursive: true });
  console.log(`strip-test-pages: removed ${removed.length} entries`);
} else {
  console.log('strip-test-pages: local build, test page kept');
}
