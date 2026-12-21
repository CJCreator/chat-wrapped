# Design Spec — WhatsApp Chat Wrapped v1

Figma: https://www.figma.com/design/HVrL139187BW56JNkuhDn3 (file key `HVrL139187BW56JNkuhDn3`)

| Screen | Node ID |
|---|---|
| 1 Landing & Dropzone (Desktop 1440) | `1:2` |
| 1 Landing (Mobile 390) | `1:36` |
| 2 Results Dashboard + Cards 1–3 | `2:2` |
| 3 Wrapped Cards 4–6 | `3:2` |
| 4 Export Guide Modal + Parsing Progress | `3:98` |

## Tokens (also in `app/globals.css`)
| Token | Hex | Use |
|---|---|---|
| `bg` | `#0B141A` | page |
| `card` | `#111B21` | cards, panels |
| `elev` | `#1B2A31` | pills, inner panels |
| `line` | `#233138` | borders |
| `green` | `#25D366` | primary accent, CTAs |
| `purple` | `#A855F7` | Wrapped accent, secondary CTA |
| `yellow` | `#FACC15` | Wrapped highlight |
| `text` | `#E9EDEF` | primary text |
| `mut` | `#8696A0` | secondary text |
| `faint` | `#53656F` | watermark/axis |

Fonts: display **Space Grotesk Bold** (headlines, big numbers, tight tracking −1 to −4%); body **Inter** (Regular/Medium/Semi Bold/Bold). Load via `next/font/google`.

Radius: card 28, panel 18–20, button 12–14, pill 100. Card padding 28, inner gap 14–16.

## Card system (4:5)
- Design size **400×500**; export at `pixelRatio 2.7` → **1080×1350**. Story = **400×711** → 1080×1920.
- Structure: eyebrow (8px accent dot + 11px bold caps, tracking 12%) → headline (Space Grotesk 30px, line-height 105%, −1%) → body (flex-1) → watermark `WhatsApp Chat Wrapped • 100% Local` (11px, `faint`, centered).
- External actions under each card: `Share` (outline) + `Download PNG` (green fill), 12px gap, equal width. These are **not** part of the exported PNG.

| # | Eyebrow | Headline | Accent | Content |
|---|---|---|---|---|
| 1 | THE OVERVIEW | We talked... a lot. | green | group pill, 96px total messages (green), "messages sent", yellow `N active days` pill, members pill |
| 2 | THE CHATTERBOX | Who carried the group chat? | purple | top 5 rows: rank+name, `count · pct%`, 10px bar (leader yellow, rest purple), bar width ∝ pct/leaderPct |
| 3 | NIGHT OWL VS. EARLY BIRD | When the chat comes alive. | yellow | peak-hour line, 24 bars (peak yellow, ≥7PM purple, rest `#2A3A42`), axis 12AM/6AM/12PM/6PM/11PM, busiest-day pill, streak pill (yellow) |
| 4 | THE VIBE CHECK | The official vibe check. | yellow | top-5 emojis (first 54px, others 40px) with counts, funniest member panel (yellow stroke), top-3 word pills (#1 green) |
| 5 | CONVERSATION STARTER | Always on call. | green | split: Chat Reviver (green panel) / Fast Responder (purple panel, big median reply time) |
| 6 | THE HALL OF FAME | Unforgettable moments. | purple | quote block w/ 4px purple rail (truncate ~140 chars), longest-silence panel (yellow) |

## Screens
**Landing:** privacy badge bar (`#0F2A1E`, green text) → WebView alert (`#26200C`, yellow text, ✕) → nav → pill → H1 80px (desktop)/40px (mobile) with "Wrapped." in green → subcopy 19/15px `mut` → dropzone (card fill, 2px dashed green, radius 28) containing upload icon, title, formats line, primary CTA (green, glow), secondary CTA (`#1E1530` fill, purple stroke, `#D8B4FE` text) → export link (underlined green) → trust chips → footer.

**Results:** sticky bar (`card` fill, 1px `line`): logo, segmented controls (Date Range, Theme, Format, Anonymize dropdown), right-aligned `Download All 6 Cards (.zip)`. Header: group title 36px + "Parsed locally" pill + meta line. Card grid 3-up (32px gap) desktop; snap carousel mobile.

**Export modal:** 640px, radius 28, iOS/Android segmented tabs, 3 step rows (number circle green, title, hint, screenshot slot), yellow info callout (40,000 cap; parse latest 100,000), `Got it` CTA. **Progress card:** 440px, `● Web Worker` pill, big pct (green), message line, 12px track with green→yellow gradient fill, detail line, "🔒 Nothing leaves your device", Cancel link.

## Not in Figma (derive in code)
Neon and Pastel themes (CSS variable swaps) and 9:16 Story spacing.
