# Design Spec — WhatsApp Chat Wrapped v1

Figma: https://www.figma.com/design/HVrL139187BW56JNkuhDn3 (file key `HVrL139187BW56JNkuhDn3`)

| Screen | Node ID |
|---|---|
| 1 Landing & Dropzone (Desktop 1440) | `1:2` |
| 1 Landing (Mobile 390) | `1:36` |
| 2 Results Dashboard + Cards 1–3 | `2:2` |
| 3 Wrapped Cards 4–6 | `3:2` |
| 4 Export Guide Modal + Parsing Progress | `3:98` |

Figma is the source for the **cards**. The app around them was redesigned in code afterwards and is described below; screens 1, 2 and 4 in Figma show the older layout.

## Decisions
1. **The cards are the product, the app is the frame.** The frame is neutral, so the only loud things on a screen are the cards and one green button.
2. **One primary action per screen.** Landing: Choose chat file. Results: Share all. Error: Try again. Everything else is grey, outlined or a text link.
3. **Results fit the first screen.** Settings moved from a toolbar above the cards to a side panel (1024px and up) or a sheet (below). There is always exactly one copy of the controls.
4. **Nothing above the reader moves.** Messages float over the page or use a line that is always reserved. The placeholder uses the same layout file as the results.
5. **Undo instead of "Are you sure?"** Reset turns into Undo in the same place.
6. **Light and dark follow the device.** Card themes are a separate choice and never change with it.

## App tokens (`app/globals.css`, `@theme`)
Named by job. OKLCH, dark by default, light and `prefers-contrast: more` override the same names. `lib/theme.contrast.test.ts` checks every pair below in both schemes.

| Group | Tokens | Use |
|---|---|---|
| Neutrals (about 60%) | `canvas` `surface` `raised` `raised-hover` `line` `line-strong` | page, panels, quiet buttons, dividers, control edges (3:1) |
| Text (about 30%) | `ink` `muted` | all text, 4.5:1 or better |
| Accent (about 10%) | `accent` `accent-hover` `on-accent` `accent-ink` `accent-soft` | the main button; `accent-ink` is the readable version for text and icons |
| Status | `warn-ink` `warn-soft` `danger-ink` `danger-soft` | always with an icon or words |
| Focus | `focus` | one 2px ring, defined once in the base layer |
| Type | `text-display` `text-title` `text-heading`, then Tailwind's scale | fluid, in rem, so it follows the browser font size |
| Radius | `inner` 8, `control` 12, `panel` 20, `card` 28 | concentric: panel − 8px padding = control, control − 4px = inner |
| Depth | borders at rest, `shadow-panel`, `shadow-pop` | shadows only for things that float |
| Layers | `z-bar` 20, `z-dock` 30, `z-toast` 40 | dialogs use the browser's own top layer |
| Motion | `ease-glide`, `ease-spring`, 160ms default | transform and opacity only |

Spacing is Tailwind's 4px scale, used in steps of 8 between groups. Fonts: **Space Grotesk** for headings and big numbers, **Inter** for everything else, both through `next/font`.

## Components
| Where | What |
|---|---|
| `components/ui/` | `button()` (primary, secondary, outline, ghost × md, lg, icon, iconLg), `textLink`, `field`, `Segmented`, `Dialog` (native modal: focus in and back, Escape, Back button) |
| `components/` | `TopBar`, `Logo`, `SkipLink`, `LanguageToggle`, `InstallButton`, `ProgressScreen`, `ResultsSkeleton`, `ErrorHelp`, `VerifyNote` |
| `components/landing/` | `LandingHero`, `CardStack`, `Section`, `HowItWorks`, `ExportGuide`, `Faq`, `InAppBanner` |
| `components/results/` | `ResultsView`, `CustomizePanel` (in `CustomizeSheet` on small screens), `Controls`, `CoverEditor`, `CardBlock`, `EditCard`, `CardZoom`, `CardDots`, `BulkButtons`, `Snackbar`, `ShareToast`, `PeoplePicker`, `NamesHint`, `ParseSummary` |
| `components/story/` | `StoryViewer` |

Buttons are at least 44×44px. An icon on its own always has a name that says which card it is for, near the start.

## States
| Screen | States |
|---|---|
| Drop zone | idle, file over the page ("Let go to start"), wrong file (message inside the zone) |
| Progress | reading (percentage), crunching (placeholders come alive), cancelled |
| Error | what happened, how to fix it, Try again, Try the sample |
| Card | normal, hidden (dimmed plus a "Hidden" label), skipped (not enough data), working, saved or shared, failed |
| Share all | ready, making 3 of 9 (fills up), Share now (the phone wants a second tap), no cards picked, failed |
| Settings | changed, updating, reset with Undo |

## Interaction
- **Drop:** the whole page accepts a file, not just the box.
- **Small screens:** cards swipe sideways with dots and arrows; Share all is docked at the thumb; settings open as a sheet.
- **Edit:** headline and position are behind Edit under each card. Position uses Earlier and Later buttons, which work with a keyboard and a screen reader, so there is no drag handle.
- **Movement:** cards rise in once, slide when reordered, and buttons press in slightly. All of it stops with `prefers-reduced-motion`.
- **Focus:** scrolling leaves room for the bars and the invite box, so the focused control is never under them.
- **Short windows** (400% zoom, a phone on its side): the invite box sits in the page instead of floating, so it cannot cover everything.

## Trade-offs
- Hidden behind one more tap: headline editing, reordering, and cover editing. They are used less than Share, and they were pushing the cards off the screen.
- The page's light scheme has no Figma file. The tokens above are its source.
- Left out on purpose: command palette, tables, avatars, steppers and vibration. There is nothing here for them to do.
- Start over does not ask first. The file is still on the device, and settings are remembered.

## Checks
- `e2e/design.spec.ts`: layout shift, focus rings and cover, zoom and reflow, states, front-loaded names.
- `e2e/visual.spec.ts`: reference pictures of 8 screens (Linux). If a change is meant, update them with `npx playwright test e2e/visual.spec.ts --update-snapshots` and look at the diff before committing.

## Card tokens (`--c-*` in `app/globals.css`, mirrored in `lib/theme.ts`)
| Token | Dark | Use |
|---|---|---|
| `bg` | `#0B141A` | behind the card |
| `card` | `#111B21` | card |
| `elev` | `#1B2A31` | pills, inner panels |
| `line` | `#233138` | borders |
| `a1` | `#25D366` | green accent |
| `a2` | `#A855F7` | purple accent |
| `a3` | `#FACC15` | yellow highlight |
| `ink` | `#E9EDEF` | primary text |
| `mut` | `#8696A0` | secondary text |
| `faint` | `#7F949F` | watermark, axis |

Radius: card 28. Card padding 28, inner gap 14–16.

## Card system (4:5)
- Design size **400×500**; export at `pixelRatio 2.7` → **1080×1350**. Story = **400×711** → 1080×1920.
- Structure: eyebrow (8px accent dot + 11px bold caps, tracking 12%) → headline (Space Grotesk 30px, line-height 105%, −1%) → body (flex-1) → watermark `WhatsApp Chat Wrapped • 100% Local` (11px, `faint`, centered).
- The buttons under each card are part of the app, not of the exported PNG.

| # | Eyebrow | Headline | Accent | Content |
|---|---|---|---|---|
| 1 | THE OVERVIEW | We talked... a lot. | green | group pill, 96px total messages (green), "messages sent", yellow `N active days` pill, members pill |
| 2 | THE CHATTERBOX | Who carried the group chat? | purple | top 5 rows: rank+name, `count · pct%`, 10px bar (leader yellow, rest purple), bar width ∝ pct/leaderPct |
| 3 | NIGHT OWL VS. EARLY BIRD | When the chat comes alive. | yellow | peak-hour line, 24 bars (peak yellow, ≥7PM purple, rest `#2A3A42`), axis 12AM/6AM/12PM/6PM/11PM, busiest-day pill, streak pill (yellow) |
| 4 | THE VIBE CHECK | The official vibe check. | yellow | top-5 emojis (first 54px, others 40px) with counts, funniest member panel (yellow stroke), top-3 word pills (#1 green) |
| 5 | CONVERSATION STARTER | Always on call. | green | split: Chat Reviver (green panel) / Fast Responder (purple panel, big median reply time) |
| 6 | THE HALL OF FAME | Unforgettable moments. | purple | quote block w/ 4px purple rail (truncate ~140 chars), longest-silence panel (yellow) |

## Not in Figma (derive in code)
Neon and Pastel themes (CSS variable swaps) and 9:16 Story spacing.
