# UI guidelines

Consistent patterns across TrackMaster pages.

## Page shells

| Page | Shell | Header |
|------|-------|--------|
| Dashboard | `glass-surface` full viewport + `DashboardHeader` | Match id, court switch, join, recorder |
| Summary, Forest, Team | `PageShell` + `PageHeader` | Back link, title, toolbar actions |
| Login (gate) | Standalone hero + `glass-panel` form | Logo + `CloudSyncBadge` only |

Analytics/planner pages use `max-w-6xl` content width via `PageShell`.

## Shared components

- **`Panel`** — titled card with optional `bodyClassName` (dashboard scoreboard)
- **`glass-panel` / `glass-card`** — frosted sections on Summary and planners
- **`CourtSideToggle`** — red/blue selector (`variant="default"` \| `"pill"`)
- **`btn-glass` / `btn-glass-primary` / `btn-glass-danger-labeled`** — actions (defined in `index.css`)
- **`PageHeader` toolbar** — right-aligned `btn-glass` row for cross-page nav

## Typography scale

| Use | Class |
|-----|-------|
| Zone titles | `text-[10px] font-bold uppercase tracking-wider` |
| Micro labels | `text-[8px]` – `text-[9px] font-mono uppercase` |
| Body in forms | `text-xs` / `text-[10px]` |
| Scores | `text-2xl font-black tabular-nums` |

## Court colours

- Red: `text-red-600`, `bg-red-500/10`, `COURT_RED_RGB`
- Blue: `text-blue-600`, `bg-blue-500/10`, `COURT_BLUE_RGB`

Zone 1 robot chips: red court uses red/amber; blue court uses cyan/indigo.

## Zone labels (user-facing)

Always use rulebook names in UI copy:

- **Zone 1 — Martial Club**
- **Zone 2 — Meihua Forest** (short: Z2 in tables)
- **Zone 3 — Tic-Tac-Toe Arena** (short: Z3 in event log)

Event log format: `Zone N · description` via `matchEvents.ts` describers.

## Navigation between pages

| From | To | Control |
|------|-----|---------|
| Dashboard | Summary | Header “Summary” |
| Summary | Dashboard | “Live dashboard” (primary) |
| Summary | Team / Forest | Toolbar buttons |
| Forest / Team | Summary | `PageHeader` back |

Summary deep links: `/summary?section=history&match=KFQ-…`
