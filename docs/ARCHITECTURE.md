# TrackMaster architecture

How modules connect and how match data flows through the app.

## 1) Runtime model

- React SPA with route-level code splitting (`React.lazy` in `App.tsx`).
- **Routes:** `/` dashboard · `/summary` analytics · `/forest-layouts` · `/team-layouts`
- **Recorder gate:** `LoginPage` renders inside `DashboardPage` when the device has no verified recorder name (not a separate route).

## 2) Data model

Primary type: `MatchSession` (`src/features/match/types.ts`).

| Field | Role |
|-------|------|
| `matchId` | Shared id for both courts (`KFQ-YYMMDD-NN`) |
| `id` | Row key (`matchId__red` or `__blue`) |
| `team` | Full team label (`HKU - Virtus`) — used for summary team filter |
| `university` | Institution code (`HKU`) — metadata only |
| `events` | Timestamped log entries |
| `tttGrid` | Zone 3 occupancy (9 cells, synced) |
| `forestBlocks` | Zone 2 setup + collection |
| `staffStates`, `spearheadStates` | Zone 1 racks (**per court**) |
| `matchTimer` | Prep, GO countdown, 3-min clock, host metadata |

Rulebook mapping: [`docs/RULEBOOK.md`](RULEBOOK.md).

## 3) State and sync

Central hook: `src/features/match-session/useMatchSession.ts`

- Create / join / load / delete sessions
- `applyWritablePatch` — atomic zone updates + optional log lines
- Supabase upsert + Realtime merge
- Browser restore via `activeSessionStorage.ts`

### Shared vs per-court (`storage.ts`)

| Shared (mirrored to sibling) | Per court |
|------------------------------|-----------|
| `tttGrid`, `matchFinished`, `matchTimer` | staff, spearheads, forest, events, points, notes |

### View vs control

| Symbol | Meaning |
|--------|---------|
| `activeSession` | Court currently displayed |
| `controlledSession` | Row this recorder owns (writes go here) |
| `canControl` | `activeSession.id === controlledSession.id` |
| Zone 1–3 input | Requires owned court view (`activeSession.court === controlledSession.court`) plus phase/timer rules |

### History and persistence gates

| Helper | Rule |
|--------|------|
| `isTouchedSession` | History/analytics after 3-min clock started or match finished |
| `appearsInMatchHistory` | Alias of `isTouchedSession` |
| `shouldPersistSessionToCloud` | Join anchor row always saved; empty TBD sibling drafts stay local |
| `isEngagedCourtSession` | Scoreboard shows court when team picked, clock started, or owned row |

DB mapper: `src/features/match-session/supabaseMapper.ts`

## 4) Feature modules

| Module | Responsibility |
|--------|----------------|
| `match` | IDs, event tokens, session factories |
| `match-timer` | Clock state machine, paired host rules |
| `match-analytics` | Metrics, timings, KFM detection |
| `game-rules` | Scoring constants, roster, forest catalog, `zone1Gear` |
| `forest` | Map frames, block labels, R2 zone banners |
| `dashboard` | Scoreboard, timer panel |
| `summary` | Tables, leaderboards, history grids |
| `team-roster` | Cloud robot name overrides |
| `team-layouts` | Per-team forest layout CRUD |

## 5) UI layers

- `pages/*` — route orchestration
- `components/layout/*` — shell, header, `CourtSideToggle`
- `features/*/components/*` — domain widgets

UI conventions: [`docs/UI_GUIDELINES.md`](UI_GUIDELINES.md).

## 6) Database

Tables in `supabase/setup-complete.sql`:

- `match_sessions`
- `team_forest_layouts`
- `team_robot_names`
- `team_layout_notes`

## 7) Conventions

- Feature-first imports; pages stay thin
- Event type strings are stable for analytics — do not rename without migration
- Zone 3 render order: A→C, top row first (`getArenaCellRenderOrder`)
- Forest collect = 0 pts; arena ramp entry = +10 (rulebook §6.2)
- Violations log only during live match window (`isWithinMatchGameTime`)
- Paired timer sync when **both** courts have a team (`isPairedMatch`)
