# WhatsApp Chat Wrapped v1 — Agent Guide

Browser-only, privacy-first. User drops a WhatsApp `.txt`/`.zip` export → parsed in a Web Worker → 6 shareable Wrapped cards (PNG). No backend, no accounts, no uploads, no LLM, ₹0 paid APIs.

**Stack:** Next.js (static export, App Router) + TypeScript + Tailwind v4, `html-to-image`, `jszip`, `fflate`/`jszip` for reading `.zip`. Deploy: Vercel/Cloudflare free tier. PWA (offline after first load).

**Design source of truth:** Figma https://www.figma.com/design/HVrL139187BW56JNkuhDn3 — see `docs/DESIGN.md` for tokens, node IDs and per-screen specs. Cards already exist as React in `components/cards/*` (pixel-matched to Figma); wire them to real stats, don't redesign. The app around the cards follows the tokens, components and rules in `docs/DESIGN.md`, not Figma.

## Bootstrap (run once)
```bash
npx create-next-app@latest chat-wrapped --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*"
cd chat-wrapped && npm i html-to-image jszip vitest
# then copy this kit over the generated project (merge globals.css, next.config.ts)
```
`next.config.ts`: `output: 'export'`, `images: { unoptimized: true }`.

## Task graph (run A, B, C in parallel; D after A+B contract; E last)
```
A Parser ─┐
B Stats  ─┼─> D App shell + worker wiring ─> E PWA + share/export + QA
C Cards  ─┘
```
Contract first (15 min): `lib/types.ts` is already agreed — do not change field names without updating all agents.

### Agent A — Parser (`lib/parse.ts`, `lib/parse.test.ts`)
- Input: raw text → `ChatMessage[]`. Done when 4+ fixtures (Android/iOS × dd/mm & mm/dd × 12h/24h) parse with **zero dropped lines**, system lines tagged.
- Strip hidden Unicode (LRM/RLM `\u200e\u200f`, `\u202a-\u202e`, zero-width `\u200b-\u200d\ufeff`).
- Auto-detect dd/mm vs mm/dd: any day number > 12 decides; default dd/mm if ambiguous.
- Handle 12h (AM/PM, incl. narrow no-break space `\u202f`) and 24h, multi-line messages (continuation lines append to previous message).
- iOS format: `[dd/mm/yy, hh:mm:ss] Name: msg`; Android: `dd/mm/yy, hh:mm - Name: msg`.
- System lines (`isSystemMessage`): encryption notice, joined/left/added/removed, group icon/subject changed, "This message was deleted", "You deleted this message". Media omitted (`isMediaOmitted`): `<Media omitted>`, `image omitted`, `sticker omitted`, etc. `containsLink`: `https?://`.
- Cap to the most recent **100,000** messages.
- `.zip`: use `jszip`, read the first `.txt` inside. Group title: from zip name (`WhatsApp Chat with X.zip`) or "subject changed" line; fallback "Your Group Chat".

### Agent B — Stats (`lib/stats.ts`, `lib/stats.test.ts`)
- Input `ChatMessage[]` + range (`latest-year` | `all-time`) → `ChatStatsView` (see types). Done when a hand-checked 50-message fixture matches.
- Exclude system messages from counts. `messagesBySender`, `busiestHour` (0–23), `hourlyCounts[24]`, `busiestDayOfWeek` (0=Sun), `activeDays`, `longestStreakDays` (consecutive calendar days with ≥1 message).
- `conversationStarters`: first message after a **6-hour gap**, per sender.
- `medianReplyTimeSeconds`: per sender, reply = first message from a different sender; **only count gaps between 2 min and 12 h**.
- `topEmojis` (use `Intl.Segmenter` for grapheme clusters), `topWords` (English + Hinglish stopword lists in `lib/stopwords.ts`; min length 3; drop links/numbers).
- `laughScores`: count `haha+`, `lol`, `lmao`, `rofl`, 😂🤣😭💀 per sender.
- `longestMessage`, `longestSilence` (`durationHours`, `endedBy` = sender of the message that broke it), `mediaCount`, `linkCount`.
- Latest year = last 365 days ending at the final message timestamp.

### Agent C — Cards (`components/cards/*`, `lib/export.ts`)
- Cards 1–6 are **already built** to match Figma. Remaining: (1) hook up real data, (2) `lib/export.ts` — `html-to-image` `toPng` at `pixelRatio = 1080/400 = 2.7`; Post = 1080×1350, Story = 1080×1920 (`format="story"` grows the shell to 400×711). (3) Themes `neon` and `pastel` via CSS variables in `app/globals.css` (`[data-theme="neon"]`, `[data-theme="pastel"]`) — dark is the default. (4) Download-all `.zip` via `jszip`.
- Done when all 6 render at 1080×1350 and 1080×1920 with **no clipped text** at long names (test with 30-char names, 5-digit counts, RTL/emoji names).
- Anonymize (`off | first | initials | mask`) is applied through the `nameOf` prop — implemented as `makeNameOf` in `lib/format.ts` (done).

### Agent D — App shell (`app/page.tsx`, `app/results/*`, `workers/parse.worker.ts`)
Screens in Figma (build to these):
1. **Landing** — privacy badge, dismissible WebView banner (show only if UA matches WhatsApp/FB/Instagram in-app browser), hero, dashed dropzone (drag-drop + file input, `.txt,.zip`), "Try with sample group chat" (uses `lib/sample.ts`, no parsing), "How to export" link → modal.
2. **Results** — sticky customizer bar (Date Range, Theme, Format, Anonymize) + card grid 1–3 (+4–6 below; same `CardBlock` with Share / Download PNG). Mobile: horizontal snap carousel.
3. **Export guide modal** (iOS/Android tabs, 3 steps, 40k cap note) + **Parsing progress card** (`Parsing {n} messages locally... {pct}%`).
- Parse in a **Web Worker**, posting `{type:'progress', pct, count}` then `{type:'done', stats}`. Keep the raw text out of React state. Nothing is persisted; no network calls with chat data.

### Agent E — PWA, share, QA
- `manifest.webmanifest` + service worker (cache-first for app shell) → works offline after first load.
- Share: `navigator.canShare({files})` → `navigator.share`; fallback = download PNG (important for WhatsApp/Instagram in-app browsers).
- Optional anonymous counter: one edge function incrementing a daily integer. No chat content, no names.
- QA checklist: 100k-message file < ~5 s parse on mid-range phone; no main-thread jank; Lighthouse PWA pass; zero network requests during parse (verify in devtools).

## Conventions
- Minimal, elegant, no dead code. Tailwind utilities + the tokens in `app/globals.css`; no hardcoded hex in components outside `lib/theme.ts`.
- Tests: Vitest for parse + stats (fixtures in `fixtures/`). Cards: visual check at both formats.
- Incremental changes over rewrites. Ask before adding dependencies.

## Success metric
200 completed wraps + 1,000 visits by Jan 5. Kill: < 50 wraps by Jan 15. Launch window Dec 26 – Jan 2.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
