# WhatsApp Chat Wrapped v1 — Wave 2 QA Report

**Build & server:** `out/` served via `node e2e/serve.mjs` (`http://127.0.0.1:4174`, headless Desktop Chromium).  
**Evidence directory:** `C:\Users\HP\AppData\Local\Temp\chat-wrapped-qa-20261221-181234`  
**Overall verdict:** **NEEDS FIXES BEFORE LAUNCH** — core parsing, offline SW, touch targets, PNG corners, and share fallbacks work, but Wave 2 visual/functional testing found **2 "fix before launch" bugs** (progress counter resetting backwards on 2-pass parse, and mobile `360×740` scroll offset clipping `<h1>` under the sticky bar on Landing → Results) plus **1 privacy-scope finding** (non-sender names like `"Neha"` mentioned in text survive Full mask) and **4 visual/later polish items**.

---

## 1. Results Summary

| # | Check | Status | Key Evidence Path (under temp dir) | Notes |
|---|---|---|---|---|
| 1 | Fonts (on-screen & first PNG export) | **PASS** | `fonts\sample-first-export-card-1.png`, `fonts\system-font-card-1.png` | Space Grotesk (700) & Inter render on screen and in the very first PNG export after fresh load. |
| 2 | Cards 1–6 (Post & Story × Dark, Neon, Pastel; Sample + `/cards-check`) | **NEEDS POLISH** | `sample\**\*.png`, `cards-check\**\*.png` | 0 DOM clips across all 180 `/cards-check` renders; 36/36 sample PNGs 1080×1350 / 1080×1920 with opaque square corners. Card 4 word pills crush #2/#3 on long words (`stress`); Card 5 breaks `"Bartholomew"` mid-word; Card 3 `pastel` daytime cells are very faint. |
| 3 | Sparse chats & 4 new parse fixtures | **PASS** | `sparse\**\card-*.png` | Zero fake winners, `"0"` heroes, `NaN`, `undefined`, or `<Media omitted>` text on cards. All 4 new fixtures parse cleanly. |
| 4 | Privacy (`Full mask` & pending lock) | **FAIL** *(non-sender text)* | `privacy\masked-card-4.png`, `privacy\masked-card-6.png` | File phone, sender names/phones, `Ravi`/`ravi`, and `wa.me` / `example.com` links are masked, and buttons lock while `aria-busy="true"`. Non-sender name `"Neha"` mentioned in message text survives in Card 4 (`#1 neha`) and Card 6. |
| 5 | Mobile (`360×740`, `390×844`, `430×932`) | **FAIL** *(360px scroll)* | `mobile\360x740-results-post.png`, `mobile\390x844-results-post.png` | 0 controls `< 44px` across all screens; sticky bar `6.1%–7.7%`; bottom bar fixed; Customize & Zoom dialogs open/close; carousel snaps. At `360×740`, scroll offset from Landing hides `<h1>` under sticky bar on Results. |
| 6 | Share (`succeed` / `AbortError` / `NotAllowedError`) | **PASS** | `share-extra.json` | `succeed` → `"Shared"` (0 downloads); `AbortError` → silent (0 downloads); `NotAllowedError` → `"Saved"` + PNG / zip fallback. |
| 7 | Offline & SW build version stability | **PASS** *(offline)* / **NOTE** *(SW hash)* | `offline\offline-export-card-1.png` | Online once → offline reload, sample, upload, and PNG export all pass. Two consecutive identical `npm run build` runs produce different SW hashes (`e6e554c8bf6c` vs `2320d1d1d73b`) due to Next's random `buildId`. |
| 8 | Performance (`100k`, `300k`, Cancel, Bulk PNG at 1× & 4× CPU) | **FAIL** *(progress count)* | `report.json` (`performance`) | 100k parse `3.77 s` (1×) / `5.96 s` (4×); Cancel `63 ms` / `212 ms`. Progress count jumps backwards when Pass 2 starts (`86,668 → 2,856` on 100k; `2,80,001 → "Opening your chat…" → 8,571` on 300k). |
| 9 | Console, CSP & network during upload/export | **NEEDS POLISH** *(JSZip eval)* | `report.json` (`monitor`) | 0 console errors, 0 page errors, 0 external/non-static requests. 22 CSP `script-src: eval` violations from bundled JSZip (`Function(...)` feature-detection, caught internally). |

---

## 2. Bugs Ranked by Priority

### Fix Before Launch

1. **Progress message count resets backwards during two-pass parsing** *(Owning package: P1 / P5 — `lib/parse.ts`, `lib/session.ts`)*  
   - **Symptom:** While parsing a large file, the ProgressCard headline counts up during Pass 1, then drops back to `"Opening your chat…"` / low counts at ~36–37% when Pass 2 starts, and on 300k jumps from `2,91,429` down to `1,00,000` at 100%.  
   - **Observed sequence (1× CPU, `big-100k.txt`):** `32% Reading 86,668 messages…` → `37% Reading 2,856 messages…` → `100% Reading 1,00,000 messages…`.  
   - **Observed sequence (1× CPU, `big-300k.txt`):** `34% Reading 2,80,001 messages…` → `36% Opening your chat…` → `37% Reading 8,571 messages…` → `93% Reading 2,91,429 messages…` → `100% Reading 1,00,000 messages…`.  
   - **Reproduction:** Upload `big-300k.txt` (generated via `node scripts/make-big-chat.mjs`) on `/` and observe `[role="status"]`.  
   - **Likely cause:** `parseChatText` in `lib/parse.ts` invokes `onProgress({ pct, count })` in Pass 1 with Pass 1's counter, then resets `count` to `0` at the start of Pass 2 (`ProgressCard.tsx` switches to `"Opening your chat…"` whenever `count === 0`).

2. **Mobile `360×740`: Transition from Landing to Results preserves scroll offset and clips `<h1>` under the sticky bar** *(Owning package: P5 / P7 — `app/page.tsx` or `components/results/ResultsView.tsx`)*  
   - **Symptom:** On a `360×740` viewport, `"Try with sample group chat"` sits below the fold (~80 px down). Tapping it transitions to `ResultsView` without scrolling to top, so the group title `<h1>` (`College Squad 2026`) is completely hidden and `"Parsed locally"` is sliced in half behind the `57px` sticky top bar (`mobile\360x740-results-post.png`).  
   - **Reproduction:** Open `/` at `360×740`, scroll down to tap `"Try with sample group chat"`, inspect the top of the Results screen without scrolling manually.  
   - **Likely fix:** Call `window.scrollTo(0, 0)` on status transition to `'ready'` (or in `ResultsView` mount `useEffect`).

3. **Privacy (`Full mask`): Non-sender names mentioned in message text survive in `topWords` and `longestMessage`** *(Owning package: P4 — `lib/anonymize.ts`)*  
   - **Symptom:** Uploading `"WhatsApp Chat with +91 98765 43210.txt"` with senders `"~ +91 98765 22222"` and `"Ravi Kumar"`, and messages mentioning `"Neha"` (a non-sender) and selecting `Hide names → Full mask` leaves `"Neha"` visible in:  
     - Card 4 (`TOP RECURRING WORDS`): `#1 neha` (`privacy\masked-card-4.png`)  
     - Card 6 (`longestMessage`): `“Also see [link] for the photos from Neha and Member 1”` (`privacy\masked-card-6.png`)  
   - **Reproduction:** Upload a chat where messages mention a person who never sent a message in the export, choose `Full mask`, read Cards 4 and 6.  
   - **Likely cause:** `nameTokens()` in `lib/anonymize.ts` only collects tokens from `senders` (people who sent a message or own a sender-keyed stat). Notice that in `mask` mode, `longestMessage` and `topWords` can still expose third-party names (or `"Neha"` from system lines like `"Ravi added Neha"`). *Decision for lead:* either suppress `longestMessage.text` / `topWords` under `Full mask`, or document that `Full mask` hides chat participants and numbers/links only.

### Later / Polish

4. **Card 4 (`VibeCheckCard.tsx`): Long `#1` word crushes `#2` and `#3` word pills to 1–2 letters** *(Owning package: C4 — `components/cards/VibeCheckCard.tsx`)*  
   - **Symptom:** In `/cards-check?scenario=stress&format=post&theme=dark`, `TOP RECURRING WORDS` renders `#1 internationaliza...`, `#2 sc...`, `#3 c...` (`cards-check\stress-dark-post\card-4.png`).  
   - **Reproduction:** Open `/cards-check?scenario=stress&format=post&theme=dark` and inspect Card 4 bottom row.  
   - **Likely cause:** `<div className="flex gap-2">` lacks `flex-wrap` (or max-width cap on `#1`), so one long word compresses sibling pills inside `344px`.

5. **Card 5 (`AlwaysOnCallCard.tsx`): Mid-word wrap (`Bartholome` / `w...`) and 2-line stats footer** *(Owning package: C5 — `components/cards/AlwaysOnCallCard.tsx`)*  
   - **Symptom:** In `/cards-check?scenario=stress` (both Post and Story) and real-chat `stress-real.txt` exports, 11-character first names break mid-word as `Bartholome` / `w...` (Post) or `Bartholome` / `w` (Story) (`cards-check\stress-dark-post\card-5.png`, `cards-check\stress-real-pastel-story\wrapped-5-story.png`). Also `starts 412 · replies 1,650` wraps onto 2 lines in Post (`sample\dark-post\wrapped-5-post.png`).  
   - **Reproduction:** Open `/cards-check?scenario=stress&format=post&theme=dark` and inspect Card 5.  
   - **Likely cause:** `NAME` uses `break-words text-[20px]` inside a `~126px`-wide column.

6. **Card 3 (`NightOwlCard.tsx`): Very faint low-value cells in `pastel` theme** *(Owning package: P10 / C3 — `app/globals.css`, `components/cards/NightOwlCard.tsx`)*  
   - **Symptom:** In `pastel` (`sample\pastel-post\wrapped-3-post.png`), daytime `--c-a3` (`#FFC857`) and quiet night `--c-a2` (`#B58CFF`) cells at `0.12–0.25` opacity on `#FFFFFF` are barely distinguishable from empty cells. Peak cells and outline remain clear.

7. **CSP `script-src: 'eval'` violation events from JSZip polyfills** *(Owning package: P6 / P10 — `lib/export.ts` / `jszip`)*  
   - **Symptom:** Chromium logs **22** `securitypolicyviolation` events (`blockedURI: "eval"`) pointing to `out/_next/static/chunks/30uzjpnzmj9i8.js` (JSZip's bundled `es-abstract` / `function-bind` `Function(...)` feature checks). Caught internally; exports succeed without errors.

---

## 3. Card-by-Card Visual Ratings (Post & Story × Dark, Neon, Pastel)

| Card | Visual Hero | Sample PNGs (Dark/Neon/Pastel × Post/Story) | Rating | Notes |
|---|---|---|---|---|
| **01 Overview** (`OverviewCard.tsx`) | `[data-kinetic]` oversized `fitSize` total + rotated group chip | `sample\dark-post\wrapped-1-post.png`, `sample\pastel-story\wrapped-1-story.png` | **PASS** | Crisp hierarchy, 3 pills, readable stamp (`CHAT WRAPPED ’26` / `100% on-device`). `empty` scenario shows `0 active days` pill beneath empty box. |
| **02 Chatterbox** (`ChatterboxCard.tsx`) | Top 5 ranked bars + `[data-others-row]` | `sample\dark-post\wrapped-2-post.png`, `sample\pastel-story\wrapped-2-story.png`, `cards-check\biggroup-dark-post\card-2.png` | **PASS** | `Others · N people` shows cleanly; `Double-text champ` pill renders in Story and yields cleanly in Post when `Others` exists. 30-char, emoji, RTL, and `Member 1` names render cleanly. |
| **03 Night Owl** (`NightOwlCard.tsx`) | 7×24 `[data-heat-cell]` (168 cells) + peak outline | `sample\dark-post\wrapped-3-post.png`, `sample\pastel-post\wrapped-3-post.png`, `sample\neon-post\wrapped-3-post.png` | **NEEDS POLISH** | Dark & Neon look sharp; Pastel low-opacity yellow/lavender cells fade into `#FFFFFF` card background. |
| **04 Vibe Check** (`VibeCheckCard.tsx`) | `[data-podium]` 2-1-3 emoji blocks + #4/#5 + Funniest box | `sample\dark-post\wrapped-4-post.png`, `cards-check\stress-dark-post\card-4.png`, `cards-check\tiny-dark-post\card-4.png` | **NEEDS POLISH** | Color emojis crisp; single-emoji podium fills cleanly. Needs `flex-wrap` on `Top recurring words` so long `#1` doesn't crush `#2`/`#3` (`sc...`, `c...`). |
| **05 Always On Call** (`AlwaysOnCallCard.tsx`) | `[data-vs]` 2-column split + centered `VS` badge | `sample\dark-post\wrapped-5-post.png`, `cards-check\stress-dark-post\card-5.png`, `cards-check\stress-real-pastel-story\wrapped-5-story.png` | **NEEDS POLISH** | Fits Post 330px body with zero clipping; `"Bartholomew"` wraps mid-word as `Bartholome` / `w...` and `starts · replies` wraps onto 2 lines. |
| **06 Hall of Fame** (`HallOfFameCard.tsx`) | `[data-bubble]` chat bubble with tail + Silence box | `sample\dark-post\wrapped-6-post.png`, `cards-check\stress-dark-post\card-6.png`, `cards-check\tiny-dark-post\card-6.png` | **PASS** | Bubble tail, quote truncation (`140` graphemes), char count, and RTL `endedBy` (`محمد عبد الرحمن العلي`) render cleanly across all themes and formats. |

---

## 4. Detailed Check Findings & Measured Numbers

### 4.1 Fonts (Check 1)
- **On-screen & exported PNGs:** `document.fonts` reports `Inter` (`100 900`, `loaded`) and `Space Grotesk` (`700`, `loaded`). Computed `fontFamily` on `h1` and `#card-1 h2` is `"Space Grotesk", "Space Grotesk Fallback", ui-sans-serif, system-ui`; `body` and `[data-card-stamp]` compute to `Inter, "Inter Fallback", ui-sans-serif, system-ui`.
- **First export after fresh load (`fonts\sample-first-export-card-1.png` vs `fonts\system-font-card-1.png`):** Visual inspection confirms the very first PNG export uses **Space Grotesk** (geometric angled terminals/ink-traps on `4`, `2`, `1`, `t`, `a`, `g`, bold 700 weight, tight `-0.04em` tracking) and **Inter** (clean vertical apertures on `318`, `14`, `College Squad 2026`), whereas blocking `.woff2` falls back to thin regular Arial/system-ui (`1` with flat serif base, curved `2`, lighter `We talked... a lot.`).

### 4.2 PNG Corners & Dimensions (Check 2)
- All **36/36** sample PNGs (`3 themes × 2 formats × 6 cards`) and **12/12** `stress-real.txt` PNGs measured exactly **1080×1350** (Post) and **1080×1920** (Story).
- All 4 corner pixels `(0,0)`, `(w-1,0)`, `(0,h-1)`, `(w-1,h-1)` on all 48 exported PNGs had **`alpha = 255`** (fully opaque, square edges, no transparent rounded cutouts).

### 4.3 Sparse Chats & Parse Fixtures (Check 3)

Exact rendered text on each card for the 4 synthetic sparse uploads (all `h1`: `"Your Group Chat"`):

- **One-sender (`sparse-one-sender.txt`, 10 msgs from `Aarav` over 6 days):**
  - Card 1: `01 · THE OVERVIEW / Short and sweet. / 💬 Your Group Chat / 10 / messages / sent / 📅 6 active days / 1 member`
  - Card 2: `02 · THE CHATTERBOX / Who carried the group chat? / 1 / Aarav / 10 · 100% / Just one voice here. Add friends to see the race.`
  - Card 3: `03 · NIGHT OWL VS. EARLY BIRD / When the chat comes alive. / Peak hour: 9 AM 🐦 / 📆 Busiest day: Sunday / 🔥 Longest streak: 6 days`
  - Card 4: `04 · THE VIBE CHECK / The official vibe check. / No emojis in this chat. Very serious people. / Nobody laughed out loud. Tough crowd. / TOP RECURRING WORDS / #1 morning / #2 booked / #3 bottle`
  - Card 5: `05 · CONVERSATION STARTER / Always on call. / THE CHAT REVIVER / Aarav / 5 / restarts after 6h+ of silence / Not enough back-and-forth to crown a fast responder yet. / VS`
  - Card 6: `06 · THE HALL OF FAME / Unforgettable moments. / AARAV · LONGEST MESSAGE / “Need to pack charger and sunglasses” / 35 chars / LONGEST SILENCE BROKEN / 1 day 7 hrs / finally broken by Aarav 👀`

- **Two-message (`sparse-two-msgs.txt`, 2 msgs from `Aarav` & `Meera`, 1 min apart):**
  - Card 1: `01 · THE OVERVIEW / Short and sweet. / 💬 Your Group Chat / 2 / messages / sent / 📅 1 active day / 2 members`
  - Card 2: `02 · THE CHATTERBOX / Who carried the group chat? / 1 Aarav 1 · 50% / 2 Meera 1 · 50%`
  - Card 3: `03 · NIGHT OWL VS. EARLY BIRD / When the chat comes alive. / Peak hour: 7 PM 🦉 / 📆 Busiest day: Tuesday / 🔥 Longest streak: 1 day`
  - Card 4: `04 · THE VIBE CHECK / The official vibe check. / No emojis in this chat. Very serious people. / Nobody laughed out loud. Tough crowd. / TOP RECURRING WORDS / #1 cafe / #2 meeting / #3 near`
  - Card 5: `05 · CONVERSATION STARTER / Always on call. / No dead chat was ever revived. Nobody went quiet for 6 hours. / Not enough back-and-forth to crown a fast responder yet. / VS`
  - Card 6: `06 · THE HALL OF FAME / Unforgettable moments. / AARAV · LONGEST MESSAGE / “Hey are we meeting tonight?” / 27 chars / No long silences to report. This chat never sleeps.`

- **Media-only (`sparse-media-only.txt`, 8 media/attachment placeholders across `Aarav` & `Meera`):**
  - Card 1: `01 · THE OVERVIEW / Short and sweet. / 💬 Your Group Chat / 8 / messages / sent / 📅 4 active days / 2 members`
  - Card 2: `02 · THE CHATTERBOX / Who carried the group chat? / 1 Aarav 4 · 50% / 2 Meera 4 · 50%`
  - Card 3: `03 · NIGHT OWL VS. EARLY BIRD / When the chat comes alive. / Peak hour: 9 AM 🐦 / 📆 Busiest day: Sunday / 🔥 Longest streak: 4 days`
  - Card 4: `04 · THE VIBE CHECK / The official vibe check. / No emojis in this chat. Very serious people. / Nobody laughed out loud. Tough crowd. / TOP RECURRING WORDS / No word came up often enough to crown.`
  - Card 5: `05 · CONVERSATION STARTER / Always on call. / THE CHAT REVIVER / Meera / 3 / restarts after 6h+ of silence / starts 3 · replies 1 / THE FAST RESPONDER / Aarav / 7h 55m / median reply time / starts 2 · replies 3 / VS`
  - Card 6: `06 · THE HALL OF FAME / Unforgettable moments. / No standout message yet. Nobody wrote an essay. / LONGEST SILENCE BROKEN / 1 day 3 hrs / finally broken by Meera 👀`

- **No-emoji (`sparse-no-emoji.txt`, 8 msgs across `Aarav`, `Meera`, `Rohan`):**
  - Card 1: `01 · THE OVERVIEW / Short and sweet. / 💬 Your Group Chat / 8 / messages / sent / 📅 3 active days / 3 members`
  - Card 2: `02 · THE CHATTERBOX / Who carried the group chat? / 1 Aarav 3 · 38% / 2 Meera 3 · 38% / 3 Rohan 2 · 25%`
  - Card 3: `03 · NIGHT OWL VS. EARLY BIRD / When the chat comes alive. / Peak hour: 10 AM 🐦 / 📆 Busiest day: Sunday / 🔥 Longest streak: 3 days`
  - Card 4: `04 · THE VIBE CHECK / The official vibe check. / No emojis in this chat. Very serious people. / Nobody laughed out loud. Tough crowd. / TOP RECURRING WORDS / #1 notes / #2 works / #3 agenda`
  - Card 5: `05 · CONVERSATION STARTER / Always on call. / THE CHAT REVIVER / Aarav / 2 / restarts after 6h+ of silence / starts 2 · replies 0 / THE FAST RESPONDER / Meera / 10m 0s / median reply time / starts 0 · replies 3 / VS`
  - Card 6: `06 · THE HALL OF FAME / Unforgettable moments. / ROHAN · LONGEST MESSAGE / “Let us schedule the call for tomorrow morning.” / 46 chars / LONGEST SILENCE BROKEN / 1 day 4 hrs / finally broken by Aarav 👀`

- **4 new parse fixtures:** `android-hindi-12h.txt` (5 msgs, Hindi top words `#1 खाना`, `#2 हैं`, `#3 करते`, peak `9 AM`), `iso-24h.txt` (4 msgs, peak `6 PM`), `placeholders.txt` (11 msgs, longest `"a normal message"`, no placeholders leaked), `tricky-lines.txt` (10 msgs, `Dr: Ravi` preserved, pasted `31/02/24` date kept inside Meera's 95-char message).

### 4.4 Privacy (Check 4)
- Pending lock verified: immediately after changing `Hide names` to `Full mask` (both on the small privacy file and on `big-100k.txt`), `[data-cards-grid]` set `aria-busy="true"` & `data-pending="true"`, `"Updating cards…"` appeared, and `Share`, `Download PNG`, `Share all 6 cards`, and `Download all 6 cards` were all `disabled = true` until `aria-busy="false"`.
- Survivals under `Full mask`: `h1` became `"Our chat"`; `Ravi Kumar` → `Member 1`; `~ +91 98765 22222` → `Member 2`; `+91 98765 22222` → `[number]`; `wa.me/919876543210` & `example.com/p/12345678` → `[link]`; `ravi` dropped from `topWords`. **Survived:** non-sender `"Neha"` in Card 4 (`#1 neha`) and Card 6 (`...from Neha and Member 1`).

### 4.5 Mobile Metrics (Check 5)
- **Sticky top bar height:** `57px` = **`7.7%`** of `360×740`, **`6.8%`** of `390×844`, **`6.1%`** of `430×932` (desktop `1440×900`: `95.5px` = `10.6%`).
- **Bulk action bar (`[data-action-bar]`):** `73px` tall fixed at bottom (`top = 667px` / `90.1%` at `360×740`; `top = 771px` / `91.4%` at `390×844`; `top = 859px` / `92.2%` at `430×932`; hidden on `1440×900`).
- **Touch targets `< 44px`:** **0** controls under 44×44 px across landing, Instagram UA banner (`Copy link`, `Open in Chrome`, `Dismiss`), guide modal, results, Customize sheet, and Card preview zoom dialog.
- **Dialogs & Carousel:** Customize sheet opened, switched format to Story, closed via `Done` and `Escape`. Card zoom dialog loaded blob `<img>` and closed via `Close` and `Escape`. Carousel uses `scroll-snap-type: x mandatory` / `scroll-snap-align: start` and snapped Card 2 cleanly to `left = 0px`.

### 4.6 Share Stubs (Check 6)
- **`succeed`:** Single card → `[data-share-status]` = `"Shared"`, 0 downloads. Bulk (`Share all 6 cards`) → header `[role="status"]` = `"Shared"`, `navigator.share` called once with 6 PNG `File`s, 0 downloads.
- **`AbortError`:** Single & bulk → no status text rendered, 0 downloads.
- **`NotAllowedError`:** Single → `[data-share-status]` = `"Saved"`, downloaded `wrapped-1-post.png`. Bulk → header `[role="status"]` = `"Saved"`, downloaded `chat-wrapped-post.zip`.

### 4.7 Offline & SW Build Version (Check 7)
- Online once → SW registered (`scope: http://127.0.0.1:4174/`, `hasController: true`, cache `chat-wrapped-b5ed59ce99f1` with 52 entries).
- Offline reload → Sample (6 cards) → `Start over` → upload `sparse-no-emoji.txt` (6 cards) → export Card 1 PNG (`1080×1350`, opaque corners): all succeeded offline.
- Two consecutive `npm run build` runs with no code changes:
  - Build 1: `VERSION = 'e6e554c8bf6c'` (52 files, `buildId` `xd1-ZD5qnVgv4RW0mhYbi`)
  - Build 2: `VERSION = '2320d1d1d73b'` (52 files, `buildId` `jOSFAJbiQmTyqioVu22yl`)
  - `VERSION` is **not** identical across unchanged builds because Next generates a new random `buildId` per build, though every build gets a valid non-`'dev'` hash.

### 4.8 Performance (Check 8)

| Workload | 1× CPU | 4× CPU Throttling |
|---|---|---|
| Parse `100,001` lines (`big-100k.txt`) | **3,772 ms** | **5,964 ms** |
| Parse `300,000` lines (`big-300k.txt`) | **4,183 ms** | **4,970 ms** |
| Cancel `300,000` parse → Landing | **63 ms** (`0` cards after 2 s) | **212 ms** (`0` cards after 2 s) |
| `Download all 6 cards` (zip) | **5,792 ms** | **39,036 ms** |

---

## 5. Needs Real Phones (Cannot Be Proved in Desktop Chromium)

| Check | Repro steps | Pass when |
|---|---|---|
| Share sheet, cancel & gesture | Android Chrome & iPhone Safari: load sample → tap Share on Card 1 → cancel OS share sheet; tap Share again → pick WhatsApp | Cancel shows no `"Saved"`/`"Shared"` and saves no file. Second tap opens the OS share sheet on the first try with no gesture-timeout error. |
| Share all 6 | Same phones: tap `"Share all 6 cards"` | Android opens one share sheet with 6 PNGs; iOS shares 6 PNGs or falls back cleanly to `chat-wrapped-post.zip`. |
| In-app browsers | Send link in WhatsApp, Instagram DM, and Facebook Messenger; open inside each app | Yellow banner names the host app; `"Copy link"` works (or reveals selectable URL fallback); `"Open in Chrome"` opens Chrome on Android; `"Open in Safari"` opens Safari on iOS 17+. |
| First PNG fonts in Safari | iPhone Safari: sample → `"Download PNG"` on Card 1 → inspect in Photos | Headline renders in Space Grotesk (not San Francisco/Arial) on the very first download. |
| Install icons | Android Chrome `"Add to home screen"`; iOS Safari `"Add to Home Screen"` | Sharp icon without white square; launches standalone full-screen. |
| Offline after 1 visit | Visit once on mobile data → enable Airplane mode → reopen tab/PWA | Landing, sample, upload, and PNG export work offline. |
| Update after new deploy | Visit online, deploy a new build, revisit online | New build takes effect within 1–2 reloads without getting stuck on the old cache. |
| Hindi phone export | Phone set to Hindi: export a group chat (*Without media*) and upload | Times (`पूर्वाह्न`/`अपराह्न`) parse accurately; Hindi deleted/media lines are excluded from `topWords`/`longestMessage` (record exact strings if any leak). |
| iOS system lines | Export an iOS group chat containing `"added"` and `"subject changed"` lines | `"added"` lines are not counted as messages; group title comes from rename (confirms LRM marker handling). |
| Large `.zip` with media | Android export **with** media (200 MB+ `.zip`) | Reads only `_chat.txt` / `.txt` without crashing on a 3–4 GB RAM phone. |
| Older iOS (15 / 16.3) `.zip` | Drop a `.zip` on iOS < 16.4 (lacks `DecompressionStream`) | JSZip fallback parses `.zip` ≤ 150 MB or shows the plain-English `"too big"` error. |
| Mid-range phone speed | Upload a 100k-message export on a 4 GB Redmi/Realme Android | Cards render in ≤ 5 s with responsive UI and working Cancel. |
