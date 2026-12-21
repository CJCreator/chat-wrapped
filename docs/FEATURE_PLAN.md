# Feature Sprint Plan: Chat Wrapped v1.1

Written 21 Dec 2026. This is a plan only. Nothing outside this file has been changed.

**Short version:** 44 request bullets. 10 are already done, 13 are partly done and 21 are new. The work goes to 18 Wave 1 packages after a Wave 0 contracts step, then Gate 1, then Wave 2 (fixes, visual QA and the lead's final review). Every file has exactly one owner per wave.
- Nothing is committed or pushed: every push to `main` deploys the live site.
- No new npm dependencies.
- Raw messages never leave the worker.
- One decision needs the user: whether "The Ghost" and "Conversation Killer" ship (section 10).

---

## 0. Rules every agent follows (paste into every brief)

1. **Shared checkout, no git.** Run no git command at all, read-only ones included. Do not commit or push. Edit only the files your package owns (section 4). If you need a change in someone else's file, stop and report it. Do not make it yourself.
2. **Never run `next dev`, `next build`, `npm run build`, `npx tsc` or Playwright.** `next dev` rewrites `AGENTS.md`. Only the lead runs build, type-check, the full Vitest suite, the speed test and Playwright, at the gates. You may run only `npx vitest run <your own test files>`.
3. **Do not touch:** `AGENTS.md`, `README.md`, `docs/*` other than your own new file, `lib/export.ts`, `lib/readFile.ts`, `lib/errors.ts`, `lib/site.ts`, `app/layout.tsx` (the CSP stays exactly as it is), `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `package.json`, `package-lock.json`, `public/*`, `scripts/build-sw.mjs`, `scripts/strip-test-pages.mjs`, `components/RegisterServiceWorker.tsx`, `components/landing/ExportGuideModal.tsx`, `components/landing/ProgressCard.tsx`.
4. **No new npm dependencies.** Use only what is in `package.json` today, plus browser and Node built-ins.
5. **Before touching any Next.js API**, read the matching guide in `node_modules/next/dist/docs/`. This Next version differs from what models remember.
6. **Code rules:**
   - No placeholder TODOs and no dead code.
   - No hard-coded hex colours in components. Use `--c-*` variables in cards and Tailwind tokens on the page. Hex values live only in `lib/theme.ts` and `app/globals.css`.
   - User-facing copy is plain English and short.
   - Numbers go through `nf()` (Indian grouping: `1,00,000`).
7. **Privacy:** no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource` or `<link rel=prefetch>` in any new code. Chat text, names and mentions stay in the worker. Only stats that have been through `applyAnonymization` reach the page.
8. **Contracts in section 3 are frozen** after Wave 0. Do not rename existing fields, props, exports or selectors. Private helpers inside your own file are fine.
9. **Accessibility:**
   - Every new control is at least 44×44 px, has a visible focus ring (`focus-visible:outline-2 focus-visible:outline-offset-2`) and an accessible name.
   - Checkboxes and radios: the native input is visually hidden (`sr-only`, which keeps it focusable). The wrapping `<label>` is the 44 px target and carries a visible checked style (`has-[:checked]:` / `has-[:focus-visible]:` variants). E2E checks the label, not the input.
   - Small text in cards is never `--c-faint`.
   - In Pastel, `--c-a1-ink` text never sits on `--c-elev` or `--c-panel2`.
10. When you are done, report the files you changed, the tests you ran with their output, and anything you could not do.

---

## 1. Gap check (every request bullet against the code)

Legend: **Done**, **Partly** (what is missing), **New**.

| # | Bullet | Verdict | Evidence / what is missing |
|---|---|---|---|
| 1.1 | iOS and Android formats | Done | `lib/parse.ts:22-23` (`ANDROID_LINE`, `IOS_LINE`); tests `lib/parse.test.ts:36-57` |
| 1.2 | 12h / 24h | Done | `parse.ts:20-21` (`MERIDIEM` incl. Hindi, `TIME`), `:133`; narrow no-break space test `parse.test.ts:57` |
| 1.3 | dd/mm vs mm/dd from data (> 12 settles it) | Done | file vote `parse.ts:202-228` (rule at `:227`), per-line override `:117-135` |
| 1.4 | Still ambiguous → ask the user via a small selector | New | Today it silently defaults to day-first (`parse.ts:227`). Nothing reports the guess. |
| 1.5 | Multi-line messages | Done | `parse.ts:330`; test `parse.test.ts:70` |
| 1.6 | System lines (joins, leaves, encryption, deleted) | Done | `parse.ts:26-44`, `:261` |
| 1.7 | `<Media omitted>`, image/sticker/audio omitted | Done | `parse.ts:46` (`OMITTED`), `:47`, `:183-193`. Gap: iOS `Report.pdf • 3 pages document omitted` is not matched, because `OMITTED` is anchored at the start. |
| 1.8 | One-line parse summary | New | Nothing counts system lines for the page. |
| 1.9 | "Looks wrong? Change date format" | New | `parseChatText` cannot be forced to an order; the worker drops the `File` after parsing (`lib/session.ts:81-95`). |
| 1.10 | `isMedia` with a type (photo/sticker/voice/video/doc) | Partly | `isMediaOmitted` exists (`lib/types.ts:9`, `parse.ts:268`); there is no type |
| 1.11 | `hasLink` | Done | This is `containsLink` (`types.ts:10`, `parse.ts:269`). No duplicate field is added. |
| 1.12 | `mentions[]` | New | Also, `HIDDEN_CHARS` (`parse.ts:13`) strips U+2068/U+2069, the marks WhatsApp may wrap around `@Name`, before the line is read (`:315`) |
| 1.13 | Fixtures + tests per format variant | Partly | 8 fixtures (`fixtures/parse/*`, `parse.test.ts:192`). Missing: mentions, media-attached (Android `(file attached)`, iOS `<attached: …>`), an all-ambiguous file, and three rich chats for browser checks. |
| 2.1 | `ghostScore` / The Ghost | New | — |
| 2.2 | `conversationKiller` (≥ 20, else hide) | New | It mirrors starters (`lib/stats.ts:122-125`) |
| 2.3 | `mediaHoarder` with breakdown | Partly | per-sender `mediaCount` (`stats.ts:144-147`); no breakdown, because there is no media type |
| 2.4 | `linkDropper` | Partly | `linkCount` counts messages with a link (`stats.ts:143`), not URLs |
| 2.5 | `mostMentioned` | New | Depends on 1.12 |
| 2.6 | `duoOfTheYear` | New | — |
| 2.7 | `monthlyActivity` | New | — |
| 2.8 | `personalStats(member)` | Partly | Whole-chat versions exist (median reply `stats.ts:126-129,200-202`, starters `:122-125`, emoji `:158-160`, words `:162-165`, longest `:151-154`); there is nothing per member |
| 2.9 | Respect the date range; edge cases (2 people, < 10 messages, ties) | Partly | The range filter exists (`stats.ts:25-31`) and tie rules exist (`lib/format.ts:46-53` `crown`); new stats must follow them |
| 3.1 | English + Hindi/Hinglish stopwords | Partly | `lib/stopwords.ts` exists. Wrong for the brief: `bhai` and `yaar` are stopwords today (`stopwords.ts:26`), so "bhai" can never show. There are no Devanagari stopwords. |
| 3.2 | Keep slang (bhai, scene, chal) | Partly | `scene` and `chal` already survive. `bhai` does not (see 3.1). |
| 3.3 | Emoji separate from words | Done | words split on `[^\p{L}\p{M}]+` (`stats.ts:162`), emoji counted by grapheme (`:158-160`) |
| 3.4 | Collapse repeated letters ("hahahaha", "lolll") | New | `LAUGH_WORDS` (`stats.ts:11`) misses `lolll` and `LMAOOO`. "hahahaha" becomes a top word today. |
| 4.1 | Cover editor (name, photo, accent) | New | — |
| 4.2 | Web Share with files + PNG fallback | Done | `lib/export.ts:86-110`, `:134-141`; buttons in `components/results/CardBlock.tsx:101-118` |
| 4.3 | Installable PWA, offline app shell | Done | `public/manifest.webmanifest`, `public/sw.js`, `scripts/build-sw.mjs`, `components/RegisterServiceWorker.tsx:8`; offline E2E from the last sprint |
| 4.4 | "Verify it yourself" note + repo link | New | The landing footer (`components/landing/LandingHero.tsx:168-170`) has other copy; there is no link |
| 5.1 | Card 07 Group Awards with roasts | New | — |
| 5.2 | Card 08 Duo of the Year | New | — |
| 5.3 | Card 09 Year in Months | New | — |
| 5.4 | "Pick yourself" + personal card + "Share my card" | New | The page only holds anonymised stats; there is no worker message for it |
| 5.5 | Share all / Download all cover new cards, with include toggles | Partly | `downloadAll`/`shareAll` already take any list (`export.ts:113-141`). `ResultsView.tsx` hard-codes 6 (`:21`, `:33`, `:36`) and aborts the whole export if one `#card-n` is missing (`:81-83`). |
| 5.6 | Chatterbox "Others · 5 people" bug | Partly (cause found) | The card is right: it counts senders from `messagesBySender` (`ChatterboxCard.tsx:9-11`). With real data `memberCount` is the same set (`stats.ts:198`). **Cause:** `lib/sample.ts:26` says 14 members but `:29` lists only 10 senders, which sum exactly to 42,810. **Fix in `lib/sample.ts`** (W0). |
| D.1 | `npm test`, build, no console errors | Partly | Tests and build pass today; there is no console-error check in E2E |
| D.2 | Browser check with sample + 3 hand-made exports | New | The fixtures don't exist yet (FX) |
| D.3 | Screenshots of every new card, 3 themes × 2 formats, long name | New | QA, Wave 2 |
| D.4 | Zero network requests with chat content | Partly | `e2e/privacy.spec.ts:8` covers parsing only; new flows are not covered |
| R.1 | Privacy review of the diff | New | Lead, Wave 2 |
| R.2 | 100,000 messages: parse + stats under about 2 s, in a worker | Partly | Already in a worker (`workers/parse.worker.ts`, `lib/session.ts`). Last measured: 3,772 ms from file pick to cards in desktop Chromium (`docs/QA-SPRINT.md:156`), which includes reading and rendering. There is no stage timing and no gate. |
| R.3 | Accessibility: Pastel contrast, alt text and aria-labels on cards | New | Cards have no text alternative; the zoom button's name is the only label (`CardZoom.tsx:52`). The contrast failures are measured in 2.13. |
| R.4 | Summary in 5 bullets or fewer | New | Lead, Wave 2 |

The 44 bullets are 1.1–1.13, 2.1–2.9, 3.1–3.4, 4.1–4.4, 5.1–5.6, D.1–D.4 and R.1–R.4.
- **Done (10):** 1.1, 1.2, 1.3, 1.5, 1.6, 1.7 (one small gap), 1.11, 3.3, 4.2, 4.3.
- **Partly (13):** 1.10, 1.13, 2.3, 2.4, 2.8, 2.9, 3.1, 3.2, 5.5, 5.6, D.1, D.4, R.2.
- **New (21):** 1.4, 1.8, 1.9, 1.12, 2.1, 2.2, 2.5, 2.6, 2.7, 3.4, 4.1, 4.4, 5.1, 5.2, 5.3, 5.4, D.2, D.3, R.1, R.3, R.4.

Nothing that already works is rebuilt.

---

## 2. Design decisions (settled)

### 2.1 Where the new stats live and how they reach the cards

```
File ─▶ worker: readChatFile ─▶ parseChatText ─▶ messages (stay in the worker)
                                   │
            computeStats(messages, range)   ← one composition point, cached per range (session.ts:51-56)
              msgs = inRangeSorted(messages, range)    ← filtered and sorted ONCE
              ├─ existing stats (stats.ts)
              ├─ people      = peopleOf(rosterOf(messages), messagesBySender)   lib/range.ts
              ├─ awards      = computeAwards(msgs, messagesBySender)            lib/awards.ts
              ├─ duo         = duoOfTheYear(msgs)                               lib/duo.ts
              └─ months      = monthlyActivity(msgs)                            lib/months.ts
            personal = personalStats(messages, range, memberId)  lib/personal.ts, cached per range+id
            applyAnonymization({ ...stats, groupTitle, personal }, mode) ─▶ postMessage 'done' ─▶ page
```

- All new fields are **additive** on `ChatStatsView`. No existing field is renamed.
- Each new module takes `msgs`: non-system messages, inside the range, sorted by time. That is exactly what `computeStats` builds at `stats.ts:70`, so no module sorts 100,000 messages again. `personalStats` is the one exception: it takes all messages plus the range, because the member id comes from the whole file.
- New stat functions live in **new files**, so nobody but W0 edits `lib/stats.ts`.
- Word and emoji logic moves out of `stats.ts` into `lib/words.ts` (W0 moves it, keeping behaviour; F5 changes it). `stats.ts` is frozen after Wave 0.

### 2.2 Hide names: how every new field behaves

Rule: **every new field that carries a sender name is registered in `buildNameMap`** (`lib/anonymize.ts:37-53`). The fallback at `:124` (`map.get(n) ?? n`) returns the raw name for anything not registered, so registering is what prevents a leak. No new field carries free chat text except `personal.topWord`.

| Field | off | first | initials | mask |
|---|---|---|---|---|
| `people[].name`, `awards.*.sender`, `duo.a/b`, `personal.name` | as is | first name (suffix numbering as today) | initials | `Member N` |
| Phone-like names in any of those | `Member N` in every mode (as today) | ← | ← | ← |
| `people[].id`, `personal.id` | stable whole-file index, never a name | ← | ← | ← |
| `awards.*` numbers, `mediaHoarder.byType`, `duo.exchanges/sharePct`, `months.*` | as is | ← | ← | ← |
| `personal.topWord` | as is | `null` if the word is a name token | same as first | always `null` |
| `personal.favouriteEmoji` | as is | ← | ← | ← |
| Mentions | never leave the worker; only resolved counts on sender keys (2.3) | ← | ← | ← |
| Group title | as today | as today | as today | as today (`Our group chat`); a **custom cover title** overrides it in every mode (2.8) |

`Member N` numbering follows message counts in the current range (today's rule). So "Member 3" can change when the range changes. That is why selection uses `id`, never a name.

### 2.3 Mentions: extraction and resolution

**Extraction (parser, F1).** Mentions are read from the **raw** line, before `HIDDEN_CHARS` is stripped (`parse.ts:315` header line, `:330` continuation lines). Patterns, in order. `@` counts only at the start or after a character that is not a letter or digit, so emails are skipped.
1. `@⁨([^⁩]{1,64})⁩`: the exact name WhatsApp wraps in isolate marks.
2. `@(\+?\p{Nd}[\p{Nd} \-]{5,}\p{Nd})`: a phone number (at least 7 digits).
3. `@([\p{L}\p{M}][\p{L}\p{M}\p{Nd}._'’-]*(?: [\p{L}\p{M}][\p{L}\p{M}\p{Nd}._'’-]*){0,2})`: up to 3 words, trimmed later.

Stored as `ChatMessage.mentions` (raw strings without `@`). Messages with no mention share one frozen empty array, `NO_MENTIONS`, so 100,000 messages cost no extra arrays.

**Resolution (awards, F2), against the senders in the current range only:**
1. Normalise both sides: drop `~`, bidi marks and spaces at the ends, NFC, lower case.
2. Exact full-name match → that sender.
3. Mention with at least 7 digits: compare its last 10 digits with the last 10 digits of each phone-like sender → that sender.
4. Multi-word raw token (pattern 3): try its 3-, 2- and 1-word prefixes for an exact full-name match.
5. A single word that equals the first word of exactly one sender (≥ 3 letters, not a stopword or honorific) → that sender.
6. Anything else is **dropped**: not counted and never shown. A sender mentioning themselves is not counted. A member counts at most once per message.

Unresolved names never leave the worker, so a mentioned non-member can't leak. A member who never posts in the range can't win "Most Mentioned".

### 2.4 Personal card: protocol and identity

- **Identity.** `rosterOf(messages)` lists the non-system senders of the whole file in order of their first message, using file order rather than timestamps, so it does not change with the date format. A member's `id` is their index in that list. It stays the same across ranges, hide-name modes and a date-format re-read.
- **Chip list.** `stats.people` holds the members with at least 1 message in the current range, most messages first (ties alphabetical), each `{ id, name, messages }`, with names already hidden.
- **New worker message:** `{ type: 'member', requestId, memberId: number | null }`.
  - The session stores `memberId`.
  - If a parse is running, it waits.
  - Otherwise it calls `publish()`, which adds `personal` to the normal `'done'` message.
  - There is no separate reply type, so the `requestId` filter (`useWrapped.ts:42`) keeps working, and range or hide-name changes re-render the personal card for free.
- **Session cache:** `personalCache: Map<`${range}:${id}`, PersonalStats | null>`, cleared on every new parse or re-read.
- **The page** holds only `person: number | null`, in hook memory. It is cleared by "Start over", a new file and Cancel.
- **Re-render:**
  - range change → `publish` computes or reuses `personal` for the new range;
  - hide-name change → `anonymize` re-runs on the cached personal stats;
  - date-format change → the session keeps `memberId` and recomputes after the re-read.
- **Member with no messages in the new range:** `personal.messages = 0`. The card shows "{name} didn't post in this range. Try All time."
- **Sample mode** (no worker, `useWrapped.ts:82-103`):
  - The picker is shown.
  - `lib/sample.ts` exports `samplePersonal(id)`, built from the sample's own numbers, and the hook calls `applyAnonymization({ ...sampleStats, personal: samplePersonal(id) }, mode)`.
  - The parse summary and the date-format control are hidden for the sample (`report` is `null`).

### 2.5 Date format override and the parse summary

- **Detection** stays as today (`parse.ts:202-228`). `ParsedChat` gains `dateOrder: 'dmy' | 'mdy'` and `dateOrderSource`:
  - `'detected'`: some first number was over 12 (→ dmy), or only second numbers were (→ mdy);
  - `'assumed'`: no number settled it, so day-first was guessed;
  - `'chosen'`: the user picked it;
  - `'not-needed'`: every header was `yyyy-mm-dd`.
- **Forcing.** `parseChatText(text, fileName, onProgress?, options?: { dateOrder?: DateOrder })`. A forced order replaces the file-wide default only. The per-line override still applies, because a number over 12 cannot be a month.
- **Re-read without the page holding text.**
  - The session keeps the `File` it was given in `parse`. A `File` is a handle to disk-backed data, not the text, so it costs almost no memory.
  - New `WorkerIn { type: 'reparse', requestId, dateOrder }`: the session clears its messages and caches first (so peak memory equals the first parse), re-reads the same `File`, and parses with `{ dateOrder }`. It keeps range, mode and `memberId`.
  - Cancel, "Start over" (worker terminated) and a new `parse` drop the `File`.
- **Page behaviour during a re-read.** Results stay on screen with `pending = true` ("Updating cards…", controls locked, as today). There is no switch back to the progress screen, so cover edits and include toggles survive. An error goes to the normal error screen.
- **The summary report.**
  - `summarize(parsed)` in `lib/summary.ts` makes one O(n) pass over the kept messages, run by the session after each parse.
  - It is sent on every `'done'` as `report`.
  - It covers the whole file, not the range: the line describes what was read.

  | Number | Definition |
  |---|---|
  | `messages` | kept messages that are not system lines (media included) |
  | `members` | distinct senders of those |
  | `media` | those with `isMediaOmitted` |
  | `systemLines` | kept entries with `isSystemMessage` (joins, leaves, encryption notice, deleted messages, missed calls, text before the first date) |
  | `olderSkipped` | `totalFound − kept` (beyond the newest 1,00,000) |

- **Copy** (media messages count as messages on every card, `stats.ts:112` before `:144`, so they are not called "skipped"):
  > Read 12,345 messages from 14 members (1,034 media). Skipped 210 system lines.

  Add "Only the newest 1,00,000 were read." when `olderSkipped > 0`. Leave out "(N media)" when it is 0. Use singular forms for 1.
- **Selector states (`ParseSummary`):**
  1. `not-needed`: summary only.
  2. `detected` / `chosen`: summary plus a 44 px text button "Looks wrong? Change date format".
  3. Open: radio group "Date format" with "Day first (31/12/24)" and "Month first (12/31/24)", the current one checked. Picking the other calls `onDateOrderChange`; picking the current one closes the group.
  4. `assumed`: open from the start, above the radios `[data-date-order-notice]`: "Every date in this chat could be read either way, so we guessed day first."
  5. While `pending`: radios disabled.

### 2.6 Media type detection (`ChatMessage.mediaType`)

`mediaType: MediaType | null` with `MediaType = 'photo' | 'video' | 'sticker' | 'voice' | 'doc' | 'other'`.
- `null` for every message that is not media.
- `isMediaOmitted` keeps its wider meaning, which includes polls, locations, `null` and "Waiting for this message".

| Type | Android without media | Android with media (`… (file attached)`) | iOS without media | iOS with media (`<attached: …>`) | Hindi (existing fixtures) |
|---|---|---|---|---|---|
| photo | — | `IMG-…`; or `.jpg .jpeg .png .heic` | `image omitted`, `photo omitted` | `-PHOTO-`; or same extensions | — |
| video | — | `VID-…`; or `.mp4 .mov .3gp` | `video omitted`, `GIF omitted` | `-VIDEO-`, `-GIF-`; or same extensions | — |
| sticker | — | `STK-…` (`.webp`) | `sticker omitted` | `-STICKER-`; or `.webp` | — |
| voice | — | `PTT-…`, `AUD-…`; or `.opus .m4a .mp3 .aac .ogg` | `audio omitted` | `-AUDIO-`; or same extensions | — |
| doc | — | `DOC-…`; or `.pdf .doc(x) .xls(x) .ppt(x) .txt .csv .zip` | `document omitted`, including `Name.pdf • 3 pages document omitted` (new match, also sets `isMediaOmitted`) | other extensions above | — |
| other | `<Media omitted>` | any other `(file attached)` except `.vcf` | — | any other `<attached: …>` | `<मीडिया शामिल नहीं>`, `<कुछ मीडिया शामिल नहीं>`, any other `<…>` placeholder |
| `null` (not media, still `isMediaOmitted`) | `null`, `Waiting for this message…`, `POLL:`, `location: https://maps.google.com/…`, `live location shared`, `….vcf (file attached)`, `Contact card omitted` | | | | |

Honest limit: Android "Without media" exports, the option the guide tells people to choose, say only `<Media omitted>`. So the breakdown is mostly an iOS and with-media feature. The card falls back to the total (2.10).

### 2.7 Word analysis: exact changes from today

1. **Stopwords (`lib/stopwords.ts`):**
   - Remove `bhai` and `yaar` from `hinglishStopwords` (`:26`), so slang shows. `scene` and `chal` are already allowed.
   - Add common Hinglish spellings: `nhi nai kr krna kro rha rhi rhe gaya gayi gaye gya diya kiya hoga hogi karke karta karti karte sakta sakte sakti chahiye unka uska iska apne wale isko usko unko jo jaise waise tujhe hume humein tumhe acha thik okk hmm soo`.
   - Add a Devanagari list: `है हैं तो के का की को से भी नहीं क्या में और था थी थे हो हूँ ये वो कि पर ही तुम आप मैं हम एक कर रहा रही रहे गया गई`.
   - New export `nameHonorifics`: `bhai bhaiya bhaiyya didi sir madam maam uncle aunty anty bro sis dada chacha mama mami kaka kaki ji`. Name hiding ignores these as name parts, so a contact saved as "Rohan Bhai" does not turn every "bhai" into Rohan's alias or remove "bhai" from top words (`anonymize.ts:89`).
2. **Tokens (`lib/words.ts`)**, in this order, per word:
   1. Remove links, lower-case and split on `[^\p{L}\p{M}]+` (as today, so emoji and digits never become words).
   2. **Laugh shapes** become one canonical token and are **left out of top words**, because laughs already have their own stat (`laughScores`, "Funniest member"):
      - `/^(?:h+[aeiu]+){2,}h*$|^(?:a+h+){2,}a*$/` → `haha` (catches hahahaha, hehe, ahahah)
      - `/^l+o+l+(?:o+l+)*$/` → `lol` (lolll, lolol)
      - `/^l+m+f*a+o+$/` → `lmao` (LMAOOO)
      - `/^r+o+f+l+$/` → `rofl`
   3. **Repeated letters:** a word containing a run of 3 or more identical letters is kept aside. At the end it is merged into its 1-letter or 2-letter form, whichever appeared more often as a plain word in the same chat; on a tie or when neither appeared, the 2-letter form wins.
      - So "bhaaaai" → "bhai", "goooood" → "good", "sooo" → "so" (a stopword, dropped).
      - Words with double letters ("good", "letter", "coffee") are never touched.
   4. The minimum length of 3 and the stopword check apply after merging.
3. **`laughCount(content)`** uses the same laugh shapes plus 😂🤣😭💀, so "lolll" and "LMAOOO" finally count once each. This changes `laughScores` slightly. F5 updates the affected fixture numbers.
4. **Emoji** stays as today (`stats.ts:16-17`). Speed: segment graphemes only when the message has a character above U+00A8 (`/[^\x00-\xA8]/`). Pure-ASCII messages skip `Intl.Segmenter`.

### 2.8 Cover editor

- **State:**
  - `cover: CoverOptions = { title: '', photo: null, accent: null }` lives in `ResultsView` (page memory only).
  - A `coverRev` counter goes up on every edit.
  - It is lost on "Start over", which is intended. It survives range, theme, format, hide-name and date-format changes, because `ResultsView` stays mounted.
- **Title:**
  - A text field labelled "Group name on cards", at most 60 graphemes; its placeholder is the current (possibly masked) `stats.groupTitle`.
  - A non-empty trimmed title replaces the title on card 1, in the card's label and in the results `h1`.
  - **In every mode, Full mask included:** the user typed it on purpose, and it lets masked users name the group safely.
  - In mask mode a hint under the field reads "Full mask is on. What you type here will show on the cards."
- **Photo:**
  - `<input type=file accept="image/*">` labelled "Group photo" (`data-testid="cover-photo-input"`).
  - `lib/photo.ts` `coverPhotoFromFile(file)`:
    1. Reject files over 15 MB.
    2. Create an object URL and decode it in an `Image`.
    3. Draw a centre-cropped 540×540 square on a canvas.
    4. Return `toDataURL('image/jpeg', 0.88)`.
    5. **Revoke the object URL in `finally`**, straight away.
  - The card gets a `data:` URL, never a `blob:` URL. html-to-image fetches every image source that is not `data:` (`node_modules/html-to-image/lib/embed-images.js:808-825` → `dataurl.js:58` `fetch(url)`). The page's `connect-src 'self'` (`app/layout.tsx:45`) does not allow `blob:`, so a blob image would break export. `data:` images are copied inline, and `img-src` already allows `data:`. The CSP does not change.
  - Nothing is uploaded, and no object URL outlives the decode.
  - Copy:
    - too big: "That photo is too big. Pick one under 15 MB."
    - unreadable (for example HEIC outside Safari): "That photo couldn't be opened. Try a JPG or PNG."
    - "Remove photo" clears it.
- **Photo on card 1:** in Post, a 28 px circle replaces the 💬 in the title strip (it cannot clip); in Story, a 96 px circle sits above the strip. `alt=""`, because the card's label says "with your group photo".
- **Accent:**
  - Eight preset swatches (`ACCENT_PRESETS` in `lib/theme.ts`, each a 44×44 radio button) plus "Custom colour" (`<input type=color>` sized `h-11 w-11`) and "Reset colour".
  - It applies to **every card**, so the set stays consistent.
  - `accentVars(hex, theme)` in `lib/color.ts` returns overrides for `--c-a1`, `--c-a1-ink`, `--c-on-a1` and `--c-panel1`. `ResultsView` puts them as inline style on the same wrapper that carries `data-theme` (`CardBlock.tsx:93`), so export picks them up the same way it picks up the theme.
  - **Contrast guard:**
    - `--c-on-a1` is whichever of the theme's `ink` or `card` contrasts more with the picked colour. If neither reaches 4.5:1, the fill's HSL lightness moves 2 % at a time until it does.
    - `--c-a1-ink` is the picked colour if it reaches 4.5:1 on `card`, `elev` and the new `panel1`; otherwise its lightness moves toward the theme's `ink` 2 % at a time until it does.
    - `--c-panel1` is the picked colour mixed 14 % into `card`, computed in JS (no `color-mix()`). Cards 5 and 6 draw `ink`, `mut` and `faint` text on panel1 (`AlwaysOnCallCard.tsx:39,41,54,56`, `HallOfFameCard.tsx:18,21`). If any of those three falls below 4.5:1 on the mixed panel, the mix drops 2 % at a time, down to 0, until all pass. `--c-a1-ink` is then checked against the final panel.
    - `adjusted: true` shows "Adjusted slightly so text stays readable."
- **Cache:** the card cache key becomes `${n}-${format}-${theme}-${version}-${coverRev}` (`CardBlock.tsx:35`), so no stale PNG survives an edit.

### 2.9 Card numbering, ids, selectors, export

| No. | id | Eyebrow | Accent | Headline | Title (button names) | Hero marker |
|---|---|---|---|---|---|---|
| 7 | `#card-7` | `07 · Group Awards` | a3 | "The group awards." | Group awards | `[data-awards]`, rows `[data-award="ghost\|killer\|media\|links\|mentions"]` |
| 8 | `#card-8` | `08 · Duo of the Year` | a2 | "Duo of the year." | Duo of the year | `[data-duo]` |
| 9 | `#card-9` | `09 · Year in Months` | a1 | "The year, month by month." | Year in months | `[data-months]`, bars `[data-month-bar]`, busiest bar `[data-busiest]` |
| 10 | `#card-10` | `10 · Your Year` | a1 | "Your year in the chat." | Your year | `[data-personal]` |

- Cards 1–9 always render, with empty states inside; a card is never hidden. Card 10 renders only while a member is picked.
- **Include toggles:**
  - Each card block gets a checkbox "Include {Title}" (`[data-include-toggle="{n}"]`, 44 px label).
  - The default is `cardHasContent(n, stats)`: cards 1–6 always; 7 when any award is not null; 8 when `duo` is not null; 9 when there are months; 10 when `personal?.messages > 0`.
  - A user choice overrides the default for that card until "Start over".
- **Bulk buttons:**
  - "Download all {k} cards" / "Share all {k} cards" when every rendered card is included;
  - otherwise "Download {k} cards" / "Share {k} cards" ("1 card" when k = 1);
  - disabled when k = 0, with the status line "Pick at least one card."
  - The job list is built once from the included cards in number order. A missing element is skipped, not a reason to abort (replaces `ResultsView.tsx:81-83`).
- **Files:**
  - PNG `wrapped-{n}-{format}.png` (n = 1…10);
  - zip `chat-wrapped-{format}.zip` (unchanged).
  - `lib/export.ts` needs no change: `downloadAll`, `shareAll` and `CardJob` already take any list (`export.ts:113-141`), and `shareAll` falls back to the zip when `canShare` refuses 10 files.
- **Personal card buttons:**
  - visible text and accessible name "Share my card";
  - "Download Your year as PNG";
  - "Open Your year full screen".

### 2.10 Sparse-data rules (follow `crown`, `lib/format.ts:46-53`: highest value, ties alphabetical, `null` below the minimum)

| Item | Shown when | Otherwise | 2-person chat | Ties |
|---|---|---|---|---|
| The Ghost | ≥ 3 members; candidate has ≥ 10 own messages and ≥ 30 chances; best `ignoredPct` ≥ 20 | row hidden | hidden (it would just accuse the other person) | more chances, then alphabetical |
| Conversation Killer | candidate ≥ 10 own messages; winner ≥ 20 kills | hidden | shown | alphabetical |
| Media Hoarder | winner ≥ 5 media messages (`mediaType !== null`) | hidden | shown | alphabetical |
| Link Dropper | winner ≥ 3 URLs | hidden | shown | alphabetical |
| Most Mentioned | ≥ 3 members; winner ≥ 3 resolved mentions | hidden | hidden | alphabetical |
| Card 07 | ≥ 1 award | `Empty`: "Not enough drama for awards yet. Check back after a few hundred messages." | — | — |
| Duo (card 08) | ≥ 2 members and best pair ≥ 5 exchanges | `Empty`: "No proper back-and-forth yet. Someone start a debate." | caption "Just the two of you. Obviously." | alphabetical pair key |
| Months (card 09) | ≥ 1 month | `Empty`: "No messages in this range, so no months to show." | normal | busiest and quietest: earliest month |
| Quietest month | series has ≥ 3 months, quietest taken among **full months only** (every month except the series' first and last, which are usually partial: latest-year touches 13 calendar months, `stats.ts:29`), and its count < busiest | no "went quiet" callout | normal | earliest |
| Months over 24 | the card shows the newest 24 bars and adds "Last 24 months shown"; busiest and quietest come from the whole series | — | — | — |
| Personal card | member picked | not rendered | normal | rank ties: alphabetical |
| Personal fields | median reply needs ≥ 3 replies; others need ≥ 1 data point | that row is hidden (no dashes, no zeros) | normal | — |
| Members with < 10 messages | can win Media, Links and Mentions (counts), never Ghost or Killer (rates) | — | — | — |

**Post layout guard (card 07):** five rows with roasts can pass 330 px. In Post, roasts are dropped from the bottom row up until the body fits; Story always shows all roasts. The clip spec (section 3.9) proves it.

### 2.11 Roast and caption copy (W0 writes `lib/roasts.ts` with exactly these lines)

The line is picked deterministically with `pickLine(lines, value)`, where index = value mod length. So the preview and the exported PNG always match, and nothing is random. Lines never name anyone and never use a pronoun, so they read the same with "Member 3".

| Award (row title) | Stat line | Roast lines |
|---|---|---|
| The Ghost 👻 | "Didn't reply within a day to {pct}% of messages" | "Present. Silent. Mysterious." · "Replies are coming. Any day now." · "Here in spirit, mostly." · "Keeps the group guessing, one unanswered message at a time." |
| Conversation Killer 💤 | "Last word before {n} long silences" | "Says one thing and the chat takes a long nap." · "Has the last word, then hours of peace and quiet." · "Not a killer, just a very effective full stop." · "Their goodnight texts really mean goodnight." |
| Media Hoarder 📸 | "{n} media messages", or the top 3 non-zero types other than "other", e.g. "610 photos · 380 stickers · 170 voice notes" | "Why type a sentence when a sticker will do?" · "Phone storage: full. Regrets: none." · "Single-handedly keeping the gallery busy." |
| Link Dropper 🔗 | "{n} links shared" | "Drops a link, walks away. Homework for everyone." · "The group's unofficial newsletter." · "Opens tabs so nobody else has to." |
| Most Mentioned 📣 | "Tagged {n} times" | "The group's favourite search term." · "When in doubt, tag this one." · "Gets summoned more than the group admin." |

- **Duo captions:**
  - pairs: "Basically a group chat inside the group chat." · "The rest of the group is just the audience." · "The chat's most reliable double act."
  - 2-person chat: "Just the two of you. Obviously."
- **Months callouts:**
  - "Peak month: {Mon} · {n} messages";
  - "Went quiet in {Mon} · {n} messages";
  - for a count of 0: "Total silence in {Mon}."
  - `{Mon}` includes the year when the series spans more than one calendar year.

The Ghost's stat line says "didn't reply within a day", never "left on read": exports carry no read receipts.

### 2.12 Algorithms and speed (every new stat O(n) or O(n log n))

`msgs` = sorted, in range, no system lines. `T[i]` = timestamp in ms.

- **Ghost (O(n log n)):** "a chance" is a message from someone else sent within 24 h after one of M's own messages, so M was active. It is "ignored" if M sent nothing in the 24 h after it.
  - Count per gap between M's consecutive messages at indices p < q (q = n after M's last message, with `T[n] = +∞`). Every message strictly between p and q is from someone else.
  - `cut = upperBound(T, T_last − 24h)`: messages in the final 24 h of the range are left out, because a reply could fall outside it.
  - `chanceEnd = min(q, upperBound(T, T[p] + 24h), cut)`
  - `ignoredEnd = min(chanceEnd, lowerBound(T, T[q] − 24h))`
  - `chances += max(0, chanceEnd − p − 1)`; `ignored += max(0, ignoredEnd − p − 1)`
  - M's own message indices are collected in one pass, and each gap costs 2 binary searches. In total that is n binary searches, never n × members.
- **Conversation killer (O(n)):** for each i < n − 1 with `T[i+1] − T[i] ≥ 6 h`, `kills[msgs[i].sender]++`. The last message in the range does not count.
- **Duo (O(n)):**
  1. Collapse runs by the same sender into turns `{sender, firstT, lastT}`.
  2. For k ≥ 2, the turns form an exchange when the senders of turns k−2 and k match (A), turn k−1 is a different sender (B), and `turn[k].firstT − turn[k−2].lastT ≤ 10 min`. Count it for the pair key `min(A,B) + '\u0000' + max(A,B)`.
  3. `sharePct = round(100 × pair / all exchanges)`.
  4. `a` is the member of the pair with more messages in the range (ties alphabetical).
- **Months (O(n)):** local-time `YYYY-MM` keys, filled with zeros from the first to the last month.
- **Mentions (O(n + mentions)):** the sender lookup maps (full name, last-10 digits, unique first word) are built once per call.
- **Media / links (O(n)):** one pass. URLs are counted with `/(?:https?:\/\/|www\.)\S+/gi` (a message with 3 links counts 3).
- **Personal (O(n log n)):** one filter + sort + one pass for the member, plus a word tally over their messages only. Cached per range and id.
- **People (O(n)):** the roster pass plus a sort over members.

**Speed gate (measured, see Gate 1):** `lib/perf.test.ts` runs only with `PERF=1`. It builds 100,000 messages inline, the way `parse.memory.test.ts` does:
- 40 senders, including "Priyadarshini Venkataraghavan" and `+91 98765 00001`
- 5 % media lines of mixed kinds, 3 % links, 2 % mentions (`@⁨Name⁩` and `@919876500001`)
- Hinglish words, laughs and emoji
- 400 days with daily bursts and night gaps

It prints the median of 3 runs per stage and asserts these budgets (Node on the lead's machine):

| Stage | Budget |
|---|---|
| `parseChatText` 100,000 lines | ≤ 1,000 ms |
| `computeStats(latest-year)`, old and new together | ≤ 700 ms |
| of which `computeAwards` | ≤ 120 ms |
| of which `duoOfTheYear` | ≤ 40 ms |
| of which `monthlyActivity` | ≤ 30 ms |
| of which `peopleOf(rosterOf())` | ≤ 20 ms |
| word tally over all messages (`createWordTally`) | ≤ 250 ms |
| `personalStats` for the top sender | ≤ 150 ms |
| `applyAnonymization`, each mode | ≤ 50 ms |
| **parse + computeStats + anonymize, total** | **≤ 2,000 ms** |

- W0 writes this test against today's code and records the **baseline** at Gate 0. If the baseline total is already over 1,500 ms, F1 and F5 also do the speed steps in their briefs.
- The browser guard is in E2E: from file pick to `#card-1` visible, at most 4,000 ms in desktop Chromium. That is a no-regression guard against the 3,772 ms in `docs/QA-SPRINT.md:156`, which includes reading and rendering.
- Phones are in section 8.
- Parsing and every stat already run in the worker (`workers/parse.worker.ts`). All new stats stay there; nothing new runs on the main thread.

### 2.13 Accessibility

**Contrast today (WCAG ratios, computed from `lib/theme.ts`; text needs 4.5:1):**

| Theme | Fails |
|---|---|
| Pastel | `faint` 3.94 card / 3.40 elev / 3.50 panel1 / 3.29 panel2; `mut` on panel2 4.39; `a1-ink` 4.28 elev / 4.15 panel2 |
| Dark | `faint` 2.88 card / 2.43 elev / 2.58 panel1 / 2.74 panel2; `a2-ink` 4.41 card / 3.73 elev / 3.95 panel1 / 4.20 panel2 (used for the 11 px eyebrow on cards 2, 6 and 8) |
| Neon | `faint` 4.21 panel1 |
| Page (always dark tokens) | `text-faint` #53656F on `bg`, about 2.9; used by the landing footer (`LandingHero.tsx:168`) |

These hit existing text: the card stamp "100% on-device" (`CardShell.tsx:30`), NightOwl day and axis labels (`NightOwlCard.tsx:31,55`) and the 11 px "starts · replies" lines (`AlwaysOnCallCard.tsx:41,56`).

**Fix (F9), by token, so no card file changes:**
- Move only the lightness of `faint`, `mut`, `a1Ink` and `a2Ink` where they fail, by the smallest step that reaches 4.5:1 on `card`, `elev`, `panel1` and `panel2` of that theme.
- Change `lib/theme.ts` and `app/globals.css` together.
- `lib/theme.contrast.test.ts` proves it:
  - every text token (`ink mut faint a1Ink a2Ink a3Ink a2Soft`) is ≥ 4.5 on those 4 surfaces in all 3 themes;
  - `onA1/a1` and `onA3/a3` are ≥ 4.5;
  - every `--c-*` value in `globals.css` equals `THEMES`, read from the CSS text, so the mirror can't drift.
- The page footer copy moves from `text-faint` to `text-mut` (F8b).
- **New page controls in Pastel:** the page itself always uses the dark `--color-*` tokens (`globals.css:4-16`), because `data-theme` only switches the card `--c-*` variables. So "controls in Pastel" means the dark page pairs. `theme.contrast.test.ts` also checks the pairs the new controls use: `mut`/`card`, `mut`/`bg`, `ink`/`elev`, `bg`/`green` (selected chip and radio text), and `ink`/`card`. Each must be ≥ 4.5.
- Graphics (bars, heat cells, month bars) need 3:1 against `card`. Card 09 normal bars use `--c-a2-soft` and the busiest bar `--c-a1-ink`; both pass in all themes. Pastel `--c-a2` is 2.57, so it is not used for bars.

**Text alternatives:**
- `CardShell` gains a required `label` prop. The card root becomes `role="img" aria-label={label}`, so its content reads as one picture with alt text.
- `CardZoom`'s button keeps its frozen name "Open {T} full screen" and adds `aria-describedby="card-{n}"`, so the label is read as its description.
- A label says only what the card visibly shows, after name hiding: the same names, title, emoji and top words, and never the longest message's text (its length only). So a label can never reveal more than the PNG does.

| Card | Label template |
|---|---|
| 1 | "Overview card for {title}: {total} messages, {activeDays} active days, {members} members[, with your group photo]." |
| 2 | "Chatterbox card: top senders {n1} with {c1}, {n2} with {c2}, {n3} with {c3}[; others {k} people]." |
| 3 | "Night owl card: peak hour {hour}, busiest day {day}, longest streak {n} days." |
| 4 | "Vibe check card: top emojis {e1 e2 e3}[; funniest member {name}][; top words {w1, w2, w3}]." |
| 5 | "Always on call card: [chat reviver {name} with {n} restarts][; fastest responder {name}, median reply {dur}]." |
| 6 | "Hall of fame card: [longest message by {name}, {n} characters][; longest silence {gap}, broken by {name}]." |
| 7 | "Group awards card: The Ghost {name}; Conversation Killer {name}; …" (shown awards only) |
| 8 | "Duo of the year card: {a} and {b}, {n} back-and-forth exchanges, {pct}% of all." |
| 9 | "Year in months card: {n} months; peak {Mon} with {c} messages[; went quiet in {Mon} with {c}]." |
| 10 | "Your year card for {name}: {n} messages, {pct}% of the chat, number {rank} of {of}[; …]." |
| any empty | "{Card name} card: not enough data yet." |

The cover photo in the editor preview has `alt="Group photo preview"`. The month chart is `aria-hidden` (the label carries its data). The chip row is `role="group" aria-label="Who are you?"`, with `aria-pressed` buttons. The date control is a native radio group in a `fieldset` with `legend` "Date format".

### 2.14 Chatterbox "Others" bug

- **Root cause:** sample data, not the card (section 1, 5.6).
- **Fix in `lib/sample.ts` (W0):** add 4 senders and rebalance, so 14 keys still sum to 42,810: Arjun 1,500 → 1,200, Sara 1,360 → 960, plus Priyadarshini Venkataraghavan 400, Kiara 160, Reyansh 90, Myra 50. The sample now also exercises the long name on the real results page.
- The card stays as it is. Switching it to `memberCount − 5` would make the label disagree with its own bar and percentage.
- **Tests:**
  - `lib/sample.test.ts` (W0): the keys count equals `memberCount`; the values sum to `totalMessages`; `weekHourCounts` column sums equal `hourlyCounts`; `people` ids are unique and cover 14 members; `mediaHoarder.count` equals the winner's `mediaCount` and `byType` sums to it; `linkDropper.count` ≥ that sender's `linkCount` (URLs vs messages with a link).
  - E2E: on the sample, `#card-2 [data-others-row]` contains "9 people".

---

## 3. Contracts (W0 writes them; frozen afterwards)

### 3.1 `lib/types.ts` (additive only)

```ts
export type MediaType = 'photo' | 'video' | 'sticker' | 'voice' | 'doc' | 'other';
export type DateOrder = 'dmy' | 'mdy';
export type DateOrderSource = 'detected' | 'assumed' | 'chosen' | 'not-needed';

export interface ChatMessage {
  // …existing 7 fields unchanged (isMediaOmitted = "is media", containsLink = "has link")…
  /** Kind of media; null for every message that is not a photo, video, sticker, voice note or document (see FEATURE_PLAN 2.6). */
  mediaType: MediaType | null;
  /** Raw @-mentions without "@", in order. One shared frozen empty array when none. Never leaves the worker. */
  mentions: readonly string[];
}

export interface ParseOptions { dateOrder?: DateOrder }
export interface ParsedChat {
  messages: ChatMessage[]; groupTitle: string; totalFound: number;   // unchanged
  dateOrder: DateOrder;
  dateOrderSource: DateOrderSource;
}
/** Whole-file numbers for the one-line summary. Never range-limited, never contains names. */
export interface ParseReport {
  messages: number; members: number; media: number; systemLines: number; olderSkipped: number;
  dateOrder: DateOrder; dateOrderSource: DateOrderSource;
}

/** id = index in the whole-file roster (order of first message). Stable across ranges, modes and re-reads. */
export interface Person { id: number; name: string; messages: number }
export interface GhostAward { sender: string; ignoredPct: number; ignored: number; chances: number }
export interface CountAward { sender: string; count: number }
export interface MediaAward { sender: string; count: number; byType: Record<MediaType, number> }
export interface GroupAwards {
  ghost: GhostAward | null; killer: CountAward | null; mediaHoarder: MediaAward | null;
  linkDropper: CountAward | null; mostMentioned: CountAward | null;
}
export interface Duo { a: string; b: string; exchanges: number; sharePct: number }
export interface MonthCount { month: string /* 'YYYY-MM', local time */; count: number }
export interface MonthlyActivity { counts: MonthCount[]; busiest: MonthCount | null; quietest: MonthCount | null }
export interface PersonalStats {
  id: number; name: string; messages: number; sharePct: number; rank: number; of: number;
  medianReplySeconds: number | null; chatsStarted: number; peakHour: number | null;
  favouriteEmoji: { emoji: string; count: number } | null;
  topWord: { word: string; count: number } | null;
  longestMessageLength: number | null; // graphemes; never the text
}

export interface ChatStatsView extends ChatStats {
  // …existing fields unchanged…
  /** Members with ≥ 1 message in this range, most messages first, ties alphabetical. */
  people: Person[];
  awards: GroupAwards;
  duo: Duo | null;
  months: MonthlyActivity;
  /** Filled only while a member is picked. */
  personal: PersonalStats | null;
}

/** Cover editor state. photo is always a data: URL (never blob:). accent is '#rrggbb'. Page memory only. */
export interface CoverOptions { title: string; photo: string | null; accent: string | null }
export interface CardProps { stats: ChatStatsView; nameOf: (sender: string) => string; format?: CardFormat; cover?: CoverOptions }

export type WorkerIn =
  | { type: 'parse'; requestId: number; file: File; range: DateRange; anonymizeMode: AnonymizeMode }   // unchanged
  | { type: 'range'; requestId: number; range: DateRange }                                              // unchanged
  | { type: 'anonymize'; requestId: number; mode: AnonymizeMode }                                       // unchanged
  | { type: 'member'; requestId: number; memberId: number | null }
  | { type: 'reparse'; requestId: number; dateOrder: DateOrder }
  | { type: 'cancel' };

export type WorkerOut =
  | { type: 'progress'; requestId: number; pct: number; count: number }
  | { type: 'done'; requestId: number; messages: number; stats: ChatStatsView; report: ParseReport }
  | { type: 'error'; requestId: number; message: string; code: ChatFileErrorCode };
```

`types/chat.ts` re-exports every new type.

### 3.2 New library modules (W0 creates; signatures frozen)

```ts
// lib/range.ts: W0 writes in full (moved from stats.ts:21-31, plus roster), with lib/range.test.ts
export const DAY_MS: number; export const HOUR_MS: number;
export function dayIndex(d: Date): number;
export function inRange(messages: ChatMessage[], range: DateRange): ChatMessage[];        // non-system, in range (today's rule)
export function inRangeSorted(messages: ChatMessage[], range: DateRange): ChatMessage[];  // inRange + one stable sort by time
export function rosterOf(messages: ChatMessage[]): string[];                              // non-system senders, file order of first message
export function peopleOf(roster: string[], messagesBySender: Record<string, number>): Person[];

// lib/words.ts: W0 moves today's word, laugh and emoji code here unchanged in behaviour; F5 changes internals
export interface WordTally { add(content: string): void; top(n: number): { word: string; count: number }[] }
export function createWordTally(): WordTally;
export function laughCount(content: string): number;
export function forEachEmoji(content: string, visit: (emoji: string) => void): void;

// lib/awards.ts (F2). msgs = inRangeSorted output.
export function ghostScores(msgs: ChatMessage[]): Record<string, { ignored: number; chances: number }>;
export function conversationKills(msgs: ChatMessage[]): Record<string, number>;
export function mentionCounts(msgs: ChatMessage[]): Record<string, number>;   // resolved members only (2.3)
export function computeAwards(msgs: ChatMessage[], messagesBySender: Record<string, number>): GroupAwards;

// lib/duo.ts (F3)
export function duoOfTheYear(msgs: ChatMessage[]): Duo | null;
// lib/months.ts (F3)
export function monthlyActivity(msgs: ChatMessage[]): MonthlyActivity;
// lib/personal.ts (F4)
export function personalStats(messages: ChatMessage[], range: DateRange, id: number): PersonalStats | null; // null when id is outside the roster

// lib/summary.ts: W0 writes in full; F7 owns the test
export function summarize(parsed: ParsedChat): ParseReport;

// lib/roasts.ts: W0 writes in full from 2.11, with lib/roasts.test.ts
export type AwardKey = 'ghost' | 'killer' | 'media' | 'links' | 'mentions';
export const AWARD_TITLES: Record<AwardKey, string>;
export const ROASTS: Record<AwardKey, readonly string[]>;
export const DUO_CAPTIONS: { pair: readonly string[]; twoPerson: string };
export function pickLine(lines: readonly string[], seed: number): string;

// lib/color.ts (F9). W0 writes contrastRatio in full; accentVars returns the theme's own a1 values with adjusted=false until F9 lands.
export function contrastRatio(a: string, b: string): number;
export interface AccentResult { vars: Record<'--c-a1' | '--c-a1-ink' | '--c-on-a1' | '--c-panel1', string>; adjusted: boolean }
export function accentVars(hex: string, theme: ThemeName): AccentResult;

// lib/photo.ts (F8b, browser only)
export async function coverPhotoFromFile(file: File): Promise<string>; // throws Error('photo-too-big' | 'photo-unreadable')

// lib/stopwords.ts: W0 adds the export (F5 may extend it)
export const nameHonorifics: Set<string>;

// lib/format.ts: W0 adds; frozen afterwards
export function monthLabel(key: string, withYear?: boolean): string;     // '2026-03' → 'Mar' / 'Mar 2026'
export function initialsOf(name: string): string;                       // up to 2 graphemes, emoji-safe; 'Member 3' → 'M3'
export const MEDIA_LABELS: Record<MediaType, [one: string, many: string]>; // photo/photos, video/videos, sticker/stickers, voice note/voice notes, document/documents, other media/other media
export function cardHasContent(no: number, s: ChatStatsView): boolean;  // rules in 2.9
```

- **`lib/stats.ts` (W0, final in Wave 0):** line 70 becomes `inRangeSorted`. Words, laughs and emoji call `lib/words.ts`. The return adds `people`, `awards`, `duo`, `months` and `personal: null` exactly as in 2.1.
- **`lib/parse.ts` (W0 patch):**
  - `toMessage` sets `mediaType: null` and `mentions: NO_MENTIONS` (a frozen module constant).
  - `parseChatText` takes `options?: ParseOptions` and returns `dateOrder` and `dateOrderSource` from the sniff votes. `sniff` also reports `firstOver12`, `secondOver12` and whether any header was not year-first.
  - A forced order replaces only the default at `:227`.

### 3.3 Session, worker and hook

```ts
// lib/session.ts
export interface SessionDeps {
  readFile: (file: File) => Promise<string>;
  parseText: (text: string, fileName: string, onProgress: (p: ParseProgress) => void, options?: ParseOptions) => ParsedChat;
  computeStats: (messages: ChatMessage[], range: DateRange) => ChatStatsView;
  personal: (messages: ChatMessage[], range: DateRange, id: number) => PersonalStats | null;
  anonymize: (stats: ChatStatsView, mode: AnonymizeMode) => ChatStatsView;
  post: (out: WorkerOut) => void;
}
```

The hook `useWrapped()` return value is the existing object plus:

```ts
{
  report: ParseReport | null;       // null for the sample and before the first file result
  person: number | null;            // picked member id, memory only
  setPerson(id: number | null): void;          // file: posts 'member' with pending = true; sample: synchronous
  setDateOrder(order: DateOrder): void;        // file only; results stay on screen with pending = true
}
```

`loadFile`, `loadSample`, `reset` and `cancel` clear `person` and `report`.

### 3.4 Components (props frozen)

- **`CardShell`:** `{ id, eyebrow, accent, headline, format, label, children }`.
  - `label` is new and required. The root gets `role="img"` and `aria-label={label}`.
  - Nothing else changes, so body heights stay the same.
- **`components/cards/index.ts`:**
  - `CARDS` = the 9 card components in number order.
  - New `CARD_TITLES = ['Overview','Chatterbox','Night owl','Vibe check','Always on call','Hall of fame','Group awards','Duo of the year','Year in months']`.
  - New `PersonalCard`, `PERSONAL_CARD_NO = 10`, `PERSONAL_CARD_TITLE = 'Your year'`.
- **New cards** `AwardsCard`, `DuoCard`, `MonthsCard` and `PersonalCard` take `CardProps`. W0 creates them as working minimal cards: `CardShell` + `Empty` + label.
- **`OverviewCard`** reads `cover` from `CardProps` (optional; absent means today's look).
- **`ResultsView` props:** existing, plus `{ report: ParseReport | null; person: number | null; onPersonChange(id: number | null): void; onDateOrderChange(order: DateOrder): void }`.
- **`ParseSummary`:** `{ report: ParseReport; pending: boolean; onDateOrderChange(order: DateOrder): void }`.
- **`PeoplePicker`:** `{ people: Person[]; selected: number | null; disabled: boolean; onSelect(id: number | null): void }`. Tapping the selected chip again clears the pick.
- **`CoverEditor`:** `{ cover: CoverOptions; theme: ThemeName; masked: boolean; defaultTitle: string; disabled: boolean; adjusted: boolean; onChange(next: CoverOptions): void }`.
- **`VerifyNote`:** no props.
  - Renders `[data-verify-note]`: "Verify it yourself: open DevTools → Network. Zero requests carry your chat."
  - Plus a link "Source code on GitHub" to `https://github.com/CJCreator/chat-wrapped` (`target="_blank" rel="noopener noreferrer"`, 44 px).
- **`CardBlock` and `CardZoom`:** internal to F8a (no freeze).

### 3.5 Selectors (frozen; the existing ones in FIX_PLAN 2.11 still hold except as noted)

| Selector | Owner | Meaning |
|---|---|---|
| `[data-card]` ×9, or ×10 with a pick; `#card-1`…`#card-10` | W0, F8a | cards |
| `[data-card][role="img"][aria-label]` | W0 | alt text |
| buttons "Share {T}", "Download {T} as PNG", "Open {T} full screen" for the 9 titles in 3.4 | F8a | per card |
| button "Share my card", "Download Your year as PNG" | F8a | personal card |
| `[data-include-toggle="{n}"]` checkbox named "Include {T}" | F8a | include toggles |
| buttons `/^(Download|Share)( all)? \d+ cards?$/` | F8a | **replaces** "Download all 6 cards" / "Share all 6 cards" |
| `[data-parse-summary]` | F8b | summary line |
| button "Looks wrong? Change date format"; group "Date format" with radios "Day first (31/12/24)" and "Month first (12/31/24)"; `[data-date-order-notice]` | F8b | date control |
| `[data-people-picker]` group "Who are you?", buttons `[data-person-id]` with `aria-pressed` | F8b | picker |
| button "Edit cover card"; textbox "Group name on cards"; `data-testid="cover-photo-input"`; button "Remove photo"; radio group "Accent colour"; button "Reset colour"; `[data-accent-adjusted]` | F8b | cover |
| `[data-verify-note]` with link "Source code on GitHub" | F8b | landing and results |
| hero markers in 2.9; `#card-1 [data-cover-photo]` (an `img` with a `data:` src) | C1, C7–C10 | |
| `/cards-check?scenario=stress\|tiny\|empty\|one\|biggroup\|longname&format=…&theme=…[&photo=1][&title=…][&accent=%23rrggbb]` | CC | E2E entry; renders 10 cards |

---

## 4. File ownership map

Wave 0 owners hand their files over when Gate 0 passes. "New" means a file created by that package. Nothing is deleted.

| File | W0 | Wave 1 / Wave 2 owner |
|---|---|---|
| `lib/types.ts`, `types/chat.ts` | W0 | frozen |
| `lib/range.ts` (new), `lib/range.test.ts` (new) | W0 | frozen |
| `lib/stats.ts` | W0 | frozen (speed fixes in stats go through `lib/words.ts`) |
| `lib/stats.test.ts` | W0 (ChatMessage literal patch at `:66-75`, `:165-173`) | F5 (only laugh or word expectations, e.g. `laughScores` at `:119`, `topWords` at `:122-128`) |
| `lib/stats.fixture.test.ts`, `fixtures/stats/*` | – | F5 (only numbers moved by the laugh/word change; the test runs at Gate 1, not in F5's done-when, because it goes through F1's parser) |
| `lib/format.ts`, `lib/format.test.ts` | W0 | frozen |
| `lib/sample.ts`, `lib/sample.test.ts` (new) | W0 | frozen |
| `lib/roasts.ts` (new), `lib/roasts.test.ts` (new) | W0 | frozen |
| `lib/summary.ts` (new) | W0 | F7 |
| `lib/perf.test.ts` (new) | W0 | lead |
| `components/cards/CardShell.tsx`, `components/cards/index.ts` | W0 | frozen |
| `components/cards/{NightOwl,VibeCheck,AlwaysOnCall,HallOfFame,Chatterbox}Card.tsx` | W0 (label only) | frozen |
| `components/cards/OverviewCard.tsx` | W0 (label only) | C1 |
| `components/cards/AwardsCard.tsx` (new) | W0 (minimal) | C7 |
| `components/cards/DuoCard.tsx` (new) | W0 (minimal) | C8 |
| `components/cards/MonthsCard.tsx` (new) | W0 (minimal) | C9 |
| `components/cards/PersonalCard.tsx` (new) | W0 (minimal) | C10 |
| `lib/parse.ts` | W0 (patch in 3.2) | F1 |
| `lib/parse.test.ts`, `lib/parse.memory.test.ts`, `fixtures/parse/*` | – | F1 |
| `lib/awards.ts` (new) | W0 (returns all-null awards) | F2 |
| `lib/awards.test.ts` (new) | – | F2 |
| `lib/duo.ts`, `lib/months.ts` (new) | W0 (null / empty) | F3 |
| `lib/duo.test.ts`, `lib/months.test.ts` (new) | – | F3 |
| `lib/personal.ts` (new) | W0 (returns null) | F4 |
| `lib/personal.test.ts` (new) | – | F4 |
| `lib/words.ts` (new) | W0 (today's behaviour) | F5 |
| `lib/stopwords.ts` | W0 (`nameHonorifics`) | F5 |
| `lib/words.test.ts` (new) | – | F5 |
| `lib/anonymize.test.ts` | W0 (`makeStats` fields) | F6 |
| `lib/anonymize.ts` | – | F6 |
| `lib/session.ts`, `lib/session.test.ts`, `workers/parse.worker.ts`, `lib/useWrapped.ts` | W0 (compile patch: `personal` dep, `report`, test deps) | F7 |
| `app/page.tsx` | – | F7 |
| `lib/summary.test.ts` (new) | – | F7 |
| `components/results/ResultsView.tsx`, `CardBlock.tsx`, `CardZoom.tsx`, `Controls.tsx` | – | F8a |
| `components/results/ParseSummary.tsx`, `PeoplePicker.tsx`, `CoverEditor.tsx` (new), `components/VerifyNote.tsx` (new), `lib/photo.ts` (new), `components/landing/LandingHero.tsx` | – | F8b |
| `lib/color.ts` (new) | W0 (`contrastRatio`, theme-default `accentVars`) | F9 |
| `lib/theme.ts` | W0 (`ACCENT_PRESETS`) | F9 |
| `lib/color.test.ts` (new), `lib/theme.contrast.test.ts` (new), `app/globals.css` | – | F9 |
| `app/cards-check/page.tsx` | W0 (new fields in `build()`) | CC |
| `scripts/make-fixture-chats.mjs` (new), `fixtures/chats/*` (new), `fixtures/chats/chats.test.ts` (new) | – | FX |
| `e2e/*` (existing and new), `playwright.config.ts`, `scripts/make-big-chat.mjs` | – | E2E |
| `docs/QA-FEATURES.md` (new), `docs/qa-features/*` (new screenshots) | – | QA (Wave 2) |
| `docs/FEATURE_PLAN.md` | lead | lead |
| Everything in rule 0.3 | frozen | frozen |

**Overlap check:**
- In Wave 1 every file appears in exactly one owner cell.
- Files that change hands at Gate 0, so that no two owners are ever active at once: `lib/parse.ts`, `lib/awards.ts`, `lib/duo.ts`, `lib/months.ts`, `lib/personal.ts`, `lib/words.ts`, `lib/stopwords.ts`, `lib/summary.ts`, `lib/color.ts`, `lib/theme.ts`, `lib/stats.test.ts`, `lib/anonymize.test.ts`, the session/worker/hook trio, `app/cards-check/page.tsx`, `OverviewCard.tsx` and the 4 new card files.
- Hot spots resolved:
  - `lib/types.ts`, `lib/stats.ts`, `lib/sample.ts` and `CardShell`/`index.ts`: W0 only.
  - `lib/anonymize.ts`: F6 only.
  - `lib/session.ts`: F7 only.
  - `ResultsView.tsx`: F8a only; F8b's components plug in through frozen props.
  - `app/cards-check/page.tsx`: CC only.
- Wave 2 fixes go back to the Wave 1 owner of the file. A file that is frozen in Wave 1 goes back to its W0 owner, run by the lead as a one-file task.

---

## 5. Packages

### W0: Contracts (Sonnet, runs alone, about 60 min)
- **Goal:** freeze every shared shape, keep the tree compiling, record the speed baseline.
- **Owns (Wave 0 only):** the W0 column in section 4.
- **Bullets:** groundwork for all of them; delivers 5.6 (sample fix) and the card labels for R.3.
- **Steps:**
  1. `lib/types.ts` and `types/chat.ts` exactly as in 3.1.
  2. `lib/range.ts`:
     - Move `dayIndex` and `inRange` from `stats.ts:21-31` unchanged, including the latest-year comment.
     - Add `inRangeSorted` (`inRange(...).sort((a,b) => a.timestamp.getTime() - b.timestamp.getTime())`), `rosterOf` and `peopleOf` (2.4).
     - `lib/range.test.ts`: roster order equals file order even when timestamps go backwards; people sorted by count then name; ids stable across `latest-year` and `all-time`.
  3. `lib/words.ts`: move `LAUGH_WORDS`, `LAUGH_EMOJI`, `LINK`, `EMOJI_SHAPE`, `EMOJI_SHOWN` and the word split (`stats.ts:11-17`, `:156-165`) behind the 3.2 API, unchanged in behaviour.
  4. `lib/stats.ts`:
     - Use `inRangeSorted` and the `words.ts` API.
     - Call `computeAwards`, `duoOfTheYear` and `monthlyActivity`, and set `people` and `personal: null` (2.1).
     - Make no other change. Every existing `stats.test.ts` expectation must still pass.
     - Patch the two `ChatMessage` builders in `stats.test.ts` (`:66-75`, `:165-173`) with `mediaType` (`"media"` rows → `'other'`, otherwise `null`) and `mentions: []`.
  5. Minimal versions of `lib/awards.ts` (all five `null`), `lib/duo.ts` (`null`), `lib/months.ts` (`{ counts: [], busiest: null, quietest: null }`) and `lib/personal.ts` (`null`). Real signatures, no TODO comments.
  6. `lib/parse.ts`: the patch in 3.2. Do not edit `lib/parse.test.ts` (it belongs to F1); the existing suite must stay green.
  7. `lib/summary.ts` in full (2.5).
  8. `lib/session.ts`:
     - Add the `personal` dep (still called with `memberId` = `null`, so it never runs yet).
     - Store `report = summarize(parsed)` and post it on every `done`.
     - Pass `options` through.
     - `workers/parse.worker.ts` wires `personalStats`.
     - `lib/session.test.ts`: add `personal: () => null` and the new `ParsedChat` fields to the fake deps.
     - `lib/useWrapped.ts`: keep `report`. No other change. F7 does the rest.
  9. `lib/format.ts`: the four additions in 3.2, with tests in `lib/format.test.ts`.
  10. `lib/roasts.ts`: copy every line in 2.11 exactly, with `AWARD_TITLES` = "The Ghost 👻", "Conversation Killer 💤", "Media Hoarder 📸", "Link Dropper 🔗", "Most Mentioned 📣". `lib/roasts.test.ts`: at least 3 lines per award, `pickLine` stable for the same seed, and no line contains "you", "he", "she" or "they".
  11. `lib/sample.ts`:
      - The 14-sender fix (2.14).
      - `people` (ids 0–13 in key order).
      - `awards` consistent with the existing fields: `mediaHoarder` Aarav 410 with `byType` summing to 410 (photo 190, sticker 120, voice 70, video 25, doc 5, other 0); `linkDropper` Aarav 131; `killer` Kabir 63; `ghost` Vihaan 41 %, 380 of 927; `mostMentioned` Rohan 188.
      - `duo` Aarav & Meera, 1,840, 23 %.
      - `months` Jan–Dec 2026 summing to 42,810: busiest Oct, quietest (full months only) Jun, Dec partial.
      - `personal: null`.
      - `samplePersonal(id)`, derived from the sample numbers. It returns `null` for an unknown id.
      - `lib/sample.test.ts` (2.14).
  12. `lib/color.ts`: `contrastRatio` in full; `accentVars` returns the theme's own `a1`, `a1Ink`, `onA1` and `panel1` with `adjusted: false`. In `lib/theme.ts`, add `export const ACCENT_PRESETS: string[]`: the three themes' `a1` values plus 5 more (coral, sky, orange, teal, rose). F9 may change the values.
  13. `components/cards/CardShell.tsx`: the `label` prop (3.4). `index.ts` as in 3.4.
  14. Add the label (2.13 templates) to all six existing cards. Create the 4 new cards as minimal cards (`CardShell` with the 2.9 id, eyebrow, accent and headline; body `Empty` with the 2.10 empty copy; hero marker present).
  15. `app/cards-check/page.tsx`: add the new fields to `build()` defaults. `people` comes from `messagesBySender`; `awards` are all null; `duo` null; `months` empty; `personal` null. Render `PersonalCard` after `CARDS`.
  16. `lib/anonymize.test.ts`: the new fields in `makeStats` (empty values).
  17. `lib/perf.test.ts`: as in 2.12, wrapped in `describe.runIf(process.env.PERF === '1')`. Build the 100k chat inside the test body, not at module level, so a plain `npm test` pays nothing. Time each stage with `performance.now()`, median of 3, and print a table. Assert the budgets only when `PERF_ASSERT=1`, so Gate 0 records a baseline without failing.
- **Done when:** `npx vitest run lib/range.test.ts lib/format.test.ts lib/stats.test.ts lib/sample.test.ts lib/roasts.test.ts lib/anonymize.test.ts lib/session.test.ts lib/parse.test.ts` passes. The lead then runs Gate 0.

### F1: Parser (Sonnet)
- **Owns:** `lib/parse.ts`, `lib/parse.test.ts`, `lib/parse.memory.test.ts`, `fixtures/parse/*`.
- **Bullets:** 1.4 (data side), 1.7 gap, 1.10, 1.12, 1.13, R.2 (parse speed).
- **Relies on:** 3.1, 3.2 (`ParseOptions`, `NO_MENTIONS`), 2.3, 2.5, 2.6.
- **Steps:**
  1. **Media type.** `mediaTypeOf(content): MediaType | null` per the 2.6 table, called in `toMessage` (`:259-271`) when the content is a placeholder.
     - Add the iOS document form `/(?:^|\s)document omitted$/i` to `isPlaceholder` (`:183-193`).
     - Android file prefixes and extensions are matched on the file name before ` (file attached)`. iOS on the text inside `<attached: …>`.
  2. **Mentions.** Extract them from the **raw** line before `HIDDEN_CHARS` (`:315` header and `:330` continuation lines), using the 2.3 patterns.
     - Keep a `mentions: string[] | null` on `Pending` and add to it as lines come in.
     - In `toMessage`, use `NO_MENTIONS` when there are none.
     - Only the part of the line after the sender split counts. The sender prefix is not scanned. System lines never get mentions.
  3. **Date order.** Check W0's `dateOrderSource` logic against these cases, with a test for each:
     - only first-over-12 → `detected`/`dmy`; only second-over-12 → `detected`/`mdy`; both → `detected`/`dmy`;
     - neither → `assumed`/`dmy`; all ISO → `not-needed`;
     - forced `mdy` on an ambiguous file → `chosen` and dates swapped, while a line with a first number of 13 is still read day-first.
  4. **Fixtures (new):**
     - `fixtures/parse/mentions-android.txt`: `@⁨Ravi Kumar⁩`, `@919876543210`, `@Ravi hi`, an email `a@b.com` (not a mention).
     - `fixtures/parse/media-attached-android.txt`: IMG, VID, STK, PTT, AUD, DOC, `.vcf`, `.pdf`.
     - `fixtures/parse/media-attached-ios.txt`: `<attached: 00000012-PHOTO-…jpg>`, -VIDEO-, -STICKER-, -AUDIO-, -GIF-, `.pdf`, and `Report.pdf • 3 pages document omitted`.
     - `fixtures/parse/ambiguous-dates.txt`: every day ≤ 12, 10 lines.
     - Add all four to the `FIXTURES` table (`parse.test.ts:192`).
  5. **Speed** (only if Gate 0's baseline parse is over 700 ms):
     - In both passes, skip `HIDDEN_CHARS.replace` when a cheap `HIDDEN_TEST` regex does not match.
     - Test the first character before running both header regexes (already at `:85-86`; keep it).
     - Report progress at most every 2 % (already). Do not change the ring or the two-pass design.
- **Tests:** every 2.6 row; each mention pattern and the email case; `mentions` is the shared empty array when empty (`toBe(NO_MENTIONS)` identity); the date-order cases above; every new fixture drops no lines.
- **Done when:**
  - `npx vitest run lib/parse.test.ts` passes.
  - `$env:NODE_OPTIONS='--max-old-space-size=72'; npx vitest run lib/parse.memory.test.ts` still passes (the two new fields must not push the heap over the limit the last sprint set).

### F2: Group awards (Sonnet)
- **Owns:** `lib/awards.ts`, `lib/awards.test.ts`.
- **Bullets:** 2.1–2.5, 2.9.
- **Relies on:** 3.1, 3.2, 2.3, 2.10, 2.12, `crown` semantics (`format.ts:46-53`; reimplement the tie rule locally, do not import UI helpers).
- **Steps:**
  1. `ghostScores` with the 2.12 binary-search algorithm. Write `lowerBound`/`upperBound` over a `Float64Array` of timestamps, built once.
  2. `conversationKills` (2.12).
  3. `mentionCounts` with the 2.3 resolution against the senders present in `msgs`.
  4. `computeAwards`:
     - apply the 2.10 thresholds and ties;
     - `ignoredPct = round(100 × ignored / chances)`;
     - media `byType` covers all 6 keys (zeros included);
     - links count URLs.
- **Tests (small inline fixtures, built like `stats.test.ts:66`):**
  - Ghost: a member who replies within an hour scores 0; a member silent for 2 days after each burst scores high; messages in the last 24 h are not counted; < 10 own messages are never crowned; a 2-person chat gives `null`.
  - Ghost cross-check: a brute-force O(n²) reference implementation inside the test agrees with `ghostScores` on 300 random messages (seeded).
  - Killer: 19 vs 20 kills; the range's last message is not counted.
  - Mentions: FSI name, phone (last 10 digits with `+91`), unique first word, ambiguous first word dropped, non-member dropped, self-mention dropped, once per message.
  - Media `byType`; links with 3 URLs in one message; alphabetical ties.
  - Every award respects the range: the same chat through `computeStats(…, 'latest-year')` drops an old winner.
- **Done when:** `npx vitest run lib/awards.test.ts` passes.

### F3: Duo and months (Sonnet)
- **Owns:** `lib/duo.ts`, `lib/months.ts`, `lib/duo.test.ts`, `lib/months.test.ts`.
- **Bullets:** 2.6, 2.7, 2.9.
- **Steps:** implement 2.12 Duo and Months with the 2.10 rules.
- **Tests:**
  - Duo:
    - A,A,B,A within 10 min = 1 exchange (runs collapse to turns);
    - an 11-minute gap = 0;
    - A,B,A,B = 2;
    - < 5 exchanges → `null`;
    - a 2-person chat gives 100 %;
    - tie → alphabetical pair;
    - `a` is the pair member with more messages.
  - Months:
    - zero-filled middle months;
    - quietest only among full months (a 13-month latest-year series whose first month is tiny);
    - < 3 months → no quietest;
    - quietest equal to busiest → `null`;
    - local-time month boundary at 23:59 vs 00:01;
    - ties → earliest month.
- **Done when:** `npx vitest run lib/duo.test.ts lib/months.test.ts` passes.

### F4: Personal stats (Sonnet)
- **Owns:** `lib/personal.ts`, `lib/personal.test.ts`.
- **Bullets:** 2.8, 2.9, 5.4 (data).
- **Relies on:** `lib/range.ts` (`inRangeSorted`, `rosterOf`), the `lib/words.ts` API (`createWordTally`, `forEachEmoji`), and the median and starter rules of `stats.ts:122-129` and `:18`.
- **Steps:**
  1. `id` → sender through `rosterOf(messages)`; `null` when out of bounds.
  2. One pass over `inRangeSorted`:
     - messages and per-hour counts for the member;
     - reply gaps (previous message by someone else, 2 min–12 h);
     - starters (gap ≥ 6 h, not the first message);
     - emoji tally;
     - word tally (own messages, media skipped);
     - longest non-media length in graphemes (count graphemes only when the UTF-16 length beats the best, as `stats.ts:150-154` does).
  3. `rank` and `of` follow `peopleOf` ordering; `sharePct = round(100 × own / total)`.
  4. A member with 0 messages in the range returns `messages: 0` and every optional field `null`.
- **Tests:**
  - the same member gives different numbers in `latest-year` and `all-time`;
  - a member with < 3 replies has `medianReplySeconds: null`;
  - a 0-message member in range;
  - rank ties are alphabetical;
  - the top word uses plain words ("pizza pizza pizza") so F5's tokenizer changes don't break it;
  - an emoji-only member.
- **Done when:** `npx vitest run lib/personal.test.ts` passes.

### F5: Words (Sonnet)
- **Owns:** `lib/words.ts`, `lib/words.test.ts`, `lib/stopwords.ts`, plus `lib/stats.test.ts`, `lib/stats.fixture.test.ts` and `fixtures/stats/*`, only to update numbers the laugh or word change moves. Write the arithmetic in a comment.
- **Bullets:** 3.1–3.4, R.2 (stats speed).
- **Steps:** implement 2.7 exactly, behind the frozen `words.ts` API.
  - Speed: in `forEachEmoji`, return early for ASCII-only text (`/[^\x00-\xA8]/`). Keep one `Intl.Segmenter` per module.
  - The 50-message fixture's laugh rows use plain `haha` / `lol` / `hahaha`, so `laughScores` (`stats.test.ts:119`) and the top word "morning" (`:123`) should not move. If they do, fix the expectation with the arithmetic in a comment.
- **Tests:**
  - "hahahaha", "Hehe", "lolll", "LMAOOO" and "rofl" never appear in top words, and each counts once in `laughCount`;
  - "bhaaaai bhai bhai" → `bhai` ×3; "goooood good" → `good` ×2; "sooo" disappears;
  - "good" and "coffee" are untouched;
  - "bhai", "scene", "chal" and "yaar" are visible; "hai", "toh", "nahi", "है" and "नहीं" are dropped;
  - "bhai😂😂" → word `bhai` plus emoji 😂 ×2;
  - links and numbers never become words;
  - `nameHonorifics` includes "bhai".
- **Done when:** `npx vitest run lib/words.test.ts lib/stats.test.ts` passes. The lead runs `lib/stats.fixture.test.ts` at Gate 1 and sends any number changes back to F5.

### F6: Hide names for the new fields (Sonnet)
- **Owns:** `lib/anonymize.ts`, `lib/anonymize.test.ts`.
- **Bullets:** the 2.2 table, R.1 (privacy).
- **Steps:**
  1. Register every name in `people`, `awards.*.sender`, `duo.a/b` and `personal.name` in `buildNameMap` (`:37-53`).
  2. Rename them in the output.
  3. Copy `months`, `byType` and the numbers.
  4. `personal.topWord`: off as is; first/initials `null` when `tokens.has(word)`; mask `null`.
  5. In `nameTokens` (`:76-100`), skip words found in `nameHonorifics`.
- **Tests:**
  - **Leak test:** a stats object where "Zubin Rao" appears **only** in `personal.name`, "Neha Iyer" only in `awards.mostMentioned.sender`, and "Arjun" only in `duo.b`. In `mask`, `JSON.stringify(out)` matches none of `/zubin|rao|neha|iyer|arjun/i`.
  - In `first`, "Zubin Rao" becomes "Zubin" consistently in `people` and `personal`.
  - A sender "Rohan Bhai": in `first` mode `topWords` keeps "bhai", and text "bhai" is not rewritten.
  - The 2,000-sender speed test still finishes in under 200 ms.
- **Done when:** `npx vitest run lib/anonymize.test.ts` passes.

### F7: Session, worker, hook, page (Sonnet)
- **Owns:** `lib/session.ts`, `lib/session.test.ts`, `lib/summary.ts`, `lib/summary.test.ts`, `workers/parse.worker.ts`, `lib/useWrapped.ts`, `app/page.tsx`.
- **Bullets:** 1.4, 1.8, 1.9 (protocol), 5.4 (protocol), R.2 (all stats stay in the worker).
- **Steps:**
  1. **Session state:** add `file`, `forcedOrder`, `memberId`, `report` and `personalCache`.
     - One internal `runParse(id, file, options)` serves both `parse` and `reparse`.
     - `parse` resets `memberId` and `forcedOrder`; `reparse` keeps range, mode and `memberId`.
     - `clear()` (messages, caches, report) runs before each read, so peak memory equals one parse.
     - `cancel` also drops `file` and `memberId`.
     - `reparse` with no file does nothing; during a parse it restarts with the new order.
  2. **`member`:** stores the id. If not parsing and loaded, `publish`.
  3. **`publish`:** stats from `statsByRange`, `personal` from `personalCache` or `deps.personal` (only when `memberId !== null`), then `anonymize({ ...stats, groupTitle, personal }, mode)`, then post `done` with `report`.
  4. **Hook (3.3):**
     - `setPerson` (file: post `member`, `pending = true`; sample: synchronous `applyAnonymization({ ...sampleStats, personal: samplePersonal(id) }, mode)`, keeping `mode` and `person` in refs so `setAnonymize` in sample mode keeps the pick).
     - `setDateOrder` (file only; `pending = true`; post `reparse`). `status` stays `'ready'`.
     - Progress during a re-read updates nothing visible.
  5. **`page.tsx`:** pass `report`, `person`, `onPersonChange = wrapped.setPerson`, `onDateOrderChange = wrapped.setDateOrder`.
- **Tests:**
  - `member` during a parse posts nothing; the final `done` carries `personal`.
  - `member` → `range` → `range` back: `deps.personal` is called once per (range, id) (cache).
  - An `anonymize` change never calls `deps.personal`.
  - `reparse` calls `readFile` with the same `File` and `parseText` with `{ dateOrder: 'mdy' }`, and keeps mode and member.
  - After `cancel`, `reparse` posts nothing.
  - `done.report` equals `summarize(parsed)`.
  - The posted `done` JSON never contains a raw mention string (fake messages with `mentions: ['Secret Person']`).
  - `summary.test.ts`: every 2.5 number, including the 100,000 cap (`olderSkipped`).
- **Done when:** `npx vitest run lib/session.test.ts lib/summary.test.ts` passes.

### F8a: Results screen (Sonnet)
- **Owns:** `components/results/ResultsView.tsx`, `CardBlock.tsx`, `CardZoom.tsx`, `Controls.tsx` (no change expected).
- **Bullets:** 5.4 (UI placement), 5.5, 4.1 (state and wiring), R.3 (zoom description).
- **Steps:**
  1. Render `CARDS` with `CARD_TITLES` (from the index) and `#card-10` `PersonalCard` while `stats.personal` is not null.
  2. **Include state:** a `Map<number, boolean>` of user overrides; the default is `cardHasContent`.
  3. **Bulk buttons and job list** as in 2.9; status "Pick at least one card." when k = 0.
  4. **Cover:**
     - `useState<CoverOptions>` and `coverRev`;
     - `accentVars(cover.accent, theme)` → wrapper style on every `CardBlock` (`:93`);
     - `h1` = custom title || `stats.groupTitle`;
     - pass `cover` to all cards (only Overview reads it);
     - render `CoverEditor` behind an "Edit cover card" disclosure button under the header, on mobile and desktop.
  5. **Header:** `ParseSummary` under `rangeLabel` when `report` is set.
  6. **After the grid:** a section with heading "Who are you?", `PeoplePicker`, then the personal `CardBlock`. Its share button's visible text and name are "Share my card".
  7. `VerifyNote` at the page bottom, above the mobile action bar padding.
  8. **`CardBlock`:**
     - props `revision`, `included`, `onIncludedChange`, `shareLabel?`, `wrapperStyle?`;
     - cache key `${n}-${format}-${theme}-${version}-${revision}`;
     - an "Include {T}" checkbox inside a 44 px label.
  9. **`CardZoom`:** `aria-describedby={`card-${n}`}`.
  10. **Lock:** while `exporting || pending`, every new control is disabled too (chips, toggles, cover editor, date control).
- **Done when:** the code is complete and the Gate 1 results, export, people and cover specs pass.

### F8b: Results parts, photo, verify note (Sonnet)
- **Owns:** `components/results/ParseSummary.tsx`, `PeoplePicker.tsx`, `CoverEditor.tsx` (all new), `components/VerifyNote.tsx` (new), `lib/photo.ts` (new), `components/landing/LandingHero.tsx`.
- **Bullets:** 1.8, 1.9 (UI), 4.1 (editor and photo), 4.4, 5.4 (chips), R.3 (controls).
- **Steps:**
  1. `ParseSummary`: copy and states exactly as in 2.5.
  2. `PeoplePicker`:
     - a horizontally scrolling chip row, every chip 44 px, `dir="auto"`, names truncated to 24 graphemes with `title` holding the full display name;
     - a leading hint line "Pick yourself to get your own card.";
     - selection uses `aria-pressed`.
  3. `CoverEditor`:
     - the controls in 3.5;
     - the mask hint (2.8);
     - photo errors as `p[role=alert]`;
     - a 56 px preview of the photo (`alt="Group photo preview"`);
     - accent swatches read `ACCENT_PRESETS` from `lib/theme.ts` (a read-only import);
     - `[data-accent-adjusted]` with "Adjusted slightly so text stays readable." when `adjusted`.
  4. `lib/photo.ts` as in 2.8: object URL → `img.decode()` → canvas 540×540 cover-crop → `toDataURL('image/jpeg', 0.88)`, revoke in `finally`. No network, no `fetch`.
  5. `VerifyNote` per 3.4.
  6. `LandingHero`: put `VerifyNote` in the footer and change the footer's `text-faint` to `text-mut` (contrast, 2.13).
- **Done when:** the code is complete and the Gate 1 specs that use these selectors pass.

### F9: Theme contrast and accent guard (Sonnet)
- **Owns:** `lib/color.ts`, `lib/color.test.ts`, `lib/theme.contrast.test.ts`, `lib/theme.ts`, `app/globals.css`.
- **Bullets:** R.3 (contrast), 4.1 (accent).
- **Steps:**
  1. Fix the failing tokens in 2.13 by lightness only, smallest step to 4.5:1, mirroring `theme.ts` ↔ `globals.css`. Write the before and after ratios into a comment above each changed token.
  2. Adjust W0's `ACCENT_PRESETS` in `lib/theme.ts` so all 8 colours pass the guard unadjusted in all 3 themes for the `a1` fill.
  3. `accentVars` per 2.8. HSL helpers stay private.
- **Tests:**
  - `theme.contrast.test.ts` (2.13);
  - `color.test.ts`: `contrastRatio('#000000','#FFFFFF') = 21`. For `#FFFF00`, `#000000`, `#808080`, `#25D366`, `#FFFFFF` and each preset × 3 themes:
    - `on-a1`/`a1` ≥ 4.5;
    - `a1-ink` on `card`, `elev` and the returned `panel1` ≥ 4.5;
    - the theme's `ink`, `mut` and `faint` on the returned `panel1` ≥ 4.5;
    - `adjusted` is true only when a value changed.
- **Done when:** `npx vitest run lib/color.test.ts lib/theme.contrast.test.ts` passes.

### C1: Overview card (Sonnet)
- **Owns:** `components/cards/OverviewCard.tsx`.
- **Bullets:** 4.1 (card side), R.3.
- **Steps:**
  1. Title = `cover?.title.trim() || s.groupTitle`.
  2. Photo as in 2.8: Post 28 px circle replacing 💬 inside the strip; Story 96 px circle above the strip; `[data-cover-photo]`, `alt=""`, `object-cover`.
  3. The label gains ", with your group photo" when a photo is set.
  4. Keep `[data-kinetic]` and every existing rule.
- **Done when:** the Gate 1 clip spec passes for card 1 with `photo=1` and a long `title` in both formats.

### C7–C10: New cards (Sonnet ×4, parallel)

**Shared brief:**
- You own one card file. Do not edit `CardShell`, `lib/format.ts`, `lib/roasts.ts` or `lib/types.ts`.
- Keep the W0 id, eyebrow, accent, headline and hero marker.
- **Static only:** no animation, no `filter`/`backdrop-filter`/`mix-blend-mode`/`background-clip:text`/`color-mix()`, no external images, no `position:fixed`.
- Colours only from `var(--c-*)`. Small text never `--c-faint`. Graphics ≥ 3:1 (2.13).
- Names: `dir="auto"` plus `truncate` or `line-clamp-2 break-words`. They must not clip at "Priyadarshini Venkataraghavan", RTL, emoji names or 5-digit counts, in Post (body about 330 px) and Story.
- Use `nf`, `pct`, `duration`, `hourLabel`, `monthLabel`, `initialsOf`, `MEDIA_LABELS` and `truncate` from `lib/format`, and `pickLine`/`ROASTS`/`AWARD_TITLES`/`DUO_CAPTIONS` from `lib/roasts`.
- `nameOf` stays the identity.
- Write the `label` from the 2.13 template.
- **Done when:** the Gate 1 card specs (clip, hero marker, sparse rules) pass for your card in every scenario, both formats and all 3 themes.

| Agent | File | Bullets | Layout and rules |
|---|---|---|---|
| C7 | `AwardsCard.tsx` | 5.1 | `[data-awards]`: up to 5 rows `[data-award=…]`, each with the title (10 px caps, `--c-a3-ink`), the name (display font, 17 px, truncate), the stat line (12 px `--c-mut`) and the roast (12 px italic `--c-ink`, `line-clamp-1` in Post, 2 in Story), all from 2.11 with `pickLine(ROASTS[key], value)`. Media stat shows the breakdown. Post drops roasts bottom-up to fit (2.10). Empty per 2.10. |
| C8 | `DuoCard.tsx` | 5.2 | `[data-duo]`: two 88 px circles (`--c-panel1` and `--c-panel2`, `initialsOf`) joined by a "⇄" badge in `--c-a3`; the two names under them (`line-clamp-2`); the big number `nf(exchanges)` with "back-and-forths", "{pct}% of all exchanges"; the caption from `DUO_CAPTIONS` (twoPerson when `memberCount === 2`). |
| C9 | `MonthsCard.tsx` | 5.3 | `[data-months]`: a bar chart of divs (no SVG needed) with ≤ 24 bars and height ∝ count. Normal bars `--c-a2-soft`, the busiest `--c-a1-ink` with `[data-busiest]`, the quietest with a dashed `--c-mut` outline. Month initials under the bars (every 3rd label when > 13 bars). Callouts from 2.11; "Last 24 months shown" when cut. Chart `aria-hidden`. Story: taller bars. |
| C10 | `PersonalCard.tsx` | 5.4 | `[data-personal]`: name (display, `line-clamp-2`); big messages number with "{pct}% of the chat · #{rank} of {of}"; then rows (hidden when null, 2.10): "Median reply" `duration`, "Chats started", "Peak hour" `hourLabel`, "Favourite emoji", "Most-used word", "Longest message" "{n} characters". Post shows at most 4 rows in that order, Story all. Empty: no personal → "Pick yourself above to see your card."; 0 messages → 2.4 copy. |

### CC: Cards stress page (Sonnet)
- **Owns:** `app/cards-check/page.tsx`.
- **Bullets:** clip-test support for 5.1–5.4, D.3.
- **Steps:**
  1. Fill the new fields in every scenario:
     - `stress`: all five awards with the long, RTL and emoji names and 5-digit counts; `duo` (long + RTL, 12,345, 42 %); 30 months of 5-digit counts; `personal` with every field at its maximum.
     - `tiny`: all new fields empty; personal for Aarav with 8 messages and nulls.
     - `empty`: personal null.
     - `one`: 1 month.
     - `biggroup`: two awards; duo; 13 months; personal for "Friend 40" with 1 message.
  2. Add a new `longname` scenario where every name-bearing field is "Priyadarshini Venkataraghavan" (duo partner "Venkatalakshmi Subramaniam"); `groupTitle` 60 characters; 13 months with partial ends; media breakdown with all 5 types.
  3. **Params:**
     - `photo=1` draws a 540×540 canvas gradient from `THEMES[theme]` colours and passes its `data:` URL as `cover.photo`;
     - `title=` sets `cover.title`;
     - `accent=` applies `accentVars` on the page wrapper.
  4. Render 10 cards.
- **Done when:** the code is complete. The Gate 1 card specs open every scenario.

### FX: Browser test chats (Haiku)
- **Owns:** `scripts/make-fixture-chats.mjs` (new), `fixtures/chats/*` (new), `fixtures/chats/chats.test.ts` (new).
- **Bullets:** D.2, 1.13.
- **Steps:** the script uses Node built-ins only and a seeded PRNG (mulberry32, seed 2026), so it is deterministic. It writes:
  1. **`android-24h-dmy.txt`:**
     - about 1,500 messages, 9 members, including "Priyadarshini Venkataraghavan" and `+91 98765 00001`;
     - 14 months ending 20/12/26, with day > 12 dates;
     - `@⁨Name⁩` and `@919876500001` mentions, links, `<Media omitted>`, joins, adds, leaves, the encryption notice, deleted messages;
     - Hinglish ("bhai", "scene", "chal", "hai", "toh"), "hahahaha", "lolll", emoji.
     - Planted: a quiet member who goes a day without replying (ghost), a member who is last before ≥ 25 night gaps (killer), one clear duo, a link dropper, one nearly silent full month.
  2. **`ios-12h-mdy.txt`:**
     - about 800 messages in iOS brackets with seconds, ` ` before AM/PM, LRM before system and media lines, mdy with days > 12;
     - every iOS "omitted" form, `<attached: …-PHOTO-…>`, and `Report.pdf • 3 pages document omitted`.
  3. **`two-person.txt`:** about 400 messages, 2 members (one is "Priyadarshini Venkataraghavan"), Android 12h, **every day ≤ 12**, so the date order is `assumed` and the selector shows.
  4. **`expected.json`:** per file, the 2.5 report numbers, the member list and the planted winners (for QA reading only).
- **Test:** `chats.test.ts` parses each file with `parseChatText`, compares `summarize()` with `expected.json`, checks `dateOrderSource` (`detected`, `detected`, `assumed`), and checks every non-empty line is a header or sits inside a message.
- **Done when:** `node scripts/make-fixture-chats.mjs` prints three counts, and `npx vitest run fixtures/chats/chats.test.ts` passes. That test may need F1's media and mention work; if so it runs at Gate 1 instead.

### E2E: Browser tests (Antigravity Gemini 4 Hydrogen)
- **Owns:** `e2e/*` (existing and new), `playwright.config.ts`, `scripts/make-big-chat.mjs`.
- **Rule:** writes specs only. Never runs Playwright, builds or `next dev`. Write against the section 3.5 selectors only.
- **Steps (each one is a test):**
  1. **Update the six-card assumptions:**
     - `helpers.ts:30` and `sprint-cards.spec.ts:22,25,30` (10 cards on `/cards-check`);
     - `wrapped.spec.ts:26-27,44-45`; `privacy.spec.ts:64,137`; `sprint-files.spec.ts:35,92`; `sprint-mobile.spec.ts:65`; `sprint-export.spec.ts:10,108,144`;
     - the button names "Download all 6 cards" / "Share all 6 cards" → the 3.5 regex;
     - zip contents: `wrapped-1..9` on the sample (all cards have content there); the `shareAll` count is 9.
  2. **Clip matrix (`sprint-cards.spec.ts`):**
     - every scenario × both formats × dark;
     - `stress` and `longname` × neon and pastel × both formats;
     - `longname&photo=1&title=<60 chars>&accent=%23FFFF00` × pastel × both formats.
     - Hero markers for 7–10; `[data-card][role=img]` has a non-empty `aria-label` on all 10.
  3. **Sample bug:** `#card-2 [data-others-row]` contains "9 people".
  4. **Parse summary:**
     - upload `fixtures/chats/android-24h-dmy.txt`: `[data-parse-summary]` matches `/Read [\d,]+ messages from \d+ members/` and `/Skipped [\d,]+ system lines?/`; the date button is present and no notice is shown;
     - upload `two-person.txt`: `[data-date-order-notice]` is visible; choose "Month first (12/31/24)" → `aria-busy` true then false, and the range label changes.
  5. **People:**
     - pick a chip → `#card-10` appears with that name;
     - Hide names "Full mask" → the chips and `#card-10` show `Member \d+` and the same chip stays `aria-pressed`;
     - switch the range → `#card-10` updates;
     - "Share my card" with stubbed share → one file `wrapped-10-post.png`.
  6. **Toggles:** untick "Include Group awards" → "Download 8 cards" → the zip has 8 PNGs without `wrapped-7-post.png`; tick the personal card → `wrapped-10-post.png` included.
  7. **Cover:**
     - type a title → the `#card-1` text and `h1` update;
     - set a generated PNG (built in the test with `Buffer` / an `about:blank` canvas) on `cover-photo-input` → `#card-1 [data-cover-photo]` has `src` starting `data:image/jpeg`;
     - Download card 1 → a valid 1080×1350 PNG;
     - pick accent `#FFFF00` in Pastel → `[data-accent-adjusted]` is visible.
  8. **Privacy:**
     - extend the zero-request rule (`privacy.spec.ts:8-40`) over: upload, pick a member, change the date format, add a cover photo, Download all;
     - in this flow test only (not every spec), a `console` and `pageerror` listener fails it on any `error` message, CSP violations included (Done criterion "no console errors"). If an error that already existed shows up, allow-list it by exact text and report it to the lead;
     - in Full mask on `android-24h-dmy.txt`, no fixture sender name (from `expected.json`) appears in any card's `innerText` or `aria-label`, or in the chip row.
  9. **Speed:** the 100,001-line file from pick to `#card-1` visible ≤ 4,000 ms (log the number).
  10. **Accessibility:**
      - extend `assertTouchTargets` (`sprint-mobile.spec.ts:10-31`) to `label:has(input)` and `input[type=color]`, on results with the cover editor open and a person picked. Visually hidden checkbox and radio inputs are not measured, per rule 0.9;
      - every `img` outside cards has non-empty `alt` or `alt=""` inside a labelled card;
      - the zoom buttons' `aria-describedby` resolves to an element.
- **Done when:** the specs are written and pass at Gate 1, after any app fixes.

### QA: Visual pass and screenshots (Antigravity Gemini 4 Hydrogen, Wave 2)
- **Owns:** `docs/QA-FEATURES.md` (new), `docs/qa-features/*` (new).
- **Steps:**
  - The lead builds and runs `node e2e/serve.mjs`, then gives the URL. Do not build and do not run `next dev`.
  - **Screenshots:** cards 7, 8, 9 and 10 in `/cards-check?scenario=longname` × dark/neon/pastel × post/story (24 shots), plus `stress` in pastel × both formats. Also the exported PNG of each new card from the results page with `android-24h-dmy.txt` in one theme. Save them as `docs/qa-features/{card}-{scenario}-{theme}-{format}.png`.
  - **Walk:** sample → results; each of the 3 fixtures; each Hide names mode; pick a member; change the date format on `two-person.txt`; the cover editor (title, photo, accent, remove); toggles; Share all with the stub; offline after one visit.
  - **Check:** no text overflow at "Priyadarshini Venkataraghavan"; Pastel readability by eye; roasts read well in Full mask.
  - Write a pass/fail table. Label each bug "fix before launch" or "later", and name the owning package (section 4).
- **Done when:** `docs/QA-FEATURES.md` exists and every row has an owner.

---

## 6. Waves and gates

| Step | Runs in parallel | Time |
|---|---|---|
| Before Wave 0 (lead) | Save byte copies of `AGENTS.md` and `README.md` outside the repo | 1 min |
| **Wave 0** | W0 only | about 60 min |
| **Gate 0** (lead) | `npx tsc --noEmit` clean; `npx vitest run` green; `npm run build` passes; `$env:PERF='1'; npx vitest run lib/perf.test.ts` → write the baseline table into section 2.12 of this file; tell F1 and F5 whether their speed steps apply (baseline total > 1,500 ms) | 15 min |
| **Wave 1** | F1, F2, F3, F4, F5, F6, F7, F8a, F8b, F9, C1, C7, C8, C9, C10, CC, FX (Haiku), E2E (Gemini): 18 agents | 2–3 h |
| **Gate 1** (lead) | list below | 45 min |
| **Wave 2** | fix tickets go to the owners (same file rules), in parallel; QA (Gemini) starts on the first green build; the lead's final review (below) | 1–2 h |
| **Gate 2** (lead) | Gate 1 list again, all green; every "fix before launch" in `docs/QA-FEATURES.md` closed; hand the phone list (section 8) to the user; write the summary | 30 min |

**Gate 1 checklist (lead, in this order):**
1. `npx tsc --noEmit`, clean.
2. `npx vitest run`, all green. Then `$env:NODE_OPTIONS='--max-old-space-size=72'; npx vitest run lib/parse.memory.test.ts; Remove-Item Env:NODE_OPTIONS`.
3. **Speed:** `$env:PERF='1'; $env:PERF_ASSERT='1'; npx vitest run lib/perf.test.ts; Remove-Item Env:PERF, Env:PERF_ASSERT`. Every 2.12 budget passes, and the total is ≤ 2,000 ms. Paste the table into the final report.
4. `npm run build` passes; `out/sw.js` has a version and no `'dev'`.
5. `npx playwright test`: every old and new spec.
6. **Static checks with Grep:**
   - no `#[0-9A-Fa-f]{3,8}\b` in `components/**` or `app/**/*.tsx`;
   - no `TODO`;
   - no `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource` in files changed this sprint;
   - no `--c-faint` in the new card files;
   - the `package.json` dependency blocks are unchanged;
   - `AGENTS.md` and `README.md` are byte-identical to the saved copies;
   - `app/layout.tsx` is unchanged (CSP).
7. Route each failure to the owner of the failing file. A spec bug goes to E2E.

**Final review (lead, Wave 2; the user's review step).** Run the read-only `diff` agent over the working tree, plus these checks:
- **Privacy:**
  - every new `ChatStatsView` field is registered in `buildNameMap` (F6 leak test green);
  - `mentions` and message text never appear in `WorkerOut` (F7 test);
  - the photo stays a `data:` URL and every object URL is revoked (read `lib/photo.ts`);
  - no new network API (Gate 1 step 6);
  - E2E zero-request and console specs green.
- **Speed:** the Gate 1 step 3 table and the E2E 4 s guard. If over budget, stop and route to the owner of the slow stage.
- **Accessibility:** `theme.contrast.test.ts` and `color.test.ts` green; all 10 cards labelled; touch-target spec green; QA's Pastel notes closed.
- **Test coverage:** every new stat function has its own test file (awards, duo, months, personal, words, summary, range, roasts, color).
- Then summarise what changed **in 5 bullets or fewer**, list the checks that passed and what is still unverified (section 8). Commit and push only after the user says yes, because a push deploys.

---

## 7. Coverage (every request bullet)

| Bullet | Package(s) |
|---|---|
| 1.1, 1.2, 1.3, 1.5, 1.6 | Already done (section 1); F1 keeps them green |
| 1.4 Ask when ambiguous | F1 (source), F7 (reparse), F8b (selector), FX (`two-person.txt`), E2E 4 |
| 1.7 Media placeholders | Done; F1 adds the iOS document form |
| 1.8 Summary line | W0 (`summarize`), F7, F8b, E2E 4 |
| 1.9 Change date format | W0 (`ParseOptions`), F1, F7, F8b, E2E 4 |
| 1.10 isMedia + type | F1 (`mediaType`) |
| 1.11 hasLink | Already done (`containsLink`) |
| 1.12 mentions[] | F1 (extract), F2 (resolve) |
| 1.13 Fixtures/tests per format | F1 (4 new fixtures), FX (3 chats) |
| 2.1 Ghost | F2, C7, F6 |
| 2.2 Conversation killer | F2, C7 |
| 2.3 Media hoarder | F1 (types), F2, C7 |
| 2.4 Link dropper | F2, C7 |
| 2.5 Most mentioned | F1, F2, C7 |
| 2.6 Duo | F3, C8 |
| 2.7 Monthly activity | F3, C9 |
| 2.8 personalStats | F4, F7, C10 |
| 2.9 Range, edge cases, ties | W0 (`inRangeSorted`), F2, F3, F4 |
| 3.1 Stopwords | F5 |
| 3.2 Keep slang | F5, F6 (honorifics) |
| 3.3 Emoji separate | Already done; F5 keeps it, with a test |
| 3.4 Collapse repeats / laughs | F5 |
| 4.1 Cover editor | F8a (state), F8b (editor, photo), C1 (card), F9 (accent guard), CC, E2E 7 |
| 4.2 Web Share + fallback | Already done (`export.ts:86-110`); E2E re-checks with 9–10 cards |
| 4.3 PWA | Already done; Gate 1 re-runs the offline spec |
| 4.4 Verify note + repo link | F8b |
| 5.1 Card 07 | W0 (roasts), C7 |
| 5.2 Card 08 | C8 |
| 5.3 Card 09 | C9 |
| 5.4 Pick yourself | W0 (`people`), F4, F7, F8a, F8b, C10, E2E 5 |
| 5.5 Share/Download all + toggles | F8a, E2E 6 (no `export.ts` change) |
| 5.6 Chatterbox bug | W0 (`lib/sample.ts` + `lib/sample.test.ts`), E2E 3 |
| D.1 Tests, build, console | Gate 1, E2E 8 |
| D.2 Sample + 3 hand-made exports | FX, E2E 4–8, QA |
| D.3 Screenshots, long name | CC, QA |
| D.4 Zero chat network requests | E2E 8, Gate 1 step 6 |
| R.1 Privacy review | F6, F7 tests; lead final review |
| R.2 100k under about 2 s, worker | W0 (perf test), F1/F5 (speed steps), Gate 1 step 3, E2E 9 |
| R.3 Contrast + alt text | F9, W0 (labels), C1, C7–C10, F8a, F8b, E2E 2 and 10 |
| R.4 Summary in ≤ 5 bullets | Lead, Gate 2 |

---

## 8. Needs real phones (cannot be proved in desktop Chromium)

| Check | Steps | Pass when |
|---|---|---|
| Speed on a mid-range phone | 100k export on a 4 GB Redmi/Realme: pick → cards | Cards in ≤ 5 s, no frozen screen. Desktop budget is 2 s for parse + stats; phones run about 3–4× slower. |
| Real mention format | Export a group with @-mentions from Android **and** iOS | Mentions are wrapped in `⁨…⁩` or are plain `@Name` / `@number`; "Most mentioned" picks the right person. Record the exact bytes for F1. |
| Media types on iOS | iOS export without media, and one with media | Breakdown shows photos, stickers and voice notes; Android "Without media" shows the total only. |
| Group photo from the gallery | Android Chrome and iPhone Safari: pick a camera photo (HEIC on iPhone) | Photo shows on card 1 and in the PNG, the right way up; HEIC works in Safari or shows the plain error elsewhere. |
| Share my card / Share all with 10 files | Android Chrome, iPhone Safari, WhatsApp in-app browser | One sheet, or the zip fallback; cancelling saves nothing. |
| Date-format re-read | Phone set to US locale (month-first) exporting a chat with only early-month dates | Notice shows; "Month first" fixes the dates. |
| Colour picker | Android and iOS native colour pickers | Opens, applies, the contrast note shows for pale colours. |
| Screen readers | TalkBack and VoiceOver on results | Each card reads its label; chips announce pressed; the date radios are announced. |

---

## 9. Risky or wrong in the request, with recommendations

1. **"The Ghost" and "Conversation Killer" can embarrass a named person.** Recommendation: ship them, with guards:
   - roasts describe behaviour, never character, and never use a pronoun or a name;
   - Ghost is hidden in 2-person chats, needs at least 3 members and real data (2.10), and its stat says "didn't reply within a day", not "left on read";
   - card 07 has its own include toggle.

   With Hide names on, the copy reads fine with "Member 3". The user decides (section 10).
2. **"While they were active" is ambiguous.** The plan defines it as "had posted in the 24 h before". Without that, a member who checks in weekly would look like a ghost.
3. **The media breakdown will often be empty.** Android "Without media", the export we recommend, writes only `<Media omitted>`. The card falls back to "{n} media messages". The breakdown is not promised for Android.
4. **Mentions are best-effort.** Exports show the exporter's contact names or raw numbers, so unknown or ambiguous mentions are dropped rather than guessed. This needs a real export (section 8).
5. **"hasLink" would duplicate `containsLink`,** so no new field is added. "isMedia" is `isMediaOmitted` plus the new `mediaType`.
6. **"Skipped Y system/media lines" would be untrue for media,** because media messages count as messages on every card. The copy reports them separately (2.5).
7. **Removing "bhai" and "yaar" from stopwords** means they will top many Indian chats. That is what the brief asks for. It also meant fixing name hiding, so a contact called "Rohan Bhai" doesn't swallow the word (2.7).
8. **Laugh tokens are kept out of top words** (they have their own stat). Collapsing repeats only touches runs of 3 or more letters, so "good" and "coffee" are safe.
9. **The accent applies to all cards, not just the cover,** so a shared set looks like one set. This is reversible.
10. **A custom cover title shows even in Full mask.** It is the user's own text. A hint under the field says so.
11. **The 2 s budget versus today.** The last measurement was 3.8 s from file pick to cards in desktop Chromium (`docs/QA-SPRINT.md:156`). That includes reading and rendering, so parse + stats alone is unknown. W0 measures it first. If the baseline is already over budget, the speed steps in F1 and F5 apply before any new stat is allowed to add time.
12. **The contrast fixes change existing card colours slightly** (Pastel and Dark `faint`, Dark `a2-ink`, Pastel `mut` and `a1-ink`). They move away from the Figma values. Recommendation: accept it, because readable beats pixel-matched. It is token-only and easy to revert.
13. **Re-reading for a date-format change keeps the `File` in the worker.** It is a handle, not the text. It is dropped by Cancel and "Start over" (the worker is terminated).
14. **Card count changes from 6 to 9–10.** "Download all 6 cards" and E2E names change (3.5). F8b updates the landing copy "six shareable cards" (`LandingHero.tsx:95`) to "nine shareable cards". Three other places still say six: `README.md`, `app/layout.tsx:12` (the meta description) and `public/manifest.webmanifest`. All three are frozen this sprint, so they are updated after it, with the user's yes. `layout.tsx` also carries the CSP.

---

## 10. Needs the user

1. **Ship "The Ghost" and "Conversation Killer"?** Recommendation: yes, with the guards in 9.1. If no, C7 drops those two rows; F2 still computes them, which costs nothing.

For information (no decision needed): every default above is reversible. These are the cover title in Full mask, the accent on all cards, laughs out of top words, `bhai`/`yaar` visible, and the contrast token changes. Nothing is committed or pushed until the user says yes.
