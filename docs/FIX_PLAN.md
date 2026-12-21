# Fix Sprint Plan — WhatsApp Chat Wrapped v1

Written 21 Dec 2026 for the 26 Dec launch. This is a plan only; nothing outside this file has been changed.

**Short version:** 28 findings go to 21 packages in four steps: Wave 0 (contracts, one agent), Wave 1 (19 agents at once), Gate 1, then Wave 2 (fixes and a QA pass). Every file has exactly one owner per wave. One finding is rejected (#28, the "latest-year is off by a day" part). Five are narrowed (#6, #9, #12, #22, #25). Only one decision needs the user: the site's web address.

---

## 0. Rules every agent follows (paste into every brief)

1. **Shared checkout, no git.** Do not run any git command. Do not commit. Edit only the files your package owns (section 3). If you need a change in someone else's file, stop and report it. Do not make the change yourself.
2. **Never run `next dev`, `next build`, `npm run build`, `npx tsc` or Playwright.** `next dev` rewrites `AGENTS.md`, which has uncommitted edits that must survive. (Checked: `next build` does not write agent files unless `experimental.agentUpgrade` is set, and it is not set here; only `next dev` syncs them.) Only the lead runs build, type-check, the full Vitest suite and Playwright, at the gates. You may run only `npx vitest run <your own test files>`. One exception: P11 may run `node scripts/make-images.mjs`, which launches Playwright's installed Chromium. If Chromium is missing, P11 reports it and installs nothing.
3. **Do not touch:** `AGENTS.md`, `docs/QA.md`, `docs/PLAN.md`, `docs/DESIGN.md`, `README.md`, `lib/theme.ts`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `.gitignore`, `package-lock.json`.
4. **No new npm dependencies.** Allowed: what is in `package.json` today (`jszip`, `html-to-image`, `lucide-react`, `next`, `react`, `@playwright/test`, `vitest`), plus browser and Node built-ins.
5. **Before touching any Next.js API** (`layout.tsx`, metadata, fonts, `next/*` imports), read the matching guide in `node_modules/next/dist/docs/`. This Next version differs from what models remember.
6. **No placeholder TODOs, no dead code, no hard-coded hex colours in components.** Use the `--c-*` CSS variables (cards) or the Tailwind tokens (page). User-facing copy is plain English and short.
7. **Contracts in section 2 are frozen** after Wave 0. Do not rename existing fields, props or exports. Adding private helpers inside your own file is fine.
8. When done, report: files changed, tests run with output, and anything you could not do.

---

## 1. Audit check (each finding checked against the code)

| # | Verdict | Evidence in code |
|---|---|---|
| 1 | Confirmed | `workers/parse.worker.ts:15-16` adds `groupTitle` and `applyAnonymization` copies it with `...stats` (`lib/anonymize.ts:69-70`); it is never masked. `PHONE_NAME` starts `^[+\d]` (`anonymize.ts:3`), so `~ +91…` is missed. `PHONE_IN_TEXT` allows no dots and `\d` is ASCII-only (`:4`). `scrubText` only matches full names, case-sensitive (`:55-57`). `topWords` are copied unchanged (`:78`). |
| 2 | Confirmed | `useWrapped.ts:77-80` posts to the worker but keeps the old `stats` until `done`. `page.tsx:21-25` updates the dropdown at once. Export buttons only check `busy` (`CardBlock.tsx:74,84`). |
| 3 | Confirmed (cause as stated) | `layout.tsx:24` puts the font variables on `<body>`. `globals.css:15-16` `@theme` sets `--font-sans: var(--font-inter)…` on `:root`, where `--font-inter` does not exist, so `--font-sans` is invalid everywhere. |
| 4 | Confirmed | `sw.js:2` precaches 3 URLs only. The SW registers after hydration (`RegisterServiceWorker.tsx:8`), so first-visit `/_next/static` files never pass through it. The cache name is fixed (`:1`), and `/` is cache-first forever (`:23-37`). The current e2e test 6 most likely passes because of the browser's HTTP cache. |
| 5 | Confirmed, plus one extra bug | `stats.ts:39-40` makes `median([])` return 0 and `:142` keeps every sender. `:95` counts the first message as a revival. `VibeCheckCard.tsx:8` crowns a score of 0. `:97-100` keeps any gap as the silence. `:105` checks longest message before the media skip at `:109`. **Extra:** `silence(47.6)` in `format.ts:23-27` prints "1 day 24 hrs". |
| 6 | Confirmed, narrowed | `parse.ts:10-11` is ASCII-digit only, handles only `[ap]m`, and has no `yyyy-mm-dd`. `new Date()` turns 31/02 into 3 March. Mixed date order: real exports use one locale per file, so a per-line override for impossible values (day or month > 12) is enough. No guessing beyond that. |
| 7 | Confirmed | `parse.ts:7` strips `U+200B–U+200D`, which includes the zero-width joiner (ZWJ) and non-joiner (ZWNJ). `stats.ts:114` uses `Extended_Pictographic`, so flags and keycaps are missed. **Note:** AGENTS.md prescribes this bad range. Flag it to the user; do not edit AGENTS.md. |
| 8 | Confirmed | `MEDIA_PATTERN` (`parse.ts:25-26`) is narrow. Stats only skip `isMediaOmitted`. |
| 9 | Confirmed, narrowed | Any dated line becomes a new message. The sender split is at the first `": "` (`parse.ts:51`). The unanchored `/end-to-end encrypted/i` is tested against the whole line, sender included (`:16,52`). |
| 10 | Plausible (numbers not re-measured) | `parse.ts:103-104` keeps the whole text, two replaced copies, the `lines` array, `entries` and the `slice().map()` messages alive at once. `worker:22` reads the whole zip into memory. The plan proves the fix with a heap-limit test that must fail first. |
| 11 | Confirmed | No request ids. `range`/`anonymize` during a read publish with `messages = []` (`worker:6,42-47`). `reset()` keeps the worker (`useWrapped.ts:89-93`). No `messageerror` handler. `worker:51` shows any error text containing "zip". |
| 12 | Confirmed | `scrubText` runs in every mode (D-6) and `PHONE_IN_TEXT` matches digit runs inside URLs. Narrowed: `wa.me/…` and `tel:` links *are* phone numbers, so those stay masked (see 7.3). |
| 13 | Confirmed | `downloadAll` (`export.ts:60-67`) looks up `#card-i` again on each step. Format, Theme and Hide names stay enabled during the export. |
| 14 | Plausible | Card 5 is rebuilt under #17 anyway. A generic clip test (section 5) proves it. |
| 15 | Confirmed | No `backgroundColor` in `export.ts:17-19`, and `rounded-[28px]` in `CardShell.tsx:17`. **Decision:** full-bleed square PNG filled with the card colour (reversible). |
| 16 | Confirmed | `ChatterboxCard.tsx:6` shows the top 5 and nothing for the rest. |
| 17 | Confirmed | All six cards share one layout. There is no weekday × hour data. |
| 18 | Confirmed | `CardShell.tsx:25`. |
| 19 | Confirmed | `layout.tsx:9-13`. |
| 20 | Plausible | The sticky bar has four labelled controls plus a button. `flex-wrap` gives 2–3 rows on phones. |
| 21 | Confirmed | `h-9` (36 px), `h-10` (40 px), close `p-1` + 20 px icon (28 px), tabs `py-2` (~36 px), bare 16 px dismiss icon, unpadded text link (~20 px), unpadded Cancel link. |
| 22 | Confirmed | `export.ts:54` treats every error, cancel included, as "download instead". `CardBlock.tsx:75` throws away the result. The share call waits for a full render (`:48`). Widening the locked type is a deviation; it is recorded in 2.2. |
| 23 | Confirmed | `isInAppBrowser.ts:1` and `LandingHero.tsx:42-54`. |
| 24 | Confirmed | `worker:24` sends `count: 0`. "Web Worker" and `en-IN` in `ProgressCard.tsx:21,25`, but `en-US` in `format.ts:3`. |
| 25 | Confirmed, narrowed | `ExportGuideModal.tsx:92-95` dashed boxes and SVG-only manifest. Narrowed: swap the empty slots for step icons rather than WhatsApp screenshots (they go stale and use WhatsApp's own UI). |
| 26–27 | Features | Additive. Section 8 has a cut line. |
| 28 | Mostly confirmed, one part rejected | Confirmed: `truncate` (`format.ts:35`), night colouring `h >= 19` (`NightOwlCard.tsx:19`), fixed headline (`OverviewCard.tsx:8`), title read after the 100k slice (`parse.ts:124-126` then `worker:28`), quadratic suffix loop (`anonymize.ts:43`), recompute on every option change (`worker:14-17`), ProgressCard jargon. **Rejected: "latest-year is off by a day".** `stats.ts:18-23` keeps 365 calendar days including the last day (11 Mar 2025 – 10 Mar 2026), and `stats.test.ts:147-156` pins that on purpose. It matches the card's date label. Keep it, document it in a code comment, and add a leap-year test (P3). |

Other things found while checking:
- The 4 parse fixtures are not used by `parse.test.ts`, and the `fixtures/stats/chat-50.*` pair is not used by any test. P1 and P3 wire them into tests. Nothing is deleted.
- `cardToPng` in `lib/export.ts` is unused, so P6 removes it.
- `makeNameOf` in `lib/format.ts` is unused, but AGENTS.md documents it, so leave it.
- On iOS, group system lines are written as `Group Name: ‎Ravi added Meera`. The leading LRM mark is the signal, and today's code strips it before checking. P1 handles this; it needs checking on a real iOS export (section 6).

---

## 2. Contracts (written by W0, frozen afterwards)

### 2.1 `lib/types.ts` (additive only)

```ts
import type { ChatFileErrorCode } from './errors';

// ChatMessage: unchanged.

/** Chat "personality" badge for card 1. */
export type ChatPersonality = 'night-owls' | 'early-birds' | 'media-lovers' | 'revivers' | 'all-rounders';

export interface ChatStatsView extends ChatStats {
  hourlyCounts: number[];      // unchanged
  activeDays: number;          // unchanged
  memberCount: number;         // unchanged
  groupTitle: string;          // unchanged
  rangeLabel: string;          // unchanged
  /** 7 rows (0 = Sunday) × 24 hours. Column sums equal hourlyCounts. */
  weekHourCounts: number[][];
  /** null when the range has fewer than 200 messages. */
  personality: ChatPersonality | null;
  /** Longest back-to-back run by one sender (gaps ≤ 6 h). null with < 2 senders or run < 3. */
  doubleTextChampion: { sender: string; run: number } | null;
  /** Replies per sender: a message whose previous message is from someone else, sent ≤ 12 h later. null with < 2 senders. */
  replyCounts: Record<string, number> | null;
}

/** Progress from the text parser. count = dated messages found so far. */
export interface ParseProgress { pct: number; count: number }
/** Result of parsing one export. groupTitle is read from ALL lines, before the 100,000 cap. */
export interface ParsedChat { messages: ChatMessage[]; groupTitle: string; totalFound: number }

export type WorkerIn =
  | { type: 'parse'; requestId: number; file: File; range: DateRange; anonymizeMode: AnonymizeMode }
  | { type: 'range'; requestId: number; range: DateRange }
  | { type: 'anonymize'; requestId: number; mode: AnonymizeMode }
  | { type: 'cancel' };

export type WorkerOut =
  | { type: 'progress'; requestId: number; pct: number; count: number }
  | { type: 'done'; requestId: number; messages: number; stats: ChatStatsView }
  | { type: 'error'; requestId: number; message: string; code: ChatFileErrorCode };
```

Meaning changes to existing fields, documented by W0 as comments on `ChatStats` and delivered by P3:
- `medianReplyTimeSeconds` leaves out senders with fewer than 3 qualifying replies.
- `conversationStarters` no longer counts the chat's first message.
- `topWords` holds up to 10 entries; cards show 3.
- `longestMessage` is never a media or placeholder line, and `length` is in graphemes.
- `longestSilence` is null when the longest gap is under 1 hour.

Every new sender-keyed field (`doubleTextChampion.sender`, `replyCounts` keys) must be renamed by `applyAnonymization`.

### 2.2 `types/chat.ts`

```ts
export type ShareResult = 'shared' | 'downloaded' | 'cancelled';
// Deviation from the brief, recorded here: widened from 'shared' | 'downloaded' so a cancelled share sheet is not treated as "download instead".
export type ShareOrDownloadCardFn = (element: HTMLElement, filename: string) => Promise<ShareResult>;
```
Everything else stays as it is. Also re-export `ChatPersonality`, `ParseProgress` and `ParsedChat`.

### 2.3 `lib/errors.ts` (new, written in full by W0)

```ts
export type ChatFileErrorCode = 'not-chat' | 'empty' | 'too-big' | 'zip-no-txt' | 'zip-damaged' | 'read-failed' | 'unknown';
export class ChatFileError extends Error {
  constructor(readonly code: ChatFileErrorCode) { super(code); this.name = 'ChatFileError'; }
}
export const ERROR_COPY: Record<ChatFileErrorCode, string> = {
  'not-chat': "This file doesn't look like a WhatsApp chat export. In WhatsApp, open the chat, tap Export chat, and choose Without media.",
  'empty': 'This file is empty. Export the chat again and pick the new file.',
  'too-big': 'This chat is too big to open on this device. Export it again and choose Without media.',
  'zip-no-txt': "We couldn't find the chat inside this zip. Export the chat again and choose Without media.",
  'zip-damaged': "This zip file can't be opened. Export the chat again, or pick the .txt file instead.",
  'read-failed': "We couldn't read this file. Please try again.",
  'unknown': 'Something went wrong while reading this file. Please try again.',
};
```
Rule: the user only ever sees `ERROR_COPY` text. Library error text (JSZip, DOMException) is never shown.

### 2.4 `lib/site.ts` (new, W0)

```ts
/** Public site address, e.g. https://chatwrapped.in. Empty when NEXT_PUBLIC_SITE_URL is unset. */
export const SITE_URL: string = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');
/** Host only, for the card stamp, e.g. "chatwrapped.in". Empty when unset or invalid. */
export const SITE_HOST: string = (() => { try { return SITE_URL ? new URL(SITE_URL).host.replace(/^www\./, '') : ''; } catch { return ''; } })();
```

### 2.5 `lib/format.ts` (W0; frozen afterwards)

- `nf(n)` switches to `toLocaleString('en-IN')` (India-first; reversible; one formatter for cards, progress card and modal).
- `truncate(s, n)` counts graphemes (`Intl.Segmenter`), never splits an emoji, and adds `…`.
- `silence(hours)` rounds the total hours first, then splits into days and hours. `47.6` gives "2 days" (drop " 0 hrs"), `30` gives "1 day 6 hrs", `1` gives "1 hr".
- New: `export function crown(rec: Record<string, number>, opts?: { min?: number; lowest?: boolean }): [string, number] | null`. It returns the highest entry (or the lowest when `lowest`), with ties broken alphabetically. It returns null when the record is empty or the winning value is below `min` (default 1). With `lowest`, `min` is ignored.
- New: `export const isNightHour = (h: number) => h >= 19 || h < 4;`
- Everything else is unchanged.
- `lib/format.test.ts` (new) covers `truncate` (emoji at the cut, the ZWJ family emoji), `silence` (0.99, 1, 23.6, 47.6, 30), `crown` (empty, all zero, ties, `lowest`), `isNightHour` (0, 3, 4, 18, 19, 23) and `nf(100000)` = `"1,00,000"`.

### 2.6 Parser and reader exports (implemented in Wave 1)

```ts
// lib/parse.ts (P1)
export function parseChatText(text: string, fileName: string, onProgress?: (p: ParseProgress) => void): ParsedChat; // throws ChatFileError('not-chat')
export async function parseChat(input: string | ArrayBuffer, onProgress?: (pct: number) => void): Promise<ChatMessage[]>; // unchanged signature; ArrayBuffer goes through readChatFile
export function findGroupTitle(fileName: string, messages: ChatMessage[]): string; // unchanged signature

// lib/readFile.ts (W0 creates a working version, P2 rewrites it in Wave 1)
export const MAX_TEXT_BYTES = 64 * 1024 * 1024;
export async function readChatFile(file: File): Promise<string>; // throws ChatFileError only
```
W0's version of `readFile.ts` is real code that matches today's behaviour, so every importer resolves from Gate 0:
- `.txt` → `file.text()`.
- `.zip` → `JSZip.loadAsync(await file.arrayBuffer())`, then the first `.txt` not under `__MACOSX/`.
- No `.txt` → `ChatFileError('zip-no-txt')`. Any other failure → `ChatFileError('zip-damaged')` for a zip, `ChatFileError('read-failed')` otherwise.

### 2.7 Worker session (P5)

```ts
// lib/session.ts (new). Pure logic, so it can be tested in Node.
export interface SessionDeps {
  readFile: (file: File) => Promise<string>;
  parseText: (text: string, fileName: string, onProgress: (p: ParseProgress) => void) => ParsedChat;
  computeStats: (messages: ChatMessage[], range: DateRange) => ChatStatsView;
  anonymize: (stats: ChatStatsView, mode: AnonymizeMode) => ChatStatsView;
  post: (out: WorkerOut) => void;
}
export function createSession(deps: SessionDeps): { handle(msg: WorkerIn): Promise<void>; fail(code: ChatFileErrorCode): void };
```

### 2.8 Hook `useWrapped()` return value (P5)

```ts
{
  status: 'idle' | 'parsing' | 'ready' | 'error';
  pct: number; count: number;
  stats: ChatStatsView | null;
  error: string;            // always ERROR_COPY text
  pending: boolean;         // true from an option change until the matching stats arrive; always false for the sample
  version: number;          // +1 every time `stats` changes
  loadFile(file: File, options: WrapOptions): void;
  loadSample(options: WrapOptions): void;
  setRange(range: DateRange): void;
  setAnonymize(mode: AnonymizeMode): void;
  cancel(): void;           // terminates the worker, back to idle
  reset(): void;            // terminates the worker (frees the chat), clears stats, back to idle
}
```

### 2.9 Export API `lib/export.ts` (P6)

```ts
export interface CardJob { el: HTMLElement; filename: string; cacheKey?: string }
export function renderCard(el: HTMLElement, cacheKey?: string): Promise<Blob>;   // cached per key
export function warmCard(el: HTMLElement, cacheKey: string): void;                // low-priority pre-render into the cache
export function clearCardCache(): void;
export function download(el: HTMLElement, filename: string, cacheKey?: string): Promise<'downloaded'>;
export function shareOrDownload(el: HTMLElement, filename: string, cacheKey?: string): Promise<ShareResult>;
export function downloadAll(cards: CardJob[], zipName: string): Promise<'downloaded'>;
export function shareAll(cards: CardJob[], zipName: string): Promise<ShareResult>;
```
Cache key format, built by the results UI: `` `${cardNo}-${format}-${theme}-${version}` ``.

### 2.10 Components

- `ResultsView` props: `{ stats; options: WrapOptions; onOptionsChange(next); onBack(); pending: boolean; version: number }`.
- `ProgressCard`, `LandingHero` and `ExportGuideModal` props are unchanged.
- `CardShell` props are unchanged: `{ id, eyebrow, accent, headline, format, children }`. The footer stays one line, at most 16 px tall, so each card's body height stays exactly what it is today.
- `CardProps` is unchanged. Card export names and the `CARDS` order are unchanged.

### 2.11 Selectors the E2E tests rely on (frozen)

Existing selectors (must keep working):
- `data-testid="chat-file-input"`
- Buttons: "Try with sample group chat", "Cancel", "Try again"
- Landing `h1` matching /Your group chat/i, and results `h1` = group title
- `[data-card]` ×6, `#card-1`…`#card-6`, `data-format`
- Groups "Date range", "Theme" and "Format", with buttons: Latest year / All time, Dark / Neon / Pastel, Post / Story
- A `<select>` labelled "Hide names" with values off / first / initials / mask
- Buttons "Share {T}" and "Download {T} as PNG", where T is one of: Overview, Chatterbox, Night owl, Vibe check, Always on call, Hall of fame
- `p[role=alert]` for errors

New selectors:

| Selector | Owner | Meaning |
|---|---|---|
| `[data-cards-grid]` with `aria-busy="true"` | P7 | while `pending` or exporting |
| `[data-card-body]` | P12 | the card content box (clip test) |
| `[data-card-stamp]` | P12 | footer stamp |
| `[data-kinetic]` card 1, `[data-others-row]` card 2, `[data-heat-cell]` ×168 card 3, `[data-podium]` card 4, `[data-vs]` card 5, `[data-bubble]` card 6 | C1–C6 | hero present |
| button "Download all 6 cards", button "Share all 6 cards" | P7 | desktop bar and mobile `[data-action-bar]` |
| button "Customize" (below 640 px only), opening dialog "Customize cards" | P7 | mobile controls |
| `[data-share-status]` (role=status) with text "Shared" or "Saved" | P7 | per-card feedback |
| button "Open {T} full screen", dialog "Card preview" with button "Close" | P7 | zoom |
| in-app banner (role=alert) with buttons "Copy link" and "Dismiss", and link "Open in Chrome" (Android) or "Open in Safari" (iOS) | P8 | |
| progress text /Reading [\d,]+ messages/ (no "Web Worker" anywhere) | P8 | |
| `/cards-check?scenario=stress\|tiny\|empty\|one\|biggroup&format=post\|story&theme=dark\|neon\|pastel` | P12 | E2E entry |

---

## 3. File ownership map

Wave 0 owners hand their files over when Gate 0 passes. "New" = file created by that package. Nothing is deleted.

| File | W0 | W1 / W2 owner |
|---|---|---|
| `lib/types.ts`, `types/chat.ts` | W0 | frozen |
| `lib/errors.ts` (new), `lib/site.ts` (new) | W0 | frozen |
| `lib/readFile.ts` (new) | W0 (working version of today's behaviour) | P2 |
| `lib/format.ts`, `lib/format.test.ts` (new) | W0 | frozen |
| `lib/sample.ts` | W0 | frozen |
| `lib/stats.ts` | W0 (new fields only) | P3 |
| `lib/anonymize.test.ts` | W0 (`makeStats` fields only) | P4 |
| `app/cards-check/page.tsx` | W0 (literal fields only) | P12 |
| `workers/parse.worker.ts`, `lib/useWrapped.ts` | W0 (`requestId`/`code` compile patch only) | P5 |
| `lib/parse.ts`, `lib/parse.test.ts`, `lib/parse.memory.test.ts` (new), `fixtures/parse/*` (4 kept + 4 new) | – | P1 |
| `lib/readFile.test.ts` (new) | – | P2 |
| `lib/stats.test.ts`, `lib/stats.fixture.test.ts` (new), `lib/stopwords.ts`, `fixtures/stats/*` | – | P3 |
| `lib/anonymize.ts` | – | P4 |
| `lib/session.ts` (new), `lib/session.test.ts` (new), `app/page.tsx` | – | P5 |
| `lib/export.ts` | – | P6 |
| `components/results/CardBlock.tsx`, `ResultsView.tsx`, `Controls.tsx` (new), `CardZoom.tsx` (new) | – | P7 |
| `components/landing/*` (6 files) | – | P8 |
| `public/sw.js`, `scripts/build-sw.mjs` (new), `package.json`, `components/RegisterServiceWorker.tsx` | – | P9 |
| `app/layout.tsx`, `app/globals.css` | – | P10 |
| `scripts/make-images.mjs` (new), `public/icons/*` (3 SVGs kept + 4 new PNGs), `public/og.png` (new), `public/manifest.webmanifest` | – | P11 |
| `components/cards/CardShell.tsx`, `components/cards/index.ts` | – | P12 |
| `components/cards/OverviewCard.tsx` | – | C1 |
| `components/cards/ChatterboxCard.tsx` | – | C2 |
| `components/cards/NightOwlCard.tsx` | – | C3 |
| `components/cards/VibeCheckCard.tsx` | – | C4 |
| `components/cards/AlwaysOnCallCard.tsx` | – | C5 |
| `components/cards/HallOfFameCard.tsx` | – | C6 |
| `e2e/*` (existing + new, including `e2e/fixtures/*`), `playwright.config.ts`, `scripts/make-big-chat.mjs` | – | E2E |
| `docs/QA-SPRINT.md` (new) | – | QA (Wave 2) |
| `docs/FIX_PLAN.md` | lead | lead |
| Frozen all sprint | see rule 0.3 | |

**Overlap check:** each Wave 1 file appears in exactly one row. The four files that change hands (`lib/stats.ts`, `lib/anonymize.test.ts`, `app/cards-check/page.tsx`, worker + hook) change hands only at Gate 0, so their owners are never active at the same time. Wave 2 fixes go back to the Wave 1 owner of the file.

---

## 4. Packages

### W0 — Contracts (Sonnet, runs alone, about 45 min)
- **Goal:** freeze every shared shape so 19 agents can work at once, and keep the tree compiling.
- **Owns (Wave 0 only):** the W0 column in section 3.
- **Findings:** groundwork for 1, 5, 11, 17, 18, 22, 24, 26. Delivers 28 (`truncate`) and part of 5 (`silence`).
- **Steps:**
  1. Write 2.1–2.5 exactly as specified.
  2. `lib/stats.ts`: add `weekHourCounts` (fill `[day][hour]` in the existing loop) and return `personality: null`, `doubleTextChampion: null`, `replyCounts: null`. Make no other change.
  3. `lib/sample.ts`: add a `weekHourCounts` whose column sums equal the existing `hourlyCounts` (busiest cells Fri and Sat 10–11 PM). Set `personality: 'night-owls'`, `doubleTextChampion: { sender: 'Rohan', run: 23 }` and `replyCounts: { Aarav: 2100, Meera: 1650, Rohan: 1400, Isha: 1200, Kabir: 700 }`. Also set `busiestHour` to the real peak of `hourlyCounts`: today the sample says 23 while the tallest bar sits elsewhere (PLAN.md flagged this).
  4. `app/cards-check/page.tsx` and `lib/anonymize.test.ts`: add the new fields (`null`, and a zero-filled 7×24 grid) to every `ChatStatsView` literal.
  5. `workers/parse.worker.ts` and `lib/useWrapped.ts`: compile patch only. The hook keeps a `requestId` counter and sends it. The worker echoes the last `requestId` it saw and sends `code: 'unknown'` on errors. P5 rewrites both files in Wave 1.
  6. `lib/readFile.ts`: the working version described in 2.6. Move the zip code out of `parse.ts` unchanged in behaviour. `parse.ts` keeps its own JSZip path in Wave 0, so no other W0 file changes.
- **Done when:** `npx vitest run lib/format.test.ts lib/stats.test.ts lib/anonymize.test.ts` passes. The lead then runs Gate 0.

### P1 — Parser (Sonnet)
- **Goal:** any real WhatsApp export becomes clean messages, using bounded memory.
- **Owns:** `lib/parse.ts`, `lib/parse.test.ts`, `lib/parse.memory.test.ts` (new), `fixtures/parse/*`. Keep the 4 existing fixtures, because e2e test 2 reads `android-dmy-24h.txt`. New fixtures: `android-hindi-12h.txt`, `iso-24h.txt`, `placeholders.txt`, `tricky-lines.txt`.
- **Findings:** 6, 7 (strip), 8 (tagging), 9, 10 (parse side), 28 (title before the cap).
- **Relies on:** 2.1, 2.3 and 2.6. `readChatFile` already exists from W0 (a working version), so imports resolve throughout Wave 1. P2's rewrite keeps the same signature.
- **Steps:**
  1. **Memory (#10).** Write the heap test first and confirm it fails on today's code. `lib/parse.memory.test.ts` builds 100,001 lines in memory (the `make-big-chat.mjs` format, inlined) and calls `parseChatText`. Run it with `NODE_OPTIONS=--max-old-space-size=192`. If today's code passes at 192, lower the limit until it fails, then write that limit into the test's header comment.
     Then rewrite the parser:
     - Walk the text with `indexOf('\n')`. Build no `lines` array and no whole-text `replace` copies. Handle `\r\n` and `\r`.
     - Pass 1 (sniff, stores counts only): date order votes, ISO dates, and sender-prefix counts for step 5.
     - Pass 2: build `ChatMessage`s straight into a ring of the newest 100,000 (no `RawEntry[]` for the whole file). Track `totalFound` and the group-title candidates over **all** lines.
     - Report progress by character offset, at most every 2% of the file: `{ pct, count }`.
  2. **Cleaning (#7).** Strip only `‎ ‏ ‪-‮ ⁦-⁩ ​ ﻿`. Keep `‌` (ZWNJ) and `‍` (ZWJ). Swap ` ` and ` ` for spaces, and only in the timestamp part. Check for the leading `‎` (iOS system marker) **before** stripping it.
  3. **Header (#6).**
     - In the first ~40 characters only, map native digits to ASCII: Devanagari U+0966, Bengali U+09E6, Gurmukhi U+0A66, Gujarati U+0AE6, Odia U+0B66, Tamil U+0BE6, Telugu U+0C66, Kannada U+0CE6, Malayalam U+0D66, Arabic-Indic U+0660, and Extended Arabic-Indic U+06F0. Each block's digits run 0–9 from that zero.
     - Accept `d/m/y`, `m/d/y`, `yyyy-mm-dd` and `yyyy/mm/dd`, with `/ . -` separators, 2- or 4-digit years, optional seconds, and optional comma.
     - Meridiem: `am/pm/a.m./p.m.` in any case, plus Hindi `पूर्वाह्न` (AM) and `अपराह्न` (PM).
  4. **Validation (#6).** Month 1–12. Day 1 to the real length of that month (leap years included). Hour 0–23, or 1–12 when there is a meridiem. Minute and second 0–59. A line that fails is **not** a header; it is a continuation line.
  5. **Date order (#6).** Per line: if the first number is over 12, it is day-first. If the second is over 12, it is month-first. Otherwise use the file default: day-first unless pass 1 saw "second > 12" and never "first > 12". This is the existing rule, now with a per-line override.
  6. **Sender split (#9).**
     - (a) If the text after the timestamp matches an **anchored** system phrase, it is a system line. Anchored phrases: encryption notices starting `Messages and calls are end-to-end encrypted` or `Messages to this (group|chat) are now secured`, and the existing join/leave/add/remove/subject/icon patterns. Also add: `security code`, `changed their phone number`, `disappearing messages`, `pinned a message`, `blocked/unblocked this contact`, `This chat is with a business account`, and `created group`.
     - (b) Otherwise, if the text has `": "`, the part before it is the sender. When there are several `": "`, pick the **longest** prefix (up to 3 candidates) whose pass-1 count is ≥ 2 and at least 0.8 × the count of the shortest prefix. So `Dr: Ravi: hi` gives sender `Dr: Ravi` when every line from that person starts that way, and `Asha: note: milk` still gives `Asha`.
     - (c) iOS: if the message text began with `‎` and matches a system phrase, it is a system line. The "sender" is then the group name, so record it as a title candidate.
     - A normal user message that merely *contains* "end-to-end encrypted" stays a normal message.
  7. **Continuation lines (#9, conservative).** A dated line with no sender that matches no system phrase becomes part of the previous message **only** when its time is earlier than the previous message's time (a pasted old timestamp). Otherwise it stays a system line. Do not go further than this; unknown or foreign-language system lines must not be glued into messages.
  8. **Placeholders (#8).** No `ChatMessage` change:
     - These set `isMediaOmitted = true`: any message that is exactly `<…>` (1–60 characters inside the brackets, any language, so Hindi media lines are covered without guessing the wording); the existing `… omitted` forms; `null`; text starting `Waiting for this message`; text starting `POLL:` (OPTION lines stay inside it as continuations); `location: https://maps.google.com/…` or `live location shared`; and anything ending `(file attached)`, including `.vcf`.
     - `Missed voice call`, `Missed video call` and `Missed group (voice|video) call` set `isSystemMessage = true`.
     - Remove a trailing `<This message was edited>` from the text, with or without a leading `‎`.
     - Deleted messages: keep the English forms and add the Hindi `यह मैसेज हटा दिया गया` and `आपने यह मैसेज हटा दिया`. These two are unverified; section 6 has the check.
  9. **Title (#28, #1).**
     - `parseChatText` works out the title over all lines. File-name pattern first, as today, then the newest rename line, then the iOS system-line sender, then the default `Your Group Chat`.
     - Do not mask anything here; masking belongs to P4.
     - `findGroupTitle` keeps its signature and behaviour.
  10. `parseChat(ArrayBuffer)` calls `readChatFile(new File([input], 'chat.zip'))`, then `parseChatText`. Remove the JSZip import from `parse.ts`.
  11. If no dated line is found, throw `new ChatFileError('not-chat')`.
- **Tests to add:**
  - Every file in `fixtures/parse/` parses with zero dropped lines: the message count equals the number of lines that are valid headers.
  - Hindi meridiem and Devanagari digits, ISO dates, a 31/02 line read as a continuation, and per-line date order.
  - ZWJ emoji kept whole (`👩‍💻`).
  - Each placeholder type, the edited suffix stripped, missed calls as system.
  - `Dr: Ravi:`, the pasted-timestamp continuation, and the "end-to-end encrypted" user message.
  - A rename line before the newest 100,000 is still used for the title.
  - Progress `count` > 0 before 100%.
  - Every existing test still passes. The hidden-character test still expects `Hel​lo` to become `Hello`.
- **Done when:** `npx vitest run lib/parse.test.ts` passes. `NODE_OPTIONS=--max-old-space-size=<limit> npx vitest run lib/parse.memory.test.ts` passes, after failing on the old code. (In PowerShell: `$env:NODE_OPTIONS='--max-old-space-size=<limit>'; npx vitest run lib/parse.memory.test.ts`.)

### P2 — File reader (Sonnet)
- **Goal:** read `.txt` or `.zip` with a hard memory bound and plain-English failures.
- **Owns:** `lib/readFile.ts` (new), `lib/readFile.test.ts` (new).
- **Findings:** 10 (zip with large media, zip bomb, UTF-16, a non-zip named `.zip`), 11 (no library error text).
- **Steps:**
  1. Read the first 4 bytes. If they are `PK\x03\x04`, take the zip path. If not, and the name ends `.zip`, throw `zip-damaged`. Otherwise take the text path.
  2. **Text path:**
     - `size === 0` gives `empty`; `size > MAX_TEXT_BYTES` gives `too-big`.
     - Decode by BOM: UTF-8, UTF-16LE (`FF FE`) or UTF-16BE (`FE FF`). With no BOM but NUL bytes in more than 20% of the odd (or even) positions of the first 4 KB, treat it as UTF-16LE (or BE).
     - Otherwise use `new TextDecoder('utf-8')` (not fatal).
  3. **Zip path: read only the chat entry, never the whole zip.**
     - Read the last `min(size, 65,557)` bytes to find the End of Central Directory record. ZIP64 markers (`0xFFFF`/`0xFFFFFFFF`) give `too-big`.
     - Read the central directory with `File.slice` (more than 4 MB gives `zip-damaged`).
     - Pick an entry that is not a folder, ends `.txt` (any case) and is not under `__MACOSX/`. Prefer `_chat.txt`, then names starting `WhatsApp Chat`, then the first one. No match gives `zip-no-txt`.
     - The encrypted flag (bit 0) gives `zip-damaged`. A declared uncompressed size above `MAX_TEXT_BYTES` gives `too-big`.
     - Read the 30-byte local header to find where the data starts. Method 0 means slice the bytes as they are. Method 8 means `blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))`, through a counting `TransformStream` that aborts with `too-big` once it passes `MAX_TEXT_BYTES` (this guards zips that lie about their size). Any other method gives `zip-damaged`. Then decode as in step 2.
  4. **Fallback** when `DecompressionStream` is missing (iOS older than 16.4): `JSZip.loadAsync(await file.arrayBuffer())`, only if `file.size ≤ 150 MB` (otherwise `too-big`), then the same entry choice.
  5. Wrap everything. Any error that is not a `ChatFileError` becomes `zip-damaged` on the zip path, or `read-failed` otherwise. No other text escapes.
- **Tests (Node 20+ has `File`, `Blob` and `DecompressionStream`):**
  - First check `node -e "new DecompressionStream('deflate-raw')"`; if it fails, report back.
  - Zips built with JSZip: STORE and DEFLATE; `_chat.txt` alongside a 20 MB random "photo" entry, proving with a counting `Blob` wrapper that fewer than 1 MB of the file was read; an 80 MB zeros `.txt` ("bomb") gives `too-big` without building the string; no `.txt`; encrypted flag set by hand.
  - Non-zip bytes named `.zip`; UTF-16LE and UTF-16BE with BOM; UTF-16LE without BOM; empty file; `.txt` over the cap (fake `File` with a large `size`).
- **Done when:** `npx vitest run lib/readFile.test.ts` passes.

### P3 — Stats (Sonnet)
- **Goal:** no fake winners, correct emoji, new fields.
- **Owns:** `lib/stats.ts`, `lib/stats.test.ts`, `lib/stats.fixture.test.ts` (new), `lib/stopwords.ts`, `fixtures/stats/*`.
- **Findings:** 5 (stats side), 7 (emoji counting), 8 (skip placeholders), 17 (`weekHourCounts` kept correct), 26, 28 (latest-year: keep and document; one pass).
- **Steps:**
  1. **`conversationStarters`:** count only `prev && gap >= 6 h`.
  2. **`medianReplyTimeSeconds`:** only senders with ≥ 3 qualifying gaps (2 min–12 h).
  3. **`longestSilence`:** null when the largest gap is under 1 hour.
  4. **`longestMessage`:** skip `isMediaOmitted`. `length` = grapheme count; the text itself is unchanged.
  5. **Emoji:** a grapheme counts when it matches `/\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|⃣/u` **and** `/\p{Emoji_Presentation}|️|\p{Regional_Indicator}|⃣/u`. This counts flags 🇮🇳 and keycaps 1️⃣, keeps ZWJ sequences whole, and ignores plain-text © ® ™.
  6. **`topWords`:** top 10. Add `omitted`, `media`, `deleted`, `edited`, `null` and `message` to the English stopwords as a safety net.
  7. **New fields (2.1):**
     - `personality`: null if `totalMessages < 200`. Otherwise use the first rule that fits:
       - share of messages in hours 22–03 ≥ 0.30 → `night-owls`
       - hours 05–09 ≥ 0.30 → `early-birds`
       - total media ÷ total ≥ 0.20 → `media-lovers`
       - total conversation starters ÷ active days ≥ 0.6 → `revivers`
       - anything else → `all-rounders`
     - `doubleTextChampion`: the longest run by one sender with no other sender in between and every gap ≤ 6 h. Null with fewer than 2 senders or a run under 3. Ties go to the earlier run.
     - `replyCounts`: as defined in 2.1. Null with fewer than 2 senders.
  8. **Latest-year:** keep the rule and add a comment. "365 calendar days ending on the last message's day, local time. Matches `rangeLabel`." Add a test across 29 Feb 2024.
  9. **Fixtures:** wire `fixtures/stats/chat-50.txt` and `chat-50.expected.json` into the new `lib/stats.fixture.test.ts`, using `parseChat` to read the text. Keep it out of `stats.test.ts`, because it depends on P1's parser; it runs at Gate 1, not in P3's done-when. Update the JSON to the new rules. Update the inline expectations in `stats.test.ts`: starters (Asha drops by 1), `{ Asha: 0 }` becomes `{}` for the one-person chat, and any median for a sender with fewer than 3 replies disappears. Hand-check every changed number and write the arithmetic in a short comment.
- **Tests:**
  - Sparse chat: 2 messages, 1 minute apart, 2 senders. No starters, empty medians, null silence, null P2 fields.
  - A media line never wins longest message.
  - Flags, keycaps, the ZWJ family, and © not counted.
  - Double-text run across a 7 h gap is split.
  - The personality threshold at 199 vs 200 messages.
  - `weekHourCounts` column sums equal `hourlyCounts`.
- **Done when:** `npx vitest run lib/stats.test.ts` passes. The lead runs `lib/stats.fixture.test.ts` at Gate 1.

### P4 — Hide names (Sonnet)
- **Goal:** "Full mask" leaks nothing. URLs are not mangled.
- **Owns:** `lib/anonymize.ts`, `lib/anonymize.test.ts`.
- **Findings:** 1, 12, 28 (quadratic suffix), 26 (rename new fields).
- **Steps:**
  1. **Phone-like sender:** first drop leading `~`, spaces, ` `, ` ` and bidi marks. Then test `/^\+?[\p{Nd}\s().\-]+$/u` with at least 7 digits (`\p{Nd}`, any script). A match always maps to `Member N`, in every mode (D-6).
  2. **Phone-like text:** `/(?<![\p{L}\p{Nd}])\+?\p{Nd}[\p{Nd}\s().\-  ]{5,}\p{Nd}(?!\p{Nd})/gu` with ≥ 7 digits. Skip date shapes (`d{1,2}[./-]d{1,2}[./-]d{2,4}`) and times. Replace with `[number]`.
  3. **URLs (#12):** match `(?:https?:\/\/|www\.)\S+` and `tel:\S+` first in the same pass.
     - `off`, `first` and `initials`: keep URLs exactly as written, except `wa.me/…`, `api.whatsapp.com/…` and `tel:` links, which become `[link]` (they carry phone numbers).
     - `mask`: every URL becomes `[link]`.
  4. **Names inside text** (`first`, `initials`, `mask`; not `off`):
     - Tokens are each sender's full name plus each word of it with ≥ 3 letters that is not an English or Hinglish stopword (import `lib/stopwords.ts`; read-only).
     - Match case-insensitively with Unicode word edges, longest first.
     - A full name becomes that sender's alias. A part becomes that sender's alias. A part shared by 2+ senders becomes `[name]`.
  5. **`topWords`** in those three modes: drop any word equal to a lower-cased name token, then keep up to 10.
  6. **`groupTitle`:**
     - `off`: mask phones only.
     - `first` / `initials`: run the step 2–4 scrub.
     - `mask`: always `memberCount > 2 ? 'Our group chat' : 'Our chat'`.
     - In any mode, a title left with no letters becomes `Our chat`.
  7. **Rename** `doubleTextChampion.sender` and `replyCounts` keys, and include them when building the name map.
  8. **Suffix numbering:** a per-root counter `Map<string, number>` (linear, replacing the loop at line 43).
- **Tests:**
  - Leak test: stats with senders `Ravi Kumar`, `~ +91 98765 22222`, `Priya` and `प्रिया`; title `+91 98765 43210`; `longestMessage.text` containing `ravi`, `RAVI`, `Kumar`, `98765.43210`, `९८७६५४३२१०`, `https://example.com/p/12345678` and `wa.me/919876543210`; topWords containing `ravi`; plus filled P2 fields.
    - With `mask`, `JSON.stringify(out)` matches none of `/ravi|kumar|priya|प्रिया/i`, no run of ≥ 7 digits in any script, and no `wa.me`.
    - With `off`, the example.com URL is unchanged and the phone sender still becomes `Member 1`.
  - 2,000 senders all first-named `Ravi` finish in under 200 ms in `first` mode.
  - Existing tests are updated only where the rules above change expectations.
- **Done when:** `npx vitest run lib/anonymize.test.ts` passes.

### P5 — Worker, hook and page (Sonnet)
- **Goal:** no races, no stale unmasked cards, memory freed, real progress count.
- **Owns:** `lib/session.ts` (new), `lib/session.test.ts` (new), `workers/parse.worker.ts`, `lib/useWrapped.ts`, `app/page.tsx`.
- **Findings:** 2 (data side), 10 (drop references), 11, 24 (count), 28 (no recompute).
- **Relies on:** 2.1, 2.3, 2.6–2.8, and the `ResultsView` props in 2.10.
- **Steps:**
  1. `createSession` (2.7). The state is: `messages`, `groupTitle`, `range`, `mode`, a `statsByRange: Map<DateRange, ChatStatsView>` cache (without names hidden), `parseId` and `latestId`.
     - **`parse`:**
       - Set `parseId = latestId = requestId`, then clear all state.
       - `readFile`, then stop if `parseId` changed. Read progress maps to 0–10%.
       - `parseText`, with progress mapped to 10–95% plus the real `count`.
       - Keep the text in a local variable only, so nothing holds it after parsing.
       - Then `publish(latestId)`.
     - **`range` / `anonymize`:** update the state and set `latestId = requestId`. If a parse is running, do nothing (the parse publishes with the newest options). Otherwise `publish`.
     - **`publish`:** stats come from the cache or `computeStats` once per range, then `anonymize({ ...stats, groupTitle }, mode)` on every call. Name hiding never re-reads the messages.
     - **Errors:** a `ChatFileError` posts `ERROR_COPY[code]` with its code. Anything else posts `'unknown'`.
     - **`cancel`:** clears state.
  2. Worker file: real deps plus `self.postMessage`, `self.onmessage = e => session.handle(e.data)`, and `self.onmessageerror = () => session.fail('unknown')`.
  3. **Hook (2.8):**
     - The `requestId` counter is a ref. Ignore any `WorkerOut` whose `requestId` is not the latest.
     - `pending = true` on `setRange`/`setAnonymize` for a file, cleared by the matching `done` or by an error.
     - `version` goes up each time stats change.
     - `worker.onmessageerror` and `onerror` set `ERROR_COPY.unknown`.
     - `reset()` and `cancel()` terminate the worker and start a fresh one.
     - Sample mode stays synchronous, with `pending` always false.
  4. **`page.tsx`:** pass `pending` and `version` to `ResultsView`. Keep the error screen and the "Try again" button.
- **Tests (`lib/session.test.ts`, with fake deps and fake timers where needed):**
  - A second parse overtakes the first, and the first's result is dropped.
  - `anonymize` during a read sends no empty stats; the final `done` carries the newest mode and the newest `requestId`.
  - `anonymize` with no read running calls `computeStats` zero times (cache hit).
  - A JSZip-like `Error('Corrupted zip ?')` from `readFile` posts `ERROR_COPY['unknown']`, not the raw text.
  - A `ChatFileError('too-big')` posts its copy.
  - Progress `count` matches what the fake parser reports.
- **Done when:** `npx vitest run lib/session.test.ts` passes.

### P6 — Export (Sonnet)
- **Goal:** correct, opaque, fast PNGs. Share behaves well.
- **Owns:** `lib/export.ts`.
- **Findings:** 3 (fonts in PNGs), 13 (export side), 15, 22, 27 (`shareAll`).
- **Steps:**
  1. Implement 2.9. Remove the unused `cardToPng`. Keep the one-at-a-time queue.
  2. Before any render, `await document.fonts.ready`. Build the font CSS once with `getFontEmbedCSS(el)` and pass it as `fontEmbedCSS` on every call (faster; no repeated font fetches).
  3. **Render options:**
     - `pixelRatio` 2.7, width and height from `data-format` (as today).
     - `backgroundColor` = the element's computed `--c-card`.
     - `style: { borderRadius: '0px', borderWidth: '0px' }`, so the PNG is full-bleed and square with no transparent corners.
  4. **Cache:** a `Map` with at most 12 entries, keyed by `cacheKey`. `warmCard` adds a job in idle time (`requestIdleCallback`, falling back to `setTimeout` 300 ms) and skips keys already cached.
  5. **`shareOrDownload`:**
     - Use the cached blob if there is one; otherwise render.
     - If `navigator.canShare({ files })`, try `navigator.share`. On `AbortError`, return `'cancelled'` and do not download.
     - Any other share error, or no share support, downloads and returns `'downloaded'`.
  6. **`downloadAll` / `shareAll`:**
     - Take the list once. Before each render, check `el.isConnected` and that `el.dataset.format` equals the first card's format; if not, throw `Error('cards-changed')`.
     - `shareAll` tries `canShare` with all 6 files and falls back to the zip download. `AbortError` returns `'cancelled'`.
     - Zip entry names come from `CardJob.filename`.
- **Done when:** the code is complete and the Gate 1 E2E export specs pass. There is no unit test, because rendering needs a real browser.

### P7 — Results screen (Sonnet)
- **Goal:** thumb-friendly mobile layout, safe exporting, clear feedback.
- **Owns:** `components/results/CardBlock.tsx`, `ResultsView.tsx`, `Controls.tsx` (new), `CardZoom.tsx` (new).
- **Findings:** 2 (UI), 13 (UI lock), 20, 21 (results), 22 (UI feedback and pre-render), 27 (Share all button, tap to zoom).
- **Steps:**
  1. **`Controls.tsx`:**
     - The four controls (three segmented groups and the "Hide names" `<select>`), with every target at least 44 px tall (`min-h-11`).
     - A `disabled` prop covers all of them.
     - Keep the accessible names in 2.11.
  2. **Desktop (≥ 640 px):** a sticky bar with Start over, Controls, "Share all 6 cards" and "Download all 6 cards".
  3. **Mobile (< 640 px):**
     - A sticky top bar at most 56 px tall, holding "← Start over" and "Customize". "Customize" opens a bottom-sheet dialog "Customize cards" that holds `Controls`; it is only rendered while open.
     - A fixed bottom bar `[data-action-bar]` holding "Share all 6 cards" and "Download all 6 cards", 48 px buttons, with `padding-bottom: env(safe-area-inset-bottom)`.
     - Pad the page bottom so the last card actions are not hidden.
  4. **Lock and pending:**
     - `exporting` state lives in `ResultsView`. While `exporting || pending`, disable all controls and all export buttons.
     - Set `aria-busy` and `data-pending` on `[data-cards-grid]`, and dim the cards (`opacity-40`) with the label "Updating cards…".
     - `downloadAll`/`shareAll` get a `CardJob[]` built once, at the start, from the 6 `#card-n` elements. Zip name: `chat-wrapped-${format}.zip`.
  5. **CardBlock:**
     - Cache key = `` `${n}-${format}-${theme}-${version}` ``.
     - Warm the card with `warmCard` when it has been in view for 800 ms (IntersectionObserver) and `!pending`.
     - Show the share result in `[data-share-status]`: "Shared" / "Saved". Show nothing on `'cancelled'`. On error, show "Could not make the image. Please try again."
     - Share and Download buttons are 44 px.
  6. **CardZoom:**
     - Wrap each scaled card in a button "Open {T} full screen".
     - It opens dialog "Card preview", which shows `<img>` of `renderCard(el, key)` (the same PNG that would be exported, so card ids are never duplicated). It has a 44 px "Close" button and closes on Escape.
     - Revoke the object URL on close.
  7. Keep the "All time uses the newest 1,00,000 messages" note (use `nf`).
- **Done when:** the code is complete and the Gate 1 mobile, export and pending E2E specs pass.

### P8 — Landing, guide, progress (Sonnet)
- **Owns:** `components/landing/LandingHero.tsx`, `ExportGuideModal.tsx`, `ProgressCard.tsx`, `isInAppBrowser.ts`, `isInAppBrowser.test.ts`, `index.ts`.
- **Findings:** 21 (landing), 23, 24, 25 (modal), 28 (ProgressCard jargon).
- **Steps:**
  1. **`isInAppBrowser.ts`:**
     - Detect `WhatsApp`, `FBAN`, `FBAV`, `FB_IAB`, `FBIOS`, `Instagram`, `Twitter`, `LinkedInApp`, `Snapchat`, `musical_ly`, `BytedanceWebview`, `TikTok`, `Telegram`, ` Line/`, and Android WebView `; wv)`.
     - Add `inAppBrowserName(ua): string | null` (for example "Instagram").
     - Add `openInBrowserUrl(href, ua): { label: 'Open in Chrome' | 'Open in Safari'; url: string } | null`. Android gives `intent://{host}{path}#Intent;scheme=https;package=com.android.chrome;end`. iOS gives `x-safari-https://{host}{path}`.
  2. **Banner:**
     - Copy: "You're inside {name}'s browser. Saving and sharing images may not work here."
     - Actions: "Copy link" (`navigator.clipboard.writeText`; on failure, show the URL in a read-only selectable field), the open link from step 1, and "Dismiss" (44 px).
  3. **Touch targets:** "How to export your WhatsApp chat", the CTAs, and the banner's "Copy link" and "Open in Chrome/Safari" use `inline-flex min-h-11 min-w-11 items-center`. Modal close is `size-11`, modal tabs `min-h-11`, Cancel `min-h-11 px-3`.
  4. **Modal:**
     - Replace the dashed screenshot slots with a lucide icon per step: iOS → `Info`, `Share`, `FileText`; Android → `MoreVertical`, `Share2`, `FileText`. Show them on mobile too.
     - Cap note: "WhatsApp exports stop at about 40,000 messages without media. We read up to the newest {nf(100000)}."
  5. **ProgressCard:**
     - The pill reads "On this device".
     - The headline is "Reading {nf(count)} messages…" when `count > 0`, otherwise "Opening your chat…".
     - Drop "Parsing" and "Web Worker". Use `nf` from `lib/format`.
- **Tests:** `isInAppBrowser.test.ts` covers one real UA per app above, plain Chrome, Safari and Firefox (false), and both `openInBrowserUrl` forms.
- **Done when:** `npx vitest run components/landing/isInAppBrowser.test.ts` passes.

### P9 — Offline (Sonnet)
- **Owns:** `public/sw.js`, `scripts/build-sw.mjs` (new), `package.json`, `components/RegisterServiceWorker.tsx`.
- **Finding:** 4.
- **Steps:**
  1. **`public/sw.js` template:**
     - Line `const VERSION = 'dev'; // @build:version` and line `const PRECACHE = ['/', '/manifest.webmanifest']; // @build:precache`.
     - Cache name `chat-wrapped-${VERSION}`.
     - Install: `addAll(PRECACHE)`, then `skipWaiting`. Activate: delete other caches, then `clients.claim`.
     - Fetch:
       - Navigations are network-first, with a 4 s timeout, falling back to the cached `/`.
       - `/_next/static/*` is cache-first.
       - Other same-origin GETs are cache-first and fill the cache.
       - Leave non-GET and cross-origin requests alone.
  2. **`scripts/build-sw.mjs`** (Node built-ins only):
     - Walk `out/`, skipping `sw.js`.
     - Map `index.html` to `/` and `x/index.html` or `x.html` to `/x`. Keep every other file as its path.
     - `VERSION` = the first 12 hex characters of a sha256 over the sorted paths and file contents.
     - Replace the two marked lines in `out/sw.js`. Exit 1 if either marker is missing.
     - Print the file count and the version.
  3. `package.json`: `"build": "next build && node scripts/build-sw.mjs"`. No other change.
  4. Register with `navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })`. Production only, as today.
- **Done when:** the lead's build prints a version and a count. `out/sw.js` has no `'dev'` and lists every `out/_next/static` file. The Gate 1 offline specs pass.

### P10 — Fonts and link previews (Sonnet)
- **Owns:** `app/layout.tsx`, `app/globals.css`.
- **Findings:** 3, 19, 25 (Apple icon link).
- **Read first:** `node_modules/next/dist/docs/app/api-reference/components/font.md`, `app/getting-started/metadata-and-og-images.md`, `app/api-reference/functions/generate-metadata.md` (`metadataBase`, `icons`, `openGraph`, `twitter`), and `generate-viewport.md`.
- **Steps:**
  1. **Fonts:**
     - Move `${inter.variable} ${grotesk.variable}` to `<html>`; `<body>` keeps `font-sans antialiased`.
     - In `globals.css`, switch the two font tokens to `@theme inline` (the pattern the Next docs give) and keep the `body` rule working.
     - Add the `latin-ext` subset to both fonts.
  2. **Metadata:**
     - Title "Chat Wrapped: your WhatsApp group chat, wrapped". Keep the description. `applicationName` "Chat Wrapped".
     - `icons`: `/icons/icon.svg`, `/icons/icon-192.png`, and `apple: '/icons/apple-touch-icon.png'`.
     - `openGraph`: `{ title, description, siteName: 'Chat Wrapped', locale: 'en_IN', type: 'website' }`.
     - **Only when `SITE_URL` is set** (from `lib/site.ts`):
       - add `metadataBase: new URL(SITE_URL)`, `openGraph.url: '/'` and `openGraph.images: [{ url: '/og.png', width: 1200, height: 630, alt }]`;
       - set `twitter: { card: 'summary_large_image', images: ['/og.png'] }`.
     - Otherwise set `twitter: { card: 'summary' }` and output no image tag, so no localhost URL leaks.
     - `viewport` export with `themeColor: THEMES.dark.bg` (import from `lib/theme`; no hex here).
  3. Keep the CSP meta exactly as it is.
- **Done when:**
  - The lead's build gives an `out/index.html` whose `<html>` carries both font-variable classes, and which has `og:title` and no `og:image`.
  - A build with `NEXT_PUBLIC_SITE_URL=https://example.in` has `og:image` = `https://example.in/og.png`.
  - The Gate 1 fonts spec passes.

### P11 — Icons and preview image (Haiku)
- **Owns:** `scripts/make-images.mjs` (new), `public/icons/*`, `public/og.png` (new), `public/manifest.webmanifest`.
- **Findings:** 25 (PNG icons), 19 (preview image).
- **Steps:**
  1. **`scripts/make-images.mjs`:**
     - Uses only Node built-ins plus `import { chromium } from '@playwright/test'` (already installed). Run it once with `node scripts/make-images.mjs`.
     - Render `public/icons/icon.svg` inside a page with `background:#0B141A` (comment: mirrors `lib/theme.ts` `dark.bg`) to make:
       - `icon-192.png` (192)
       - `icon-512.png` (512)
       - `icon-maskable-512.png` (512, logo at 80% inside the safe zone)
       - `apple-touch-icon.png` (180, opaque)
     - Render `public/og.png` (1200×630) from inline HTML:
       - dark background, logo top-left;
       - headline "Your group chat, Wrapped." (bold, about 84 px, "Wrapped." in `#25D366`);
       - subline "Six shareable cards. Made on your phone. Nothing uploaded.";
       - a row of three tilted mini-card shapes in green, purple and yellow;
       - no web address.
     - Use system fonts, because `next/font` is not available here.
     - The script reads each PNG's IHDR and prints its size.
  2. **Manifest:** add `id: "/"`, `scope: "/"`, `description`, `lang: "en-IN"`, `orientation: "portrait"`. Icons: 192 and 512 PNG (`any`), 512 maskable (`maskable`), plus the existing SVG (`any`).
- **Done when:** the script's printed sizes are 192, 512, 512, 180 and 1200×630, and the manifest is valid JSON.

### P12 — Card kit (Sonnet)
- **Owns:** `components/cards/CardShell.tsx`, `components/cards/index.ts`, `app/cards-check/page.tsx`.
- **Findings:** 18, plus support for 14, 16 and 17 (test scenarios, the clip hook).
- **Steps:**
  1. **Footer → editorial stamp `[data-card-stamp]`:**
     - One row, at most 16 px tall, with a 1 px `--c-line` rule above it inside the same height budget.
     - Left: "CHAT WRAPPED ’26" in 10 px bold caps, tracking 0.14em, `--c-mut`.
     - Right: `SITE_HOST` in the display font, 12 px, `--c-a1-ink`.
     - When `SITE_HOST` is empty, the right side reads "100% on-device" in `--c-faint`.
  2. Add `data-card-body` to the content wrapper. Change nothing else in the layout, so body heights stay the same.
  3. **`cards-check`:**
     - Read `scenario`, `format` and `theme` from `window.location.search` (client-only, through `useSyncExternalStore`, so the static export works).
     - Scenarios:
       - `stress`: 30-character name, RTL name, emoji name, masked phone, 5-digit counts, 12 senders, every P2 field filled
       - `tiny`: 14 messages, 2 senders, no medians, null silence, all P2 null
       - `empty`
       - `one`: one person
       - `biggroup`: 40 senders, fewer than 200 messages, so `personality` is null
     - Every scenario has a consistent `weekHourCounts`.
- **Done when:** the code is complete. The Gate 1 card specs open every scenario.

### C1–C6 — One agent per card (Sonnet ×6, parallel)

**Shared brief for all six:**
- You own exactly one card file. Do not edit `CardShell`, `lib/format.ts` or `lib/types.ts`; put helpers inside your own file.
- Keep the export name, `CardProps`, the `CardShell` `id`/`eyebrow`/`accent`, and empty states (friendly one-liners through `Empty`).
- **Static only:** no animation or transition, no `backdrop-filter`, `filter`, `mix-blend-mode`, `background-clip:text`, `color-mix()`, external images or `position:fixed`. Inline SVG and `transform: rotate()` are fine.
- Colours only from `var(--c-*)`. For intensity, use `opacity` on a token colour.
- Names: `dir="auto"`, plus `truncate` or `line-clamp-2 break-words`. Must not clip at 30+ characters, RTL text, emoji names, or 5-digit counts, in both Post (body ≈ 330 px tall) and Story.
- Use `crown()`, `isNightHour()`, `nf()` and `truncate()` from `lib/format`. `nameOf` stays identity (names are hidden in the data).
- **Done when:** the Gate 1 card specs (clip, hero marker, sparse rules) pass for your card in all scenarios and both formats.

| Agent | File | Findings | Hero and rules |
|---|---|---|---|
| C1 | `OverviewCard.tsx` | 17, 28, 26 | `[data-kinetic]`: oversized total through `fitSize`, stacked "messages / sent" in the display font at two sizes, and a slight `rotate(-2deg)` accent strip with the group title. Pills for active days, members and the `personality` badge when not null (labels: Night owls 🦉, Early birds 🐦, Meme machine 📸, Comeback kings 🔁, All-rounders ✨). Headline: < 300 messages → "Short and sweet."; < 2,000 → "We kept it going."; otherwise "We talked... a lot." |
| C2 | `ChatterboxCard.tsx` | 16, 26 | Keep the ranked bars. With more than 5 senders, add `[data-others-row]` "Others · {n} people" with count and %. Add a "Double-text champ: {name} · {run} in a row" pill when not null. In Post, drop the pill before letting anything clip. |
| C3 | `NightOwlCard.tsx` | 17, 28 | `[data-heat-cell]` 7 × 24 grid (S M T W T F S rows, axis 12AM/6AM/12PM/6PM/11PM). Cell colour is `--c-a2` for `isNightHour(h)` and `--c-a3` otherwise. Opacity is `0.12 + 0.88·v/max`, or `--c-bar-quiet` when 0. The peak cell gets a 2 px `--c-ink` outline. Peak-hour line, then busiest-day and streak pills. Taller cells in Story. |
| C4 | `VibeCheckCard.tsx` | 17, 5, 7 | `[data-podium]`: the top 3 emojis on podium blocks (2nd, 1st taller, 3rd) with counts, and #4–5 small beside them. Funniest member only if `crown(laughScores, { min: 3 })`, otherwise `Empty`. Top 3 words from `topWords`. |
| C5 | `AlwaysOnCallCard.tsx` | 17, 14, 5, 26 | `[data-vs]`: two side-by-side columns (reviver in a1/panel1, fast responder in a2/panel2) with a round "VS" badge on the divider. Reviver = `crown(conversationStarters)`. Fast responder = `crown(medianReplyTimeSeconds, { lowest: true })`, only when `memberCount ≥ 2`. Under each: "starts {s} · replies {r}" from `replyCounts` when not null. Names `line-clamp-2`. Each side has its own empty state. Must fit 330 px in Post. |
| C6 | `HallOfFameCard.tsx` | 17, 5 | `[data-bubble]`: a chat bubble (panel1 fill, 18 px radius, small tail made from a rotated square, not a pseudo-element). Sender label inside, then the text through `truncate(text, 140)`, then the meta "{n} chars". Longest-silence panel under it, only when `longestSilence` is not null. |

### E2E — Browser tests (Antigravity Gemini 4 Hydrogen)
- **Owns:** `e2e/*` (existing and new, including `e2e/fixtures/*` and `e2e/helpers.ts`), `playwright.config.ts`, `scripts/make-big-chat.mjs`.
- **Rule:** writes specs only. Never runs Playwright, builds or `next dev`. The lead runs everything at Gate 1 and sends failures back. Write against the selectors in 2.11 only.
- **Steps (each one is a test):**
  1. **Existing test 5:** after `selectOption('mask')`, wait for `[data-cards-grid]` to have `aria-busy="false"` before reading the cards.
  2. **Existing test 6:** replace with the strict offline test.
     - Fresh context, visit `/` once, wait for `navigator.serviceWorker.ready` and for a controller.
     - Check that `caches` holds every same-origin script, style and font URL from `performance.getEntriesByType('resource')`.
     - `setOffline(true)`, reload, click "Try with sample group chat", and expect 6 cards.
     - Also: fetch `/sw.js` and check that it does not contain `'dev'` and does contain `/_next/static/`.
  3. **Mask leak (`e2e/sprint-privacy.spec.ts`):**
     - Upload a file named `WhatsApp Chat with +91 98765 43210.txt` with the leak content from the P4 test, as real export lines.
     - Select mask and wait until it is not busy. The `h1` and every card's `innerText` must not match `/ravi|kumar|priya/i`, must have no run of 7+ digits in any script (`\p{Nd}`), and must not contain `wa.me`.
     - Switch to off: `example.com/p/12345678` appears intact if it is in the longest message.
  4. **Pending:** right after changing Hide names, poll 10 times. Whenever a card still shows the old name, the export buttons must be disabled.
  5. **Export (`sprint-export.spec.ts`):**
     - Download all: while it runs, the Format buttons are disabled. Unzip with `jszip` in Node and check 6 PNGs named `wrapped-{1..6}-post.png`, all 1080×1350.
     - The corner pixel (0,0) of a card PNG is opaque: decode in an `about:blank` page with `createImageBitmap` and a canvas.
     - Story download is 1080×1920.
  6. **Share:** stub `navigator.canShare`/`share` with `addInitScript`.
     - `AbortError` gives no download event and no "Saved".
     - Success gives `[data-share-status]` "Shared".
     - Share all calls `share` once with 6 files.
  7. **Fonts:** after the sample loads, `document.fonts` holds a loaded face whose family matches `/inter/i` and one matching `/space.?grotesk/i`. The computed font of `#card-1 h2` is not a system default.
  8. **Cards (`sprint-cards.spec.ts`):**
     - Pages: `/cards-check` for every scenario × both formats × dark, plus `stress` × neon and pastel.
     - **Clip:** every child of each `[data-card-body]` ends inside it (with 0.5 px tolerance, bottom and right).
     - **Hero markers:** 168 `[data-heat-cell]`; `[data-podium]`, `[data-vs]`, `[data-bubble]` and `[data-kinetic]` present; `[data-others-row]` for `biggroup`; `[data-card-stamp]` on all 6.
     - **`tiny`:** no "0s", no "Laugh score 0", no "0 hrs", no "Media omitted".
  9. **Mobile (`sprint-mobile.spec.ts`):**
     - Viewports 360×740 and 430×932. On results, the sticky top bar is at most 64 px tall, and `[data-action-bar]` is visible with its top at or below 75% of the viewport height.
     - Every visible `button`, `a`, `select` and `[role=tab]` outside `[data-card]` is at least 44×44, on landing (with an Instagram UA so the banner shows), the guide modal, results, and the progress card.
  10. **In-app banner:**
      - Instagram Android UA: banner, "Copy link", and "Open in Chrome" with an `href` starting `intent://`.
      - FBAN iPhone UA: "Open in Safari".
      - Desktop Chrome: no banner.
  11. **Progress:** with `make-big-chat.mjs` at 300,000 lines, at least once before the cards appear the text matches `/Reading [\d,]+ messages/` with a number above 0, and "Web Worker" never appears.
  12. **Bad files:** a non-zip named `.zip`, a zip with no `.txt`, and a UTF-16LE export, built in the test with `jszip` and `Buffer`. The first two show `ERROR_COPY` text (no "zip ?" or "Corrupted"). The UTF-16 one gives 6 cards.
  13. **Link preview:** if `process.env.NEXT_PUBLIC_SITE_URL` is set, there is an `og:image` tag. Otherwise there is `og:title` and no `og:image`.
- **Done when:** the specs are written and pass at Gate 1 (after any app fixes).

### QA — Wave 2 visual pass (Antigravity Gemini 4 Hydrogen)
- **Owns:** `docs/QA-SPRINT.md` (new) only. Never `docs/QA.md`.
- **Steps:**
  - The lead builds and runs `node e2e/serve.mjs`, then gives the URL. Do not build and do not run `next dev`.
  - In a browser, at 360, 390, 430 and 1440 px wide:
    - walk landing → guide → sample → results;
    - export all 6 cards in 3 themes × 2 formats, and open each PNG;
    - upload the 4 new parse fixtures;
    - test offline after one visit.
  - Write a pass/fail table with screenshots described in words. Label each bug "fix before launch" or "after launch", and name the owning package (section 3).
- **Done when:** `docs/QA-SPRINT.md` exists and every row has an owner.

---

## 5. Waves and gates

| Step | Runs in parallel | Time |
|---|---|---|
| **Wave 0** | W0 only | about 45 min |
| **Before Wave 0** (lead) | Save byte copies of `AGENTS.md` and `docs/QA.md` outside the repo, for the Gate 1 comparison | 1 min |
| **Gate 0** (lead) | `npx tsc --noEmit` clean; `npx vitest run` all green; `npm run build` passes | 10 min |
| **Wave 1** | P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11 (Haiku), P12, C1–C6, E2E (Gemini): 19 agents | 2–3 h |
| **Gate 1** (lead) | see list below | 45 min |
| **Wave 2** | fix tickets go to the Wave 1 owners (same file rules) in parallel; QA (Gemini) starts on the first green build | 1–2 h |
| **Gate 2** (lead) | Gate 1 list again, all green; read `docs/QA-SPRINT.md`; every "fix before launch" closed; hand the phone checklist (section 6) to the user | 30 min |

**Gate 1 checklist (lead, in this order):**
1. `npx tsc --noEmit`, clean.
2. `npx vitest run`, all green. Then the memory test: `NODE_OPTIONS=--max-old-space-size=<P1 limit> npx vitest run lib/parse.memory.test.ts`.
3. `NEXT_PUBLIC_SITE_URL=https://example.in npm run build`. In PowerShell: `$env:NEXT_PUBLIC_SITE_URL='https://example.in'; npm run build; Remove-Item Env:NEXT_PUBLIC_SITE_URL`. Check that `out/index.html` has `og:image` and that the card stamp source contains `example.in`.
4. `npm run build` again with no env, which is the build under test. `out/sw.js` has a version and no `'dev'`.
5. `npx playwright test`: every old and new spec.
6. Static checks with Grep:
   - no `#[0-9A-Fa-f]{3,8}\b` in `components/**` or `app/**/*.tsx`;
   - no `TODO`;
   - the `package.json` dependencies blocks are unchanged (only `scripts.build` differs);
   - `AGENTS.md` and `docs/QA.md` are byte-identical to the start of the sprint (compare against a copy the lead saves before Wave 0).
7. Route each failure to the owner of the failing file. A spec bug goes to E2E.

---

## 6. Needs real phones (cannot be proved in desktop Chromium)

| Check | Repro steps | Pass when |
|---|---|---|
| Share sheet, cancel and gesture | Android Chrome and iPhone Safari: sample → tap Share on card 1 → cancel the sheet; then Share again → pick WhatsApp | Cancel shows nothing and saves no file. The second share opens the sheet first time, with no "Tap again". |
| Share all 6 | Same phones: tap "Share all 6 cards" | One sheet with 6 images (Android); iOS shares or falls back to the zip. |
| In-app browsers | Send the link in WhatsApp, Instagram DM and Facebook Messenger; open it there | Banner shows the app's name. "Copy link" works. "Open in Chrome" (Android) opens Chrome. "Open in Safari" opens Safari on iOS 17+; on older iOS the copy-link path works. |
| PNG fonts in Safari | iPhone Safari: sample → Download card 1 → open it in Photos | Headline is Space Grotesk on the first try, not a system font. |
| Install icons | Android Chrome "Add to home screen"; iOS Safari "Add to Home Screen" | Sharp icon, no white square; it opens full-screen. |
| Offline after one visit | Visit once on mobile data → airplane mode → reopen | Landing and sample work. |
| Update after a new deploy | Visit, deploy a new build, revisit online | New build shows on the first or second reload, never stuck. |
| Hindi export | A phone set to Hindi: export a group chat (Without media) and drop it in | Parses. Times are right (पूर्वाह्न/अपराह्न). Deleted and media lines are not counted as words. Record the exact deleted and media strings for P1. |
| iOS system lines | Export an iOS group chat with a member added and a rename | "added" lines are not counted as messages; the title comes from the rename. Confirms the LRM rule. |
| Big zip with media | An Android export **with** media (200 MB+) | Reads only the chat. No crash on a phone with 3–4 GB RAM. |
| Old iPhone (iOS 15/16.3) | Drop a `.zip` | Fallback path works, or shows the plain "too big" message. |
| Speed | A 100k-message export on a mid-range Android (e.g. Redmi/Realme with 4 GB) | Cards in ≤ 5 s, no frozen screen. |

---

## 7. Findings rejected, narrowed or risky

1. **#28 "latest-year is off by a day": rejected.** The window is 365 calendar days including the last message's day, which matches the label and is pinned by an existing test. P3 documents it and adds a leap-year test.
2. **#6 mixed dd/mm and mm/dd in one file: narrowed.** Real exports use one locale per file. Plan: a per-line override only when a value can't be a month (> 12), plus calendar validation. No further guessing.
3. **#12 vs D-6: narrowed.** URLs are kept intact when names are not hidden, **except** `wa.me` / `api.whatsapp.com` / `tel:` links, which are phone numbers and stay masked. Full mask replaces every URL with `[link]`.
4. **#9: narrowed on purpose.** Continuation only when a sender-less dated line goes back in time. The `Dr: Ravi:` rule uses file-wide counts. Gluing unknown system lines into messages would be worse than the bug.
5. **#22:** the locked share type is widened with `'cancelled'`; the deviation is recorded in 2.2.
6. **#25:** no WhatsApp screenshots. Icons only: screenshots age, and they use WhatsApp's own interface.
7. **#7 vs AGENTS.md:** AGENTS.md tells agents to strip `​-‍`, which breaks emoji. The plan follows the audit. AGENTS.md is not edited (uncommitted edits); update its Agent A line after the sprint.
8. **Risk, #17 (six card redesigns, five days before launch).** Worth doing, because the cards are the shareable product. The clip and hero specs are the safety net. **Cut line:** any card still failing at the end of Wave 2 goes back to its pre-sprint layout. That means overwriting the file from git HEAD, which needs the user's yes at that moment.
9. **Risk, P2 features (#26, #27).** All additive and null-safe. If Gate 1 is red on P0/P1 items, drop the P2 pills and buttons first. The data fields can stay; they cost nothing.
10. **Defaults taken (all reversible):**
    - numbers in Indian style (`1,00,000`) everywhere;
    - PNGs full-bleed square;
    - full-mask title "Our group chat";
    - reply-time and laugh crowns need at least 3 data points.

---

## 8. Coverage (all 28 findings)

| # | Packages | # | Packages |
|---|---|---|---|
| 1 | P4 (masking), P1 (title source), W0 (types); cards 1/4/6 only display data | 15 | P6 |
| 2 | P5 (`pending`), P7 (lock and dim), E2E | 16 | C2, P12 (scenario) |
| 3 | P10 (variables on `<html>`), P6 (`fonts.ready`, embed), E2E | 17 | W0 (`weekHourCounts`), C1–C6, P12, E2E |
| 4 | P9, E2E | 18 | W0 (`site.ts`), P12 |
| 5 | P3, W0 (`crown`, `silence`), C4, C5, C6, E2E | 19 | P10, P11 |
| 6 | P1 | 20 | P7, E2E |
| 7 | P1 (strip), P3 (emoji count) | 21 | P7, P8, E2E |
| 8 | P1 (tagging), P3 (skip), P3 stopwords | 22 | W0 (type), P6, P7, E2E |
| 9 | P1 | 23 | P8, E2E |
| 10 | P1 (two-pass, ring, heap test), P2 (bounded reader), P5 (drop references) | 24 | P5 (count), P8 (copy, `nf`), W0 (`nf`) |
| 11 | P5, P2, W0 (`errors.ts`), E2E | 25 | P8 (modal), P11 (PNG icons), P10 (Apple link) |
| 12 | P4 | 26 | W0 (types), P3, P4, C1, C2, C5 |
| 13 | P6, P7, E2E | 27 | P6 (`shareAll`), P7 (button, zoom), E2E |
| 14 | C5, P12 (clip hook), E2E | 28 | W0 (`truncate`), C3 (night), C1 (headline), P3 (latest-year, rejected), P1 (title), P4 (suffix), P5 (cache), P8 (jargon) |

---

## 9. Needs the user

1. **The site address** for `NEXT_PUBLIC_SITE_URL`. Until it is set, cards show "100% on-device" instead of the address, and pasted links show a title and description but no preview image. Everything else ships without it.

For information (no decision needed now): `AGENTS.md`'s Agent A line tells agents to strip `​-‍`, which breaks emoji (#7). Update that line after the sprint; it is not touched during it.
