# Chat Wrapped

Turn a WhatsApp chat export into shareable "Wrapped" cards. Everything runs in your browser: the chat is never uploaded.

**Try it:** https://chat-wrapped-26.vercel.app

![Chat Wrapped preview](public/og.png)

## What you get

Drop in a chat export and get a set of cards, each as a PNG sized for a post (1080×1350) or a story (1080×1920):

1. **The Overview** — total messages, active days, members.
2. **The Chatterbox** — who sent the most, with an "Others" row for big groups.
3. **Night Owl vs. Early Bird** — a 7-day by 24-hour heatmap, busiest day, longest streak.
4. **The Vibe Check** — top emojis, funniest member, most-used words.
5. **Always on Call** — who revives a quiet chat and who replies fastest.
6. **The Hall of Fame** — the longest message and the longest silence.
7. **Group Awards** — The Ghost, Conversation Killer, Media Hoarder, Link Dropper and Most Mentioned, each with a one-line roast.
8. **Duo of the Year** — the pair with the most back-and-forth.
9. **Year in Months** — a month-by-month bar chart with the busiest and quietest month.

Pick yourself from the member list to get a personal card, **Your year in the chat**. You can also rename the cover card, add a group photo (it stays on your device) and choose an accent colour, and hide any card from "Share all" or "Download all".

Play the cards as a full-screen story, reorder or hide cards, and edit any card's headline. Your theme, format, name hiding, card order, hidden cards and language are remembered in this browser; your chat never is. After you share or download a card, a short caption with the site address and an Open WhatsApp link appears. On Android the same caption is sent along with the images. An Install app button appears in browsers that allow installing the site, and the export steps sit on the home page. The site is in English and Hindi; the cards stay in English.

You can switch between the latest year and all time, pick a theme (dark, neon, pastel), and hide names (first name, initials, or a full mask that also hides quoted text and top words). Phone numbers are always masked.

## Privacy

- The file is read and processed in a background worker on your device. The chat is never sent anywhere, and there is no account or tracking.
- A security rule (CSP) limits the page to requests to its own address.
- The page sends one word to that address, `visit` when it opens or `wrap` when cards are made from a real file, to add one to an anonymous total. No names, messages, cookies or IDs go with it, and IP addresses are not stored. The code is [`api/count.mjs`](api/count.mjs).
- Your chat is never saved. Closing or reloading the page discards it. This browser keeps only your display settings: theme, format, name hiding, card order, hidden cards and language. Names, edited headlines, the cover title and the cover photo are never kept.
- After the first visit the site works offline.

## How to use it

1. In WhatsApp, open the chat → **More** → **Export chat** → **Without media**.
2. Open the site and choose the exported `.txt` or `.zip` file.
3. Adjust the options, then share or download the cards.

No export handy? Use **Try with sample group chat** on the home page.

### What it can read

- Android and iOS exports, as `.txt` or `.zip`.
- Day-first and month-first dates, 12-hour and 24-hour times, `yyyy-mm-dd` dates.
- Hindi AM/PM markers and Devanagari digits.
- The newest 100,000 messages of a chat, and files up to 64 MB of text. (WhatsApp itself stops at about 40,000 messages when exporting without media.)

## Run it locally

Built and tested with Node 24.

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build      # static site in out/
npm test           # unit tests (Vitest)
npm run typecheck
```

Browser tests (Playwright) run against the built site:

```bash
npx playwright install chromium   # once
npm run build
npx playwright test
```

`e2e/visual.spec.ts` compares 8 screens with reference pictures (Linux only). After a change you meant to make, run `npx playwright test e2e/visual.spec.ts --update-snapshots` and look at the new pictures before you commit them.

### Putting your own address on the cards

Each card carries the site address in its footer, and link previews use it too. Set it at build time:

```bash
# .env.production
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

Without it, the footer reads "100% on-device" and no preview image is advertised.

### Deploying

The build is a plain static site in `out/`, so any static host works. On Vercel, keep the Next.js preset and leave the output directory on its default; setting it to `out` makes the build fail. Builds made on Vercel leave out `/cards-check` and `/og-check`, the test pages used by the browser tests and the preview-image script.

### Counting visits and wraps

`api/count.mjs` is a small Vercel function that keeps two running totals and the same totals per day (India time). It needs a free Upstash Redis database:

1. In the Vercel project, open **Storage**, create an **Upstash for Redis** database on the free plan, and connect it to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Redeploy, open the site once, then open the database's data browser. The `chat-wrapped` key holds `visits`, `wraps` and one row per day for each.

A visit is one page load, so a reload counts again. The sample chat, preview deployments and anything done offline are not counted. Without the database, or on a host that is not Vercel, the site works the same and counts nothing.

## Project layout

| Path | What it holds |
|---|---|
| `app/` | Pages, global styles and theme colours |
| `components/cards/` | The cards |
| `components/ui/` | Buttons, dialog and segmented control shared by every screen |
| `components/landing/`, `components/results/`, `components/story/` | Home screen and export guide, results screen, story viewer |
| `lib/parse.ts`, `lib/readFile.ts` | Reading `.txt`/`.zip` exports into messages |
| `lib/stats.ts`, `lib/anonymize.ts` | The numbers on the cards, and name hiding |
| `lib/export.ts` | PNG export, share and zip |
| `workers/parse.worker.ts` | Background worker that does the parsing |
| `api/count.mjs`, `lib/count.ts` | The anonymous counter |
| `public/sw.js`, `scripts/build-sw.mjs` | Offline support |
| `fixtures/`, `e2e/` | Sample exports and browser tests |
| `docs/` | Design notes, build plans and QA records |

Built with Next.js (static export), TypeScript and Tailwind CSS.

## Known limits

- Tested in desktop Chromium, including phone-sized screens. Sharing and PNG export on real iPhones, Android phones and in-app browsers have not been fully verified; if the share button misbehaves, open the site in Chrome or Safari. The story viewer and install button have not yet been checked on real phones.
- Exports in languages other than English and Hindi may have system lines (joins, deleted messages) counted as normal messages.
- Very large chats can be slow or run out of memory on older phones.

## Not affiliated with WhatsApp

This is an independent project. WhatsApp is a trademark of its owner; this project is not endorsed by or connected to WhatsApp or Meta.

## Licence

[MIT](LICENSE)
