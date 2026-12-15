# Kung Fu Master

Match recording and analytics for **ABU Robocon 2026 — Kung Fu Quest**.

Built by **HKU Robocon** for field logging: paired red/blue courts, a live Zones 1–3 dashboard, and post-match summary. Sessions sync through Supabase Realtime.

## Features

- **Start or join** a match with a recorder name (no password)
- **Paired courts** — one red row and one blue row share a match ID (`KFM-YYMMDD-NN`)
- **Zone 1** staff / spearhead racks and weapon assembly
- **Zone 2** Meihua Forest KFS placement and collect/return (rulebook quotas)
- **Zone 3** Tic-Tac-Toe Arena — shared 3×3 grid, pokes, and Kung Fu Master win
- **Prep + 3-minute match clock** hosted by one court when paired
- **Match modes** — Local, Practice, International
- **Summary** — timings, event log, leaderboards, session history
- **Zone 2 catalog** (`/forest-layouts`) — all 57,960 rulebook-valid layouts
- **Team planner** (`/team-layouts`) — saved competition layouts and robot names

## Pages

| Path | What it is |
|------|------------|
| `/` | Live dashboard — start/join, score, timer, zones |
| `/summary` | Match history, timings, analytics |
| `/forest-layouts` | Zone 2 layout catalog |
| `/team-layouts` | Per-team layout planner |

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS 4 + shadcn/ui primitives
- Supabase (Postgres + Realtime)
- wouter for client routing

## Requirements

- Node.js **20.11** or newer (see `.nvmrc`)
- A [Supabase](https://supabase.com) project (required for live sync)

## Setup

```bash
npm ci
cp .env.example .env.local
```

Put your project values in `.env.local`:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_public_key
```

Then run the idempotent schema in the Supabase SQL editor (SQL → New query):

[`supabase/setup-complete.sql`](supabase/setup-complete.sql)

```bash
npm run dev
```

Open the printed local URL (default `http://localhost:5173`). Enter a recorder name, pick a court, and start or join a match.

Table-name overrides are documented in [`.env.example`](.env.example).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | TypeScript only |

## How recording works

1. A recorder enters their name (saved in this browser).
2. **New match** creates a match ID and a row for the chosen court.
3. The other court **joins by ID** and claims the sibling row.
4. Zone 3 arena, match clock, and finish flag are shared. Zone 1/2 gear and the event log stay per court.
5. **Reset** clears scoring, boards, log, notes, and timer for the match, and keeps the same ID and teams.

## Supabase data

The schema creates four tables:

| Table | Purpose |
|-------|---------|
| `match_sessions` | One row per court; Realtime syncs paired recorders |
| `team_forest_layouts` | Saved team layouts |
| `team_layout_notes` | Team planner notes |
| `team_robot_names` | Team-specific robot names |

`match_sessions` stores shared arena, timer, finish, and mode state alongside
per-court recorder, team, event, and scoring state. TypeScript fields use
camelCase (`arenaGrid`); database columns use snake_case (`arena_grid`).
The schema script supports re-running and does not drop rows.

Optional table-name overrides are listed in [`.env.example`](.env.example).
Enable Supabase Realtime for `match_sessions`; the setup script adds it to the
`supabase_realtime` publication.

## Security

The shipped SQL allows **anonymous read/write/delete** on match and planner tables so two recorders can sync without login.

That is convenient for a closed team field, **not** a locked-down public API. Anyone with the anon key (it is embedded in the frontend build) can read and change rows.

Before a public deployment:

- Restrict Row Level Security, or
- Add Supabase Auth, or
- Keep the project URL/key on a private team deploy only

Never commit `.env.local` or real Supabase keys.

## Deploy

Vite embeds `VITE_*` at **build time**. After changing env vars, redeploy so a new build picks them up.

1. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on the host.
2. Build with `npm run build` (output: `dist`).
3. For a subpath host, set `BASE_PATH` at build time (see [`.env.example`](.env.example)).

## License

[MIT](LICENSE) © 2026 [Henry Hui](https://github.com/henryhhui)
