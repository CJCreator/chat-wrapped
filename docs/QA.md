# WhatsApp Chat Wrapped v1 — E2E QA Report (Package F)

**Test run:** `npx playwright test` (Chromium, static export in `out/` served via `e2e/serve.mjs` on `http://127.0.0.1:4173`)  
**Summary:** 8 passed, 1 failed (32.3s total)  
**Measured 100,001-line parse time:** **2,535 ms** (2.54 s; initial run before locator refinement: 3,864 ms — both well under the 15,000 ms limit)  
**Figma visual checks:** Not run (out of scope for package F; covered by package Q).

---

## Test Results

| # | Test | Result | Duration | Notes |
|---|---|---|---|---|
| 1 | Sample flow (`e2e/wrapped.spec.ts`) | **PASS** | 1.1s | Clicks "Try with sample group chat"; verifies 6 visible `[data-card]` cards and Date range, Theme, Format, and Hide names controls. |
| 2 | Upload flow (`e2e/wrapped.spec.ts`) | **PASS** | 1.2s | Uploads `fixtures/parse/android-dmy-24h.txt`; verifies 6 visible cards and `Your Group Chat` title in `h1` and `#card-1`. |
| 3 | PNG sizes (`e2e/wrapped.spec.ts`) | **PASS** | 2.4s | Downloads Card 1 (`Overview`) PNG once in Post and once in Story format; PNG IHDR dimensions verified at `1080x1350` and `1080x1920`. |
| 4 | Zero network during parse (`e2e/privacy.spec.ts`) | **PASS** | 4.2s | Generates 100,001-line chat via `scripts/make-big-chat.mjs` in OS temp dir; zero non-static/external requests recorded between file selection and `#card-1` appearing; completed in **2,535 ms**. |
| 5 | Name hiding (`e2e/privacy.spec.ts`) | **PASS** | 1.2s | Uploads chat with phone-number senders and phone numbers in message text, sets Hide names to `Full mask`, confirms zero phone-number-looking text across all 6 cards. |
| 6 | Offline reload (`e2e/privacy.spec.ts`) | **PASS** | 842ms | Loads `/`, waits for `navigator.serviceWorker.ready`, sets `context.setOffline(true)`, reloads, confirms landing heading and sample button render, restores online. |
| 7 | Cancel (`e2e/wrapped.spec.ts`) | **PASS** | 3.0s | Starts parsing 100,001-line file, clicks `Cancel` on the progress card, confirms landing stays visible and 0 `[data-card]` elements appear after waiting 2s. |
| 8 | Invalid file (`e2e/wrapped.spec.ts`) | **FAIL** | 15.6s | App transitions to empty Results view instead of displaying an error alert and `Try again` button. See details below. |
| 9 | Security header (`e2e/privacy.spec.ts`) | **PASS** | 691ms | Verifies `<meta http-equiv="Content-Security-Policy">` is present with `default-src 'self'` and `connect-src 'self'`. |

---

## Failures & App Bugs Observed

### 1. Test 8 FAIL — Plain-text invalid `.txt` file renders empty Results instead of error screen
- **Failing step:** `e2e/wrapped.spec.ts:114` — `await expect(page.locator('p[role="alert"]')).toBeVisible()` after uploading `not-a-chat.txt` containing:
  ```text
  hello world just plain words
  nothing resembling whatsapp timestamps
  ```
- **Observed output:**
  ```text
  Error: expect(locator).toBeVisible() failed
  Locator: locator('p[role="alert"]')
  Expected: visible
  Timeout: 15000ms
  Error: element(s) not found
  ```
  Inspecting the page DOM on the same input shows the app transitioned from `parsing` to `ready` (`ResultsView`) displaying `Your Group Chat`, `0 messages sent`, `0 active days`, `0 members`, and empty-state cards (`No messages to rank yet`, etc.).
- **Likely cause / files:**
  - `lib/parse.ts` (lines 113–115): `parseChat` converts leading non-matching non-empty lines into a synthetic `RawEntry` with `hasDate: false, sender: ''` (which becomes a `ChatMessage` with `isSystemMessage: true`).
  - `workers/parse.worker.ts` (line 27): checks only `if (parsed.length === 0)` before throwing `'This file does not look like a WhatsApp chat export.'`, so a plain-text file with `parsed.length === 1` (all synthetic/system, zero dated or non-system messages) never triggers the error state in `app/page.tsx`.

### 2. Build tooling note — Repeat `npx next build` fails TypeScript check when `out/` exists
- **Step:** Running `npx next build` when an existing `out/` directory is present from a prior static export.
- **Observed output:**
  ```text
  out/_next/static/media/parse.worker.3d8wwblqcu01d.ts(1,36): error TS2307: Cannot find module '../lib/anonymize' or its corresponding type declarations.
  ...
  out/_next/static/media/parse.worker.3d8wwblqcu01d.ts(23,42): error TS7006: Parameter 'pct' implicitly has an 'any' type.
  Failed to type check.
  ```
  Deleting `out/` before `npx next build` allows the build and TypeScript check to pass cleanly.
- **Likely cause / file:** `tsconfig.json` (`"exclude": ["node_modules"]`) does not exclude `"out"`.
