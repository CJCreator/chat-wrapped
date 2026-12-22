# Frontend Sprint Plan: Chat Wrapped v1.2

Note, 22 Dec 2026: Share target removed before release: in a rare case (installed app, service worker gone) Android would send the chat file to the web host, which breaks the promise that the chat never leaves the device. The sections below that describe it (2.17, `vercel.json`, `lib/sharedFile.ts`) are superseded.

Written 21 Dec 2026 against `main` at `e898e27`. This is a plan only. Nothing outside this file has been changed.

**Short version:** 50 request bullets. 11 are already done, 22 are partly done and 17 are new. One Wave 0 contracts agent runs first. Then 18 Wave 1 agents run in parallel, followed by Wave 2 (Hindi, E2E specs, fixes) and Wave 3 (browser QA and the lead's final gates). Every file has exactly one owner per wave.
- Nothing is committed or pushed: every push to `main` deploys https://chat-wrapped-26.vercel.app.
- No new npm dependencies.
- The CSP meta tag does not change.
- Chat text never leaves the worker. The only new thing written to the device is one settings key, and it holds no chat content.
- Three decisions need the user (section 10). Each has a default.

Lighthouse baseline (`docs/lighthouse-before.json`, mobile, median of 3, measured 21 Dec 17:19 UTC):

| Screen | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Landing | 94 | 100 | 96 | 100 |
| Results (snapshot) | n/a | 100 | 100 | 100 |

The weakest landing metric is TBT at 297 ms; LCP is 1,060 ms and CLS is 0. Landing transfers 1.29 MB in total.

---

## 0. Rules every agent follows (paste into every brief)

1. **Shared checkout, no git.**
   - Run no git command at all, read-only ones included. Do not commit or push.
   - Edit only the files your package owns (section 4). Creating a file counts as owning it.
   - If you need a change in a file someone else owns, stop and report it. Do not make it yourself.
2. **Never run** `next dev`, `next build`, `npm run build`, `npx tsc`, Playwright, Lighthouse or ESLint. `next dev` rewrites `AGENTS.md`. Only the lead runs the gates. You may run only `npx vitest run <your own test files>`.
3. **Do not touch:**
   - `AGENTS.md`, `CLAUDE.md`, `docs/*` (except files your package creates), `package.json` and `package-lock.json`;
   - `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `playwright.config.ts`;
   - `lib/parse.ts`, `lib/stats.ts`, `lib/anonymize.ts`, `lib/readFile.ts`, `lib/export.ts`, `lib/site.ts`, `lib/theme.ts`, `lib/color.ts`, `lib/sample.ts`;
   - every card file in `components/cards/*` except where your package owns it;
   - `scripts/lighthouse.mjs`, `docs/lighthouse-*.json` (another agent owns these);
   - `components/RegisterServiceWorker.tsx`;
   - **the CSP string in `app/layout.tsx:45`**. It stays byte-identical (section 2.1).
4. **No new npm dependencies.** Use only what is in `package.json` today, plus browser and Node built-ins. That means no drag-and-drop library, no i18n library and no focus-trap library.
5. **Before touching any Next.js API** (metadata, `next/dynamic`, `next/font`, routing, scripts in layouts), read the matching guide in `node_modules/next/dist/docs/`. This Next.js 16 differs from what models remember. The relevant ones are:
   - `app/guides/lazy-loading.md`
   - `app/guides/preventing-flash-before-hydration.md`
   - `app/guides/json-ld.md`
   - `app/guides/static-exports.md`
   - `app/guides/single-page-applications.md`
   - `app/api-reference/functions/generate-metadata.md`
6. **Code rules:**
   - No placeholder TODOs and no dead code.
   - No hard-coded hex colours in components. Use `--c-*` variables inside cards and Tailwind tokens (`bg`, `card`, `elev`, `line`, `green`, `purple`, `yellow`, `ink`, `mut`) on the page. Hex values live only in `lib/theme.ts` and `app/globals.css`.
   - Never use `text-faint` on the page (contrast 2.9:1, see `docs/FEATURE_PLAN.md` 2.13).
   - Numbers go through `nf()` (Indian grouping: `1,00,000`).
   - Copy is plain English in the dry, friendly voice of section 2.20. **Every user-facing string you write, or that already lives in a file you own, goes through `t()`** (section 2.3). The one exception is card chrome inside `components/cards/*`, which stays English.
7. **Privacy:**
   - No `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `<link rel=prefetch>` or third-party URLs in new code.
   - The only allowed third-party URL is the `https://wa.me/?text=` link in section 2.14, and it carries only fixed text plus the site URL.
   - Nothing writes to `localStorage` except `lib/settings.ts`. Nothing writes to `sessionStorage` or IndexedDB at all.
8. **Contracts in section 3 are frozen** after Wave 0. Do not rename fields, props, exports, selectors or the protected strings in 3.7. Private helpers inside your own file are fine.
9. **Accessibility:**
   - Every new control is at least 44×44 px, with a visible focus ring (`outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green`) and an accessible name.
   - Native checkboxes and radios stay in the DOM as `sr-only`. The wrapping `<label>` is the 44 px target.
   - Errors use `p[role=alert]`. **Never put `role=alert` on a `div`**: `e2e/sprint-mobile.spec.ts:109` asserts there is none on desktop. Toasts and progress use `role=status`.
   - Every animation and transition has a `motion-reduce:` off switch, or is not started when `matchMedia('(prefers-reduced-motion: reduce)')` matches.
10. **Mobile first.** Build at 360 px wide first. Nothing may make the page wider than the viewport. Last sprint, hidden checkboxes in the carousel made the page 2,785 px wide on a 360 px phone. Hindi strings are longer: leave room (`min-w-0`, `flex-wrap`, no fixed widths on text).
11. When you are done, report:
    - the files you changed;
    - the tests you ran, with their output;
    - anything you could not do;
    - every English key you added to your i18n area file.

---

## 1. Gap check (every request bullet against the code)

Legend: **Done**, **Partly** (what is missing), **New**.

| # | Bullet | Verdict | Evidence / what is missing |
|---|---|---|---|
| 1.1 | OG and Twitter tags (og:title, description, image 1200×630, url; twitter:card large image) | Done | `app/layout.tsx:23-31`, active because `.env.production` sets `NEXT_PUBLIC_SITE_URL`. E2E `sprint-export.spec.ts:180-189`. W0 adds explicit `twitter.title`/`description` and a new alt text (3.1), so nothing depends on fallbacks. |
| 1.2 | og:image is a collage of 3 Dark sample cards plus the headline | Partly | `public/og.png` (46 KB) exists. It is drawn by `scripts/make-images.mjs:20-37` with coloured blocks, not real cards, and still says "Six shareable cards" (`:35`). |
| 1.3 | Favicon and apple-touch-icon | Done | `app/layout.tsx:19-22`, `public/icons/*` |
| 1.4 | Above the fold at 1142×686 and on mobile: headline, subline, upload, sample, no scroll | Partly | All four exist (`LandingHero.tsx:92-143`). On mobile, the badge (`:89`), the `p-6` dropzone with its 36 px icon (`:111-115`) and the stacked buttons push "Try with sample" to about y = 650 at 360×640 (estimate). The desktop h1 is 80 px (`:92`). There is no test. |
| 1.5 | Rotating stack of real sample cards next to or under the headline | New | — |
| 1.6 | Trust row directly under the upload buttons | Partly | It exists (`LandingHero.tsx:160-166`), but sits under the guide link, outside the dropzone |
| 1.7 | "How it works", 3 steps | New | — |
| 1.8 | FAQ (5 questions) | New | — |
| 1.9 | Footer "Verify it yourself…" | Done | `components/VerifyNote.tsx:4` in the footer at `LandingHero.tsx:169-172`, with a link to the source code |
| 1.10 | Semantic HTML, single h1, title and meta description | Done | One h1 per screen (`LandingHero.tsx:92`, `ResultsView.tsx:194`); title and description at `layout.tsx:11-16`. New sections get `<section aria-labelledby>` plus an h2. |
| 1.11 | JSON-LD FAQPage | New | — |
| 2.1 | Inline export guide with iOS/Android tabs and 3 numbered steps | Partly | The content exists as a modal (`ExportGuideModal.tsx:9-20`, tabs `:66-81`, steps `:83-96`). It is not inline, and the tabs lack `aria-controls`, a tabpanel and arrow keys. |
| 2.2 | Per-step illustration or looping media (asset path; SVG fallback) | New | Today each step has a lucide icon (`ExportGuideModal.tsx:93`) |
| 2.3 | "Choose Without media" emphasised | Partly | It is only the step-3 title (`ExportGuideModal.tsx:13,18`) |
| 2.4 | Touch: "Choose your chat export"; desktop: "Drop your chat export here" | New | The text is fixed at `LandingHero.tsx:116` |
| 2.5 | Keep drag-and-drop on desktop | Done | `LandingHero.tsx:100-110` |
| 2.6 | Error: not a .txt/.zip | Partly | Inline message at `LandingHero.tsx:41-43`; no "How to fix" line and no sample link |
| 2.7 | Error: zip has no chat file | Partly | `zip-no-txt` (`lib/errors.ts:15`, `readFile.ts:28`); same gaps |
| 2.8 | Error: no messages recognised | Partly | `not-chat` (`parse.ts:396,449`; `errors.ts:12`); same gaps |
| 2.9 | Over 100,000 messages: "Use the latest 100,000" | Partly | Today the parser silently keeps the newest 1,00,000 (`parse.ts:5,414-418`). The summary says "Only the newest 1,00,000 were read." (`ParseSummary.tsx:25`), and `ResultsView.tsx:199-201` adds an all-time line. Decision in 2.12: a visible notice, not an error wall. |
| 2.10 | Error: file too large | Partly | `too-big` (`readFile.ts:3,157`, `errors.ts:14`); same gaps |
| 2.11 | Every error: "How to fix" plus "Try the sample instead" | New | The error screen (`app/page.tsx:47-60`) shows only the message and "Try again". The hook keeps the message but drops the code (`useWrapped.ts:57`). |
| 2.12 | Parse in a Web Worker | Done | `workers/parse.worker.ts`, `lib/session.ts` |
| 2.13 | Determinate bar, "Reading messages…" → "Crunching stats…" → skeleton cards | Partly | The determinate bar exists (`ProgressCard.tsx:29-41`). There are no phases and no skeletons. The live region wraps the changing percentage (`:16-25`), so screen readers hear every step. |
| 2.14 | UI never freezes on a 100k file | Done | Worker; E2E guard of 4 s (`sprint-features.spec.ts:346-364`) |
| 3.1 | Mobile: one card per screen, horizontal snap carousel with dots | Partly | The carousel exists (`ResultsView.tsx:233-240`); there are no dots |
| 3.2 | Desktop keeps the grid | Done | `ResultsView.tsx:237` (`sm:grid sm:grid-cols-3`) |
| 3.3 | "Play story" full-screen viewer (all sub-points) | New | — |
| 3.4 | Sticky controls bar; collapses to a "Customize" bottom sheet on mobile | Partly | Sticky bar `ResultsView.tsx:161-189`; sheet `:56-84`, `:282-284`; action bar `:268-280`. The sheet has no focus trap and does not return focus. |
| 3.5 | Per card: Share primary, Download PNG secondary | Partly | Both buttons exist (`CardBlock.tsx:110-129`), but Download is the green primary and Share the outline secondary. Swap the styles. |
| 3.6 | "Hide this card" eye toggle | Partly | The include checkbox `data-include-toggle` (`CardBlock.tsx:130-143`) is the same concept. It is re-skinned, not added a second time (2.5). |
| 3.7 | Reorder, keyboard accessible | New | — |
| 3.8 | Share all / Download all respect hidden cards and order | Partly | They respect include (`ResultsView.tsx:104-126`) but always use number order |
| 3.9 | Editable text, reflected in the PNG | Partly | Only the cover title (`CoverEditor.tsx:73-86` → `OverviewCard.tsx:17`) |
| 3.10 | Persist theme, format, hide-names, order and hidden cards; "Reset" | New | Nothing is persisted. `README.md:31` says "Nothing is saved." |
| 3.11 | Suggest "First name" on Share (one-line hint) | New | — |
| 4.1 | After share/download, a toast with caption, Copy and "Open WhatsApp" | New | — |
| 4.2 | Web Share with files, fallback to download | Done | `lib/export.ts:86-110`, `:134-141` |
| 4.3 | Installable PWA: manifest, icons, theme colour, SW caching the shell | Done | `public/manifest.webmanifest`, `public/sw.js`, `scripts/build-sw.mjs`; offline E2E `privacy.spec.ts:76-141` |
| 4.4 | Install button only when `beforeinstallprompt` fires | New | — |
| 4.5 | Web Share Target (POST, multipart, txt + zip) handled in the SW | New | — |
| 5.1 | i18n, English and Hindi, persisted toggle; UI and FAQ translated | New | — |
| 5.2 | Visible focus rings | Partly | Results controls have them (`Controls.tsx:39`, `CardBlock.tsx:116`). The landing buttons (`LandingHero.tsx:130-143`) and the modal tabs rely on browser defaults. |
| 5.3 | Keyboard access: carousel, story, sheets, reorder | New | The parts are new. The sheet already closes on Esc (`ResultsView.tsx:59-63`). |
| 5.4 | aria-labels/roles on cards, e.g. "Card 2 of 6: …" | Partly | `role="img"` plus a label on every card (`CardShell.tsx:16-17`); no position or total |
| 5.5 | Contrast ≥ 4.5:1 in all themes | Done | `lib/theme.contrast.test.ts`; token fixes in `lib/theme.ts:22-55`. New page UI uses only the tested page pairs (FEATURE_PLAN 2.13). |
| 5.6 | Progress and errors announced via aria-live | Partly | Errors use `p[role=alert]` (`page.tsx:49`). Progress announces too often (2.13). |
| 5.7 | Browser verification at 3 sizes, sample plus 100k file | New | Wave 3 |
| 5.8 | Run build, lint and tests | Partly | `build`, `test` and `typecheck` exist (`package.json:7-10`). **There is no lint script, no ESLint and no eslint config, and Next 16 removed `next lint`** (`node_modules/next/dist/docs/app/api-reference/config/eslint.md:128`). Section 10.1. |
| 5.9 | Lighthouse (mobile) before/after on landing and results | Partly | `scripts/lighthouse.mjs` and `docs/lighthouse-before.json` come from another agent; "after" runs at Gate 2 |

The 50 bullets are 1.1–1.11, 2.1–2.14, 3.1–3.11, 4.1–4.5 and 5.1–5.9.
- **Done (11):** 1.1, 1.3, 1.9, 1.10, 2.5, 2.12, 2.14, 3.2, 4.2, 4.3, 5.5.
- **Partly (22):** 1.2, 1.4, 1.6, 2.1, 2.3, 2.6, 2.7, 2.8, 2.9, 2.10, 2.13, 3.1, 3.4, 3.5, 3.6, 3.8, 3.9, 5.2, 5.4, 5.6, 5.8, 5.9.
- **New (17):** 1.5, 1.7, 1.8, 1.11, 2.2, 2.4, 2.11, 3.3, 3.7, 3.10, 3.11, 4.1, 4.4, 4.5, 5.1, 5.3, 5.7.

Nothing that already works is rebuilt. The modal's step data moves into the inline guide; the carousel, sheet, action bar, include toggle, cover editor and export functions are all kept and extended.

---

## 2. Design decisions (settled)

### 2.1 CSP: no change

The meta tag at `app/layout.tsx:43-46` stays byte-identical. Each new feature against it:

| Feature | Directive involved | Verdict |
|---|---|---|
| JSON-LD `<script type="application/ld+json">` | none. A data block is never executed, so `script-src` does not apply. `'unsafe-inline'` is already present anyway. | OK |
| Pre-paint language script (inline, in `<head>`) | `script-src 'self' 'unsafe-inline'` | OK, already allowed |
| `https://wa.me/?text=…` link, `target="_blank"` | none. It is a top-level navigation, not a fetch. `connect-src` does not govern navigations, and `navigate-to` does not exist. | OK |
| Share-target POST | It arrives from the OS share sheet as a navigation, and the SW answers it. The page CSP does not apply to SW fetch handling. There is no `form-action` directive, and `default-src` does not fall back to `form-action`, so the E2E form submit is allowed too. | OK |
| Page reading the shared file from Cache Storage (`caches.open`) | not a network request | OK |
| Story progress bar | Web Animations API on `transform`, plus `style` props. React sets styles through the CSSOM, which CSP does not block; `style-src 'unsafe-inline'` is present anyway. | OK |
| Clipboard, `beforeinstallprompt`, `<dialog>` | not covered by CSP | OK |
| Guide media (`src` asset path, same origin) | `img-src 'self'`; `media-src` falls back to `default-src 'self'` | OK |

**How JSON-LD is emitted:** `app/page.tsx` is `'use client'`, so the JSON-LD goes in the server component `app/layout.tsx` as `<FaqJsonLd />`. That is a server-safe component with no hooks and no `'use client'`. It builds the object from the English FAQ dictionary (`lib/i18n/en/faq.ts`) and renders it as the guide shows: `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />` (`node_modules/next/dist/docs/app/guides/json-ld.md:31-36`). The static export prerenders it into `out/index.html`. The JSON-LD is always English, matching the prerendered English FAQ.

### 2.2 Settings in localStorage: one module, one key, whitelist only

**Module:** `lib/settings.ts` (W0 writes it in full; frozen). One key, `chat-wrapped:settings`, holding this JSON:

```json
{ "v": 1, "theme": "dark", "format": "post", "hideNames": "off", "order": [1,2,3,4,5,6,7,8,9], "hidden": [], "lang": "en" }
```

| Field | Allowed values | Invalid → |
|---|---|---|
| `theme` | `dark` `neon` `pastel` | `dark` |
| `format` | `post` `story` | `post` |
| `hideNames` | `off` `first` `initials` `mask` | `off` |
| `order` | a permutation of 1–9. Unknown numbers are dropped, missing ones appended in default order, duplicates removed. | repaired, never rejected |
| `hidden` | unique integers from 1 to 10 | invalid entries dropped |
| `lang` | `en` `hi` | `en` |

- Validation is per field: one bad field never resets the others. `v` other than 1, or broken JSON, gives the defaults.
- `serializeSettings` writes only these 7 keys. A test proves that the output's key set equals the whitelist, and that every value is an enum string or an array of small integers.
- **Never stored:**
  - date range (it suits one chat, not the next; latest-year is the right default);
  - cover title and cover photo (names and faces);
  - accent colour (it belongs to the cover set, which lives in memory as a whole);
  - edited headlines (may contain names);
  - the picked member;
  - hint, toast or install state;
  - anything from the chat.
- **Storage failures** (Safari private mode, quota) fall back to an in-memory copy and never throw.
- **Cross-tab:** a `storage` event listener refreshes the snapshot.

**Hydration:**
- The results screen is never prerendered (status is `idle` at build time), so theme, format, mode, order and hidden are read when results open. They cannot cause a mismatch or a flash.
- `useSettings()` is `useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_SETTINGS)`. The snapshot object is cached and replaced only on change.
- **Language is the only setting that changes prerendered HTML.** That case is handled in 2.3.

**Privacy promise.** The new wording, used in README, FAQ and the settings note:

> Your chat is never saved. Close or reload the page and it's gone. This browser remembers only your display settings: theme, format, name hiding, card order, hidden cards and language.

- `README.md:31` changes (package D1).
- A new E2E test proves the promise. After a full flow with a real fixture:
  - `localStorage` has exactly one key;
  - its JSON keys are the whitelist;
  - it contains no fixture sender name;
  - `sessionStorage` is empty;
  - `indexedDB.databases()` is empty;
  - no `chat-wrapped-share` cache remains.
- No existing spec asserts "no storage" today (grep of `e2e/*`), so nothing else changes.

**Reset.**
- "Reset" (on the controls bar and in the Customize sheet) calls `resetLook()`, which sets theme, format, hideNames, order and hidden back to the defaults. It keeps the language.
- `useDeck().reset()` then also clears every edited headline.
- Status line: "Back to the defaults." No confirmation dialog. It is reversible except for typed headlines, which are short.

### 2.3 i18n: no library, per-area dictionaries, English prerendered

**Files:**
- English: `lib/i18n/en/{common,landing,stack,how,faq,guide,errors,progress,results,cardActions,customize,story,deck,share,install}.ts`, merged by `lib/i18n/en/index.ts`.
- Hindi: the same names under `lib/i18n/hi/`, merged by `lib/i18n/hi/index.ts`.
- Each area file belongs to the package that uses it (section 4), so no two agents ever edit the same dictionary.
- W0 creates all 30 area files as empty objects plus both index files.

**Shape:**
- Keys have two levels, `area.key`.
- An entry is a string, or `{ one, other }` for plurals.
- English files end in `as const`, and the `Key` type is derived from them, so `t('results.playStory')` is type-checked.
- Hindi files are typed `HiMessages`, a deep partial of the English shape, during Wave 1. `translate` falls back to English for a missing Hindi key. That keeps `tsc` green while Wave 1 adds English keys.
- In Wave 2, the HI agent fills every key and changes the type to the complete shape. The `I18N_STRICT` test (3.2) then fails on any missing or extra key.

**API:**
- `translate(lang, key, vars)` replaces `{name}` placeholders. Numbers in `vars` go through `nf`.
- Plural entries choose with `Intl.PluralRules(lang === 'hi' ? 'hi-IN' : 'en-IN')` on `vars.count`. In Hindi, 0 and 1 are both "one".
- `useT()` returns `{ t, lang, setLang }`. `setLang` writes through `updateSettings({ lang })`.
- Numbers keep Latin digits with Indian grouping in both languages (`nf` uses `en-IN`).

**No flash, no hydration warning:**
1. `app/layout.tsx`:
   - `<html lang="en" suppressHydrationWarning>`;
   - a `<script>` in `<head>` (string exported as `LANG_SCRIPT` from `lib/settings.ts`): `(function(){try{var s=JSON.parse(localStorage.getItem("chat-wrapped:settings")||"null");if(s&&s.lang==="hi"){var d=document.documentElement;d.lang="hi";d.setAttribute("data-lang","hi")}}catch(e){}})()`;
   - `<body>` wraps the children in `<I18nProvider>`.
2. `app/globals.css`: `html[data-lang="hi"]:not([data-i18n-ready]) body { visibility: hidden; animation: cw-reveal 0s 1.5s forwards }` with `@keyframes cw-reveal { to { visibility: visible } }`. The 1.5 s animation is a safety net in case JavaScript fails.
3. `I18nProvider`:
   - It reads `lang` through `useSettings()`. Hydration therefore renders English, which matches the HTML.
   - `useSyncExternalStore` then re-renders with Hindi.
   - A `useLayoutEffect` runs only when the rendered `lang` equals the stored `lang`. It sets `html.lang`, `data-lang` and `data-i18n-ready`. Hindi readers never see the English frame.
   - English visitors, including Lighthouse, get `data-i18n-ready` on the first commit. The hide rule never matches for them, so CLS and LCP are unchanged.
4. In development, Strict Mode clears attributes on `<html>`. The provider's layout effect sets them again (the guide notes this at `preventing-flash-before-hydration.md:522-549`). Production is not affected.

**Fonts:**
- Use the system Devanagari fallback: zero bytes, no request, and the CSP is untouched.
- W0 extends `--font-sans` and `--font-display` in `globals.css:19-22` with `"Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", "Mangal", sans-serif` after `system-ui`.
- `:lang(hi) :is(h1,h2,h3) { line-height: 1.3 }` keeps tight display leading from clipping matras.
- Adding Noto Sans Devanagari through `next/font` was rejected. It would add about 100–200 KB of font files for every Hindi visit, and the page would still need a fallback.

**What is translated:** all page UI, FAQ, How it works, guide, errors, progress, toasts, story controls and aria-labels outside cards.

**What is NOT translated (stated to the user):**
- Card chrome inside `components/cards/*`: eyebrows, headlines, labels, roasts and card `aria-label`s. The PNGs and the clip tests stay exactly as they are.
- `CardShell` sets `lang="en"` on every card, so screen readers use an English voice and `:lang(hi)` rules never reach card text.
- JSON-LD, `<title>`, meta description and OG tags stay English, because they are prerendered.

**Who translates:**
- One Sonnet agent in Wave 2 (HI) writes natural, conversational Hindi, the way people text, not literal translation.
- Product words stay in Latin script: WhatsApp, PNG, Story, Post, Wrapped, Chat Wrapped, .txt, .zip, Export chat, Without media (those are the exact menu labels on the phone).
- A native speaker must review it before deploy (section 10).

### 2.4 Cards outside the grid: one `CardScope` context; position labels on the block; headline-only editing

Cards will now mount in four places:
- the grid;
- the landing stack;
- the story viewer;
- the OG page.

`CardShell` hard-codes `id`, `data-card` and `role="img"` (`CardShell.tsx:13-18`). Without a change we would get:
- duplicate `#card-N` ids, which `exportAll` reads (`ResultsView.tsx:118`) and Playwright's strict mode rejects;
- `[data-card]` on the landing page, which breaks `wrapped.spec.ts:97` (it expects 0).

**`components/cards/scope.ts`** (W0, frozen):

```ts
export type CardScopeKind = 'live' | 'story' | 'decorative';
export interface CardScope { kind: CardScopeKind; /** Custom headline typed by the user, already clipped. */ headline?: string }
export const CardScopeContext: React.Context<CardScope>; // default { kind: 'live' }
```

**`CardShell` (W0, additive only; none of the 10 card files changes):**

| kind | `id` | marker attribute | role / label |
|---|---|---|---|
| `live` (default) | `card-N` (as today) | `data-card` | `role="img"` and `aria-label` |
| `story` | none | `data-card-story` | `role="img"` and `aria-label` |
| `decorative` | none | `data-card-decorative` | `aria-hidden="true"`, no role, no label |

- The root always gets `lang="en"`, and keeps `data-format` (export reads it, `export.ts:35`).
- **Custom headline:**
  - When `scope.headline` is set, the `<h2>` renders it with `data-custom-headline`, on **one line**: class `truncate`, `fontSize: headlineSize(text)` px, which is `fitSize(text, 344, 30, 18, 0.58)` from `lib/cardText.ts`.
  - A single line at 30 px or less is never taller than the default headline (one or two lines at 30 px, leading 1.05), so the body never loses height. The Awards and Chatterbox Post bodies are already tight; this way the clip test cannot fail because of an edit.
  - The `aria-label` gains ` Headline: "{headline}".` at the end. The card's own label template is not changed otherwise, and the privacy specs read it (`sprint-features.spec.ts:330`).
- `components/cards/index.ts` gains `cardComponent(n: number): ComponentType<CardProps>` (1–9 from `CARDS`, 10 is `PersonalCard`) and `cardTitle(n: number): string`.

**Position labels.** These replace "Card 2 of 6: …" inside the card:
- The grid block root (`CardBlock`) becomes `role="group"` with `aria-label` from `deck.positionLabel(n)`. The text is page UI, so it is translated:
  - included: "Card 2 of 9: Chatterbox";
  - hidden: "Chatterbox, hidden";
  - not enough data: "Group awards, skipped: not enough data".
- Position and total count only the included cards, in the user's order. The personal card counts when it is shown.
- The story stage uses the same "Card 2 of 9: Chatterbox" text in its live announcement.

**Editable text, mechanism:**
- Cards are `role="img"` (decided last sprint), and the whole card sits inside the zoom `<button>` (`CardZoom.tsx:51-60`). Tapping the title already means "open full screen". In-card `contenteditable` would fight both, and would hide the editor from assistive tech.
- **Decision:** each `CardBlock` gets an "Edit text" disclosure button outside the card. It opens one input, "Headline", which updates the card live as you type.
- Rules for the headline:
  - Length limit `HEADLINE_MAX = 32` graphemes (cut by `clipGraphemes`, so an emoji is never split).
  - "Reset headline" restores the default.
  - It survives theme, format, range and hide-name changes, because state lives in `useDeck` inside `ResultsView`, which stays mounted.
  - It is cleared on a new chat (`ResultsView` unmounts on Start over, new file and cancel) and by "Reset".
  - It lives in page memory only.
- It reaches the PNG because the headline renders inside the card element that `html-to-image` captures.
- The cache key changes through `revision = coverRev + deck.contentRev`. Both counters only go up, so every edit gives a new key.
- **Caption:** cards have no caption slot. Any extra line takes height from fixed Post bodies, and the clip tests would fail. The request's "title/caption" is delivered as the headline. Card 1's title is already editable in the cover editor. Stated in section 9.

### 2.5 Hide and reorder: one model

**One concept.** The existing include toggle **becomes** the eye toggle.
- It stays a native `sr-only` checkbox with `data-include-toggle="{n}"`, inside a 44 px `<label>`. Checked means shown.
- The accessible name changes from "Include {T}" to "Show {T}". The visible content is an `Eye` / `EyeOff` icon (lucide) plus "Shown" / "Hidden". The label's accessible name comes from an `sr-only` "Show {T}", which the visible text does not contradict.
- `sprint-features.spec.ts:177-213` uses `label:has([data-include-toggle])` and `toBeChecked`, so it keeps working with no edit.

**State:**

```
included(n) = !settings.hidden.includes(n) && cardHasContent(n, stats)      (lib/format.ts:100-107)
```

- `hidden` is persisted, keyed by card number. Content never matters.
- A card with no content is **skipped**:
  - it renders dimmed in the grid with the note "Skipped: not enough data for this card yet" (`[data-card-skipped]`);
  - it has no toggle;
  - it is never in the story or a bulk export.
  This replaces today's "default excluded but can be ticked". Ticking an empty card had no value.
- A hidden card stays visible in the grid, dimmed (`opacity-50` on the card frame), with a "Hidden" chip outside the card, so it can be shown again. It is not in the story and not in Share all / Download all.

**Order:**
- `settings.order` is a permutation of 1–9 and applies to the grid, carousel, dots, story and bulk jobs.
- **Card 10 (personal) is not reorderable.** It lives in its own "Who are you?" section (`ResultsView.tsx:249-261`). When shown and included it is always last in the story and in bulk exports, and it has an eye toggle (`data-include-toggle="10"`, as today).
- **Controls:**
  - "Move {T} earlier" and "Move {T} later" icon buttons (`ArrowUp` / `ArrowDown`, 44×44) on each card 1–9.
  - Disabled at the ends.
  - After a move, focus stays on the pressed button, its block scrolls into view (`block: 'nearest'`, smooth unless reduced motion), and the deck live region announces: "Chatterbox moved to position 3 of 9."
- **Pointer drag is not built** (no library, and up/down is the accessible baseline). Stated in section 9.

**Files and zip:**
- File names stay `wrapped-{n}-{format}.png`, by card number, so links between files and cards stay stable and every E2E name stays valid.
- The bulk job list, the `navigator.share` files array and the zip insertion order follow the user's order.
- Most unzip tools sort by name, so the zip listing shows number order. That is acceptable and stated in section 9.

**Bulk labels:** unchanged (`ResultsView.tsx:37-39`), counting included cards. The E2E regex `/^(Download|Share)( all)? \d+ cards?$/` holds.

### 2.6 Story viewer

- **Element:** a native `<dialog>` opened with `showModal()`, not the portal div CardZoom uses (`CardZoom.tsx:61-88`). `showModal` gives:
  - a top layer above the sticky and fixed bars;
  - an inert background, which is a real focus trap;
  - Esc through the `cancel` event;
  - `::backdrop`.
  On close the viewer focuses the "Play story" button again (it keeps `document.activeElement` from mount and restores it on unmount).
- **Scroll lock:** `globals.css` gets `html:has(dialog[open]) { overflow: hidden }` (W0). That covers the story and the Customize sheet with no JavaScript.
- **Size:** the dialog is `fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none bg-bg p-0`, with padding `env(safe-area-inset-*)`.
  - Top bar (56 px): segmented progress plus Pause/Resume plus "Close story".
  - Bottom bar (64 px): "Previous", "Share this card", "Next" (or "Done" on the last card).
  - The stage between them holds one card at its natural 400×711 (Story format, always), inside a box sized `400·s × 711·s`, where `s = min(stageW/400, stageH/711)`. `s` is measured with a `ResizeObserver` on the stage, and the transform is `scale(s)` with origin top left. The box has the final size before paint, so nothing shifts.
- **Theme:** the card wrapper carries `data-theme={theme}` plus the accent `wrapperStyle`, like `CardBlock.tsx:102-105`, so it looks exactly like the export.
- **Tap zones:**
  - Two `aria-hidden` divs cover only the stage (left 35 % previous, right 65 % next), never the top or bottom bar, so they cannot swallow Close.
  - Pointer handling: `pointerdown` starts a 250 ms timer.
    - `pointerup` before it fires counts as a tap (navigate by side).
    - Once it fires, the story is held (paused) until `pointerup`, `pointercancel` or `pointerleave`, which resume it without navigating.
  - Keyboard and assistive-tech users use the bottom-bar buttons instead.
- **Keys** (handled on the dialog):
  - ArrowRight and PageDown: next; ArrowLeft and PageUp: previous.
  - Space and `k` toggle pause, except when focus is on a button (Space presses it).
  - Esc closes (native).
- **Auto-advance:**
  - Each card gets 6 s.
  - The current segment's fill is a Web Animations API animation (`scaleX` from 0 to 1, 6,000 ms, linear). `finished` advances to the next card. Pause, hold and tab hidden (`visibilitychange`) all call `animation.pause()`.
  - On the last card the fill completes and the story **stays**. Next/Done or a right tap closes it.
- **Pause control (WCAG 2.2.2):** a visible 44 px button, "Pause" / "Resume", with `aria-pressed`. Holding alone is not enough.
- **Reduced motion:** no auto-advance, no animation and no pause button. Segments show past cards full, the current one full in accent, and future ones empty. Navigation is manual only.
- **Progress semantics:**
  - The segment row is one `role="progressbar"` with `aria-valuemin=1`, `aria-valuemax=N`, `aria-valuenow=i+1` and `aria-valuetext="Card 3 of 9"`. The individual segments are `aria-hidden`.
  - A separate `sr-only` `role=status` announces "Card 3 of 9: Night owl" on each change. It is not announced on every animation frame.
- **Deck rules:** the viewer receives `cards`, which is `deck.included` (hidden and skipped cards removed, the user's order, personal card last). It opens at the first card.
- **Share inside the viewer:** yes, "Share this card".
  - It calls `shareOrDownload` on the story card element (read through a ref, like `CardBlock.tsx:47`), with filename `wrapped-{n}-story.png` and cacheKey `${n}-story-${theme}-${version}-${revision}`.
  - Auto-advance pauses while it runs.
  - The outcome goes to `onExported`, which feeds the share loop (2.14).
- **Performance:**
  - Only the current card is mounted. No PNG is rendered or warmed in the viewer (it never mounts `CardBlock`, which does the warming at `:59-74`); a PNG is made only when "Share this card" is pressed.
  - Cards use `CardScope { kind: 'story', headline }`, so there are no duplicate ids and the `[data-card]` count stays 9.
  - The viewer is loaded with `next/dynamic` on first open. It renders only after a click, so it is not prerendered.
- **Logic** lives in the pure reducer `lib/storyNav.ts`, which is unit-tested. The component is thin.

### 2.7 Mobile carousel dots

- **The problem:** 9 dots at 44 px is 396 px, wider than the 328 px of space at 360 px, so 44 px tap dots would cause horizontal overflow. That is the same class of bug as last sprint's 2,785 px page.
- **Decision:**
  - The dots are **visual only**: 8 px circles, the current one a 20×8 pill, inside `[data-card-dots]` with each dot `[data-card-dot]` (`aria-hidden`).
  - They sit between two 44×44 buttons, "Previous card" and "Next card".
  - A visible counter "3 of 9" carries `aria-live="off"`, so swiping is not narrated.
  - The row is `sm:hidden` with a fixed height of 44 px, always rendered on mobile, so nothing shifts.
  - Swiping stays the main gesture.
- **Sync:** an `IntersectionObserver` with `root` set to the `[data-cards-grid]` scroller and `threshold: 0.6` watches every `[data-card-slot]`. The most visible one is current.
- **Buttons:** they call `scrollIntoView({ inline: 'start', block: 'nearest', behavior })`, with `behavior` set to `'auto'` under reduced motion. They are disabled at the ends.
- **Count:** the dots cover cards 1–9 in the user's order. Hidden and skipped cards are still in the carousel, dimmed. The personal card is in its own section.
- **Keyboard:** the scroller gets `tabIndex=0`, `role="region"` and `aria-label="Cards"`, so arrow keys scroll it natively. Prev/Next are buttons.
- **Gate:** at 360×640, `document.documentElement.scrollWidth` must be at most 360 on landing, on results, with the sheet open, with the story open, and in Hindi (section 6).

### 2.8 Mobile bars and the Customize sheet

- **Mobile sticky top bar** (≤ 64 px, `sprint-mobile.spec.ts:60`), at `h-14`: "← Start over" | `LanguageToggle` | "Customize".
  - At 360 px that is about 100 + 88 + 105 + gaps = 309 px, which fits in 328 px. It is checked in Hindi too (Gate 2).
- **Play story is not in a fixed bar.** It is the primary button in the results header, directly above the cards, on mobile and desktop. Putting it in the bars would mean three rows of fixed chrome on a 640 px screen.
- **Bottom action bar** (`[data-action-bar]`, `ResultsView.tsx:268-280`): unchanged. Share all / Download all.
- **The Customize sheet** moves out of `ResultsView.tsx:56-84` into `components/results/CustomizeSheet.tsx` (R3). It becomes a native `<dialog>` (`showModal`) with:
  - the same accessible name, "Customize cards" (`sprint-mobile.spec.ts:71`);
  - `Controls`;
  - "Reset";
  - "Done".
  - On open, focus goes to "Done". Esc and Done close it, and focus returns to "Customize".
  - While it is open, the action bar sits under the backdrop and is inert, so the screen is never split between two live bars.
- **Desktop sticky bar** (`ResultsView.tsx:175-188`): Start over | Controls | Reset | LanguageToggle | bulk buttons (`flex-wrap`, as today).
- **Share toast** (2.14) sits above the mobile action bar: `bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-6`.

### 2.9 Landing: above the fold, sections and the card stack

**Order of the page:**
1. privacy strip (unchanged);
2. in-app banner (unchanged);
3. shared-file notice;
4. `<header><nav>` with the brand, then `LanguageToggle` and `InstallButton` on the right;
5. `<main>` containing:
   - the hero section;
   - `HowItWorks`;
   - `<section id="export-guide">` with `ExportGuide`;
   - `Faq`;
6. `<footer>` (VerifyNote and the disclaimer).

**Hero layout:**
- Desktop (`lg`): `grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12 lg:items-center`. The left column holds the text, dropzone and trust row; the right holds `CardStack`.
- Mobile: a single column, with `CardStack` last so it peeks below the fold.
- The "Free. No sign-up. 100% local." badge (`LandingHero.tsx:89-91`) is removed. Its message is already in the trust row and the privacy strip.

| Element | Mobile (360) | Desktop (≥ 1024) | Height budget at 360×640 |
|---|---|---|---|
| privacy strip | `py-2 text-sm` | same | 36 |
| nav | `h-14` | `h-16` | 56 |
| hero top padding | `pt-4` | `pt-8` | 16 |
| h1 "Your group chat, Wrapped." | `text-[36px] leading-[1.05]` | `lg:text-[64px] lg:leading-[1.02]` | 76 (2 lines) |
| subline `[data-hero-subline]` | `mt-3 text-[15px] leading-snug` | `lg:text-lg` | 12 + 63 (3 lines) |
| dropzone `[data-dropzone]` | `mt-5 p-4`; no icon below `sm`; title 18 px, accept line 13 px, buttons stacked `min-h-12` | `lg:p-6`, icon 28 px, buttons in a row | 20 + 196 |
| trust row `[data-trust-row]` | `mt-3` chips with icons | same | 12 + 30 |
| guide link `#export-guide` | `min-h-11` | same | 44 |
| **total** | | | **561 ≤ 640** (79 px spare; the in-app banner adds about 90 when present) |

Desktop at 1142×686 adds up to about 36 + 64 + 32 + 133 + 16 + 54 + 24 + 154 + 12 + 32 = 557 ≤ 686, including a 3-line h1.

**Playwright gate (section 6):**
- At 360×640, 1142×686, and 360×640 in Hindi, the h1, `[data-hero-subline]`, the "Choose chat file" and "Try with sample group chat" buttons and `[data-trust-row]` must each have `boundingBox().y + height <= viewport.height`.
- `scrollY === 0`.
- `scrollWidth <= viewport.width`.

**Dropzone copy:**
- CSS only, with no user-agent sniffing, so there is no hydration mismatch.
- `<span data-drop-copy="pointer" className="pointer-coarse:hidden">Drop your chat export here</span>` and `<span data-drop-copy="touch" className="hidden pointer-coarse:inline">Choose your chat export</span>`.
- Tailwind 4.3 ships the `pointer-coarse` variant (`node_modules/tailwindcss/dist/lib.js`).
- Drag-and-drop handlers stay as they are (`LandingHero.tsx:100-110`).

**`CardStack` (L2):**
- **Cards:** real components with `sampleStats`, and exactly 3 mounted: 1 Overview (green), 2 Chatterbox (purple), 7 Group awards (yellow). All are Post format.
- **Isolation:** each card sits in `CardScopeContext { kind: 'decorative' }`, and the wrapper has `data-theme="dark"`, forced, so a stored Pastel setting cannot flash on the landing page.
- **Layout:**
  - A fixed box (`[data-card-stack]`), `h-[300px] w-full` on mobile and `lg:h-[460px]`.
  - The card scale is a CSS variable: `[--s:0.55] lg:[--s:0.78]`, `transform: scale(var(--s))`. It needs no JavaScript measuring, so there is no layout shift.
  - The cards are fanned: the back two are offset ±18 % and rotated ±7°.
- **Rotation:**
  - Every 4 s the front card moves to the back (`transition-transform duration-700`).
  - It pauses while the stack box has hover or focus-within, while the tab is hidden, and while the box is out of view (`IntersectionObserver`).
  - It never starts under reduced motion.
  - A visible 44 px button outside the `aria-hidden` wrapper, "Pause card preview" / "Play card preview" (`[data-stack-toggle]`, `aria-pressed`), covers WCAG 2.2.2. It is not rendered under reduced motion.
- **Accessibility:** the cards wrapper is `aria-hidden="true"`, and the cards hold nothing focusable. Screen readers hear nothing from it.
- **LCP:** the h1 stays the largest element (about 78k px² against about 16k for the scaled "42,810"). The stack is in the prerendered HTML, so there is no late paint. Mobile places it below the fold.

**Sections (below the fold):** `HowItWorks`, `ExportGuide` and `Faq` each get `className="[content-visibility:auto] [contain-intrinsic-size:auto_640px]"`. That skips their rendering work until they are scrolled to; the intrinsic size keeps the scrollbar steady.

### 2.10 OG image

- **Page:** a new `app/og-check/page.tsx`, a client page. It is a test page like `/cards-check`, and is stripped on Vercel by adding `'og-check', 'og-check.html', 'og-check.txt', '__next.og-check'` to `scripts/strip-test-pages.mjs:6`.
  - It renders a 1200×630 frame `[data-og-frame]`, Dark.
  - On the left, at `x = 64`: the brand row (logo from `/icons/icon.svg`, "Chat Wrapped" 28 px); the h1 "Your group chat, **Wrapped.**" (Space Grotesk 76 px, two lines, "Wrapped." in `text-green`); and the subline "Nine shareable cards. Made on your phone. Nothing uploaded." (26 px, `text-mut`).
  - On the right, inside 560×630: cards 1, 2 and 7 with `sampleStats`, Post format, `scale(0.86)`, fanned −8°, 0°, +8°, using `CardScope 'decorative'`.
  - It sets `data-og-ready` once `document.fonts.ready` resolves.
- **Script:** a new `scripts/make-og.mjs`, run as `node scripts/make-og.mjs [baseUrl=http://127.0.0.1:4173]`.
  - It uses the Playwright Chromium already installed, viewport 1200×630 at `deviceScaleFactor` 1.
  - It opens `/og-check`, waits for `[data-og-ready]`, screenshots the frame as PNG to `public/og.png`, and prints the size and bytes.
  - **It exits 1 if the image is not exactly 1200×630 or is over 300 KB.** Meta's documented WhatsApp limit is 600 KB, but 300 KB is the widely reported practical limit, so 300 KB is the budget.
- **`scripts/make-images.mjs`** loses its OG target (`:20-37`, `:44`), so the icon script can never overwrite the collage.
- **Run order (lead, Gate 1):** `npm run build` → `node e2e/serve.mjs` → `node scripts/make-og.mjs` → `npm run build` again, so `out/og.png` and the SW version include it.
- The `og:image` alt becomes "Three Chat Wrapped cards next to the headline: Your group chat, Wrapped." (W0, `layout.tsx`).

### 2.11 Inline export guide

- **Where:**
  - `<section id="export-guide" aria-labelledby="export-guide-title">` on the landing page, after How it works.
  - The hero link "How to export your WhatsApp chat" becomes `<a href="#export-guide">` (`min-h-11`). Smooth scroll comes from the CSS `scroll-behavior` on `html`, which is `motion-safe` only (W0 `globals.css`).
  - The **error screen** renders `ExportGuide` under `ErrorHelp`, so every "How to fix" can point at it.
  - The results screen does not show it. "Start over" returns to the landing page that has it.
- **`ExportGuideModal`:**
  - Its `STEPS` data (`ExportGuideModal.tsx:9-20`) and the 40k note (`:98-100`) move into `ExportGuide`.
  - The modal file is then unused. Under "no dead code" it is removed. That is a working-tree delete, reversible with git; section 10.2.
  - `components/landing/index.ts` drops its export.
- **Tabs:**
  - `role="tablist"` with `aria-label="Phone type"`. The tabs are "iPhone" and "Android", each with `id`, `aria-controls` and `aria-selected`.
  - Roving `tabIndex`; ArrowLeft/ArrowRight/Home/End move focus and select.
  - One `role="tabpanel"` with `aria-labelledby`.
  - The default tab is iPhone, as today. Detecting the platform from the user agent was rejected, because it would cause a hydration mismatch.
- **Steps:** `<ol>` with 3 `[data-guide-step]` items: number, title, hint and illustration.
- **"Without media" emphasis:**
  - Step 3 carries `[data-without-media]`: the step card gets `border-2 border-green`, the title gets a green "Pick this one" chip, and the phrase "Without media" is `<strong>`.
  - The hint explains why, in one line.
- **`StepIllustration`** (U1) props: `{ platform: 'ios' | 'android'; step: 1 | 2 | 3; label: string; src?: string }`.
  - `src` ending in `.webm` or `.mp4`: a `<video muted loop playsInline preload="none" aria-label={label}>`.
    - It autoplays only when `prefers-reduced-motion` is not set and the element is in view (an `IntersectionObserver` calls `play()`).
    - Under reduced motion it shows its first frame with a 44 px "Play animation" button.
  - `src` ending in `.gif`: an `<img alt={label}>` normally. Under reduced motion it uses the built-in SVG instead, because a GIF cannot be paused.
  - No `src` (the case this sprint, since no assets exist): the built-in SVG from `guideArt.tsx` (U2), `role="img" aria-label={label}`.
  - The box is a fixed `aspect-[4/5] w-24 sm:w-28`, so nothing shifts.
- **SVG art (U2):**
  - 6 simple phone-screen drawings, 96×120 viewBox: a phone frame with a status bar plus the highlighted target.
    - iOS: 1 the group name tapped; 2 the "Export Chat" row highlighted; 3 an action sheet with "Without Media" highlighted.
    - Android: 1 the ⋮ menu; 2 More → "Export chat"; 3 a dialog with "Without media" highlighted.
  - Colours come only from Tailwind token classes on SVG elements (`fill-elev stroke-line`, `fill-green`, `fill-card`, `fill-mut`). There is no hex and no text inside the SVG, so the art needs no translation.

### 2.12 Errors and the 100,000 cap

**One component, `ErrorHelp`** (U3), with props `{ code: ChatFileErrorCode; onSample(): void; onRetry?(): void }`. It renders inside `[data-error-help]`:
- `<p role="alert">{title}</p>`;
- `<p data-error-fix>How to fix: {fix}</p>`;
- a "Try again" button (when `onRetry` is given);
- a "Try the sample instead" button.

It is used in two places:
- **The error screen** (`app/page.tsx`, replacing `:47-60`), with `code = wrapped.errorCode`, then `ExportGuide` below it.
- **Inline in the landing dropzone** for `wrong-type` (no worker involved), replacing `LandingHero.tsx:145-149`.

**Codes.** Copy is in 2.20.7. English titles equal the first sentence of `ERROR_COPY`, so the worker string and the screen agree, and the existing E2E prefixes hold (`sprint-files.spec.ts:58,73`).

| Request | Code | Raised at |
|---|---|---|
| not a .txt/.zip | **`wrong-type` (new)** | `LandingHero` via `isChatFile(file)` (`lib/acceptFile.ts`, U3): true when the name ends `.txt`/`.zip` **or** the MIME type is `text/plain`, `application/zip` or `application/x-zip-compressed`. Some Android pickers drop the extension; the old check (`LandingHero.tsx:41`) rejected those. |
| zip has no chat file | `zip-no-txt` | `readFile.ts:28` |
| no messages recognised | `not-chat`, plus `empty` for a 0-byte file | `parse.ts:396,449`; `readFile.ts:152` |
| file too large | `too-big` | `readFile.ts:69,123,138,143,157` |
| damaged zip / unreadable / other | `zip-damaged`, `read-failed`, `unknown` | as today |

The hook gains `errorCode` (W0). The worker already sends `code` (`lib/types.ts:148`), but `useWrapped.ts:57` drops it.

**Over 1,00,000 messages: a notice, not an error wall.**
- Today's behaviour is honest and fast: the parser keeps the newest 1,00,000 in a ring (`parse.ts:414-418`), and the summary reports how many older ones were skipped.
- An error screen with a "Use the latest 100,000 messages" button would make every big-chat user tap once to get what already happens, and would need the worker to hold the parse while waiting.
- WhatsApp's own export usually stops near 40,000 messages without media (`ExportGuideModal.tsx:99`), so this case is rare.
- **Decision:** `ParseSummary` shows `[data-cap-notice]` (`role="note"`) whenever `report.olderSkipped > 0`: "This chat has more than 1,00,000 messages. Using the latest 1,00,000 so your phone stays fast."
  - That carries the user's wording visibly, without the extra tap.
  - "Only the newest 1,00,000 were read." leaves the summary line (`ParseSummary.tsx:25`), so the notice is not said twice.
  - The always-on line "All time uses the newest 1,00,000 messages." (`ResultsView.tsx:199-201`) is removed. It showed even for 50-message chats.

### 2.13 Progress phases and skeletons

**Protocol (additive):**
- `WorkerOut` progress becomes `{ type: 'progress'; requestId; pct; count; phase: ProgressPhase }`, with `ProgressPhase = 'reading' | 'crunching'`.
- In `lib/session.ts`, every `postProgress` during read and parse sends `'reading'`. The `postProgress(100, …)` at `:118`, which is posted **before** `publish()` runs `computeStats` synchronously (`:119`, `:71`), sends `'crunching'`. The page receives it while the worker is computing.
- The hook exposes `phase` (W0).

**Screen (P1 layout, U3 components):**
- The parsing screen is a top-aligned column: `ProgressCard`, then `CardSkeleton count={3} visible={phase === 'crunching'}`.
- The skeleton row is **always laid out**, and `visible` only toggles `opacity-0` / `opacity-100` (`motion-reduce:transition-none`). The progress card never moves, so there is no layout shift.
- **`ProgressCard`:**
  - reading: the bar shows `pct` (0–95, as mapped by `session.ts:108`); the label is "Reading {count} messages…", or "Opening your chat…" while the count is 0. That keeps the `/Reading ([\d,]+) messages/` regex (`sprint-files.spec.ts:20`).
  - crunching: the bar is held at 100 %; the label is "Crunching stats…".
  - `[data-progress-phase]` holds the phase.
  - The label line has a fixed `min-h`, so it cannot change height between phases.
- **Live region:** `role=status` moves off the card (`ProgressCard.tsx:17-18`) onto an `sr-only` element holding **only the phase sentence**: "Reading your chat on this device." then "Crunching stats." So there are 2 announcements, not 50.
  - The visible percentage and count are not live.
  - The progressbar keeps `aria-valuenow`.
  - The bar's width transition gets `motion-reduce:transition-none`.
- **`CardSkeleton`** (U3), props `{ count: number; format: CardFormat; visible?: boolean }`.
  - Its boxes use the same outer classes and widths as `CardBlock` (`w-[min(390px,calc(100vw-2rem))] shrink-0 sm:w-auto`), and the same grid (`sm:grid sm:grid-cols-3 sm:gap-8`).
  - The aspect is `aspect-[4/5]` for post and `aspect-[400/711]` for story.
  - The fill is `bg-elev` with `motion-safe:animate-pulse`, marked `[data-card-skeleton]` and `aria-hidden`.
  - It is also the `loading` fallback of the dynamic `ResultsView` (2.18).

### 2.14 Share loop toast

- **When:**
  - After an outcome of `'shared'` or `'downloaded'` from:
    - a per-card Share or Download (`CardBlock`);
    - Share all or Download all;
    - the story's "Share this card".
  - Never after `'cancelled'` or an error.
- **How often:**
  - The first success in a page session opens the toast automatically. It never opens on its own again in that session; the state lives in the module, `lib/shareLoop.ts`.
  - From then on, an "Invite friends" button sits in the results header next to "Play story" and reopens it.
- **Content** (`[data-share-toast]`, `role="status"` with `aria-live="polite"`, non-modal):
  - title "Nice. Now get the group in on it.";
  - the caption in a read-only box;
  - buttons "Copy caption", "Open WhatsApp" (link) and "Close" (×, 44 px).
- **Caption:** `t('share.caption', { url })`, where `url = SITE_URL || window.location.origin` (`lib/site.ts:2`). English: "We got Wrapped 👀 Make yours (free, stays on your phone): {url}". Only fixed text plus the URL, never chat data.
- **Copy:**
  - `navigator.clipboard.writeText(caption)` gives "Copied." in the status line.
  - On failure (in-app browsers), the caption box becomes a focused `<textarea readOnly>` with the text selected, plus "Press and hold the text to copy it."
- **WhatsApp:** `href = 'https://wa.me/?text=' + encodeURIComponent(caption)`, `target="_blank"`, `rel="noopener noreferrer"`.
- **Placement:** fixed, `inset-x-4`, above the mobile action bar (2.8); `sm:right-6 sm:left-auto sm:w-[380px]`. It never covers the action bar.
- **Motion:** it slides up 8 px with `motion-safe:` classes only.
- **During the story:** the dialog is in the top layer, so a toast raised by "Share this card" becomes visible when the story closes.
- **Esc:** closes the toast when focus is inside it.

### 2.15 Hide-names hint

- **Where:** `[data-names-hint]` in the results header, under "Play story", **visible whenever the mode is `off`** and the hint has not been dismissed this session (module memory, not stored).
- **Text:** "Sharing outside the group? Show first names only." Then two buttons:
  - "Use first names" calls `updateSettings({ hideNames: 'first' })`. That is persisted, so it becomes the person's default from then on. The page's mode-sync effect (P1) sends the change to the worker.
  - "Not now" dismisses the hint.
- It never blocks or delays any share. It is shown before the first share, because a hint after sharing comes too late for the names already sent.
- After "Use first names", the status line reads "First names only. Change it any time in Hide names."

### 2.16 Install button

- **`lib/install.ts`** (S2) registers `beforeinstallprompt` and `appinstalled` at module load, on the client only.
  - On the prompt it calls `e.preventDefault()` and keeps the event.
  - It exposes `subscribeInstall`, `canInstall()` (false on the server snapshot), and `promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'>`.
  - `appinstalled` clears the kept event.
  - `matchMedia('(display-mode: standalone)')` being true makes `canInstall()` false.
- **`InstallButton`** (`[data-install-button]`, "Install app", lucide `Download` icon, 44 px):
  - It sits in the landing nav, right-aligned, inside a fixed-height `h-14` row, so it appearing moves nothing below it.
  - It renders `null` until `canInstall()` is true.
- **iOS:** there is no prompt API and no button. The FAQ "Does it work offline?" answer tells iPhone users "Share → Add to Home Screen". An extra iOS banner would be noise on the landing page.

### 2.17 Web Share Target on a static host

**Manifest** (`public/manifest.webmanifest`, S2), added:

```json
"share_target": {
  "action": "/share-target",
  "method": "POST",
  "enctype": "multipart/form-data",
  "params": {
    "title": "title",
    "text": "text",
    "files": [{ "name": "chat", "accept": ["text/plain", ".txt", "application/zip", "application/x-zip-compressed", ".zip"] }]
  }
}
```

**Service worker** (`public/sw.js`, S2). These are exact additions; nothing else moves.

1. Add constants after `:4`:
   - `const SHARE_CACHE = 'chat-wrapped-share';`
   - `const SHARE_PATH = '/share-target';`
   - the comment: `// iOS Safari does not support Web Share Target; the normal file picker stays the fallback.`
2. Add `async function receiveShare(req)`:
   1. `const form = await req.formData()`.
   2. `files = form.getAll('chat').filter((f) => f instanceof File)`. WhatsApp can send a .txt, a .zip, or a .txt plus media files.
   3. Pick the first file whose name ends in `.txt`/`.zip` or whose type is `text/plain`, `application/zip` or `application/x-zip-compressed`.
   4. With no such file: `Response.redirect(new URL('/?shared=empty', self.location.origin), 303)`.
   5. Otherwise:
      - `key = crypto.randomUUID()`;
      - `await (await caches.open(SHARE_CACHE)).put('/__share/' + key, new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) } }))`;
      - return `Response.redirect(new URL('/?shared=' + key, self.location.origin), 303)`.
   6. Any throw: redirect to `/?shared=failed`.
3. In the `fetch` listener, **before** the GET guard at `:54`:
   `const url = new URL(req.url); if (req.method === 'POST' && url.origin === self.location.origin && url.pathname === SHARE_PATH) { event.respondWith(receiveShare(req)); return; }`
   Then move the existing `const url` line so it is not declared twice.
4. `activate` (`:15-22`) already deletes every cache whose name is not `CACHE`, and that includes `chat-wrapped-share`. **That is the orphan sweep on every SW update.** Add a one-line comment saying so; the code does not change.
5. `cacheFirst` (`:32-39`), including the worker-response fix at `:36-37`, `networkFirst` and the `@build:` marker lines (`:1-2`, read by `scripts/build-sw.mjs:37-38`) do not change.

**Proof that the POST never reaches the network:**
- The share sheet only offers Chat Wrapped once the PWA is installed. Installing needs a registered SW (`RegisterServiceWorker.tsx:8`) and a controlled scope.
- The POST to `/share-target` is a navigation inside that scope, so the SW `fetch` event receives it.
- `receiveShare` answers it from inside the SW (`respondWith`, with no `fetch(req)` call anywhere in that branch), so no byte goes to Vercel.
- The redirect target `/?shared=<key>` is a GET carrying only a random id.

**When no SW is controlling** (site data cleared but the app kept, or first launch after an update failed), the POST reaches the static host:
- `e2e/serve.mjs:56-59` answers 405.
- On Vercel, a new `vercel.json` (S2) redirects it: `{ "redirects": [{ "source": "/share-target", "destination": "/?shared=unavailable", "statusCode": 303 }] }`.
  - Vercel's docs (vercel.com/docs/project-configuration/vercel-json, "redirects") allow `statusCode` 303, and redirects without a `methods` filter match any method.
  - A 303 makes the browser follow with GET, so the user lands on the normal picker with "Sharing into Chat Wrapped works after the app has been opened once. Choose the file below instead."
  - **This is unverified until deployed.** The post-deploy check is `curl -i -X POST https://chat-wrapped-26.vercel.app/share-target`, which should return a 303 with `location: /?shared=unavailable` (section 8).

**Page side:**
- **`lib/sharedFile.ts`** (S2): `takeSharedFile(search, cacheStorage)`.
  1. Read `shared`.
  2. For a UUID: open `SHARE_CACHE` and match `/__share/<key>`. Build the `File` from `await res.blob()` and the decoded `X-File-Name`.
  3. **Immediately `await caches.delete(SHARE_CACHE)`**. That deletes the whole share cache before parsing starts, which also clears any orphans.
  4. Return `{ file }`.
  - `unavailable` returns `{ notice: 'share-unavailable' }`. `empty`, `failed` and any unknown or missing key return `{ notice: 'share-empty' }` or `{ notice: 'share-failed' }`.
  - With no `shared` parameter it returns `null` and touches nothing.
- **`app/page.tsx`** (P1), on mount when `location.search` has `shared`:
  1. Call `takeSharedFile`.
  2. `history.replaceState(null, '', '/')`.
  3. On `{ file }`: `wrapped.loadFile(file, options)`. On `{ notice }`: pass it to `LandingHero` (`[data-shared-notice]`, `role="status"`).

**Playwright test (E2E, Wave 2).** A real Android share sheet cannot be automated.
1. Wait until the SW controls the page (the same wait as `privacy.spec.ts:80-91`).
2. In `page.evaluate`, append `<form method="post" enctype="multipart/form-data" action="/share-target">` holding `<input type="file" name="chat">`.
3. Put a fixture file into the input with `setInputFiles` (Playwright builds the `DataTransfer`).
4. Submit with `form.requestSubmit()` and `page.waitForNavigation()`. **Not `fetch`**: with `redirect: 'manual'` the `Location` header is hidden.
5. Assert:
   - the POST response `fromServiceWorker()` is true (`page.on('response')`);
   - the final URL is `/` with no query;
   - 9 `[data-card]` appear;
   - `await caches.keys()` has no `chat-wrapped-share`.
6. A second test posts only a `.jpg` and expects the "didn't include a chat file" notice.
7. A missed interception fails loudly, because `serve.mjs` answers POST with 405.

### 2.18 Performance and Lighthouse

**Risks this sprint adds:**
- the card stack above the fold (DOM, plus hydration of 3 cards);
- more landing JS (i18n dictionaries for both languages, about 6 KB gzip; settings; FAQ and guide components);
- the guide art;
- longer DOM below the fold;
- the inline language script (tiny);
- Hindi fonts (avoided by using system fonts).

**Mitigations (P1 and R1 own them):**
1. **Code-split the results screen.**
   - `app/page.tsx:5` imports `ResultsView` statically today. That pulls `html-to-image`, `jszip` (through `lib/export.ts:1-2`) and all of the results UI into the landing bundle.
   - Change it to `const ResultsView = dynamic(() => import('@/components/results/ResultsView').then((m) => m.ResultsView), { loading: () => <CardSkeleton count={3} format="post" visible /> })`.
   - It renders only after an interaction, so it is not prerendered and needs no `ssr: false` (`lazy-loading.md:44`, `:213-215`).
   - P1 starts `import('@/components/results/ResultsView')` as soon as `status` leaves `'idle'`, so the chunk downloads while the worker parses.
   - Offline is safe: `build-sw.mjs` precaches every file in `out/`, every chunk included.
   - This should remove more landing JS than the stack and dictionaries add, which helps the 297 ms TBT.
2. **Code-split the story.** `StoryViewer` uses `next/dynamic` inside `ResultsView` and mounts only when open.
3. The stack mounts **3** cards, in a fixed-size box with a CSS-variable scale and no measuring.
4. Below-the-fold sections use `content-visibility:auto` with `contain-intrinsic-size` (2.9).
5. Guide art is inline SVG, so it costs no requests. Any future video uses `preload="none"`.
6. The Install button and the shared-file notice appear in reserved, fixed-height rows.
7. No web font is added.

**Gate:**
- After must be ≥ before for landing Performance (94) and Accessibility (100), and for results Accessibility (100).
- SEO and Best Practices are reported.
- Results Performance has no score in snapshot mode. The timespan TBT/CLS/INP is reported before and after.
- If landing Performance comes in 1–2 points under 94, the lead reruns with `LH_RUNS=5` before calling it a regression; scores vary by about ±2 between runs.
- If it is still below, Plan B: make `app/page.tsx` a thin server component that renders the client app and passes `CardStack`, `HowItWorks` and `Faq` as server-rendered children. P1 does this in Wave 2, with no visual change.
- Lighthouse 12 no longer has a PWA category, so installability is checked by E2E (manifest, SW controlling, offline reload) and on a real phone (section 8).

### 2.19 Lint

- `package.json:5-11` has no `lint` script, ESLint is not installed, and there is no config.
- `npm run lint` therefore cannot pass or fail today. Adding ESLint is a new devDependency, which needs a yes (AGENTS.md "Ask before adding dependencies").
- **Default, which needs no dependency:**
  - The lead runs ESLint as an **advisory** check from a temp folder outside the repo, the same way `scripts/lighthouse.mjs` loads Lighthouse: `npm i eslint eslint-config-next` in `$env:TEMP\cw-eslint`, with a temp flat config that extends `next/core-web-vitals` and `next/typescript`.
  - It reports the findings in the summary, split into new-in-sprint and pre-existing.
  - Errors in files changed this sprint are fixed by their owners in Wave 2.
- **Alternative:** add `eslint` and `eslint-config-next` as devDependencies, `eslint.config.mjs` and `"lint": "eslint ."`. Section 10.1.

### 2.20 Copy (English; Hindi in Wave 2)

Voice: dry, friendly and short. Indian number grouping. No exclamation marks except where the existing copy already has one.

**2.20.1 Landing (`landing` area, L1)**
- Privacy strip: "Your chat never leaves this device" (unchanged)
- h1: "Your group chat, **Wrapped.**" (unchanged, so E2E `/Your group chat/i` holds)
- Subline: "Turn your WhatsApp export into nine shareable cards. Who talks most, who replies fastest, and more."
- Dropzone title (pointer): "Drop your chat export here"
- Dropzone title (touch): "Choose your chat export"
- Accept line: "A .txt or .zip from WhatsApp, up to {max} messages" (`max` = 1,00,000)
- Buttons: "Choose chat file" · "Try with sample group chat" (both protected)
- Trust row: "No uploads" · "No accounts" · "Works offline"
- Guide link: "How to export your WhatsApp chat"
- Shared notices:
  - share-failed: "We couldn't pick up the shared chat. Choose the file below instead."
  - share-empty: "That share didn't include a chat file. Choose the .txt or .zip below."
  - share-unavailable: "Sharing into Chat Wrapped works after the app has been opened once. Choose the file below instead."
- In-app banner (existing): "You're inside {app}'s browser. Saving and sharing images may not work here." · "Copy link" · "Dismiss" · input label "Page link"
- Footer: "Not affiliated with WhatsApp. Made for fun, runs in your browser."
- Nav: "Chat Wrapped" stays untranslated (the brand).

**2.20.2 How it works (`how`, L3)** — heading "How it works"
1. "Export your chat": "In WhatsApp, open the group, tap Export chat and pick Without media."
2. "Drop it here": "Choose the .txt or .zip. Your phone reads it right here. Nothing is uploaded."
3. "Share your cards": "Get nine cards, play them as a story, and share the ones you like."

**2.20.3 FAQ (`faq`, L3)** — heading "Questions". Every claim is checked against the code.
1. **"Is it safe?"** "Yes. Your chat is read by your own browser, on your device. This site is a plain static page with no server that receives files, no account and no analytics. The page is only allowed to talk to its own address. Your chat is never saved: close or reload the page and it's gone. This browser remembers only your display settings (theme, format, name hiding, card order, hidden cards and language). If you share a chat into the installed app, it waits in the browser for a moment and is deleted as soon as it's opened."
   - Checked against: the CSP `connect-src 'self'` (`layout.tsx:45`); no backend; settings in 2.2; share cache deleted in 2.17.
2. **"What does it read?"** "Only the one file you pick. From it we read names, times and message text, because that's what the cards count: who sends the most, busy hours, top emojis and words, reply speed, and the longest message (which appears on the Hall of fame card). Photos and videos aren't in a Without media export, and from a .zip we open only the chat text inside. Turn on Hide names to show first names, initials or "Member 1" instead of names before you share."
   - Checked against: card 6 shows the longest message text; card 4 shows top words; `readFile.ts:24-29` picks only the `.txt` inside a zip.
3. **"Does it work offline?"** "Yes, after your first visit. The app keeps its own files (never your chat) in your browser, so it opens and works without internet. On Android, use Install app to put it on your home screen. On iPhone, tap Share, then Add to Home Screen."
   - Checked against: `sw.js` precaches `out/`, and the offline E2E (`privacy.spec.ts:76-141`).
4. **"Which export option do I pick?"** "Without media. It makes a small .txt file (or a .zip with the .txt inside) that has everything the cards need. Include media adds every photo and video, makes the file huge, and only adds a photos-versus-stickers breakdown to one card."
   - Checked against: the media breakdown on card 7 (FEATURE_PLAN 2.6).
5. **"Why does it say 1,00,000 messages max?"** "Phones have limited memory, and a browser closes a tab that uses too much. 1,00,000 messages keeps things fast on a mid-range phone. If your chat is longer, we use the latest 1,00,000 and say so on the results screen. WhatsApp's own export usually stops near 40,000 messages without media, so most chats fit easily."
   - The question uses Indian grouping in the UI. The JSON-LD uses the same English text.

**2.20.4 Export guide (`guide`, U1)**
- Heading: "How to export your chat"
- Tabs: "iPhone", "Android"; tablist label "Phone type"
- iPhone steps:
  1. "Open the chat": "Open the group, then tap its name at the top."
  2. "Tap Export Chat": "Scroll down the group info and tap Export Chat."
  3. "Choose **Without Media**": "It keeps the file small. Save it to Files, then choose it here."
- Android steps:
  1. "Open the chat": "Tap the three dots at the top right."
  2. "Tap More, then Export chat": "It's near the bottom of the menu."
  3. "Choose **Without media**": "It keeps the file small. Share it to Chat Wrapped if you've installed the app, or save it and choose it here."
- Chip: "Pick this one"
- Illustration labels: "Phone screen: {step title}"
- Note: "WhatsApp exports up to about 40,000 recent messages without media. We read up to the latest {max}."
- Reduced-motion media button: "Play animation"

**2.20.5 Progress (`progress`, U3)**
- "Opening your chat…" · "Reading {count} messages…" · "Crunching stats…"
- Badge: "On this device"
- Sub line: "Reading names, times and emojis on this device." (unchanged)
- "🔒 Nothing leaves your device" (unchanged)
- "Cancel"
- Progressbar label: "Reading progress"
- Live (sr-only): "Reading your chat on this device." / "Crunching stats."

**2.20.6 Cap notice (`customize`, R3):** "This chat has more than {max} messages. Using the latest {max} so your phone stays fast."

**2.20.7 Errors (`errors`, U3).** The title equals the first sentence of `ERROR_COPY` in `lib/errors.ts`. Only `wrong-type` is new there.

| Code | Title | How to fix |
|---|---|---|
| `wrong-type` (new) | That's not a chat export. | Pick the .txt or .zip file WhatsApp made. Photos, PDFs and voice notes won't work. |
| `not-chat` | This file doesn't look like a WhatsApp chat export. | In WhatsApp, open the chat, tap Export chat and choose Without media. Then pick that file here. |
| `empty` | This file is empty. | Export the chat again in WhatsApp and pick the new file. |
| `too-big` | This chat is too big to open on this device. | Export it again and choose Without media. That file is usually a few MB, not hundreds. |
| `zip-no-txt` | We couldn't find the chat inside this zip. | Export the chat again and choose Without media, or unzip it and pick the .txt file inside. |
| `zip-damaged` | This zip file can't be opened. | Export the chat again, or pick the .txt file instead. |
| `read-failed` | We couldn't read this file. | If it's in Google Drive or iCloud, save it to your phone first, then pick it again. |
| `unknown` | Something went wrong while reading this file. | Reload the page and try once more. If it keeps happening, try the .txt instead of the .zip. |

Shared: the prefix "How to fix:" · "Try again" (protected) · "Try the sample instead".

`ERROR_COPY['wrong-type']` = "That's not a chat export. Pick the .txt or .zip file WhatsApp made."

**2.20.8 Results (`results`, R1)**
- "← Start over" (protected substring "Start over") · "Customize" (protected) · "Parsed locally" · "Play story" · "Invite friends" · "Reset" (accessible name "Reset settings") · status "Back to the defaults."
- Bulk labels: plural entries "Share all {count} cards" / "Share {count} cards" / "Share 1 card", and the same for Download (protected pattern).
- "Pick at least one card." · "Shared" · "Saved" · "Could not make the images. Please try again." · "Updating cards…" · "Edit cover card" (protected) · "Who are you?"
- Controls (`Controls.tsx`):
  - group labels "Date range", "Theme", "Format", "Hide names" (protected names);
  - options "Latest year", "All time", "Dark", "Neon", "Pastel", "Post", "Story", "Off", "First name", "Initials", "Full mask".
- CardZoom: "Open {title} full screen" (protected) · dialog "Card preview" · "Close" · "Preparing preview…" · "{title} card preview"
- Carousel region: "Cards"

**2.20.9 Card actions (`cardActions`, R2)**
- "Share {title}" (protected name), with visible text "Share"
- "Download {title} as PNG" (protected), with visible text "Download PNG"
- Eye: `sr-only` "Show {title}"; visible "Shown" / "Hidden"
- Skipped note: "Skipped: not enough data for this card yet"
- "Move {title} earlier" · "Move {title} later"
- "Edit text" (accessible name "Edit {title} headline", `aria-expanded`) · field "Headline" · hint "Up to {max} characters. It shows in the image." · "Reset headline"
- "Share my card" (protected)
- Statuses: "Shared" / "Saved" / "Could not make the image. Please try again."

**2.20.10 Customize, dots and hints (`customize`, R3)**
- Sheet: "Customize cards" (protected dialog name) · "Done" · "Reset"
- Dots: "Previous card" · "Next card" · "{pos} of {total}"
- Names hint: "Sharing outside the group? Show first names only." · "Use first names" · "Not now" · after: "First names only. Change it any time in Hide names."
- Parse summary (existing): "Read {messages} from {members}{media}." etc., same text (`ParseSummary.tsx:19-27`); "Looks wrong? Change date format" (protected); date labels (protected).
- People picker (existing): "Pick yourself to get your own card."
- Cover editor (existing): every string in `CoverEditor.tsx:19-22`, `:74-169`, with names kept (E2E uses "Group name on cards", "Remove photo", "Custom colour").

**2.20.11 Deck (`deck`, R5)**
- "Card {pos} of {total}: {title}" · "{title}, hidden" · "{title}, skipped: not enough data"
- "{title} moved to position {pos} of {total}."
- "{title} is hidden. It won't be in the story or Share all." · "{title} is shown again."

**2.20.12 Story (`story`, R4)**
- Dialog: "Story"
- Buttons: "Close story" · "Pause" · "Resume" · "Previous" · "Next" · "Done" · "Share this card"
- Progress: "Card {pos} of {total}"
- Live: "Card {pos} of {total}: {title}"
- Empty: "Every card is hidden. Show at least one card to play the story." The Play story button is disabled with this as its description when `included` is empty.

**2.20.13 Share (`share`, S1)**
- "Nice. Now get the group in on it."
- Caption: "We got Wrapped 👀 Make yours (free, stays on your phone): {url}"
- "Copy caption" · "Copied." · "Press and hold the text to copy it." · "Open WhatsApp" · "Close"

**2.20.14 Install (`install`, S2):** "Install app"

**2.20.15 Common (`common`, I1)**
- Language group "Language", buttons "EN" (name "English") and "हिं" (name "हिन्दी", `lang="hi"`)
- VerifyNote: "Verify it yourself: open DevTools → Network. Zero requests carry your chat." · "Source code on GitHub"
- Stack: "Pause card preview" / "Play card preview" (in the `stack` area, owned by L2)

**2.20.16 Metadata (W0, `layout.tsx`, English only)**
- Title unchanged.
- Description: "Drop your exported WhatsApp chat and get nine shareable Wrapped cards. Made on your device, never uploaded."
- `twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og.png'] }` when `SITE_URL` is set (else `{ card: 'summary', title, description }`).
- OG alt from 2.10.

---

## 3. Contracts (W0 writes them; frozen afterwards)

### 3.1 Types (`lib/types.ts`, `types/chat.ts`, `lib/errors.ts`), additive only

```ts
// lib/types.ts
export type ProgressPhase = 'reading' | 'crunching';
export type WorkerOut =
  | { type: 'progress'; requestId: number; pct: number; count: number; phase: ProgressPhase }
  | { type: 'done'; requestId: number; messages: number; stats: ChatStatsView; report: ParseReport }   // unchanged
  | { type: 'error'; requestId: number; message: string; code: ChatFileErrorCode };                    // unchanged

// lib/errors.ts
export type ChatFileErrorCode = 'wrong-type' | 'not-chat' | 'empty' | 'too-big' | 'zip-no-txt' | 'zip-damaged' | 'read-failed' | 'unknown';
// ERROR_COPY gains 'wrong-type' (2.20.7). Every other value stays byte-identical.

// types/chat.ts re-exports ProgressPhase; ShareResult stays where it is (types/chat.ts:21).
```

**`lib/useWrapped.ts` return value** (W0, then frozen): the existing object plus `phase: ProgressPhase` (`'reading'` on reset and on `loadFile`) and `errorCode: ChatFileErrorCode | null` (set from `out.code`; `null` on reset, `loadFile` and `loadSample`). Worker `onerror` and `onmessageerror` set `'unknown'`.

**`lib/session.ts`** (W0, then frozen):
- `postProgress(pct, count, phase)`. Every existing call passes `'reading'`, except `:118`, which passes `'crunching'`.
- `lib/session.test.ts` asserts:
  - phases arrive in order (every `reading` before the single `crunching`);
  - `crunching` arrives before `done`;
  - a reparse starts again at `reading`.

### 3.2 Library modules (signatures frozen)

```ts
// lib/settings.ts — W0, in full, with lib/settings.test.ts
export type Lang = 'en' | 'hi';
export interface Settings { theme: ThemeName; format: CardFormat; hideNames: AnonymizeMode; order: number[]; hidden: number[]; lang: Lang }
export const SETTINGS_KEY = 'chat-wrapped:settings';
export const DEFAULT_ORDER: readonly number[];           // [1..9]
export const DEFAULT_SETTINGS: Readonly<Settings>;
export const LANG_SCRIPT: string;                          // the pre-paint script in 2.3
export function parseSettings(raw: string | null): Settings;      // pure, never throws, per-field repair (2.2)
export function serializeSettings(s: Settings): string;           // {"v":1,…} whitelist only
export interface SettingsStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface SettingsStore { get(): Settings; subscribe(cb: () => void): () => void; update(patch: Partial<Settings>): void; resetLook(): void }
export function createSettingsStore(storage: SettingsStorage | null): SettingsStore;   // null or throwing storage → memory only
export const settingsStore: SettingsStore;                 // browser singleton (window.localStorage, guarded); memory-only on the server
export function useSettings(): Settings;                   // useSyncExternalStore(subscribe, get, () => DEFAULT_SETTINGS)
export function updateSettings(patch: Partial<Settings>): void;
export function resetLook(): void;                         // theme, format, hideNames, order, hidden → defaults; lang kept
```

Tests:
- round trip;
- every invalid-field case in the 2.2 table;
- `v: 2` and broken JSON give the defaults;
- whitelist keys only (an extra `title` in the input is dropped from the output);
- order repair (`[3,3,99]` becomes `[3,1,2,4,5,6,7,8,9]`);
- a throwing storage still updates the in-memory value;
- `resetLook` keeps `lang`;
- `LANG_SCRIPT` contains `SETTINGS_KEY`.

```ts
// lib/i18n/index.ts — W0, in full
export type Plural = { one: string; other: string };
export type Messages = typeof en;                // from lib/i18n/en/index.ts
export type Area = keyof Messages;
export type Key = { [A in Area]: `${A}.${Extract<keyof Messages[A], string>}` }[Area];
export type Vars = Record<string, string | number>;
export type HiMessages = { [A in Area]?: { [K in keyof Messages[A]]?: Messages[A][K] extends Plural ? Plural : string } };  // Wave 2 makes it complete
export function translate(lang: Lang, key: Key, vars?: Vars): string;
// lib/i18n/I18nProvider.tsx — W0, in full ('use client')
export function I18nProvider({ children }: { children: React.ReactNode }): React.JSX.Element;
export function useT(): { t: (key: Key, vars?: Vars) => string; lang: Lang; setLang: (lang: Lang) => void };
```

`lib/i18n/i18n.test.ts` (W0) covers:
- interpolation;
- `nf` on numbers;
- plural `en` 1 and 2, `hi` 0 and 1 and 2;
- Hindi falls back to English for a missing key;
- every placeholder in an English entry also appears in its Hindi entry;
- **behind `I18N_STRICT=1` (Gate 2 only):** the Hindi key set equals the English key set, and no Hindi value equals its English value unless the key is in `lib/i18n/hi/sameAsEnglish.ts`, a list of keys such as `common.langEn` and `results.formatPost` (owned by HI).

```ts
// lib/cardText.ts — W0, in full, with lib/cardText.test.ts
export const HEADLINE_MAX = 32;
export function clipGraphemes(s: string, max: number): string;      // no ellipsis, never splits an emoji
export function headlineSize(text: string): number;                 // fitSize(text, 344, 30, 18, 0.58)
export function labelWithHeadline(label: string, headline?: string): string;  // appends ' Headline: "…".' when set

// lib/deck.ts — W0 stub (identity order, nothing hidden), R5 implements, with lib/deck.test.ts
export const LIVE_CARDS: readonly number[];   // [1..9]
export const PERSONAL_NO = 10;
export interface DeckEntry { n: number; hidden: boolean; skipped: boolean; included: boolean; position: number | null }
export function buildDeck(o: { order: readonly number[]; hidden: readonly number[]; personalShown: boolean; hasContent: (n: number) => boolean }): { entries: DeckEntry[]; included: number[] };
export function moveCard(order: readonly number[], n: number, dir: -1 | 1): number[];
export function setHidden(hidden: readonly number[], n: number, hide: boolean): number[];

// lib/useDeck.ts — W0 stub, R5 implements
export interface DeckApi {
  entries: DeckEntry[];            // 1–9 in user order, then 10 when shown
  included: number[];              // story and bulk order
  setHidden(n: number, hide: boolean): void;      // persists
  move(n: number, dir: -1 | 1): void;             // persists, sets announcement
  canMove(n: number, dir: -1 | 1): boolean;
  positionLabel(n: number): string;               // 2.4
  announcement: string;
  headlines: ReadonlyMap<number, string>;
  setHeadline(n: number, text: string | null): void;   // memory only, clipped to HEADLINE_MAX
  contentRev: number;                              // +1 on every headline change
  reset(): void;                                   // resetLook() + clear headlines
}
export function useDeck(stats: ChatStatsView): DeckApi;

// lib/storyNav.ts — R4 (no W0 stub; only R4 uses it)
// lib/acceptFile.ts — W0 stub (returns the old extension check), U3 implements + test
export function isChatFile(file: { name: string; type: string }): boolean;
// lib/shareLoop.ts — W0 stub, S1 implements + test
export function whatsAppUrl(caption: string): string;
export function siteUrl(): string;               // SITE_URL || window.location.origin
export interface ShareLoopApi { toastOpen: boolean; inviteVisible: boolean; notify(outcome: ShareResult): void; open(): void; close(): void }
export function useShareLoop(): ShareLoopApi;
// lib/sharedFile.ts — W0 stub (returns null), S2 implements + test with a fake CacheStorage
export const SHARE_CACHE = 'chat-wrapped-share';
export type SharedNotice = 'share-failed' | 'share-empty' | 'share-unavailable';
export type SharedPickup = { file: File } | { notice: SharedNotice } | null;
export function takeSharedFile(search: string, cacheStorage: CacheStorage | undefined): Promise<SharedPickup>;
// lib/install.ts — W0 stub (never installable), S2 implements
export function subscribeInstall(cb: () => void): () => void;
export function canInstall(): boolean;
export function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
```

### 3.3 Cards (W0, frozen)

- `components/cards/scope.ts`: as in 2.4.
- `CardShell`: the 2.4 table, `lang="en"`, custom headline. Its props are unchanged: `{ id, eyebrow, accent, headline, format, label, children }`.
- `components/cards/index.ts` adds `cardComponent(n)` and `cardTitle(n)`.
- `CardProps` is unchanged. No card file changes.

### 3.4 Components (props frozen; W0 creates each file with its final props and a minimal render)

```ts
// components/LanguageToggle.tsx (I1)          { className?: string }
// components/InstallButton.tsx (S2)           { className?: string }
// components/ErrorHelp.tsx (U3)               { code: ChatFileErrorCode; onSample(): void; onRetry?(): void }
// components/CardSkeleton.tsx (U3)            { count: number; format: CardFormat; visible?: boolean }
// components/seo/FaqJsonLd.tsx (L3)           {}  — server-safe: no 'use client', no hooks
// components/landing/LandingHero.tsx (L1)     { onFile(file: File): void; onSample(): void; notice: SharedNotice | null }   // onOpenGuide removed
// components/landing/CardStack.tsx (L2)       { className?: string }
// components/landing/HowItWorks.tsx (L3)      {}
// components/landing/Faq.tsx (L3)             {}
// components/landing/ExportGuide.tsx (U1)     { id?: string /* default 'export-guide' */; headingLevel?: 2 | 3 }
// components/landing/StepIllustration.tsx (U1){ platform: 'ios' | 'android'; step: 1 | 2 | 3; label: string; src?: string }
// components/landing/guideArt.tsx (U2)        export function GuideArt({ platform, step }: { platform: 'ios' | 'android'; step: 1 | 2 | 3 }): JSX.Element
// components/landing/ProgressCard.tsx (U3)    { pct: number; count: number; phase: ProgressPhase; onCancel(): void }
// components/results/CardBlock.tsx (R2)
interface CardBlockProps {
  n: number; title: string; filename: string; theme: ThemeName; format: CardFormat; version: number;
  revision: number;                         // coverRev + deck.contentRev
  hidden: boolean; skipped: boolean; onHiddenChange(hidden: boolean): void;   // replaces included/onIncludedChange
  headline: string | undefined; onHeadlineChange(text: string | null): void;
  move?: { canUp: boolean; canDown: boolean; onMove(dir: -1 | 1): void };     // absent for card 10
  positionLabel: string;                    // root role="group" aria-label
  shareLabel?: string; wrapperStyle?: CSSProperties;
  pending: boolean; busy: boolean; onBusyChange(busy: boolean): void;
  onExported(outcome: ShareResult): void;   // 'shared' | 'downloaded' only, for the share loop
  children: ReactNode;
}
// components/results/EditHeadline.tsx (R2)    { title: string; value: string; disabled: boolean; onChange(text: string | null): void }
// components/results/ReorderButtons.tsx (R2)  { title: string; canUp: boolean; canDown: boolean; disabled: boolean; onMove(dir: -1 | 1): void }
// components/results/CardDots.tsx (R3)        { scrollerRef: RefObject<HTMLElement | null>; titles: string[] }   // titles in carousel order
// components/results/CustomizeSheet.tsx (R3)  { open: boolean; options: WrapOptions; disabled: boolean; onChange(next: WrapOptions): void; onReset(): void; onClose(): void }
// components/results/NamesHint.tsx (R3)       { mode: AnonymizeMode; disabled: boolean; onUseFirstNames(): void }
// components/results/ShareToast.tsx (S1)      { open: boolean; onClose(): void }
// components/story/StoryViewer.tsx (R4)
interface StoryViewerProps {
  stats: ChatStatsView; cards: number[]; theme: ThemeName; wrapperStyle?: CSSProperties; cover: CoverOptions;
  headlines: ReadonlyMap<number, string>; version: number; revision: number;
  onClose(): void; onExported(outcome: ShareResult): void;
}
// ResultsView, ParseSummary, PeoplePicker, CoverEditor, Controls, CardZoom: props unchanged.
```

`CardBlock` wraps its children in `CardScopeContext.Provider value={{ kind: 'live', headline }}`. Its root is `<div data-card-slot={n} role="group" aria-label={positionLabel}>`.

### 3.5 Worker protocol

Only `phase` is added (3.1). There are no new message types.

### 3.6 Selectors (frozen; every selector from FEATURE_PLAN 3.5 still holds)

| Selector / name | Owner | Meaning |
|---|---|---|
| `[data-card]` ×9 (×10 with a pick), `#card-1…#card-10` | W0 | **only** grid cards; never on the landing page, in the story or on the OG page |
| `[data-card-story]`, `[data-card-decorative]` | W0 | other card scopes |
| `h2[data-custom-headline]` inside a card | W0 | edited headline |
| `[data-hero-subline]`, `[data-dropzone]`, `[data-drop-copy="pointer"\|"touch"]`, `[data-trust-row]`, `[data-shared-notice]` | L1 | landing |
| `[data-card-stack]`, `[data-stack-toggle]` ("Pause card preview" / "Play card preview") | L2 | stack |
| `[data-how-it-works]`, `[data-faq]` (5 `details`), `script[type="application/ld+json"]` | L3 | sections |
| `#export-guide`, tablist "Phone type", tabs "iPhone" / "Android", `[data-guide-step]` ×3, `[data-without-media]` | U1 | guide |
| `[data-error-help]` with `p[role=alert]`, `[data-error-fix]`, buttons "Try again", "Try the sample instead" | U3 | errors |
| `[data-progress-phase]`, `[data-card-skeleton]` | U3 | progress |
| `[data-language-toggle]` group "Language", buttons "English" / "हिन्दी" with `aria-pressed` | I1 | language |
| `[data-install-button]` "Install app" | S2 | install |
| button "Play story", button "Invite friends", button "Reset settings", `[data-deck-announcer]` | R1 | results |
| `[data-card-slot="{n}"]` (role group, labelled), `[data-include-toggle="{n}"]` checkbox named "Show {T}", `[data-card-skipped]`, buttons "Move {T} earlier" / "Move {T} later", "Edit {T} headline", textbox "Headline", button "Reset headline" | R2 | per card |
| `[data-card-dots]`, `[data-card-dot]`, buttons "Previous card" / "Next card"; dialog "Customize cards"; `[data-names-hint]` with "Use first names" / "Not now"; `[data-cap-notice]` | R3 | mobile, hint, notice |
| dialog "Story" `[data-story]`, `[data-story-progress]` (role progressbar), buttons "Close story", "Pause" / "Resume", "Previous", "Next" / "Done", "Share this card" | R4 | story |
| `[data-share-toast]` (role status), buttons "Copy caption", "Close", link "Open WhatsApp" | S1 | toast |
| `/og-check` with `[data-og-frame]` and `[data-og-ready]` | L4 | OG page |
| `/cards-check?…&headline=<text>` | CC | custom-headline clip test |

### 3.7 Protected strings and behaviour (changing any breaks a spec or the Lighthouse script)

| String / behaviour | Used by |
|---|---|
| button "Try with sample group chat" | about 12 specs; `scripts/lighthouse.mjs:110` clicks it by text |
| button "Choose chat file", `data-testid="chat-file-input"` | specs |
| h1 is the only heading matching `/Your group chat/i` on landing | `wrapped.spec.ts:95,118`, `privacy.spec.ts:78,135` |
| error screen: `p[role="alert"]` + button "Try again" | `wrapped.spec.ts:113-117`, `sprint-files.spec.ts:56-75` |
| "This zip file can't be opened", "We couldn't find the chat inside this zip" | `sprint-files.spec.ts:58,73` |
| `/Reading ([\d,]+) messages/` visible during parse, and no "Web Worker" text | `sprint-files.spec.ts:17-23` |
| no `div[role=alert]` on desktop landing | `sprint-mobile.spec.ts:109` |
| mobile sticky bar ≤ 64 px containing "Customize"; `[data-action-bar]` in bottom quarter; dialog "Customize cards" | `sprint-mobile.spec.ts:46-73` |
| `[data-include-toggle]` is a checkbox; checked = included | `sprint-features.spec.ts:177-213` |
| "Share {T}", "Download {T} as PNG", "Open {T} full screen" (+ `aria-describedby`), "Share my card", bulk regex | `sprint-export.spec.ts`, `sprint-features.spec.ts:164,413-432` |
| `[data-cards-grid]` with `aria-busy` | many |
| `role="img"` card `aria-label` contains no names beyond what the card shows | `sprint-features.spec.ts:330` |
| groups "Date range", "Theme", "Format"; select "Hide names" | many |
| "Edit cover card", "Group name on cards", `cover-photo-input`, "Looks wrong? Change date format", "Date format" radios | `sprint-features.spec.ts` |
| `/cards-check` renders 10 `[data-card]` | `sprint-cards.spec.ts:47` |
| the CSP meta tag | `privacy.spec.ts:143-150`; Gate grep |

**The one spec that must change:** `e2e/sprint-mobile.spec.ts:30-35`, which opens "How to export" as a dialog. It becomes: click the link, `#export-guide` is in view, `assertTouchTargets(page, 'export-guide')`, and Close is not needed. The change is made by E2E (Wave 2).

---

## 4. File ownership map

Wave 0 files pass to their Wave 1 owner when Gate 0 passes. "frozen" means nobody edits it after W0, except the lead running a one-file fix as a W0 task.

| File | W0 | Wave 1 owner | Wave 2 owner |
|---|---|---|---|
| `app/layout.tsx` | W0 (2.1, 2.3, 2.20.16) | frozen | frozen |
| `app/globals.css` | W0 (fonts, `:lang`, reveal, `html:has(dialog[open])`, `scroll-behavior` motion-safe) | frozen | frozen |
| `lib/types.ts`, `types/chat.ts`, `lib/session.ts`, `lib/session.test.ts`, `lib/useWrapped.ts` | W0 | frozen | frozen |
| `lib/errors.ts` | W0 (`wrong-type`) | U3 (only if a title must change; protected strings stay) | U3 |
| `lib/errors.test.ts` (new) | – | U3 | U3 |
| `lib/settings.ts`, `lib/settings.test.ts` (new) | W0 | frozen | frozen |
| `lib/i18n/index.ts`, `lib/i18n/I18nProvider.tsx`, `lib/i18n/i18n.test.ts`, `lib/i18n/en/index.ts`, `lib/i18n/hi/index.ts` (new) | W0 | frozen | HI (only `hi/index.ts` type → complete) |
| `lib/i18n/en/<area>.ts` (15, new) | W0 (empty) | area owner (table below) | area owner (fixes) |
| `lib/i18n/hi/<area>.ts` (15, new), `lib/i18n/hi/sameAsEnglish.ts` (new) | W0 (empty) | **nobody** (Wave 1 leaves Hindi empty) | HI |
| `components/cards/CardShell.tsx`, `components/cards/scope.ts` (new), `components/cards/index.ts` | W0 | frozen | frozen |
| `lib/cardText.ts`, `lib/cardText.test.ts` (new) | W0 | frozen | frozen |
| `lib/deck.ts`, `lib/useDeck.ts` (new) | W0 (stubs) | R5 | R5 |
| `lib/deck.test.ts` (new) | – | R5 | R5 |
| `components/landing/LandingHero.tsx`, `components/landing/index.ts` | W0 (props only) | L1 | L1 |
| `components/landing/CardStack.tsx` (new) | W0 (stub) | L2 | L2 |
| `components/landing/HowItWorks.tsx`, `Faq.tsx`, `components/seo/FaqJsonLd.tsx` (new) | W0 (stubs) | L3 | L3 |
| `app/og-check/page.tsx` (new), `scripts/make-og.mjs` (new), `scripts/make-images.mjs`, `scripts/strip-test-pages.mjs` | – | L4 | L4 |
| `public/og.png` | – | lead (Gate 1, via `make-og.mjs`) | lead |
| `components/landing/ExportGuide.tsx`, `StepIllustration.tsx` (new), `components/landing/ExportGuideModal.tsx` (removed) | W0 (stubs) | U1 | U1 |
| `components/landing/guideArt.tsx` (new) | W0 (stub) | U2 | U2 |
| `components/landing/ProgressCard.tsx`, `components/ErrorHelp.tsx`, `components/CardSkeleton.tsx` (new), `lib/acceptFile.ts`, `lib/acceptFile.test.ts` (new) | W0 (props, stubs) | U3 | U3 |
| `app/page.tsx` | W0 (compile patch for the new `LandingHero` and `ProgressCard` props) | P1 | P1 |
| `components/results/ResultsView.tsx`, `Controls.tsx`, `CardZoom.tsx` | W0 (compile patch for the new `CardBlock` props) | R1 | R1 |
| `components/results/CardBlock.tsx`, `EditHeadline.tsx`, `ReorderButtons.tsx` (new) | W0 (props, stubs) | R2 | R2 |
| `components/results/CardDots.tsx`, `CustomizeSheet.tsx`, `NamesHint.tsx` (new), `ParseSummary.tsx`, `PeoplePicker.tsx`, `CoverEditor.tsx` | W0 (stubs) | R3 | R3 |
| `components/story/StoryViewer.tsx` (new), `lib/storyNav.ts`, `lib/storyNav.test.ts` (new) | W0 (stub viewer) | R4 | R4 |
| `components/results/ShareToast.tsx`, `lib/shareLoop.ts` (new), `lib/shareLoop.test.ts` (new) | W0 (stubs) | S1 | S1 |
| `public/sw.js`, `public/manifest.webmanifest`, `vercel.json` (new), `lib/install.ts`, `components/InstallButton.tsx`, `lib/sharedFile.ts` (new), `lib/sharedFile.test.ts` (new) | W0 (stubs for the `.ts`/`.tsx`) | S2 | S2 |
| `components/LanguageToggle.tsx` (new), `components/VerifyNote.tsx` | W0 (stub) | I1 | I1 |
| `app/cards-check/page.tsx` | – | CC | CC |
| `README.md` | – | D1 | D1 |
| `e2e/*` (existing and new), `scripts/make-big-chat.mjs` | – | – | E2E |
| `docs/QA-FRONTEND.md`, `docs/qa-frontend/*` (new) | – | – | QA (Wave 3) |
| `docs/FRONTEND_PLAN.md` | lead | lead | lead |

**i18n area owners (en in Wave 1, hi in Wave 2 by HI):**

| Area | Owner |
|---|---|
| `common` | I1 |
| `landing` | L1 |
| `stack` | L2 |
| `how`, `faq` | L3 |
| `guide` | U1 |
| `errors`, `progress` | U3 |
| `results` | R1 |
| `cardActions` | R2 |
| `customize` | R3 |
| `story` | R4 |
| `deck` | R5 |
| `share` | S1 |
| `install` | S2 |

**Overlap check:**
- Wave 1: every file in this table has one owner cell.
- The hot spots are resolved like this:

| Hot spot | Resolution |
|---|---|
| `layout.tsx`, `globals.css`, `types.ts`, `session.ts`, `useWrapped.ts`, `CardShell` | W0 only, then frozen |
| `LandingHero` | L1 only. The stack, sections, guide and error help plug in as components owned by L2, L3, U1 and U3. |
| `ResultsView` | R1 only, and it only wires: deck state is R5, per-card UI R2, dots/sheet/hint R3, story R4, toast S1 |
| `CardBlock` | R2 only |
| `public/sw.js`, manifest | S2 only |
| i18n | one area file per owner; Hindi untouched until Wave 2 |
| `e2e/*` | E2E only, Wave 2 |

- Files that change hands at Gate 0: every W0 stub and props-patched file above.
- Wave 2 fixes go back to the Wave 1 owner. A frozen file goes back to W0, run by the lead as a one-file task.

---

## 5. Packages

### W0: Contracts (Sonnet, runs alone, about 75 min)
- **Goal:** freeze every shared shape, write the fully-built shared modules, and keep `tsc`, Vitest and build green.
- **Owns (Wave 0 only):** the W0 column of section 4.
- **Bullets:** groundwork for all of them. It delivers 1.1 (metadata), 3.10 (settings store), 5.1 (scaffold) and 5.4 (scope context).
- **Read first:** `preventing-flash-before-hydration.md`, `json-ld.md`, `lazy-loading.md`, `generate-metadata.md` (rule 0.5).
- **Steps:**
  1. **Types and errors** exactly as in 3.1. Re-export `ProgressPhase` from `types/chat.ts`.
  2. **Session and hook:** the `phase` patch in `lib/session.ts`, the three new assertions in `lib/session.test.ts`, then `phase` and `errorCode` in `lib/useWrapped.ts` (`:16-23` state, `:47-58` message handler, `:81-107` and `:141-153` resets, `:155` return).
  3. **`lib/settings.ts` plus its test**, in full (2.2, 3.2). Build the store on `createSettingsStore` so tests use a fake storage. Use `useSyncExternalStore` for `useSettings`. The browser singleton guards `typeof window` and wraps `localStorage` access in `try`.
  4. **i18n:**
     - `lib/i18n/index.ts` and `I18nProvider.tsx` in full (2.3, 3.2);
     - `en/index.ts` and `hi/index.ts` importing all 15 area files;
     - each area file is `export const <area> = {} as const;` in `en/` and `export const <area>: HiMessages['<area>'] = {};` in `hi/`;
     - `lib/i18n/i18n.test.ts`, with a test-only fixture dictionary for the interpolation and plural cases, because the real areas are empty at W0.
  5. **`app/layout.tsx`:**
     - `suppressHydrationWarning` on `<html>`;
     - `<script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />` in `<head>` **after** the CSP meta tag;
     - `<I18nProvider>` around `<RegisterServiceWorker />{children}`;
     - `<FaqJsonLd />` at the end of `<body>`;
     - metadata per 2.20.16.
     - The CSP line (`:43-46`) stays byte-identical.
  6. **`app/globals.css`:**
     - the font stacks (2.3);
     - `:lang(hi) :is(h1,h2,h3) { line-height: 1.3 }`;
     - the Hindi reveal rule and keyframes (2.3);
     - `html:has(dialog[open]) { overflow: hidden }`;
     - `@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth } }`.
     - Do not touch the `--c-*` and `@theme` token blocks.
  7. **Cards:** `components/cards/scope.ts`; the `CardShell` changes (2.4 table, `lang="en"`, custom headline with `headlineSize` and `truncate`, label through `labelWithHeadline`); `cardComponent(n)` and `cardTitle(n)` in `index.ts`. `lib/cardText.ts` plus its test: graphemes with an emoji and a family emoji, Devanagari conjuncts, `headlineSize` bounds 18–30.
  8. **Stubs** for every file marked "(stub)" in section 4, each with the final props or signatures from 3.2 and 3.4 and the smallest correct behaviour:
     - components return `null`, except that the `CardBlock` stub keeps today's markup with the new props wired the plain way;
     - `useDeck` returns the identity order, nothing hidden, and no-op setters held in state;
     - `isChatFile` uses the old extension check;
     - `takeSharedFile` returns `null`;
     - `canInstall` returns `false`.
     - Write no TODO comments: each stub is a real, simplest implementation.
  9. **Compile patches:**
     - `app/page.tsx`: drop `ExportGuideModal` and `onOpenGuide`; pass `notice={null}` and `phase`.
     - `components/landing/index.ts`: remove the `ExportGuideModal` export, so U1's delete never waits on L1.
     - `ResultsView.tsx`: map `included` to `hidden = !isIncluded(n)` and `skipped = false`; `headline = undefined`; `positionLabel = title`; no-op `onExported`.
     Make no other change.
- **Tests to run:** `npx vitest run lib/settings.test.ts lib/i18n/i18n.test.ts lib/cardText.test.ts lib/session.test.ts lib/format.test.ts`.
- **Done when:** those pass and every file in the W0 column exists with the 3.x signatures. The lead then runs Gate 0.

### L1: Landing hero and layout (Sonnet)
- **Owns:** `components/landing/LandingHero.tsx`, `components/landing/index.ts`, `lib/i18n/en/landing.ts`.
- **Bullets:** 1.4, 1.6, 1.10, 2.4, 2.5, 2.6 (inline), 5.2 (landing), 4.5 (notice display).
- **Relies on:** 2.9, 2.20.1, 3.4, 3.6 and 3.7; components from L2, L3, U1, U3, I1 and S2 (props in 3.4).
- **Steps:**
  1. Rebuild the hero to the 2.9 layout and sizes:
     - remove the badge (`:89-91`);
     - h1 sizes per the table;
     - subline with `data-hero-subline`;
     - dropzone `data-dropzone` with the two copy spans (CSS only) and no icon below `sm`;
     - buttons in the order "Choose chat file" (primary, green), then "Try with sample group chat";
     - trust row (`data-trust-row`, lucide `CloudOff`, `UserX`, `WifiOff`, `aria-hidden` icons) **directly under the buttons inside the hero**;
     - then the `<a href="#export-guide">` link;
     - `CardStack` in the right column (lg) or last (mobile).
  2. Nav: `<header>` + `<nav>` at `h-14 lg:h-16`, with the brand, then `<LanguageToggle />` and `<InstallButton />` in a right-aligned `flex gap-2`.
  3. Under the hero: `<HowItWorks />`, `<section id="export-guide"><ExportGuide /></section>`, `<Faq />`, then the existing footer (keep `VerifyNote`).
  4. `accept(file)`:
     - `isChatFile(file)` → `onFile(file)`;
     - otherwise set a local `wrongType` and render `<ErrorHelp code="wrong-type" onSample={onSample} />` under the buttons;
     - clear it on the next pick.
  5. Show `notice` in `[data-shared-notice]` (`role="status"`, `text-yellow` on `bg-yellow/10`, like the in-app banner, but a `p`, not `role=alert`).
  6. Every string goes through `t('landing.*')` with the keys from 2.20.1, the in-app banner strings included.
  7. Every button and link gets the rule 0.9 focus ring.
- **Done when:** the code is complete and the Gate 1 static checks pass. The above-the-fold, overflow and touch-target specs pass at Gate 2.

### L2: Rotating card stack (Sonnet)
- **Owns:** `components/landing/CardStack.tsx`, `lib/i18n/en/stack.ts`.
- **Bullets:** 1.5, the HC reduced-motion constraint.
- **Relies on:** 2.9, 3.3 (`CardScopeContext`, `cardComponent`), `lib/sample.ts` (read-only).
- **Steps:**
  1. Build the 2.9 spec exactly: 3 cards, decorative scope, forced `data-theme="dark"`, CSS-variable scale, fixed box, fan positions keyed by `(i - front + 3) % 3`, `transition-transform duration-700 motion-reduce:transition-none`.
  2. Timer: `setInterval(4000)` only while running. "Running" means not reduced motion, not user-paused, not hovered or focus-within, the document visible, and the box intersecting. Clear it on unmount.
  3. The toggle button sits outside the `aria-hidden` wrapper, is not rendered under reduced motion, and reads its labels from the `stack` area.
  4. Keep each card's DOM unchanged: no `will-change` on the cards, only on the 3 wrappers.
- **Done when:** the code is complete. At Gate 2: CLS 0 on landing, the stack spec, and no `[data-card]` on landing.

### L3: How it works, FAQ, JSON-LD (Haiku)
- **Owns:** `components/landing/HowItWorks.tsx`, `components/landing/Faq.tsx`, `components/seo/FaqJsonLd.tsx`, `lib/i18n/en/how.ts`, `lib/i18n/en/faq.ts`.
- **Bullets:** 1.7, 1.8, 1.11, 1.10.
- **Steps:**
  1. Copy 2.20.2 and 2.20.3 **word for word** into the two area files, as keys `how.title`, `how.s1Title`, `how.s1Body` … and `faq.title`, `faq.q1`, `faq.a1` … `faq.q5`, `faq.a5`.
  2. `HowItWorks`: `<section data-how-it-works aria-labelledby>` with an h2 and an `<ol>` of 3 numbered cards (`bg-card rounded-card`, number circle `bg-green text-bg`). One column on mobile, `md:grid-cols-3`. Add the `content-visibility` classes.
  3. `Faq`: `<section data-faq aria-labelledby>` with an h2 and 5 `<details>` elements. Each `<summary>` is `min-h-11` with a focus ring and holds an h3-styled question.
  4. `FaqJsonLd`: a server-safe file (no directive, no hooks) that imports `en` from `lib/i18n/en`.
     - It builds `{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [5 × { '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }] }`.
     - It replaces `{max}` with `1,00,000`.
     - It renders the 2.1 script.
- **Done when:** the code is complete. At Gate 2 the JSON-LD spec parses 5 questions that equal the visible summaries.

### L4: OG image page and script (Sonnet)
- **Owns:** `app/og-check/page.tsx`, `scripts/make-og.mjs`, `scripts/make-images.mjs`, `scripts/strip-test-pages.mjs`.
- **Bullets:** 1.2.
- **Steps:**
  1. Build the page and the script as in 2.10.
  2. Remove the OG target from `make-images.mjs`.
  3. Add the 4 `og-check` names to `TEST_PAGE_FILES`.
  4. The page reads only `sampleStats`. It has no controls and no `useSearchParams`.
- **Done when:** the code is complete. The lead runs it at Gate 1: it prints `1200x630` and a byte count of at most 300 KB.

### U1: Inline export guide (Sonnet)
- **Owns:** `components/landing/ExportGuide.tsx`, `components/landing/StepIllustration.tsx`, `components/landing/ExportGuideModal.tsx` (removed after its content moves), `lib/i18n/en/guide.ts`.
- **Bullets:** 2.1, 2.2, 2.3, 5.3 (tabs).
- **Steps:**
  1. Move `STEPS` and the 40k note from the modal into `ExportGuide`. Rewrite the copy per 2.20.4.
  2. Tabs with the full keyboard pattern (2.11).
  3. Steps with `StepIllustration` and the "Without media" emphasis.
  4. `StepIllustration` per 2.11, with `GuideArt` from U2 as the fallback.
  5. Delete `ExportGuideModal.tsx` once nothing imports it. W0 already removed its export from `index.ts` and its usage in `page.tsx`. If the delete is not yet approved (section 10.2), leave the file but report it.
- **Done when:** the code is complete. The guide spec (tabs, arrow keys, 3 steps each, `[data-without-media]`) passes at Gate 2.

### U2: Guide illustrations (Haiku)
- **Owns:** `components/landing/guideArt.tsx`.
- **Bullets:** 2.2.
- **Steps:**
  1. Draw 6 inline SVGs per 2.11, each `viewBox="0 0 96 120"`, made of only `rect`, `circle` and `path`.
  2. Colours come from Tailwind token classes on SVG elements, and the root is `aria-hidden`. No text, no hex, no `<image>`.
  3. Export `GuideArt({ platform, step })`.
- **Done when:** the file compiles in the Gate 1 `tsc`, and a hex grep over the file finds nothing.

### U3: Errors, progress, skeletons, file check (Sonnet)
- **Owns:** `components/landing/ProgressCard.tsx`, `components/ErrorHelp.tsx`, `components/CardSkeleton.tsx`, `lib/acceptFile.ts`, `lib/acceptFile.test.ts`, `lib/errors.ts` (after W0), `lib/errors.test.ts`, `lib/i18n/en/errors.ts`, `lib/i18n/en/progress.ts`.
- **Bullets:** 2.6–2.11, 2.13, 5.6.
- **Steps:**
  1. `isChatFile` per 2.12. Tests: `.TXT`, `.zip`, no extension with `text/plain`, `image/jpeg` `.jpg`, an empty type with `.txt`.
  2. The `errors` area from the 2.20.7 table (`errors.<code>Title`, `errors.<code>Fix`, `errors.howToFix`, `errors.tryAgain`, `errors.trySample`). `lib/errors.test.ts` asserts:
     - every `ERROR_COPY[code]` starts with `en.errors[`${camel(code)}Title`]`;
     - the two protected zip prefixes are unchanged.
  3. `ErrorHelp` per 2.12. The title in a `p[role=alert]` (`font-semibold text-ink`), the fix in `text-mut`, the buttons as 44 px: "Try again" green and primary, "Try the sample instead" as an outline.
  4. `ProgressCard` per 2.13 and 2.20.5. Move the live region, add `data-progress-phase`, keep "Cancel", give the label a fixed `min-h-6`, and add `motion-reduce` to the bar.
  5. `CardSkeleton` per 2.13.
- **Tests:** `npx vitest run lib/acceptFile.test.ts lib/errors.test.ts`.
- **Done when:** those pass and the code is complete.

### P1: Page wiring and performance split (Sonnet)
- **Owns:** `app/page.tsx`.
- **Bullets:** 2.13 (screen), 2.11 (error screen), 3.10 (options from settings), 4.5 (pickup), 2.18 (code split).
- **Relies on:** 3.1, 3.2 (`useSettings`, `updateSettings`, `takeSharedFile`), 3.4.
- **Read first:** `lazy-loading.md`.
- **Steps:**
  1. **Options:**
     - `const settings = useSettings()`;
     - `dateRange` stays in `useState`;
     - `options = { dateRange, anonymizeMode: settings.hideNames, cardTheme: settings.theme, cardFormat: settings.format }`.
     - `onOptionsChange(next)`: a range change calls `wrapped.setRange`; theme, format and mode go through `updateSettings`.
  2. **Mode sync:**
     - `sentMode = useRef<AnonymizeMode | null>(null)`, set in `loadFile` and `loadSample` calls.
     - `useEffect([settings.hideNames, wrapped.status])`: when ready and different from `sentMode`, call `wrapped.setAnonymize(mode)` and update the ref.
     - This one path serves Controls, the names hint, Reset and other tabs.
  3. **`data-theme`** on the root only while `status !== 'idle'` (the landing stack forces dark itself).
  4. **Dynamic `ResultsView`** per 2.18, with the import starting when status leaves idle.
  5. **Parsing screen:** a top-aligned column (`pt-16`) with `ProgressCard` (`phase`), then `CardSkeleton count={3} format={options.cardFormat} visible={wrapped.phase === 'crunching'}`.
  6. **Error screen:** `ErrorHelp code={wrapped.errorCode ?? 'unknown'} onRetry={wrapped.reset} onSample={() => wrapped.loadSample(options)}`, then `<ExportGuide id="export-guide" headingLevel={2} />`. Keep the old wrapper's `text-center` only for the error block.
  7. **Share pickup** (2.17) in a mount effect, guarded so it runs once (a ref, for Strict Mode). The notice goes into `LandingHero`.
  8. Keep `window.scrollTo` on status change (`:21-23`).
- **Done when:** the code is complete. At Gate 2: the progress, error, share-target, persistence and Lighthouse checks.

### R1: Results shell, wiring only (Sonnet)
- **Owns:** `components/results/ResultsView.tsx`, `Controls.tsx`, `CardZoom.tsx`, `lib/i18n/en/results.ts`.
- **Bullets:** 3.1 (wiring), 3.3 (button and mount), 3.4, 3.5 (bulk), 3.8, 3.10 (Reset), 3.11 (placement), 4.1 (placement), 5.4.
- **Relies on:** `useDeck` (R5), `CardBlock` (R2), `CardDots`, `CustomizeSheet` and `NamesHint` (R3), `StoryViewer` (R4), `ShareToast` and `useShareLoop` (S1), `LanguageToggle` (I1).
- **Steps:**
  1. `const deck = useDeck(stats)`; `revision = coverRev + deck.contentRev`; `const loop = useShareLoop()`.
  2. **Grid:**
     - render `deck.entries` (1–9 in user order) inside `[data-cards-grid]`, which keeps the classes at `:237` and adds `role="region" aria-label={t('results.cards')} tabIndex={0}`, with `ref={scrollerRef}`;
     - each item is a `CardBlock` with the 3.4 props (`move` from `deck.canMove`/`deck.move`, `hidden`/`skipped` from the entry, `headline` from `deck.headlines`, `positionLabel` from `deck.positionLabel`, `onExported={loop.notify}`);
     - card 10 stays in "Who are you?", with no `move`.
  3. `<CardDots scrollerRef titles={…} />` right after the grid.
  4. **Bulk:**
     - build the job list from `deck.included` in order (it replaces `includedCards` at `:103-107`);
     - `allIncluded` means every rendered, non-skipped card is included;
     - call `loop.notify(outcome)` after `exportAll`.
  5. **Header, after the existing title, badge, range and summary:**
     - remove `:199-201`;
     - a row with "Play story" (primary green, lucide `Play`; disabled with `aria-describedby` to the 2.20.12 empty text when `deck.included` is empty) and "Invite friends" when `loop.inviteVisible`;
     - then `<NamesHint mode={options.anonymizeMode} disabled={locked} onUseFirstNames={() => onOptionsChange({ ...options, anonymizeMode: 'first' })} />`;
     - then the existing status line and "Edit cover card".
  6. **Story:** `const StoryViewer = dynamic(...)`, mounted while `storyOpen` with `cards={deck.included}`, `headlines={deck.headlines}`, `revision`, `onExported={loop.notify}`.
  7. **Sticky bars (2.8):**
     - mobile: Start over | `LanguageToggle` | Customize;
     - desktop: Start over | `Controls` | a "Reset" button (calls `deck.reset()`, status "Back to the defaults.") | `LanguageToggle` | bulk.
     - Delete the inline `CustomizeSheet` (`:56-84`) and render R3's with `onReset={deck.reset}`.
  8. `<p data-deck-announcer role="status" className="sr-only">{deck.announcement}</p>` and `<ShareToast open={loop.toastOpen} onClose={loop.close} />`.
  9. **Swap styles in `BulkButtons`** so Share is primary (green) and Download is the outline (3.5). Keep the labels.
  10. **i18n:** every string in `ResultsView`, `Controls` and `CardZoom`, keeping the protected names in 3.7.
  11. **Lock:** `locked` also disables Play story, Reset and the hint button.
- **Done when:** the code is complete and the Gate 2 results, story, persistence, mobile and export specs pass.

### R2: Card block (Sonnet)
- **Owns:** `components/results/CardBlock.tsx`, `EditHeadline.tsx`, `ReorderButtons.tsx`, `lib/i18n/en/cardActions.ts`.
- **Bullets:** 3.5, 3.6, 3.7 (buttons), 3.9, 5.4 (group label).
- **Steps:**
  1. The root is `div[data-card-slot][role=group][aria-label=positionLabel]` and keeps the classes at `:94`. Wrap the zoom content in the scope provider (3.4).
  2. **Hidden or skipped:**
     - the card frame (inside `CardZoom`) gets `opacity-50` when hidden or skipped;
     - a "Hidden" chip sits outside `[data-card]`.
     - Skipped: render the note `[data-card-skipped]` instead of the toggle.
  3. **Row 1:** Share (visible "Share", name "Share {T}" or `shareLabel`, **green primary**) and "Download PNG" (outline), both `min-h-11 flex-1`. `run()` calls `onExported(outcome)` when the outcome is not `'cancelled'`.
  4. **Row 2:** `flex items-center gap-2` holding:
     - the eye checkbox label (44×44, icon only, `sr-only` "Show {T}", `data-include-toggle={n}`; checked = `!hidden`);
     - `EditHeadline`'s disclosure button "Edit text" (pencil icon);
     - `ReorderButtons` when `move` is set.
     - Total width at 360: 44 + about 110 + 44 + 44 + 24 ≤ 328.
  5. **`EditHeadline`:**
     - a disclosure (`aria-expanded`, `aria-controls`);
     - a panel with a labelled `<input type=text dir=auto>`. `onChange` passes the raw value to `onChange(clipGraphemes(v, HEADLINE_MAX) || null)`;
     - a `maxLength` hint;
     - "Reset headline" calls `onChange(null)`.
  6. **`ReorderButtons`:** two 44 px icon buttons with names "Move {T} earlier" and "Move {T} later", disabled at the ends. After `onMove`, keep focus on the same button.
  7. **Cache key** unchanged in form: `${n}-${format}-${theme}-${version}-${revision}`.
- **Done when:** the code is complete. At Gate 2: the hide, reorder, edit-headline, export and touch-target specs.

### R3: Mobile chrome, hint, notice and existing results parts (Sonnet)
- **Owns:** `components/results/CardDots.tsx`, `CustomizeSheet.tsx`, `NamesHint.tsx`, `ParseSummary.tsx`, `PeoplePicker.tsx`, `CoverEditor.tsx`, `lib/i18n/en/customize.ts`.
- **Bullets:** 3.1 (dots), 3.4 (sheet), 3.11, 2.9 (notice), 5.3.
- **Steps:**
  1. `CardDots` per 2.7.
  2. `CustomizeSheet` per 2.8: a native dialog opened and closed by an effect on `open` (`showModal()` / `close()`), `onClose` on the `close` event, a backdrop click closing it, the same visual classes as today, and `max-h-[85dvh]`.
  3. `NamesHint` per 2.15.
  4. `ParseSummary`: the cap notice per 2.12, and drop the sentence at `:25`.
  5. Translate every string in `ParseSummary`, `PeoplePicker` and `CoverEditor`, keeping the protected names (3.7).
- **Done when:** the code is complete and the Gate 2 mobile, sheet, hint and cap specs pass.

### R4: Story viewer (Sonnet)
- **Owns:** `components/story/StoryViewer.tsx`, `lib/storyNav.ts`, `lib/storyNav.test.ts`, `lib/i18n/en/story.ts`.
- **Bullets:** 3.3, 5.3 (story), HC reduced motion.
- **Steps:**
  1. **`lib/storyNav.ts`**, a pure reducer:
     - state: `{ index, total, userPaused, held, hidden }`;
     - actions: `next`, `prev`, `toggle`, `hold`, `release`, `tick` (animation finished), `visibility`;
     - `paused = userPaused || held || hidden`;
     - `next` on the last card returns `{ close: true }`;
     - `prev` on the first card stays.
     - Tests cover every action, both ends, and hold-then-release not navigating.
  2. **`StoryViewer`** exactly per 2.6. Render the card with `cardComponent(n)` inside `CardScopeContext { kind: 'story', headline }`, with `format="story"`, `nameOf` identity, `cover`, and a wrapper carrying `data-theme` and `wrapperStyle`.
  3. Reduced motion is read once with `matchMedia`, plus a change listener.
  4. Mount only the current card.
- **Tests:** `npx vitest run lib/storyNav.test.ts`.
- **Done when:** that passes. At Gate 2, the story spec passes with touch, keyboard, reduced motion, hidden cards and order.

### R5: Deck state (Sonnet)
- **Owns:** `lib/deck.ts`, `lib/deck.test.ts`, `lib/useDeck.ts`, `lib/i18n/en/deck.ts`.
- **Bullets:** 3.6, 3.7, 3.8, 3.9 (state), 3.10 (order, hidden, reset), 5.4.
- **Steps:**
  1. `deck.ts` per 2.5 and 3.2. Tests:
     - identity;
     - hide 7 gives `included` without 7 and positions renumbered;
     - a skipped card has a `null` position and is never included even when not hidden;
     - the personal card is last;
     - `moveCard` at both ends and in the middle;
     - `setHidden` is idempotent.
  2. `useDeck`:
     - settings through `useSettings()`; writes through `updateSettings({ order | hidden })`;
     - `headlines` in `useState<Map>`;
     - `contentRev` in `useState`;
     - announcements from the `deck` area (2.20.11), set on move and hide;
     - `positionLabel` uses `cardTitle(n)` and `t`;
     - `reset` calls `resetLook()`, clears headlines and bumps `contentRev`.
- **Tests:** `npx vitest run lib/deck.test.ts`.
- **Done when:** that passes.

### S1: Share loop (Sonnet)
- **Owns:** `components/results/ShareToast.tsx`, `lib/shareLoop.ts`, `lib/shareLoop.test.ts`, `lib/i18n/en/share.ts`.
- **Bullets:** 4.1.
- **Steps:**
  1. `lib/shareLoop.ts`: the 2.14 rules, with module-level `autoShown` and `inviteVisible` exposed through `useSyncExternalStore`.
  2. `whatsAppUrl` and `siteUrl`.
  3. Tests:
     - `whatsAppUrl` encodes 👀, `:` and `/` exactly as `encodeURIComponent` does;
     - `notify('cancelled')` does nothing;
     - the first `'downloaded'` opens the toast; a second success does not; `inviteVisible` turns true after the first.
  4. `ShareToast` per 2.14 and 2.20.13.
- **Tests:** `npx vitest run lib/shareLoop.test.ts`.
- **Done when:** that passes.

### S2: PWA install and share target (Sonnet)
- **Owns:** `public/sw.js`, `public/manifest.webmanifest`, `vercel.json`, `lib/install.ts`, `components/InstallButton.tsx`, `lib/sharedFile.ts`, `lib/sharedFile.test.ts`, `lib/i18n/en/install.ts`.
- **Bullets:** 4.4, 4.5, 4.3 (kept).
- **Steps:**
  1. The SW and manifest changes exactly as in 2.17, including the iOS comment.
  2. `vercel.json` as in 2.17.
  3. `lib/install.ts` and `InstallButton` per 2.16.
  4. `lib/sharedFile.ts` per 2.17.
  5. Tests with a fake `CacheStorage` (a `Map` of `Map`s, with `match`, `open`, `delete`) and `new File`:
     - a UUID hit returns a file with the decoded name and the right bytes;
     - **the cache is deleted before the promise resolves**;
     - an unknown key gives `share-failed` and the cache is still deleted;
     - `unavailable` and `empty` map correctly;
     - no parameter gives `null` and nothing is touched.
- **Self-check:**
  - `node --check public/sw.js` passes.
  - Both `@build:` marker lines are unchanged (`scripts/build-sw.mjs:37-38` regexes still match).
- **Tests:** `npx vitest run lib/sharedFile.test.ts`.
- **Done when:** that passes.

### I1: Language toggle and common strings (Haiku)
- **Owns:** `components/LanguageToggle.tsx`, `components/VerifyNote.tsx`, `lib/i18n/en/common.ts`.
- **Bullets:** 5.1 (toggle), 1.9 (kept).
- **Steps:**
  1. `LanguageToggle`: `div[data-language-toggle][role=group][aria-label=Language]` holding two 44×44 buttons with visible "EN" / "हिं" (the second with `lang="hi"`), `aria-label` "English" / "हिन्दी" and `aria-pressed`. A click calls `setLang`. Use the `Segmented` look from `Controls.tsx:31-46`.
  2. Translate `VerifyNote`.
- **Done when:** the code compiles at Gate 1.

### CC: Cards stress page, custom headline (Haiku)
- **Owns:** `app/cards-check/page.tsx`.
- **Bullets:** 3.9 (clip proof).
- **Steps:**
  1. Read `headline` from the query (`:312-323`), clipped with `clipGraphemes(…, HEADLINE_MAX)`.
  2. Wrap the card list (`:334-337`) in `CardScopeContext.Provider value={{ kind: 'live', headline: headline || undefined }}`.
  3. Change nothing else.
- **Done when:** it compiles. The Gate 2 clip spec with `headline=<32 × "W">` passes.

### D1: README privacy and features (Haiku)
- **Owns:** `README.md`.
- **Steps:**
  1. Replace `:31` with the 2.2 promise.
  2. After `:23`, add one paragraph: "Play the cards as a story, reorder or hide cards, and edit any card's headline. Your theme, format, name hiding, card order, hidden cards and language are remembered in this browser; your chat never is. The site is available in English and Hindi, and on Android you can install it and share a chat export straight into it."
  3. Change "leave any card out of" to "hide any card from".
  4. In `:85`, add `/og-check` next to `/cards-check`.
  5. Touch nothing else.
- **Done when:** the diff is limited to those lines.

### HI: Hindi translation (Sonnet, Wave 2)
- **Owns:** `lib/i18n/hi/*` (all 15 areas, `index.ts`, `sameAsEnglish.ts`).
- **Starts when:** Gate 1 passes (the English keys are frozen).
- **Steps:**
  1. Translate every English key into natural, conversational Hindi, the way people text, not stiff and not literal.
     - Keep product words in Latin script (2.3).
     - Keep `{placeholders}` exactly.
     - Plurals: `one` and `other`.
     - Indian grouping comes from `nf`, so do not write digits.
  2. Put keys whose Hindi is identical (e.g. "EN") in `sameAsEnglish.ts`.
  3. Change `hi/index.ts` to the complete type, and keep Hindi lengths within about 1.4× English where the string sits in a button.
- **Tests:** `$env:I18N_STRICT='1'; npx vitest run lib/i18n/i18n.test.ts`.
- **Report:** list any string over 1.4× with its location, for QA.
- **Done when:** the strict test passes.

### E2E: Browser specs (Antigravity Gemini 4 Hydrogen, Wave 2)
- **Owns:** `e2e/*` (existing and new), `scripts/make-big-chat.mjs`.
- **Rule:** writes specs only. It never runs Playwright, builds or `next dev`, and uses only the section 3.6 and 3.7 selectors.
- **Steps (each is a test; put them in `e2e/frontend-*.spec.ts`):**
  1. **Update `sprint-mobile.spec.ts:30-35`** per 3.7.
  2. **Above the fold:** at 360×640, 1142×686, and 360×640 after switching to हिं and reloading, apply the 2.9 assertions.
  3. **No horizontal overflow at 360×640:**
     - on landing, sample results, sheet open, story open, and Hindi results;
     - with the sample (which includes "Priyadarshini Venkataraghavan") and with the 100,001-line file;
     - the assertion is `document.documentElement.scrollWidth <= 360`;
     - also at 768×1024 and 1280×800.
  4. **Dropzone copy:** `isMobile` and `hasTouch` show `[data-drop-copy=touch]`, and desktop shows `pointer`.
  5. **Guide:**
     - the link scrolls `#export-guide` into view;
     - ArrowRight moves from iPhone to Android and selects it;
     - 3 `[data-guide-step]` per tab;
     - `[data-without-media]` is visible.
  6. **Errors:**
     - a `.jpg` upload shows the inline `ErrorHelp` on landing with "Try the sample instead", which leads to 9 cards;
     - an empty `.txt`, a not-chat `.txt`, a zip without `.txt` and a broken zip each show `p[role=alert]` plus `[data-error-fix]` plus both buttons, and `#export-guide` on the error screen.
  7. **Cap and phases:** with the 100,001-line file:
     - `[data-progress-phase="crunching"]` was seen (MutationObserver);
     - the sr-only status text changed at most 3 times;
     - `[data-cap-notice]` contains "latest 1,00,000".
  8. **Story:**
     - open it: dialog "Story", progressbar `aria-valuenow=1`;
     - ArrowRight gives 2; ArrowLeft gives 1;
     - a click at 80 % of the stage width gives 2;
     - "Pause" sets `aria-pressed=true`;
     - with `page.clock`, 6.5 s advances while running and does not advance while paused;
     - `emulateMedia({ reducedMotion: 'reduce' })`: no advance after 7 s and no pause button;
     - hide card 2 first: total 8 and card 2 never appears (stage announcement text);
     - move card 3 earlier: the 2nd announcement is "Night owl";
     - Esc closes it and focus returns to "Play story";
     - while open, `getComputedStyle(document.documentElement).overflow` is `hidden` and `[data-card]` count is 9;
     - "Share this card" with a stubbed share gives `wrapped-1-story.png`.
  9. **Dots at 360:**
     - 9 `[data-card-dot]`;
     - "Next card" scrolls the next slot into view and the counter reads "2 of 9";
     - a swipe (`scrollBy`) updates the counter.
  10. **Sheet:** focus is inside on open; Tab stays inside (10 presses); Esc closes; focus returns to "Customize".
  11. **Hide, reorder and bulk:**
      - unticking 7 gives "Download 8 cards" and a zip without 7;
      - "Move Night owl earlier" moves the `[data-card-slot]` order, and `[data-deck-announcer]` says "position 2 of 9";
      - Share all with a stubbed share gets file names in the new order.
  12. **Persistence:**
      - set Neon, Story, First name, hide 7, move 3 earlier, हिं; reload; open the sample; everything is restored;
      - `localStorage` has exactly 1 key, with the whitelisted JSON keys;
      - "Reset settings" restores the defaults and keeps हिं.
  13. **Edit headline:**
      - "Edit Chatterbox headline", then type 50 characters: `#card-2 [data-custom-headline]` has at most 32 graphemes and the card label contains `Headline:`;
      - Download gives 1080×1350; switch to Pastel and Story and it stays;
      - "Reset headline" brings the default back;
      - Start over then sample also brings the default back;
      - the clip check on `#card-2 [data-card-body]` passes.
  14. **Clip matrix addition** in `sprint-cards.spec.ts`: `stress` and `longname` × both formats × dark and pastel with `&headline=WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW`.
  15. **Names hint:**
      - visible when the mode is off;
      - "Use first names" sets the `Hide names` select to `first` (busy, then idle);
      - with the hint still showing, a share works immediately.
  16. **Toast:**
      - a stubbed share success shows `[data-share-toast]` with `role=status`;
      - the "Open WhatsApp" `href` equals `'https://wa.me/?text=' + encodeURIComponent(caption)` and `rel` contains `noopener`;
      - Copy (grant `clipboard-read` and `clipboard-write`): the clipboard equals the caption;
      - a second success shows no toast; "Invite friends" opens it;
      - an aborted share shows no toast.
  17. **Share target:** both tests in 2.17.
  18. **Install:**
      - not visible at first;
      - dispatch a synthetic `beforeinstallprompt` (an `Event` with a stub `prompt` and `userChoice`): `[data-install-button]` appears, and the nav's height is unchanged (measured before and after);
      - a click calls `prompt`.
  19. **Manifest:** fetch `/manifest.webmanifest`; `share_target` equals 2.17; icons and `theme_color` are present.
  20. **Hindi:**
      - toggle: `html[lang=hi]`; the h1 text changes; `#card-1` has `lang="en"`;
      - reload: still Hindi, no console errors (hydration included), `data-i18n-ready` present.
  21. **JSON-LD:** parses as `FAQPage` with 5 `Question`s, whose `name`s equal the visible `summary` texts in English.
  22. **Privacy:**
      - extend the zero-request rule (`sprint-features.spec.ts:270-287`) over: upload, story play and share, toast copy, reorder, hide, edit headline, Hindi toggle, Reset;
      - add the share-target POST, which must be `fromServiceWorker`;
      - add console and pageerror listeners;
      - storage audit per 2.2.
  23. **Layout shift:** a `PerformanceObserver('layout-shift')` sum < 0.02 over landing load plus 5 s (stack rotating), and over sample → results.
  24. **Touch targets:** `assertTouchTargets` on landing (guide, FAQ, toggles), results with the hint, toast and edit panel open, the story and the sheet.
- **Done when:** the specs are written. They pass at Gate 2 after fixes; spec bugs come back to E2E.

### QA: Browser walk and screenshots (Antigravity Gemini 4 Hydrogen, Wave 3)
- **Owns:** `docs/QA-FRONTEND.md`, `docs/qa-frontend/*`.
- **Steps:**
  1. The lead builds and starts `node e2e/serve.mjs`, then gives the URL. Do not build, and do not run `next dev`.
  2. At **360×640, 768×1024 and 1280×800**, with the sample **and** a 100,001-line file from `node scripts/make-big-chat.mjs <tmp> 100001`, walk:
     - landing (EN and हिं), the guide tabs, each error, progress, results;
     - Customize, hide, reorder, edit headline;
     - Play story with touch (DevTools touch emulation) and keyboard, then reduced motion;
     - the share toast, Hindi results, Reset;
     - offline reload after one visit;
     - install (Chromium shows the install icon: check that the app installs and opens standalone).
  3. **Check:**
     - no overflow with "Priyadarshini Venkataraghavan";
     - no layout shift by eye;
     - DevTools console clean;
     - DevTools Network: zero requests carrying chat content (screenshot the panel during a parse);
     - Hindi line breaks and clipping.
  4. Screenshots go in `docs/qa-frontend/{screen}-{size}-{lang}.png`.
  5. Write a pass/fail table. Label each bug "fix before launch" or "later", with the owning package.
- **Done when:** `docs/QA-FRONTEND.md` exists and every row has an owner.

---

## 6. Waves and gates

| Step | Runs | Model(s) | Time |
|---|---|---|---|
| Before Wave 0 (lead) | Save byte copies of `AGENTS.md` and the CSP line outside the repo | – | 1 min |
| **Wave 0** | W0 alone | Sonnet | about 75 min |
| **Gate 0** (lead) | `npx tsc --noEmit`; `npx vitest run`; `npm run build`; `out/index.html` has twitter title/description, the JSON-LD script (empty FAQ is fine), `suppressHydrationWarning` and the unchanged CSP; existing Playwright suite green except `sprint-mobile.spec.ts:30-35` (expected: W0 unwires the guide modal; E2E updates the spec in Wave 2) | – | 20 min |
| **Wave 1** | L1, L2, L3, L4, U1, U2, U3, P1, R1, R2, R3, R4, R5, S1, S2, I1, CC, D1: **18 agents** | 13 Sonnet, 5 Haiku (L3, U2, I1, CC, D1) | 2–3 h |
| **Gate 1** (lead) | list below | – | 45 min |
| **Wave 2** | HI (Sonnet), E2E (Gemini), owner fix tickets in parallel | Sonnet, Gemini | 1.5–2 h |
| **Gate 2** (lead) | list below | – | 60 min |
| **Wave 3** | QA (Gemini) on the first green build; owners fix "fix before launch" rows | Gemini, Sonnet | 1–2 h |
| **Gate 3** (lead) | Gate 2 list again, all green; every "fix before launch" closed; final review; summary; hand section 8 to the user | – | 30 min |

**Gate 1 (lead, in order):**
1. `npx tsc --noEmit`, clean.
2. `npx vitest run`, all green (without `I18N_STRICT`).
3. `npm run build`; `out/sw.js` has a version and the share branch.
4. `node e2e/serve.mjs` (second terminal), then `node scripts/make-og.mjs`: it prints 1200x630 and at most 300 KB. Then `npm run build` again.
5. `npx playwright test`: every existing spec except `sprint-mobile.spec.ts:30-35` (expected to fail until E2E updates it). Any other failure is routed to its owner.
6. A quick `LH_RUNS=1` Lighthouse run against `out/`. Anything under baseline is flagged to P1, L1 and L2 now, not at Gate 2.
7. **Static greps:**
   - no `#[0-9A-Fa-f]{3,8}\b` in `components/**` or `app/**/*.tsx`;
   - no `TODO`;
   - no `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource` in changed files (`public/sw.js` allowed only in its existing lines);
   - `localStorage` only in `lib/settings.ts`;
   - no `sessionStorage` or `indexedDB`;
   - the only third-party URL is `wa.me` in `lib/shareLoop.ts`;
   - no `text-faint` in page components;
   - no `div[^>]*role="alert"`;
   - the `package.json` dependency blocks are unchanged;
   - `AGENTS.md` and the CSP line are byte-identical to the saved copies;
   - no string literal in JSX of changed page components outside `t()`. This is a grep for `>[A-Z][a-z]+ ` in `components/{landing,results,story}` and `components/*.tsx`; the lead reviews the hits by hand.
8. Hand the English keys to HI. They are frozen from now on; new keys need the lead's yes.

**Gate 2 (lead, in order):**
1. `npx tsc --noEmit`.
2. `npx vitest run`, then `$env:I18N_STRICT='1'; npx vitest run lib/i18n/i18n.test.ts; Remove-Item Env:I18N_STRICT`.
3. The memory test as in FEATURE_PLAN (`NODE_OPTIONS=--max-old-space-size=72` on `lib/parse.memory.test.ts`), and `$env:PERF='1'; $env:PERF_ASSERT='1'; npx vitest run lib/perf.test.ts`. No parser or stats code changed, so these must match last sprint's budgets.
4. `npm run build`; `make-og` already ran; `out/og.png` is at most 300 KB.
5. `npx playwright test`: all old and new specs, including the 100k speed guard (at most 4,000 ms).
6. **Lighthouse after:** `$env:LH_MODULES=…; $env:LH_OUT='docs\lighthouse-after.json'; node scripts/lighthouse.mjs`. Gate per 2.18: landing Performance ≥ 94, landing Accessibility = 100, results Accessibility = 100. Report SEO and Best Practices.
7. **ESLint (advisory, 2.19)** from the temp folder, or `npm run lint` if 10.1 was answered yes. Errors in files changed this sprint go to their owners.
8. Gate 1 step 7 greps again.
9. **Privacy review:** run the read-only `diff` agent over the working tree. Check that:
   - the settings whitelist and test hold;
   - the share cache is deleted in `sharedFile.ts` and swept on activate;
   - no chat-derived value reaches `serializeSettings`;
   - the wa.me caption is fixed text plus the URL.

**Final summary (lead, Gate 3):** at most 6 bullets, plus:
- the before/after Lighthouse table;
- the checks that passed;
- what is not done and why;
- the section 8 phone list.

Commit and push only after the user says yes, because a push deploys.

---

## 7. Coverage (every request bullet)

| Bullet | Package(s) |
|---|---|
| 1.1 OG/Twitter tags | Already done (`layout.tsx:23-31`); W0 makes twitter title/description explicit |
| 1.2 OG collage | L4; lead runs `make-og` at Gate 1 |
| 1.3 Favicon, apple-touch | Already done (`layout.tsx:19-22`) |
| 1.4 Above the fold, both sizes | L1; E2E 2 |
| 1.5 Rotating real-card stack | L2 (W0 scope); E2E 23, 24 |
| 1.6 Trust row under buttons | L1 |
| 1.7 How it works | L3 |
| 1.8 FAQ | L3 (copy in 2.20.3) |
| 1.9 Verify footer | Already done (`VerifyNote.tsx:4`); I1 translates it |
| 1.10 Semantic, single h1, title, description | Already done; L1 and L3 add section landmarks |
| 1.11 JSON-LD FAQPage | L3 (`FaqJsonLd`), W0 (mount in layout); E2E 21 |
| 2.1 Inline guide, tabs, steps | U1, L1 (placement), P1 (error screen); E2E 5 |
| 2.2 Step illustrations / media | U1 (`StepIllustration`), U2 (SVGs) |
| 2.3 Without media emphasis | U1 |
| 2.4 Touch vs pointer copy | L1; E2E 4 |
| 2.5 Drag-and-drop on desktop | Already done (`LandingHero.tsx:100-110`) |
| 2.6–2.10 Specific errors | U3 (copy, `ErrorHelp`, `isChatFile`), W0 (`wrong-type`, `errorCode`), L1 (inline), P1 (screen); E2E 6 |
| 2.9 Over 1,00,000 | R3 (notice), U3/L3 (FAQ copy); E2E 7. Decision in 2.12. |
| 2.11 How to fix + sample | U3, P1, L1 |
| 2.12 Worker | Already done |
| 2.13 Phases, bar, skeletons | W0 (protocol), U3, P1; E2E 7 |
| 2.14 No freeze on 100k | Already done; E2E speed guard |
| 3.1 Carousel dots | R3, R1; E2E 9 |
| 3.2 Desktop grid | Already done (`ResultsView.tsx:237`) |
| 3.3 Story viewer | R4, R1 (mount); E2E 8 |
| 3.4 Sticky bar, Customize sheet | Already done in part; R3 (dialog and focus), R1; E2E 10 |
| 3.5 Share primary / Download secondary | R2, R1 (bulk) |
| 3.6 Hide eye toggle | R2, R5; E2E 11 |
| 3.7 Reorder, keyboard | R2, R5; E2E 11 |
| 3.8 Bulk respects hidden and order | R1, R5; E2E 11 |
| 3.9 Editable text in PNG | W0 (scope, `CardShell`, `cardText`), R2, R5, CC; E2E 13, 14 |
| 3.10 Persist settings + Reset | W0 (`settings.ts`), R5, P1, R1, R3, D1; E2E 12, 22 |
| 3.11 First-name hint | R3, R1, P1 (sync); E2E 15 |
| 4.1 Share toast + caption + WhatsApp | S1, R1, R2, R4; E2E 16 |
| 4.2 Web Share with fallback | Already done (`export.ts:86-141`) |
| 4.3 Manifest, icons, theme colour, SW | Already done; S2 extends it |
| 4.4 Install button | S2, L1 (placement); E2E 18 |
| 4.5 Web Share Target | S2 (SW, manifest, `vercel.json`, pickup), P1; E2E 17; section 8 |
| 5.1 English + Hindi | W0 (scaffold, layout script), I1 (toggle), every Wave 1 owner (English keys), HI; E2E 20 |
| 5.2 Focus rings | every Wave 1 UI owner (rule 0.9); QA |
| 5.3 Keyboard access | R3 (dots, sheet), R4 (story), R2 (reorder), U1 (tabs); E2E 8–11 |
| 5.4 Card roles and labels with position | W0 (scope, headline in label), R5 (`positionLabel`), R2 (group root) |
| 5.5 Contrast | Already done (`theme.contrast.test.ts`); rule 0.6 keeps new UI on tested pairs |
| 5.6 aria-live for progress and errors | U3 (phase-only live region, `p[role=alert]`), R1 (deck announcer), S1 (toast), R4 (story) |
| 5.7 Browser verification | QA (Wave 3), E2E |
| 5.8 Build, lint, tests | Gates; lint per 2.19 and section 10.1 |
| 5.9 Lighthouse before/after | Another agent (before), lead (Gate 2 after) |

---

## 8. Needs real phones (cannot be proved in desktop Chromium)

| Check | Steps | Pass when |
|---|---|---|
| Share target, Android Chrome + WhatsApp | Install the PWA. In WhatsApp, open a group → Export chat → Without media → pick Chat Wrapped in the share sheet. Repeat "With media" (a .txt plus files, or a .zip). | The app opens, progress starts, cards appear; nothing else is offered. Then `chrome://serviceworker-internals` / Application → Cache Storage has no `chat-wrapped-share`. |
| Share target without SW | After deploy: `curl -i -X POST https://chat-wrapped-26.vercel.app/share-target` | A 303 to `/?shared=unavailable`. If Vercel answers 405 instead, report it. The installed-app path above is unaffected. |
| Install prompt | Android Chrome: open the site twice and wait for the button; Desktop Chrome/Edge | "Install app" appears, installs, opens standalone, and is hidden in standalone |
| iOS Safari | iPhone: Add to Home Screen; offline relaunch; Play story with touch, hold to pause; share sheet with a PNG | No install button (expected); offline works; story taps and hold behave; no share-target entry (expected) |
| Dropzone copy | Real Android and iPhone | "Choose your chat export" shows; no drop wording |
| WhatsApp link preview | Paste the site URL in a WhatsApp chat after deploy | The collage preview shows (og.png ≤ 300 KB) |
| "Open WhatsApp" from the toast | Android and iPhone, also inside the WhatsApp/Instagram in-app browser | WhatsApp opens with the caption prefilled, and only the caption |
| Hindi reading quality | A native Hindi speaker reads every screen | Natural, not literal; nothing cut off; product words in Latin |
| Devanagari fallback font | Android (Noto) and iPhone (Kohinoor) | No tofu boxes; matras not clipped in the h1 and buttons |
| Speed on a mid-range phone | 100k export on a 4 GB Redmi/Realme | Cards in ≤ 5 s; "Crunching stats…" is visible; no freeze |
| Screen readers | TalkBack and VoiceOver on landing, results and story | Card group labels read "Card 2 of 9: Chatterbox"; story announces each card; progress is announced twice, not 50 times |

---

## 9. Risky or wrong in the request, with recommendations

1. **localStorage versus "Nothing is saved".** The old promise (`README.md:31`) becomes false the moment settings persist. Recommendation: do it, with one whitelisted key (2.2), a test that proves the whitelist, and the new sentence "Your chat is never saved…" in README, the FAQ and E2E. Date range, cover and edited headlines stay unstored on purpose.
2. **An error wall for over 1,00,000 messages.** The app already keeps the latest 1,00,000 silently and fast. A blocking error plus a "Use the latest 100,000" button adds a tap to get what already happens. Recommendation: a visible notice using the user's wording (2.12).
3. **Translating card text.** Card chrome, roasts and labels are inside the PNG, and the clip tests prove they fit in English. Hindi there risks clipping and needs a new test matrix. Recommendation: cards stay English this sprint (2.3); say so plainly to the user.
4. **Auto-advancing story and accessibility.** Hold-to-pause alone fails WCAG 2.2.2. Recommendation: a visible Pause button, no auto-advance under reduced motion, and manual Previous/Next buttons, because tap zones are invisible to keyboard and screen reader users (2.6).
5. **Share target on a static host.** The SW answers the POST, so it never reaches Vercel. The only gap is an uncontrolled launch, covered by a `vercel.json` 303 redirect that is unverified until deploy (2.17, section 8). iOS Safari does not support share targets at all; the picker stays.
6. **"Click the card title/caption to edit inline."** The card is the tap-to-zoom button and a `role="img"` picture, and it has no caption slot. Recommendation: an "Edit text" control under each card that edits the headline live, on one line, at most 32 characters. That reaches the PNG and cannot overflow. The cover title is already editable (2.4).
7. **"Carousel with dots" and 44 px targets.** Nine 44 px dots do not fit 360 px; it would repeat last sprint's overflow bug. Recommendation: visual dots plus 44 px Previous/Next buttons and a "3 of 9" counter (2.7).
8. **"Drag/up-down reorder".** No drag library may be added. Recommendation: up/down buttons with announcements only; pointer drag is skipped (2.5).
9. **Zip order.** File names follow card numbers, so most unzip tools list them in number order even though the share array and story follow the user's order. Recommendation: accept it; renaming by position would break links and every E2E name.
10. **FAQ rich results.** Google shows FAQ rich results only for a small set of authoritative government and health sites. Expect valid JSON-LD but no rich snippet in search.
11. **Lint.** There is no ESLint in the project, and Next 16 removed `next lint`. Section 10.1.
12. **Lighthouse PWA category.** It no longer exists in current Lighthouse. Installability is proved by E2E and on a phone (section 8).
13. **og:image size.** Meta documents 600 KB, but previews above 300 KB often fail in practice. The budget is 300 KB, enforced by `make-og.mjs`.
14. **"Try with sample".** The user wrote it short. The button keeps the full "Try with sample group chat", because 12 specs and the Lighthouse script click that exact text.
15. **Hindi without review.** Machine-written Hindi can read stiff. Recommendation: a native speaker reviews it before the push (section 10.3).

---

## 10. Needs the user

1. **Lint.** The project has no ESLint.
   - **Default:** run ESLint as an advisory check from a temp folder outside the repo, with no dependency change, and fix errors in files touched this sprint.
   - **Alternative:** add `eslint` + `eslint-config-next` as devDependencies with a `lint` script, so `npm run lint` exists from now on.
2. **Remove `components/landing/ExportGuideModal.tsx`** once its content lives in the inline guide. **Default: yes.** It is a working-tree delete that git can restore, and keeping it would be dead code.
3. **Hindi review before deploy.** **Default:** a native speaker skims the Hindi screens (about 15 minutes) before you say "push". Until then the toggle works, but the build is not deployed.

For information (no decision needed; all reversible):
- the cards stay English;
- the over-limit case is a notice, not an error;
- editing is headline-only;
- dots are visual with Previous/Next buttons;
- there is no pointer drag;
- the system Devanagari font is used;
- Reset keeps the language;
- file names stay by card number.

Nothing is committed or pushed until the user says yes.
