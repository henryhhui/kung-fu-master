-- Kung Fu Master — canonical Supabase schema
-- Safe to re-run. Creates missing objects, renames legacy columns, does not drop data.
--
-- Column names are the snake_case of TypeScript fields. Re-run this in the
-- Supabase SQL editor after pulling schema changes, then reload the app.
--
-- TypeScript source of truth:
--   MatchSession        src/features/match/types.ts
--   TimeEvent           src/features/match/types.ts
--   ForestBlock         src/features/match/types.ts
--   MatchTimerState     src/features/match-timer/matchTimerState.ts
--   TeamForestLayout    src/features/team-layouts/types.ts
--   TeamRobotNames      src/features/team-roster/teamRobotNames.ts
--
-- match_sessions  (MatchSession)
--   id                 id
--   match_id           matchId
--   match_label        matchLabel
--   recorders          recorders            (was also `recorder` text)
--   court              court
--   mode               mode
--   team               team                 (was team_name)
--   robot1             robot1
--   robot2             robot2
--   university         university
--   opponent_team      opponentTeam
--   opponent_score     opponentScore
--   events             events
--   notes              notes
--   total_points       totalPoints
--   ttt_grid           tttGrid              shared with sibling court
--   forest_blocks      forestBlocks         per court
--   staff_states       staffStates          per court
--   spearhead_states   spearheadStates      per court
--   match_finished     matchFinished        shared (was is_finished)
--   match_timer        matchTimer           shared
--   created_at         createdAt
--   updated_at         (DB only)
--
-- Shared vs per-court (see docs/ARCHITECTURE.md):
--   shared     ttt_grid, match_finished, match_timer
--   per court  staff, spearheads, forest, events, points, notes, team, robots

-- ── Helpers ──────────────────────────────────────────────────────────────────

create or replace function public.kfm_rename_column_if_exists(
  p_table text,
  p_from text,
  p_to text
) returns void
language plpgsql
as $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = p_table
      and column_name = p_from
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = p_table
      and column_name = p_to
  ) then
    execute format(
      'alter table public.%I rename column %I to %I',
      p_table,
      p_from,
      p_to
    );
  end if;
end;
$$;

create or replace function public.kfm_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── match_sessions ───────────────────────────────────────────────────────────

create table if not exists public.match_sessions (
  id text primary key,
  match_id text not null,
  match_label text,
  recorders jsonb not null default '[]'::jsonb,
  court text not null check (court in ('red', 'blue')),
  mode text not null default 'match' check (mode in ('match', 'practice', 'scout')),
  team text,
  robot1 text,
  robot2 text,
  university text,
  opponent_team text,
  opponent_score integer not null default 0,
  events jsonb not null default '[]'::jsonb,
  notes text not null default '',
  total_points integer not null default 0,
  ttt_grid jsonb not null default '[]'::jsonb,
  forest_blocks jsonb not null default '[]'::jsonb,
  staff_states jsonb not null default '[]'::jsonb,
  spearhead_states jsonb not null default '[]'::jsonb,
  match_finished boolean not null default false,
  match_timer jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, court)
);

-- Legacy → current variable names (no-op on a fresh database).
select public.kfm_rename_column_if_exists('match_sessions', 'team_name', 'team');
select public.kfm_rename_column_if_exists('match_sessions', 'is_finished', 'match_finished');
select public.kfm_rename_column_if_exists('match_sessions', 'recorder_name', 'recorder');
select public.kfm_rename_column_if_exists('match_sessions', 'court_side', 'court');
select public.kfm_rename_column_if_exists('match_sessions', 'session_mode', 'mode');
select public.kfm_rename_column_if_exists('match_sessions', 'match_events', 'events');
select public.kfm_rename_column_if_exists('match_sessions', 'total_score', 'total_points');
select public.kfm_rename_column_if_exists('match_sessions', 'arena_grid', 'ttt_grid');
select public.kfm_rename_column_if_exists('match_sessions', 'meihua_columns', 'forest_blocks');

alter table public.match_sessions add column if not exists match_label text;
alter table public.match_sessions add column if not exists recorders jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists team text;
alter table public.match_sessions add column if not exists robot1 text;
alter table public.match_sessions add column if not exists robot2 text;
alter table public.match_sessions add column if not exists university text;
alter table public.match_sessions add column if not exists opponent_team text;
alter table public.match_sessions add column if not exists opponent_score integer not null default 0;
alter table public.match_sessions add column if not exists events jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists notes text not null default '';
alter table public.match_sessions add column if not exists total_points integer not null default 0;
alter table public.match_sessions add column if not exists ttt_grid jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists forest_blocks jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists staff_states jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists spearhead_states jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists match_finished boolean not null default false;
alter table public.match_sessions add column if not exists match_timer jsonb not null default '{}'::jsonb;
alter table public.match_sessions add column if not exists created_at timestamptz not null default now();
alter table public.match_sessions add column if not exists updated_at timestamptz not null default now();

-- Fold legacy `recorder` text into `recorders` jsonb, then drop the text column.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'match_sessions'
      and column_name = 'recorder'
  ) then
    update public.match_sessions
    set recorders = coalesce((
      select jsonb_agg(to_jsonb(trim(part)))
      from unnest(string_to_array(recorder, ',')) as part
      where trim(part) <> ''
    ), '[]'::jsonb)
    where (recorders is null or recorders = '[]'::jsonb)
      and recorder is not null
      and btrim(recorder) <> '';

    alter table public.match_sessions drop column recorder;
  end if;
end $$;

do $$
begin
  alter table public.match_sessions drop constraint if exists match_sessions_court_check;
  alter table public.match_sessions add constraint match_sessions_court_check
    check (court in ('red', 'blue'));
  alter table public.match_sessions drop constraint if exists match_sessions_mode_check;
  alter table public.match_sessions add constraint match_sessions_mode_check
    check (mode in ('match', 'practice', 'scout'));
end $$;

comment on table public.match_sessions is
  'One row per court in a match. TypeScript: MatchSession.';

comment on column public.match_sessions.id is
  'MatchSession.id — row key, `{matchId}__red` or `{matchId}__blue`.';
comment on column public.match_sessions.match_id is
  'MatchSession.matchId — shared id for both courts, `KFQ-YYMMDD-NN`.';
comment on column public.match_sessions.match_label is
  'MatchSession.matchLabel — optional display label.';
comment on column public.match_sessions.recorders is
  'MatchSession.recorders — string[] of names logging this court. Single source of truth (legacy `recorder` text was folded in).';
comment on column public.match_sessions.court is
  'MatchSession.court — CourtSide `"red"` | `"blue"`.';
comment on column public.match_sessions.mode is
  'MatchSession.mode — SessionMode; live rows are always `"match"`.';
comment on column public.match_sessions.team is
  'MatchSession.team — full roster value, e.g. `"Hong Kong - HKU"`.';
comment on column public.match_sessions.robot1 is
  'MatchSession.robot1 — R1 display name.';
comment on column public.match_sessions.robot2 is
  'MatchSession.robot2 — R2 display name.';
comment on column public.match_sessions.university is
  'MatchSession.university — institution code, e.g. `"HKU"`.';
comment on column public.match_sessions.opponent_team is
  'MatchSession.opponentTeam — opposing team label when known.';
comment on column public.match_sessions.opponent_score is
  'MatchSession.opponentScore — sibling court points mirrored onto this row.';
comment on column public.match_sessions.events is
  'MatchSession.events — TimeEvent[]: { id, loggedAt?, matchTime, type, description, points }.';
comment on column public.match_sessions.notes is
  'MatchSession.notes — recorder scratch pad for this court.';
comment on column public.match_sessions.total_points is
  'MatchSession.totalPoints — sum of event.points for this court.';
comment on column public.match_sessions.ttt_grid is
  'MatchSession.tttGrid — shared Zone 3 grid, 9 cells of `"red"` | `"blue"` | null (A3..C1).';
comment on column public.match_sessions.forest_blocks is
  'MatchSession.forestBlocks — per-court Zone 2, 12× ForestBlock { kfsType, collected, height }.';
comment on column public.match_sessions.staff_states is
  'MatchSession.staffStates — per-court Zone 1 staff rack, 4× boolean (S1–S4 picked).';
comment on column public.match_sessions.spearhead_states is
  'MatchSession.spearheadStates — per-court Zone 1 spearhead rack, 6× boolean (SP1–SP6 picked).';
comment on column public.match_sessions.match_finished is
  'MatchSession.matchFinished — shared; true after KFM win or manual end.';
comment on column public.match_sessions.match_timer is
  'MatchSession.matchTimer — shared MatchTimerState JSON (prep, GO countdown, 3-min clock, hostCourt, teamSelectedAt).';
comment on column public.match_sessions.created_at is
  'MatchSession.createdAt — row created (timestamptz; app stores epoch ms).';
comment on column public.match_sessions.updated_at is
  'Last cloud write. Maintained by kfm_set_updated_at().';

create index if not exists match_sessions_match_id_idx
  on public.match_sessions (match_id);
create index if not exists match_sessions_created_at_idx
  on public.match_sessions (created_at desc);
create index if not exists match_sessions_team_idx
  on public.match_sessions (team);

drop trigger if exists match_sessions_set_updated_at on public.match_sessions;
create trigger match_sessions_set_updated_at
  before update on public.match_sessions
  for each row execute function public.kfm_set_updated_at();

alter table public.match_sessions replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.match_sessions;
exception
  when duplicate_object then null;
end $$;

alter table public.match_sessions enable row level security;

drop policy if exists "Allow anonymous read" on public.match_sessions;
drop policy if exists "Allow anonymous insert" on public.match_sessions;
drop policy if exists "Allow anonymous update" on public.match_sessions;
drop policy if exists "Allow anonymous delete" on public.match_sessions;

create policy "Allow anonymous read"
  on public.match_sessions for select to anon, authenticated using (true);

create policy "Allow anonymous insert"
  on public.match_sessions for insert to anon, authenticated with check (true);

create policy "Allow anonymous update"
  on public.match_sessions for update to anon, authenticated using (true) with check (true);

create policy "Allow anonymous delete"
  on public.match_sessions for delete to anon, authenticated using (true);

-- ── team_forest_layouts ──────────────────────────────────────────────────────

create table if not exists public.team_forest_layouts (
  id uuid primary key default gen_random_uuid(),
  team_value text not null,
  label text not null default 'Layout',
  court text not null check (court in ('red', 'blue')),
  forest_blocks jsonb not null default '[]'::jsonb,
  catalog_layout_id text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.team_forest_layouts add column if not exists team_value text;
alter table public.team_forest_layouts add column if not exists label text not null default 'Layout';
alter table public.team_forest_layouts add column if not exists court text not null default 'red';
alter table public.team_forest_layouts add column if not exists forest_blocks jsonb not null default '[]'::jsonb;
alter table public.team_forest_layouts add column if not exists catalog_layout_id text;
alter table public.team_forest_layouts add column if not exists sort_order integer not null default 0;
alter table public.team_forest_layouts add column if not exists created_at timestamptz not null default now();
alter table public.team_forest_layouts add column if not exists updated_at timestamptz not null default now();

comment on table public.team_forest_layouts is
  'Saved Zone 2 plans per team. TypeScript: TeamForestLayout.';

comment on column public.team_forest_layouts.id is
  'TeamForestLayout.id — uuid.';
comment on column public.team_forest_layouts.team_value is
  'TeamForestLayout.teamValue — roster value, same string as MatchSession.team.';
comment on column public.team_forest_layouts.label is
  'TeamForestLayout.label — planner card title.';
comment on column public.team_forest_layouts.court is
  'TeamForestLayout.court — preview side `"red"` | `"blue"`.';
comment on column public.team_forest_layouts.forest_blocks is
  'TeamForestLayout.forestBlocks — 12× ForestBlock { kfsType, collected, height }.';
comment on column public.team_forest_layouts.catalog_layout_id is
  'TeamForestLayout.catalogLayoutId — id from the 57,960-layout catalog, or null.';
comment on column public.team_forest_layouts.sort_order is
  'TeamForestLayout.sortOrder — display order within a team.';
comment on column public.team_forest_layouts.created_at is
  'TeamForestLayout.createdAt.';
comment on column public.team_forest_layouts.updated_at is
  'TeamForestLayout.updatedAt. Maintained by kfm_set_updated_at().';

create index if not exists idx_team_forest_layouts_team
  on public.team_forest_layouts (team_value, sort_order);

drop trigger if exists team_forest_layouts_set_updated_at on public.team_forest_layouts;
create trigger team_forest_layouts_set_updated_at
  before update on public.team_forest_layouts
  for each row execute function public.kfm_set_updated_at();

alter table public.team_forest_layouts enable row level security;

drop policy if exists "Allow anon read team_forest_layouts" on public.team_forest_layouts;
drop policy if exists "Allow anon insert team_forest_layouts" on public.team_forest_layouts;
drop policy if exists "Allow anon update team_forest_layouts" on public.team_forest_layouts;
drop policy if exists "Allow anon delete team_forest_layouts" on public.team_forest_layouts;

create policy "Allow anon read team_forest_layouts"
  on public.team_forest_layouts for select to anon, authenticated using (true);

create policy "Allow anon insert team_forest_layouts"
  on public.team_forest_layouts for insert to anon, authenticated with check (true);

create policy "Allow anon update team_forest_layouts"
  on public.team_forest_layouts for update to anon, authenticated using (true) with check (true);

create policy "Allow anon delete team_forest_layouts"
  on public.team_forest_layouts for delete to anon, authenticated using (true);

-- ── team_robot_names ─────────────────────────────────────────────────────────

create table if not exists public.team_robot_names (
  team_value text primary key,
  robot1 text not null default 'R1',
  robot2 text not null default 'R2',
  updated_at timestamptz not null default now()
);

alter table public.team_robot_names add column if not exists robot1 text not null default 'R1';
alter table public.team_robot_names add column if not exists robot2 text not null default 'R2';
alter table public.team_robot_names add column if not exists updated_at timestamptz not null default now();

comment on table public.team_robot_names is
  'Per-team R1/R2 name overrides. TypeScript: TeamRobotNames.';

comment on column public.team_robot_names.team_value is
  'TeamRobotNames.teamValue — roster value, same string as MatchSession.team.';
comment on column public.team_robot_names.robot1 is
  'TeamRobotNames.robot1.';
comment on column public.team_robot_names.robot2 is
  'TeamRobotNames.robot2.';
comment on column public.team_robot_names.updated_at is
  'TeamRobotNames.updatedAt. Maintained by kfm_set_updated_at().';

drop trigger if exists team_robot_names_set_updated_at on public.team_robot_names;
create trigger team_robot_names_set_updated_at
  before update on public.team_robot_names
  for each row execute function public.kfm_set_updated_at();

alter table public.team_robot_names enable row level security;

drop policy if exists "Allow anon read team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon insert team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon update team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon delete team_robot_names" on public.team_robot_names;

create policy "Allow anon read team_robot_names"
  on public.team_robot_names for select to anon, authenticated using (true);

create policy "Allow anon insert team_robot_names"
  on public.team_robot_names for insert to anon, authenticated with check (true);

create policy "Allow anon update team_robot_names"
  on public.team_robot_names for update to anon, authenticated using (true) with check (true);

create policy "Allow anon delete team_robot_names"
  on public.team_robot_names for delete to anon, authenticated using (true);

-- ── team_layout_notes ────────────────────────────────────────────────────────

create table if not exists public.team_layout_notes (
  team_value text primary key,
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.team_layout_notes add column if not exists note text not null default '';
alter table public.team_layout_notes add column if not exists updated_at timestamptz not null default now();

comment on table public.team_layout_notes is
  'Per-team planner notepad. Keyed by TeamForestLayout.teamValue.';

comment on column public.team_layout_notes.team_value is
  'Roster value, same string as MatchSession.team.';
comment on column public.team_layout_notes.note is
  'Free-text planner note.';
comment on column public.team_layout_notes.updated_at is
  'Last cloud write. Maintained by kfm_set_updated_at().';

drop trigger if exists team_layout_notes_set_updated_at on public.team_layout_notes;
create trigger team_layout_notes_set_updated_at
  before update on public.team_layout_notes
  for each row execute function public.kfm_set_updated_at();

alter table public.team_layout_notes enable row level security;

drop policy if exists "Allow anon read team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon insert team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon update team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon delete team_layout_notes" on public.team_layout_notes;

create policy "Allow anon read team_layout_notes"
  on public.team_layout_notes for select to anon, authenticated using (true);

create policy "Allow anon insert team_layout_notes"
  on public.team_layout_notes for insert to anon, authenticated with check (true);

create policy "Allow anon update team_layout_notes"
  on public.team_layout_notes for update to anon, authenticated using (true) with check (true);

create policy "Allow anon delete team_layout_notes"
  on public.team_layout_notes for delete to anon, authenticated using (true);

-- Done. Paste into the Supabase SQL editor and run once (or again after schema pulls).
