# HKU Robocon TrackMaster

Web app for **HKU Robocon 2026** live match recording, timing, and post-match analytics — built for **ABU Robocon 2026 Kung Fu Quest** rules.

## Features

- **Live dashboard** — Zone 1 (Martial Club), Zone 2 (Meihua Forest), Zone 3 (Tic-Tac-Toe Arena)
- **Paired courts** — Red and blue recorders sync arena grid and match timer on the same `matchId`
- **Per-court gear** — Staff/spearhead racks per recorder; shared physical spearhead rack shows opponent picks grayed out
- **Zone 2 collect/return** — Click collected blocks to return KFS when inventory rules allow
- **Zone 3 opponent poke** — Cross-court KFS removal with paired event logging
- **Match timer** — Prep phase, optional 5s GO countdown, 3-minute clock, solo vs paired host rules
- **Join lock** — Opposite court cannot join after match start; court view toggle still works for spectating
- **Rulebook scoring** — Weapon +10, KFS ramp entry +10, TTT 30/40/80; forest collection timing-only
- **Summary** — Fleet KPIs, timing table (milestone averages + gear counts), leaderboards, match history with zone snapshots
- **Team planner** — Cloud forest layouts, robot names, notes
- **Z2 catalog** — Browse all 57,960 rulebook-valid forest layouts by id

## Routes

| Path | Page |
|------|------|
| `/` | Live dashboard (+ recorder login gate on first visit) |
| `/summary` | Match summary and history |
| `/forest-layouts` | Zone 2 — Meihua Forest catalog |
| `/team-layouts` | Team forest planner |

## Tech stack

React · TypeScript · Vite · Tailwind CSS · Wouter · Supabase (Postgres + Realtime)

## Quick start

```bash
npm install
cp .env.example .env.local   # set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Open the URL shown in the terminal (default `http://localhost:5173`).

Run `supabase/setup-complete.sql` once in your Supabase SQL editor.

Without Supabase env vars the app loads but cannot save or sync matches.

## Production

```bash
npm run typecheck
npm run build
```

Deploy `dist/` to any static host with the same `VITE_SUPABASE_*` variables (Vite bakes them at build time). A `vercel.json` is included for Vercel.

## Documentation

| Doc | Contents |
|-----|----------|
| [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) | Folders and naming |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Data model, sync, and session rules |
| [`docs/RULEBOOK.md`](docs/RULEBOOK.md) | ABU 2026 rule ↔ implementation map |
| [`docs/UI_GUIDELINES.md`](docs/UI_GUIDELINES.md) | Shared UI patterns across pages |

## License

MIT
