# WhatsApp Chat Wrapped — handoff kit

Open this folder in T3 Code and tell the agent: **"Read AGENTS.md and docs/DESIGN.md, bootstrap the Next.js app as described, then run Agents A, B, C in parallel."**

- `AGENTS.md` — task graph + per-agent briefs (parser, stats, cards, app shell, PWA/QA)
- `docs/DESIGN.md` — tokens, card system, Figma node IDs
- `components/cards/*` — 6 cards built to the Figma comps
- `lib/types.ts`, `lib/format.ts`, `lib/sample.ts`, `lib/export.ts` — contract, helpers, sample data, PNG export
- `app/` — tokens (`globals.css`), layout, scaffold page that renders all 6 cards from sample data

Not yet compiled — run `npm run build` after bootstrap and fix any type nits.
