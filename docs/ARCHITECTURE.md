# TrackMaster Architecture Notes

This document explains how the main modules are organized and how data flows through the app.

## 1) Runtime model

- Single-page app (SPA) with route-level code splitting.
- Main routes:
  - `/` dashboard
  - `/summary` session analytics
  - `/forest-layouts` Zone 2 catalog
  - `/team-layouts` team planner

## 2) Data model

Primary session type: `MatchSession` (`src/features/match/types.ts`).

Important fields:

- `events`: time log entries
- `tttGrid`: Zone 3 arena occupancy
- `forestBlocks`: Zone 2 setup and collection state
- `staffStates`, `spearheadStates`: Zone 1 rack states
- `matchTimer`: prep/match timer state and sync metadata
- Rulebook milestones are logged as events (including Z3 KFS arena-entry +10) and reused by summary timing analytics

## 3) State + sync orchestration

Main hook: `src/features/match-session/useMatchSession.ts`

Responsibilities:

- create/join/load/delete sessions
- apply updates for zones/timer/notes/events
- persist sessions to Supabase
- subscribe to realtime updates and merge shared fields with sibling court

**View vs control (paired matches):**

- `activeSession` — court currently on screen (can switch to view opponent read-only)
- `controlledSession` — row this recorder owns; all writes go here
- `canControl` — true only when view and owned row are the same

Session ids in browser storage: `src/lib/activeSessionStorage.ts`

Factory + shared-field helpers:

- `src/features/match/storage.ts`

Mapper between DB rows and app model:

- `src/features/match-session/supabaseMapper.ts`

## 4) Feature boundaries

- `features/match`: IDs, event tokens, session factory helpers
- `features/match-timer`: timer state machine + synced timer hook
- `features/match-analytics`: session metrics, timing rows, KFM detection
- `features/team-roster`: team robot names provider and inline name editor
- `features/team-layouts`: Zone 2 team layout CRUD + mapping
- `features/game-rules`: constants/catalog/roster logic

## 5) UI layers

- `pages/*`: route-level screens and orchestration
- `components/layout/*`: shared shell/panel/header
- `features/*/components/*`: feature-specific render blocks

## 6) Database tables used

- `match_sessions`
- `team_forest_layouts`
- `team_robot_names`
- `team_layout_notes`

Schema script: `supabase/setup-complete.sql`

## 7) Current conventions

- Use feature-first module grouping
- Prefer domain helpers in `features/*` over page-local logic where reusable
- Keep event descriptions human-readable and stable for analytics/history
- Keep scoring and timing labels aligned with ABU Robocon 2026 terms for recorder consistency
- Keep risky refactors incremental and typecheck/build after each batch
