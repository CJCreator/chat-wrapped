# Build Plan — WhatsApp Chat Wrapped v1 (revised)

Revision 2, 21 Dec 2026. Supersedes revision 1. Launch window opens 26 Dec.

**Bottom line:** six cards and the shared data types exist. Missing: file reading, numbers, worker, landing, results, offline mode, tests. Project has never been installed or built.

---

## 1. Decisions (defaults adopted, change any of these)

| # | Decision | Why |
|---|---|---|
| D-1 | **Brief's locked function signatures win** (section 3). Extra helpers may be added; nothing renamed. | The user's original brief locked them. Rev 1 broke them. |
| D-2 | `lib/types.ts` stays the source of truth for names the cards already use. `types/chat.ts` is added as a thin file that re-exports those types and adds `WrapOptions` plus the function types. | Brief asks for `types/chat.ts`; cards import `lib/types.ts`. Both exist, no renames. |
| D-3 | Anonymize values stay **`off / first / initials / mask`** (what cards and `lib/types.ts` use). The brief's `none / first-name / full-mask` are mapped in `types/chat.ts` only. | Renaming would touch every card. |
| D-4 | Anonymizing happens **in the data** via `applyAnonymization(stats, mode)`, which also masks names inside the quoted message on card 6. `nameOf` becomes identity for cards. | Brief locks this function; the privacy gap on card 6 closes. |
| D-5 | Worker receives the **File**, not text. Parse + stats + title happen inside the worker. | Raw chat never sits in page memory. |
| D-6 | Phone numbers always masked. | Privacy. |
| D-7 | Visit and wrap counter: **built after launch, totals only** (27 Dec). One Vercel function, `api/count.mjs`; the page sends one word and no chat data. | Needed to measure the success target. Owner approved the change to "no analytics". |
| D-8 | Brand: keep name, footer line "Not affiliated with WhatsApp". | Trademark risk, low cost. |
| D-9 | **No git yet.** One shared folder, strict file ownership, no commits. Only the gate (section 5) runs build and type-check. | Committing and worktrees need your yes. |
| D-10 | Models: Sonnet for build, Haiku for fixtures/lists/data, **Antigravity `gemini-4-hydrogen` for tests and final QA**. Fable is dropped (you named three models). | Your routing. |

---

## 2. Review: gaps found (rev 1 + review of rev 1)

### Missing from the build
- No `package.json`, never installed. Setup must scaffold it (see package 0).
- Parser, stats, worker, landing, results, offline mode, fixtures, tests: all missing.
- `lib/theme.ts` does not exist, yet `CardShell.tsx` and `VibeCheckCard.tsx` hard-code `#1A1500` and `#0B141A`.
- Neon and Pastel colours exist but nothing switches them on.
- `/results` route: a refresh shows nothing on a static site. Use one page that swaps Landing → Results (state, not a route).
- Empty states: one-person chat, no emojis, no replies, no media. Cards go half-blank.
- Fonts: brief requires self-hosted `next/font/google`. Not in place yet. Needed for offline export.

### Figma mismatches
- Card 3: quiet-hour bars should be `#2A3A42` (code uses `#233138`).
- Card 5: purple label and big time should be `#D8B4FE` (code `#A855F7`); panel fills `#10281C`, `#241838`; gap 14 not 12.
- Card 6: "Longest message" label `#D8B4FE`.
- Landing desktop `1:2`, landing mobile `1:36`, export modal + progress `3:98`: **not verified** (Figma call limit). Built from `docs/DESIGN.md`; re-check later in QA.

### Privacy
- Unsaved contacts show as phone numbers. "First name" mode turns all into `+91`. → D-6.
- Card 6 quote contains real names. → D-4.
- `cacheBust: true` in `lib/export.ts` re-requests fonts (breaks offline, muddies network test). Remove.
- Security rule (CSP). Next static export uses inline scripts, so `script-src 'self'` alone blanks the app. Use: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self'`.
- "No network during parse" needs a test, not a promise.

### Parsing and numbers
- Whole file must be read; keep the **newest** 100,000 (not the first).
- **All-time is capped at the newest 100,000 messages.** Modal and card footer must say so, or "all time" looks wrong for big chats.
- Timezone: WhatsApp exports have no timezone. Use the device's local time; document it.
- Ambiguous dates: rule is "any day > 12 decides; default dd/mm".
- Zip with more than one `.txt`: use the first, per brief.
- Large files: parse in the worker only; progress every N messages.
- Cancel: worker must stop cleanly; page state resets.

### Display
- Card 1: `100,000` at 96px is clipped. Auto-shrink.
- Long group title overflows card 1; long names overflow cards 2 and 6.
- Phone width is 390px; cards are 400px. Scale on screen, export at full size.
- Story (1080×1920): content sits at top with empty gap. Add vertical spacing rule.
- Sample data: tallest bar 10 PM but label says 11 PM. Fix sample (Haiku).

### Export
- PNG export drops fonts on first try in Safari and in-app browsers. Needs a real-phone check (QA).
- Download-all zip: must not run two exports at once.

### Other
- Sample data and real-data paths must give identical card shapes (same type).
- Time: 5 days to launch. Keep the scope above; cut visit counter (D-7) and anything not listed.

---

## 3. Contracts (locked)

### From the brief (must match exactly)
```ts
// types/chat.ts (new, thin)
export type ParseChatInput = string | ArrayBuffer;
export type ParseChatFn = (input: ParseChatInput, onProgress?: (pct: number) => void) => Promise<ChatMessage[]>;
export type ComputeStatsFn = (messages: ChatMessage[], dateRange: WrapOptions['dateRange']) => ChatStats;
export type ApplyAnonymizationFn = (stats: ChatStats, mode: WrapOptions['anonymizeMode']) => ChatStats;
export type ShareOrDownloadCardFn = (element: HTMLElement, filename: string) => Promise<'shared' | 'downloaded'>;
export interface WrapOptions {
  dateRange: 'latest-year' | 'all-time';
  anonymizeMode: AnonymizeMode;   // = 'off' | 'first' | 'initials' | 'mask' (D-3)
  cardTheme: ThemeName;           // = 'dark' | 'neon' | 'pastel'
  cardFormat: CardFormat;         // = 'post' | 'story'
}
```
Re-exports `ChatMessage`, `ChatStats`, `ChatStatsView` from `lib/types.ts`.

### Helpers added (additive)
| Function | File |
|---|---|
| `findGroupTitle(fileName: string, messages: ChatMessage[]): string` | `lib/parse.ts` |
| `makeNameOf(mode, senders)` | `lib/format.ts` (exists) |

### Worker messages
`WorkerIn` added to `lib/types.ts`:
```ts
export type WorkerIn =
  | { type: 'parse'; file: File; range: DateRange; anonymizeMode: AnonymizeMode }
  | { type: 'range'; range: DateRange }
  | { type: 'anonymize'; mode: AnonymizeMode }
  | { type: 'cancel' };
```
`WorkerOut` unchanged. `done` returns `ChatStatsView` with `groupTitle` set by the worker.

---

## 4. Packages

### Order
```
Gate 0  (you, me)     Setup ───────────────┐
Step 2  (parallel)    A Parser  B Numbers  C Cards  D1 Landing  D2 Results  E Offline  H Fixtures(Haiku)
Gate 2  (me)          build + tsc + vitest, all green
Step 3                D3 Wiring
Step 4  (Antigravity) F Tests (Playwright)
Step 5  (Antigravity) Q Post-merge QA + Figma re-check + real-phone checklist
```

**Shared-folder rule:** each package edits only its files and checks only its own tests (`npx vitest run <its files>`). No package runs `next build` or project-wide `tsc`. Only the gate does.

### 0. Setup (Sonnet, runs alone)
- **Scaffold:** `create-next-app` will not run in a non-empty folder. Scaffold into a temp folder, copy the generated config over, keep existing `app/`, `lib/`, `components/`.
- **Install:** `next`, `react`, `typescript`, `tailwindcss` v4, `jszip`, `html-to-image`, `lucide-react`, `vitest`, `@playwright/test` (all listed in the brief, so no extra approval needed).
- **Config:** `next.config.ts` (`output: 'export'`, `images: { unoptimized: true }`), `vitest.config.ts`, `tsconfig.json`, `.gitignore`.
- **Fonts:** `app/layout.tsx` with `next/font/google`, matching Stitch/Figma typography.
- **Contracts:** `types/chat.ts`, `WorkerIn` in `lib/types.ts`.
- **Done when:** `npm run build` passes; `npx vitest run` runs (zero tests ok); six sample cards render.
- **Owns:** `package.json`, lock file, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.gitignore`, `app/layout.tsx`, `types/chat.ts`, `lib/types.ts`.

### A. Parser (Sonnet)
- **Goal:** any WhatsApp export → clean `ChatMessage[]`.
- **Owns:** `lib/parse.ts`, `lib/parse.test.ts`.
- **Needs:** Setup.
- **Done when:** 4+ fixtures (Android/iOS × day-first/month-first × 12h/24h) parse with zero dropped lines; system lines tagged; hidden characters stripped; 100,001 input keeps newest 100,000; `.zip` works (ArrayBuffer input); `findGroupTitle` works.

### B. Numbers (Sonnet)
- **Goal:** every stat on the cards for "latest-year" and "all-time".
- **Owns:** `lib/stats.ts`, `lib/stats.test.ts`, `lib/anonymize.ts`, `lib/anonymize.test.ts`.
- **Needs:** Setup. Stopword list from H.
- **Done when:** hand-checked 50-message test matches every field; system messages excluded; one-person and empty chat do not crash; `applyAnonymization` renames keys and masks names inside `longestMessage.text`.

### C. Cards, themes, export (Sonnet)
- **Goal:** cards match Figma, survive ugly data, export cleanly.
- **Owns:** `components/cards/*`, `lib/export.ts`, `lib/format.ts`, `lib/theme.ts`, `app/globals.css`, `app/cards-check/page.tsx`.
- **Needs:** Setup.
- **Done when:** Figma mismatches in section 2 fixed; no hard-coded colours outside `lib/theme.ts`; `cacheBust` removed; `shareOrDownload` returns `'shared' | 'downloaded'`; six cards show no clipping with 30-character names, emoji, RTL names, `100,000`, masked phone numbers, Post and Story; Neon and Pastel readable; empty states friendly.

### D1. Landing, export guide, progress card (Sonnet)
- **Goal:** first screen and pop-ups.
- **Owns:** `components/landing/*`.
- **Needs:** Setup. Built from `docs/DESIGN.md` now. **Does not wait for Figma.** Figma re-check moves to Q.
- **Done when:** matches DESIGN.md at 1440px and 390px; in-app-browser warning shows only in WhatsApp/Facebook/Instagram browsers; drag-drop and tap for `.txt`/`.zip`; modal states 40,000 WhatsApp cap and our 100,000 cap; progress card has Cancel.

### D2. Results screen (Sonnet)
- **Goal:** control bar, card grid, Share/Download, mobile swipe.
- **Owns:** `components/results/*`.
- **Needs:** Setup; card props and export names.
- **Done when:** four controls change sample cards live; "all-time capped at 100,000" note shows; cards scale to 390px but export at 1080 wide.

### E. Offline and security (Sonnet)
- **Goal:** works offline after one visit; no data can leave the site.
- **Owns:** `public/manifest.webmanifest`, `public/sw.js`, `public/icons/*`, `components/RegisterServiceWorker.tsx`, CSP meta in `app/layout.tsx` (coordinate with Setup; Setup owns the file, E adds the meta line only).
- **Needs:** Setup.
- **Done when:** installable on phone (icons, manifest); reload works in airplane mode; CSP as in section 2; footer "Not affiliated with WhatsApp".

### H. Fixtures and lists (Haiku)
- **Goal:** test data and word lists.
- **Owns:** `fixtures/parse/*`, `fixtures/stats/*`, `lib/stopwords.ts`, `scripts/make-big-chat.mjs`.
- **Needs:** nothing. Must be done before B's tests run.
- **Done when:** 4+ export fixtures; 50-message hand-checked stats fixture; English + Hinglish stopwords; generator makes a 100,000-message file.

### D3. Wiring (Sonnet, after Gate 2)
- **Owns:** `workers/parse.worker.ts`, `lib/useWrapped.ts`, `app/page.tsx`.
- **Needs:** A, B, C, D1, D2, H.
- **Done when:** dropping a real export → progress → six real cards; Cancel stops; Date Range re-computes without re-reading the file; raw text never in React state; "Try sample" works; sample data bar label fixed.

### F. Tests (Antigravity `gemini-4-hydrogen`, after D3 and E)
- **Owns:** `e2e/*`, `playwright.config.ts`, `docs/QA.md`.
- **Done when:** upload → six PNGs at exactly 1080×1350 and 1080×1920; test fails on any network request during parse; 100,000-message file finishes in ~5 s; offline reload passes.

### Q. Post-merge QA (Antigravity, after F)
- **Owns:** `docs/REVIEW.md` only.
- **Does:** Figma re-check of landing and modal screens; real-phone checklist for Safari and in-app browsers (PNG fonts); bug list marked fix-before-launch or later. Fixes go back to the owning package.
- **Needs:** 5 real exports from friends, with consent (optional, but needed to call it launch-ready).

---

## 5. Gates (me)
- **Gate 0:** `npm run build` passes; `npx vitest run` passes; sample cards render.
- **Gate 2:** all step-2 packages report done; build + `tsc --noEmit` + vitest all green. Fix or send back before D3.
- **Gate 4:** F green.
- **Gate 5:** Q bug list reviewed with you.

---

## 6. Open questions (one at a time, when needed)
1. OK to `git init` and make a first commit, so later packages can use separate worktrees? Until then, no commits (D-9).
