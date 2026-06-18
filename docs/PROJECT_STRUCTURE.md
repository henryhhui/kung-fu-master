# Project structure

TrackMaster uses a **feature-first** layout: domain logic lives under `src/features`, routes under `src/pages`, and shared UI under `src/components`.

```
hku-robocon-trackmaster/
├── public/                    # Static assets (logo, favicon)
├── src/
│   ├── main.tsx               # App entry + providers
│   ├── App.tsx                # Routes
│   ├── pages/                 # Route screens
│   │   ├── DashboardPage.tsx  # Live match recorder (Zones 1–3)
│   │   ├── SummaryPage.tsx    # History + timing analytics
│   │   ├── ForestLayoutsPage.tsx
│   │   ├── TeamLayoutsPage.tsx
│   │   └── landing/
│   │       └── LoginPage.tsx  # First-visit recorder gate
│   ├── features/
│   │   ├── match/             # Session types, IDs, storage helpers
│   │   ├── match-session/     # useMatchSession hook + Supabase sync
│   │   ├── match-timer/       # Prep/match clock state machine
│   │   ├── match-analytics/   # KPIs, KFM detection, timing rows
│   │   ├── game-rules/        # Constants, forest catalog, roster
│   │   ├── dashboard/         # Scoreboard, timer panel components
│   │   ├── summary/           # Summary tables, leaderboards, history widgets
│   │   ├── team-roster/       # Robot name provider
│   │   └── team-layouts/      # Layout CRUD hooks
│   ├── components/
│   │   ├── layout/            # Header, panel shell
│   │   ├── match/             # Event log
│   │   └── ui/                # Button, badge, select primitives
│   └── lib/                   # Supabase client, session storage, utils
├── supabase/
│   └── setup-complete.sql     # Database schema (run manually in Supabase)
└── docs/
    ├── ARCHITECTURE.md        # Data flow and module boundaries
    └── PROJECT_STRUCTURE.md   # This file
```

## Naming conventions

| Concept | Name in code |
|---------|----------------|
| Match identifier (shared by both courts) | `matchId` — e.g. `KFQ-260617-01` |
| Database row / session id | `id` — e.g. `KFQ-260617-01__red` |
| Court side | `CourtSide` — `"red"` \| `"blue"` |
| Owned recorder row | `controlledSession` |
| Court on screen | `activeSession` (may differ when viewing opponent) |

## Key files to read first

1. `src/features/match/types.ts` — `MatchSession`, `TimeEvent`
2. `src/features/match-session/useMatchSession.ts` — sync + mutations
3. `src/pages/DashboardPage.tsx` — zone UI wiring
4. `src/features/game-rules/gameConstants.ts` — scoring and arena rules

## Summary widgets

| Component | Purpose |
|-----------|---------|
| `ArenaHistoryGrid` | Zone 3 grid in match history (court-oriented) |
| `SpearheadRackStrip` | Zone 1 spearhead strip in match history |
| `SummaryLeaderboards` | Daily fastest/slowest + forest layout stats |
| `MatchAnalyticsTable` | Per-session timing table |
