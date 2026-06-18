# HKU Robocon TrackMaster

TrackMaster is a web app for **HKU Robocon 2026** live match recording, timing, and post-match analytics (Kung Fu Quest rules).

## Features

- **Live dashboard** — Zone 1 (Martial Club), Zone 2 (Meihua Forest), Zone 3 (Tic-Tac-Toe Arena)
- **Paired courts** — Red and blue recorders sync arena grid and match timer via Supabase Realtime on the same match id
- **Per-court gear** — Staff and spearhead racks are per recorder; shared physical spearhead rack shows opponent picks grayed out
- **Zone 3 opponent poke** — Poke opponent KFS with assembled weapons (staff + weapon count rules)
- **Match timer** — Prep phase, optional 5s GO countdown, 3-minute match clock, host rules, solo vs paired behaviour
- **Rulebook scoring** — Weapon assembly (+10), KFS collection (+10), KFS arena entry (+10), Zone 3 placement scoring
- **Summary** — Fleet KPIs, timing table, daily fastest/slowest leaderboards, match history with zone snapshots
- **Team planner** — Cloud-saved forest layouts, robot names, and notes

## Tech stack

React · TypeScript · Vite · Tailwind CSS · Wouter · Supabase (Postgres + Realtime)

## Quick start

```bash
npm install
cp .env.example .env.local   # then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Open the URL shown in the terminal (default `http://localhost:5173`).

Cloud sync needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`. Without them the app loads but cannot save or sync matches.

Run `supabase/setup-complete.sql` once in your Supabase SQL editor to create tables.

## Production build

```bash
npm run typecheck
npm run build
npm run preview    # optional local preview of dist/
```

Deploy the `dist/` folder to any static host. Set the same `VITE_SUPABASE_*` env vars on your host.

### Vercel

1. Import the GitHub repo in [Vercel](https://vercel.com).
2. Framework preset: **Vite** (or use the included `vercel.json`).
3. Add environment variables in Project → Settings → Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Redeploy after adding env vars (Vite bakes them in at build time).

## Documentation

| Doc | Contents |
|-----|----------|
| [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) | Folder layout and naming |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Data model and sync flow |

## License

MIT
