# Chat Wrapped v1.1 — Feature QA Report

**Target:** `http://127.0.0.1:4173` (static export served via `node e2e/serve.mjs`, headless Chromium).  
**Fixtures used:** Built-in sample chat, `/cards-check`, and synthetic exports in `fixtures/chats/` (`android-24h-dmy.txt`, `ios-12h-mdy.txt`, `two-person.txt`).  
**Verdict:** **NEEDS FIXES BEFORE LAUNCH** — 2 **fix before launch** bugs found (Card 9 busiest-bar count label hidden behind the bar in `MonthsCard.tsx`, and all 3 synthetic fixture chats yielding `duo === null` so Card 8 is empty on `android-24h-dmy.txt` despite `expected.json` planting `Ananya` & `Kavya`), plus 2 **later** visual polish items. Zero outside network requests, zero console errors, zero page errors.

---

## 1. Pass / Fail Table

| # | Check | Status | Owner | Notes / Observed Result |
|---|---|---|---|---|
| 1 | Card 7 (`AwardsCard.tsx`) — `longname` × 3 themes × 2 formats + `stress` × `pastel` × 2 formats | **PASS** | C7 | Zero DOM clips (`clipped: []`). `"Priyadarshini Venkataraghavan"` fits on one line without truncation. Post drops roasts bottom-up (row 1 keeps roast, rows 2–5 drop) so 400×500 fits cleanly; Story shows all 5 roasts. Pastel contrast crisp. |
| 2 | Card 8 (`DuoCard.tsx`) — `longname` × 3 themes × 2 formats + `stress` × `pastel` × 2 formats | **PASS** *(minor polish)* | C8 | Zero DOM clips. `"Priyadarshini Venkataraghavan"` & `"Venkatalakshmi Subramaniam"` wrap cleanly on 2 lines. In `stress`, `"Bartholomew Montgomery..."` clamps at 2 lines alongside RTL `"محمد عبد الرحمن العلي"` (`مع` initials); left-aligned appearance vs centered `longname` is minor. |
| 3 | Card 9 (`MonthsCard.tsx`) — `longname` × 3 themes × 2 formats + `stress` × `pastel` × 2 formats | **FAIL** | C9 | **Fix before launch:** The busiest-month count label (`2,400`, `89,190`, `124`) sits inside the top edge of the busiest bar (`height: chartH` inside a `pt-[18px]` `box-sizing: border-box` container of height `chartH + 18`), causing the green text to overlap/disappear into the green bar (`89` of `89,190` invisible in `stress`; `124` completely invisible in `exported-card9-android-dark-post.png`). Busiest bar colour, quietest dashed outline, and `"Last 24 months shown"` caption render cleanly. |
| 4 | Card 10 (`PersonalCard.tsx`) — `longname` × 3 themes × 2 formats + `stress` × `pastel` × 2 formats | **PASS** *(minor polish)* | C10 | Zero DOM clips. `"Priyadarshini Venkataraghavan"` fits cleanly; Post shows 4 rows, Story shows all 6 rows. **Later:** in `card10-stress-pastel-story.png`, `"Most-used word"` renders `“internationalization” × 22,...`, clipping the count instead of the word. |
| 5 | Exported PNGs of Cards 7–10 (`android-24h-dmy.txt`, Dark Post, `Priyadarshini Venkataraghavan` picked) | **FAIL** *(Card 8 empty, Card 9 label)* | C9 / FX | All 4 PNGs (`wrapped-7..10-post.png`) exported at `1080×1350` with opaque square corners. Card 7 (`Vikram`, `Rohan`, `Ananya`, `Vikram`, `Member 1`) and Card 10 (`153 messages`, `12% · #4 of 9`) render cleanly, **but** Card 8 exported as empty (`"No proper back-and-forth yet."`) and Card 9's `"124"` bar label is invisible behind the green bar. |
| 6 | Sample chat → Results | **PASS** | W0 / F8a / F8b | Loads 9 cards (`Download all 9 cards`), `#card-2 [data-others-row]` shows `"Others · 9 people"` (`10,960 · 26%`), `[data-parse-summary]` is hidden, `[data-verify-note]` shows GitHub link, picking/unpicking a member toggles `#card-10`. |
| 7 | Fixture 1: `android-24h-dmy.txt` | **FAIL** *(planted Duo/Ghost mismatch)* | FX | Summary matches (`Read 1,492 messages from 9 members (63 media). Skipped 15 system lines.`), no date notice, `"Looks wrong? Change date format"` button visible, Card 9 shows Aug 2026 peak (`124`) and Mar 2026 quiet (`7`). **Bug:** Card 8 is empty (`duo === null`) despite `expected.json` planting `Ananya` & `Kavya` (and Ghost crowned `Vikram` instead of `Tanvi`). |
| 8 | Fixture 2: `ios-12h-mdy.txt` | **PASS** *(Duo empty)* | F1 / FX | Summary matches (`Read 796 messages from 7 members (59 media). Skipped 11 system lines.`), no date notice, Card 7 shows media breakdown (`14 media · 6 videos · 2 photos`) and `Priyadarshini Venkataraghavan` as Most Mentioned (`14 times`). Card 8 empty (`duo === null`). |
| 9 | Fixture 3: `two-person.txt` + Date format override | **PASS** *(Duo empty)* | F1 / F7 / F8b | Summary matches (`Read 398 messages from 2 members (15 media). Skipped 9 system lines.`). `[data-date-order-notice]` visible; Card 7 hides Ghost & Most Mentioned. Switching to `"Month first (12/31/24)"` removes the notice, checks the radio, and updates range (`Jan 1 – Jun 12, 2026` → `Jan 1 – Dec 6, 2026`) and Card 9 months (`6` → `12` months). |
| 10 | Hide names (`off`, `first`, `initials`, `mask`) + Roasts under Full mask | **PASS** | F6 / W0 | `off` → `first` (`Priyadarshini`) → `initials` (`PV`) → `mask` (`Member 4`) keep the picked chip `aria-pressed="true"`. Zero raw names or phone digits leaked in Card 7/8/10 or chip row under `mask`. Roasts stay light, behaviour-focused, and pronoun-free alongside `Member N` (e.g. `"Present. Silent. Mysterious."`). |
| 11 | Who are you? (`PeoplePicker`) + range switch | **PASS** | F4 / F7 / F8b | Picking `Priyadarshini Venkataraghavan` renders `#card-10` (`153 messages` in Latest year → `175 messages` in All time); tapping again unpicks it. |
| 12 | Cover editor (title, photo, accent colour, remove photo) | **PASS** | F8a / F8b / C1 / F9 | Custom title `"QA Test Crew 2026"` updates `h1` and `#card-1` and persists under `Full mask` with the expected mask hint. Photo upload sets `#card-1 [data-cover-photo]` (`data:image/jpeg`, 89×89 px in Story grid) and preview; `"Remove photo"` clears it. 8 preset swatches + custom `#ffff00` in Pastel trigger `[data-accent-adjusted]`; `"Reset colour"` clears it. |
| 13 | Include/exclude toggles, Download all zip, Share stub | **PASS** | F8a / E2E | With Card 8 unchecked by default (`duo === null`), bulk buttons read `Download 9 cards` / `Share 9 cards`. Unticking Card 7 updates to `8 cards` and excludes `wrapped-7-post.png` from the zip (`8` PNGs inside); re-ticking restores `9 cards`. Stubbed `navigator.share` receives 9 files (`Share 9 cards`) and 1 file (`wrapped-10-post.png` on `Share my card`). |
| 14 | Mobile (`360×740`) scroll & touch targets | **PASS** | F8a / F8b | Landing → Results lands at `scrollY = 0` (`h1` top `89px`, clear of sticky bar). Zero controls `< 44×44 px` with Cover editor open and a member picked. |
| 15 | Offline PWA after one visit | **PASS** | — | Service worker active after initial visit; reloading offline and loading sample chat renders 9 cards cleanly. |
| 16 | Network & Console / Page errors | **PASS** | F7 / F8b | `0` network requests outside `http://127.0.0.1:4173` (plus `data:`/`blob:`). `0` console errors, `0` page errors. (`1` caught internal `securitypolicyviolation` `script-src: eval` from JSZip feature detection, same as v1). |

---

## 2. Bugs Found

### Fix before launch

1. **Card 9 busiest-bar count label overlaps/hides behind the busiest bar** — **Owner:** Package **C9** (`components/cards/MonthsCard.tsx`)  
   - **Observed:** In `MonthsCard.tsx:37-47`, the bar-chart row uses `pt-[18px]` with `style={{ height: chartH + 18 }}`. Because Tailwind sets `box-sizing: border-box`, each child column (`h-full`) is only `chartH` tall (`150px` / `130px` / `250px`), which equals the tallest bar's pixel height `h = chartH`. Placing `<span className="absolute top-0 ...">` inside that `h-full` column puts the `--c-a1-ink` number directly over the `--c-a1-ink` bar itself.  
   - **Visual impact:** In `exported-card9-android-dark-post.png`, `"124"` is completely hidden behind the green bar; in `card9-stress-pastel-post.png` / `story`, `"89"` of `"89,190"` is invisible inside the bar; in `card9-longname-*`, `"2,400"` collides with the top edge of the bar.

2. **Synthetic fixture generator fails to produce a Duo (`duo === null` on all 3 fixture chats)** — **Owner:** Package **FX** (`scripts/make-fixture-chats.mjs`, `fixtures/chats/*`)  
   - **Observed:** `timeline()` spreads 1,500 messages uniformly across 415 days (~3.6 messages/day across 24 h), so 3-turn `A → B → A` exchanges within 10 minutes almost never reach the `MIN_EXCHANGES = 5` threshold in `lib/duo.ts`. Consequently, `android-24h-dmy.txt` renders Card 8 as empty (`"No proper back-and-forth yet. Someone start a debate."`) despite `fixtures/chats/expected.json` listing `"planted": { "duo": ["Ananya", "Kavya"], "ghost": "Tanvi", ... }`. (Ghost also crowns `Vikram` instead of `Tanvi` because `Tanvi` with `0.05` weight lacks enough messages/chances in `latest-year`.) `ios-12h-mdy.txt` and `two-person.txt` also yield `duo === null`.  
   - **Impact:** Card 8 cannot be verified populated on any real-parse fixture flow, and the `"Just the two of you. Obviously."` two-person caption is unreachable with `two-person.txt`.

### Later

3. **Card 10 Story `Most-used word` row clips the usage count on 20-char words** — **Owner:** Package **C10** (`components/cards/PersonalCard.tsx`)  
   - **Observed:** In `card10-stress-pastel-story.png`, row 5 renders `“internationalization” × 22,...`, truncating the count `22,100` because word and count share one `truncate` span (`PersonalCard.tsx:16,46`). Truncating only the word before appending `× count` would preserve the count.

4. **Card 8 `stress` left-column name wraps slightly left-aligned** — **Owner:** Package **C8** (`components/cards/DuoCard.tsx`)  
   - **Observed:** In `card8-stress-pastel-post.png` and `story`, `"Bartholomew Montgomery..."` (`line-clamp-2 text-center`) sits slightly left-aligned under its circle compared to centered `"Priyadarshini Venkataraghavan"`. Readable, zero clipping.

---

## 3. Could Not Be Checked Here

- **Populated Card 8 on synthetic fixture uploads** (blocked by Bug #2 above; Card 8 populated state was verified on `/cards-check` and sample chat).
- **Real-device checks (`docs/FEATURE_PLAN.md` section 8):** mid-range Android 100k-message parse speed, real Android/iOS WhatsApp `@`-mention bytes, iPhone HEIC photo error/decode, native OS Share sheets / WhatsApp in-app browser fallback, and TalkBack / VoiceOver readout.

---

## 4. Screenshot Files (`docs/qa-features/`)

**`/cards-check` element screenshots (32 files):**
- `docs/qa-features/card7-longname-dark-post.png`
- `docs/qa-features/card7-longname-dark-story.png`
- `docs/qa-features/card7-longname-neon-post.png`
- `docs/qa-features/card7-longname-neon-story.png`
- `docs/qa-features/card7-longname-pastel-post.png`
- `docs/qa-features/card7-longname-pastel-story.png`
- `docs/qa-features/card7-stress-pastel-post.png`
- `docs/qa-features/card7-stress-pastel-story.png`
- `docs/qa-features/card8-longname-dark-post.png`
- `docs/qa-features/card8-longname-dark-story.png`
- `docs/qa-features/card8-longname-neon-post.png`
- `docs/qa-features/card8-longname-neon-story.png`
- `docs/qa-features/card8-longname-pastel-post.png`
- `docs/qa-features/card8-longname-pastel-story.png`
- `docs/qa-features/card8-stress-pastel-post.png`
- `docs/qa-features/card8-stress-pastel-story.png`
- `docs/qa-features/card9-longname-dark-post.png`
- `docs/qa-features/card9-longname-dark-story.png`
- `docs/qa-features/card9-longname-neon-post.png`
- `docs/qa-features/card9-longname-neon-story.png`
- `docs/qa-features/card9-longname-pastel-post.png`
- `docs/qa-features/card9-longname-pastel-story.png`
- `docs/qa-features/card9-stress-pastel-post.png`
- `docs/qa-features/card9-stress-pastel-story.png`
- `docs/qa-features/card10-longname-dark-post.png`
- `docs/qa-features/card10-longname-dark-story.png`
- `docs/qa-features/card10-longname-neon-post.png`
- `docs/qa-features/card10-longname-neon-story.png`
- `docs/qa-features/card10-longname-pastel-post.png`
- `docs/qa-features/card10-longname-pastel-story.png`
- `docs/qa-features/card10-stress-pastel-post.png`
- `docs/qa-features/card10-stress-pastel-story.png`

**Results-page exported PNGs from `fixtures/chats/android-24h-dmy.txt` in Dark Post with `Priyadarshini Venkataraghavan` picked (4 files, all `1080×1350`):**
- `docs/qa-features/exported-card7-android-dark-post.png`
- `docs/qa-features/exported-card8-android-dark-post.png`
- `docs/qa-features/exported-card9-android-dark-post.png`
- `docs/qa-features/exported-card10-android-dark-post.png`

## Follow-up after this pass

All four bugs listed above were fixed after this report was written: the Card 9 busiest-bar label, the fixture chats (duo, ghost and the other planted winners are now measured and tested in `fixtures/chats/chats.test.ts`), the Card 10 count clipping, and the Card 8 name alignment. Screenshots of cards 8, 9 and 10 in `docs/qa-features/` were retaken after the fixes. Final gate: type-check clean, 393 unit tests, 51 of 51 browser tests, build passes.

