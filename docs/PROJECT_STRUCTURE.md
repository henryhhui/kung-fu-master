# Project structure

TrackMaster uses a **feature-first** layout: domain logic under `src/features`, routes under `src/pages`, shared UI under `src/components`.

```
hku-robocon-2026-trackmaster/
├── public/
│   ├── hku-robocon-logo-01.png   # Header / login branding
│   ├── hku-robocon-logo-02.png   # Favicon
│   └── robots.txt
├── src/
│   ├── main.tsx                  # React entry + providers
│   ├── App.tsx                   # Lazy routes
│   ├── index.css                 # Tailwind + glass UI tokens (btn-glass, glass-panel)
│   ├── pages/
│   │   ├── DashboardPage.tsx     # Live recorder (Zones 1–3) + embedded LoginPage gate
│   │   ├── SummaryPage.tsx       # Analytics + match history
│   │   ├── ForestLayoutsPage.tsx # Zone 2 layout catalog browser
│   │   ├── TeamLayoutsPage.tsx   # Team forest planner
│   │   └── landing/
│   │       └── LoginPage.tsx     # Recorder access gate (not a separate route)
│   ├── features/
│   │   ├── match/                # Types, IDs, events, storage factories
│   │   ├── match-session/        # useMatchSession + Supabase sync
│   │   ├── match-timer/          # Prep / GO / 3-min clock
│   │   ├── match-analytics/      # KPIs, timings, KFM detection
│   │   ├── game-rules/           # Scoring, roster, forest catalog, zone1/zone2 rules
│   │   ├── forest/               # Live + read-only forest map components
│   │   ├── dashboard/            # Scoreboard, timer panel
│   │   ├── summary/              # History widgets, leaderboards, tables
│   │   ├── team-roster/          # Robot name overrides (cloud)
│   │   └── team-layouts/         # Saved layouts per team
│   ├── components/
│   │   ├── layout/               # PageShell, PageHeader, Panel, pageLayout
│   │   ├── match/                # EventLog / EventLogPanel
│   │   └── ui/                   # badge, select, textarea (shadcn-style)
│   └── lib/                      # Supabase, session storage, time formatters
├── supabase/
│   └── setup-complete.sql
└── docs/
    ├── ARCHITECTURE.md
    ├── PROJECT_STRUCTURE.md      # This file
    ├── RULEBOOK.md               # Rulebook ↔ code mapping
    └── UI_GUIDELINES.md
```

## Naming conventions

| Concept | Code |
|---------|------|
| Shared match id (both courts) | `matchId` — `KFQ-YYMMDD-NN` |
| Database row id | `id` — `KFQ-260617-01__red` |
| Court side | `CourtSide` — `"red"` \| `"blue"` |
| Team display / summary filter | `team` — e.g. `"HKU - Virtus"` (`getSessionTeamName`) |
| Institution code (metadata) | `university` — e.g. `"HKU"` (`getSessionInstitution`) |
| Owned recorder row | `controlledSession` |
| Court on screen | `activeSession` |
| Zone 3 grid | `tttGrid` (9 cells, indices 0–8) |

## Key files

1. `src/features/match/types.ts` — `MatchSession`, `TimeEvent`
2. `src/features/match-session/useMatchSession.ts` — sync and mutations
3. `src/pages/DashboardPage.tsx` — zone UI wiring
4. `src/features/game-rules/gameConstants.ts` — scoring and arena layout
5. `src/features/game-rules/zone2Forest.ts` — forest collect/return gating
6. `docs/RULEBOOK.md` — official rule alignment

## Summary widgets

| Component | Purpose |
|-----------|---------|
| `ArenaHistoryGrid` | Zone 3 grid in match history |
| `SpearheadRackStrip` | Zone 1 spearhead rack in history |
| `ForestMapGrid` | Read-only Zone 2 block map (`features/forest/components`) |
| `SummaryLeaderboards` | Daily fastest/slowest timings |
| `MatchAnalyticsTable` | Per-session KPI table |
