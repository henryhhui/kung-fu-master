# UI guidelines

Consistent patterns across Kung Fu Master pages.

## Page shells

| Page | Shell | Header |
|------|-------|--------|
| Dashboard | `glass-surface` full viewport + `DashboardHeader` | Match id, court switch, join, recorder |
| Summary | `PageShell` + `PageHeader` | Back → Dashboard; nav toolbar; filters in main |
| Forest catalog | `PageShell` + `PageHeader` | Back → Summary |
| Team planner | `PageShell` + `PageHeader` | Back → Summary |
| Login (gate) | Left brand + right form (`100dvh`, scroll only if needed) | Logo + sync; **Kung Fu Master** / `@HKU Robocon 2026`; match mode on new |



### Logging mode

- Set on **Login** when starting a new match
- Change mid-match on the **Scoreboard** panel (not the header)
- Filter on **Summary** (section / mode / team bar under the page header)
- Values: `local` \| `practice` \| `international` (default for new matches: international)

### Analytics page layout

All non-dashboard routes use the same structure:

```tsx
<PageShell>
  <PageHeader title="…" icon={…} backHref="…" backLabel="…" toolbar={…} />
  <main className={ANALYTICS_PAGE_MAIN_CLASS}>{/* content */}</main>
</PageShell>
```

`ANALYTICS_PAGE_MAIN_CLASS` is defined in `src/components/layout/pageLayout.ts` (`max-w-6xl`, responsive padding).

### Page titles (user-facing)

| Route | `PageHeader` title |
|-------|-------------------|
| `/summary` | Match Summary |
| `/forest-layouts` | Zone 2 — Meihua Forest Catalog |
| `/team-layouts` | Forest planner |

## Shared components

- **`Panel`** — titled card with optional `bodyClassName` (dashboard scoreboard, catalog sidebars)
- **`glass-panel` / `glass-card`** — frosted sections on Summary and planners
- **`CourtSideToggle`** — red/blue selector (`variant="default"` \| `"pill"`)
- **`btn-glass` / `btn-glass-primary` / `btn-glass-danger-labeled`** — actions (defined in `index.css`)
- **`PageHeader` toolbar** — right-aligned `btn-glass` row for cross-page nav
- **`courtBadgeClass(court)`** — shared red/blue badge styling (`gameConstants.ts`)

## Typography scale

Use shared classes from `index.css` (DM Sans / IBM Plex Mono):

| Use | Class |
|-----|-------|
| Micro labels | `type-micro` / `type-mono-micro` |
| Captions | `type-caption` / `type-mono-caption` |
| Body / buttons / inputs | `type-body` |
| UI titles / loading | `type-ui` |
| Zone headings | `type-heading` |
| Scores / timers | `type-score` / `type-timer` / `type-display` |
| Login hero | `type-hero` / `type-hero-sub` |

Loading screens use `LoadingState` (`type-ui` message + optional `type-caption` hint).
Empty states use `empty-state-title` (`type-ui`) + `empty-state-copy` (`type-body`).

## Court colours

- Red: `text-red-600`, `bg-red-500/10`, `COURT_RED_RGB`, `courtBadgeClass("red")`
- Blue: `text-blue-600`, `bg-blue-500/10`, `COURT_BLUE_RGB`, `courtBadgeClass("blue")`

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

Summary deep links: `/summary?section=history&match=KFM-…`

## Dashboard zone panels

Zones 1–3 share panel chrome via `zonePanelClass`, `zoneHeaderBarClass`, and `zoneBodyClass` in `DashboardPage.tsx`. R2 entrance/exit labels are plain text banners inside Zone 2 (no nested dashed borders).

## Error and lock messaging

Join errors (e.g. opposite court locked after match start) render as a full-width banner below `DashboardHeader`, not inline in the header. Court view toggle remains available for spectating.
