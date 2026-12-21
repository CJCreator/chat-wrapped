# WhatsApp Chat Wrapped v1 — E2E QA Report (Package F)

**Test run:** `npx playwright test` (Chromium, static export in `out/` served via `e2e/serve.mjs` on `http://127.0.0.1:4173`)  
**Summary:** 9 passed, 0 failed (16.1s total) — run after the fixes in commit `79cebe8`  
**Measured 100,001-line parse time:** **2,466 ms** (2.47 s), under the 15,000 ms test limit and the ~5 s target  
**Figma visual checks:** Not run (out of scope for package F; covered by package Q).

---

## Test Results

| # | Test | Result | Duration | Notes |
|---|---|---|---|---|
| 1 | Sample flow (`e2e/wrapped.spec.ts`) | **PASS** | 0.9s | Clicks "Try with sample group chat"; verifies 6 visible `[data-card]` cards and Date range, Theme, Format, and Hide names controls. |
| 2 | Upload flow (`e2e/wrapped.spec.ts`) | **PASS** | 0.9s | Uploads `fixtures/parse/android-dmy-24h.txt`; verifies 6 visible cards and `Your Group Chat` title in `h1` and `#card-1`. |
| 3 | PNG sizes (`e2e/wrapped.spec.ts`) | **PASS** | 2.2s | Downloads Card 1 (`Overview`) PNG once in Post and once in Story format; PNG IHDR dimensions verified at `1080x1350` and `1080x1920`. |
| 4 | Zero network during parse (`e2e/privacy.spec.ts`) | **PASS** | 4.0s | Generates 100,001-line chat via `scripts/make-big-chat.mjs` in OS temp dir; zero non-static/external requests recorded between file selection and `#card-1` appearing; completed in **2,466 ms**. |
| 5 | Name hiding (`e2e/privacy.spec.ts`) | **PASS** | 1.0s | Uploads chat with phone-number senders and phone numbers in message text, sets Hide names to `Full mask`, confirms zero phone-number-looking text across all 6 cards. |
| 6 | Offline reload (`e2e/privacy.spec.ts`) | **PASS** | 0.7s | Loads `/`, waits for `navigator.serviceWorker.ready`, sets `context.setOffline(true)`, reloads, confirms landing heading and sample button render, restores online. |
| 7 | Cancel (`e2e/wrapped.spec.ts`) | **PASS** | 3.1s | Starts parsing 100,001-line file, clicks `Cancel` on the progress card, confirms landing stays visible and 0 `[data-card]` elements appear after waiting 2s. |
| 8 | Invalid file (`e2e/wrapped.spec.ts`) | **PASS** | 0.6s | Uploads a plain-text file with no WhatsApp timestamps; app shows the plain-English error alert and `Try again` returns to landing. Previously FAILED — fixed, see bug 1 below. |
| 9 | Security header (`e2e/privacy.spec.ts`) | **PASS** | 0.5s | Verifies `<meta http-equiv="Content-Security-Policy">` is present with `default-src 'self'` and `connect-src 'self'`. |

---

## Bugs Found and Status

### 1. FIXED — Plain-text invalid `.txt` file rendered empty Results instead of error screen
- **Original symptom:** uploading a file with no WhatsApp timestamps showed an empty Results view (`Your Group Chat`, `0 messages sent`) instead of the error alert.
- **Cause:** `parseChat` turned leading non-matching text into one synthetic system message, so the worker's "nothing parsed" check never fired.
- **Fix (commit `79cebe8`):** `lib/parse.ts` now throws `'This file does not look like a WhatsApp chat export.'` when no line has a date. The unused check in `workers/parse.worker.ts` was removed.
- **Verified by:** test 8 above, and existing parser test "keeps text before the first dated line as a system message" still passes.

### 2. FIXED IN REPO, NOT CONFIRMED ON ALL CHECKOUTS — Repeat `npx next build` failed the TypeScript check when `out/` existed
- **Original symptom:** the type check picked up the worker source copy Next writes into `out/_next/static/media/`, and reported errors about `../lib/anonymize` and `../lib/parse` not being found.
- **Fix (commit `79cebe8`):** `tsconfig.json` now has `"exclude": ["node_modules", "out"]`.
- **Verified here:** `npm run build` passes on a clean run and with `out/` present, and a deliberately broken stale copy in `out/` did not break the build (Next clears `out/` before building).
- **Still open:** the reporter's copy still failed with the same errors. Likely cause is an older checkout or a leftover `tsconfig.tsbuildinfo`. Not reproduced in this working copy. Steps to try: confirm `git log -1` shows `79cebe8`, delete `out/`, `.next/` and `tsconfig.tsbuildinfo`, then rebuild.
