-- Kung Fu Master — Supabase schema (idempotent)
-- Re-run in the SQL editor after schema pulls. Does not drop row data.
--
-- This script owns ALL column renames / data transfers for older schemas.
-- The app mappers only convert camelCase ↔ snake_case for the final names below.
--
-- match_sessions
--   id, match_id, match_label, recorders, court, mode, team, robot1, robot2,
--   university, opponent_team, opponent_score, events, notes, total_points,
--   arena_grid, forest_blocks, staff_states, spearhead_states, match_finished,
--   match_timer, created_at, updated_at
--
-- team_forest_layouts
--   id, team_value, label, court, forest_blocks, catalog_layout_id,
--   sort_order, created_at, updated_at
--
-- team_robot_names
--   team_value, robot1, robot2, updated_at
--
-- team_layout_notes
--   team_value, note, updated_at
--
-- Shared (both courts): arena_grid, match_finished, match_timer, mode
-- Per court: recorders, team, robots, events, notes, points,
--            forest_blocks, staff_states, spearhead_states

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
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = p_table and column_name = p_from
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = p_table and column_name = p_to
  ) then
    execute format('alter table public.%I rename column %I to %I', p_table, p_from, p_to);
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
  court text not null,
  mode text not null default 'international',
  team text,
  robot1 text,
  robot2 text,
  university text,
  opponent_team text,
  opponent_score integer not null default 0,
  events jsonb not null default '[]'::jsonb,
  notes text not null default '',
  total_points integer not null default 0,
  arena_grid jsonb not null default '[]'::jsonb,
  forest_blocks jsonb not null default '[]'::jsonb,
  staff_states jsonb not null default '[]'::jsonb,
  spearhead_states jsonb not null default '[]'::jsonb,
  match_finished boolean not null default false,
  match_timer jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, court)
);

-- Full transfer: rename old column names → final schema (no-op when already current).
select public.kfm_rename_column_if_exists('match_sessions', 'team_name', 'team');
select public.kfm_rename_column_if_exists('match_sessions', 'is_finished', 'match_finished');
select public.kfm_rename_column_if_exists('match_sessions', 'recorder_name', 'recorder');
select public.kfm_rename_column_if_exists('match_sessions', 'court_side', 'court');
select public.kfm_rename_column_if_exists('match_sessions', 'session_mode', 'mode');
select public.kfm_rename_column_if_exists('match_sessions', 'match_events', 'events');
select public.kfm_rename_column_if_exists('match_sessions', 'total_score', 'total_points');
select public.kfm_rename_column_if_exists('match_sessions', 'ttt_grid', 'arena_grid');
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
alter table public.match_sessions add column if not exists arena_grid jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists forest_blocks jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists staff_states jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists spearhead_states jsonb not null default '[]'::jsonb;
alter table public.match_sessions add column if not exists match_finished boolean not null default false;
alter table public.match_sessions add column if not exists match_timer jsonb not null default '{}'::jsonb;
alter table public.match_sessions add column if not exists mode text not null default 'international';
alter table public.match_sessions add column if not exists created_at timestamptz not null default now();
alter table public.match_sessions add column if not exists updated_at timestamptz not null default now();

-- If both ttt_grid and arena_grid exist, copy then drop the old column.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'match_sessions' and column_name = 'ttt_grid'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'match_sessions' and column_name = 'arena_grid'
  ) then
    update public.match_sessions
    set arena_grid = ttt_grid
    where (arena_grid is null or arena_grid = '[]'::jsonb)
      and ttt_grid is not null
      and ttt_grid <> '[]'::jsonb;

    alter table public.match_sessions drop column ttt_grid;
  end if;
end $$;

-- Fold legacy recorder text → recorders jsonb, then drop text column.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'match_sessions' and column_name = 'recorder'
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

-- Constraints + mode migration (legacy match/scout → international).
do $$
begin
  update public.match_sessions
  set mode = 'international'
  where mode is null
     or mode not in ('local', 'practice', 'international');

  alter table public.match_sessions alter column mode set default 'international';

  alter table public.match_sessions drop constraint if exists match_sessions_court_check;
  alter table public.match_sessions add constraint match_sessions_court_check
    check (court in ('red', 'blue'));

  alter table public.match_sessions drop constraint if exists match_sessions_mode_check;
  alter table public.match_sessions add constraint match_sessions_mode_check
    check (mode in ('local', 'practice', 'international'));
end $$;

create index if not exists match_sessions_match_id_idx on public.match_sessions (match_id);
create index if not exists match_sessions_created_at_idx on public.match_sessions (created_at desc);
create index if not exists match_sessions_team_idx on public.match_sessions (team);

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
drop policy if exists match_sessions_select on public.match_sessions;
drop policy if exists match_sessions_insert on public.match_sessions;
drop policy if exists match_sessions_update on public.match_sessions;
drop policy if exists match_sessions_delete on public.match_sessions;

create policy match_sessions_select
  on public.match_sessions for select to anon, authenticated using (true);
create policy match_sessions_insert
  on public.match_sessions for insert to anon, authenticated with check (true);
create policy match_sessions_update
  on public.match_sessions for update to anon, authenticated using (true) with check (true);
create policy match_sessions_delete
  on public.match_sessions for delete to anon, authenticated using (true);

-- ── team_forest_layouts ──────────────────────────────────────────────────────

create table if not exists public.team_forest_layouts (
  id uuid primary key default gen_random_uuid(),
  team_value text not null,
  label text not null default 'Layout',
  court text not null,
  forest_blocks jsonb not null default '[]'::jsonb,
  catalog_layout_id text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.team_forest_layouts add column if not exists team_value text;
alter table public.team_forest_layouts add column if not exists label text not null default 'Layout';
alter table public.team_forest_layouts add column if not exists court text not null default 'blue';
alter table public.team_forest_layouts add column if not exists forest_blocks jsonb not null default '[]'::jsonb;
alter table public.team_forest_layouts add column if not exists catalog_layout_id text;
alter table public.team_forest_layouts add column if not exists sort_order integer not null default 0;
alter table public.team_forest_layouts add column if not exists created_at timestamptz not null default now();
alter table public.team_forest_layouts add column if not exists updated_at timestamptz not null default now();

do $$
begin
  alter table public.team_forest_layouts drop constraint if exists team_forest_layouts_court_check;
  alter table public.team_forest_layouts add constraint team_forest_layouts_court_check
    check (court in ('red', 'blue'));
end $$;

create index if not exists team_forest_layouts_team_idx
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
drop policy if exists team_forest_layouts_select on public.team_forest_layouts;
drop policy if exists team_forest_layouts_insert on public.team_forest_layouts;
drop policy if exists team_forest_layouts_update on public.team_forest_layouts;
drop policy if exists team_forest_layouts_delete on public.team_forest_layouts;

create policy team_forest_layouts_select
  on public.team_forest_layouts for select to anon, authenticated using (true);
create policy team_forest_layouts_insert
  on public.team_forest_layouts for insert to anon, authenticated with check (true);
create policy team_forest_layouts_update
  on public.team_forest_layouts for update to anon, authenticated using (true) with check (true);
create policy team_forest_layouts_delete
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

drop trigger if exists team_robot_names_set_updated_at on public.team_robot_names;
create trigger team_robot_names_set_updated_at
  before update on public.team_robot_names
  for each row execute function public.kfm_set_updated_at();

alter table public.team_robot_names enable row level security;

drop policy if exists "Allow anon read team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon insert team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon update team_robot_names" on public.team_robot_names;
drop policy if exists "Allow anon delete team_robot_names" on public.team_robot_names;
drop policy if exists team_robot_names_select on public.team_robot_names;
drop policy if exists team_robot_names_insert on public.team_robot_names;
drop policy if exists team_robot_names_update on public.team_robot_names;
drop policy if exists team_robot_names_delete on public.team_robot_names;

create policy team_robot_names_select
  on public.team_robot_names for select to anon, authenticated using (true);
create policy team_robot_names_insert
  on public.team_robot_names for insert to anon, authenticated with check (true);
create policy team_robot_names_update
  on public.team_robot_names for update to anon, authenticated using (true) with check (true);
create policy team_robot_names_delete
  on public.team_robot_names for delete to anon, authenticated using (true);

-- ── team_layout_notes ────────────────────────────────────────────────────────

create table if not exists public.team_layout_notes (
  team_value text primary key,
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.team_layout_notes add column if not exists note text not null default '';
alter table public.team_layout_notes add column if not exists updated_at timestamptz not null default now();

drop trigger if exists team_layout_notes_set_updated_at on public.team_layout_notes;
create trigger team_layout_notes_set_updated_at
  before update on public.team_layout_notes
  for each row execute function public.kfm_set_updated_at();

alter table public.team_layout_notes enable row level security;

drop policy if exists "Allow anon read team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon insert team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon update team_layout_notes" on public.team_layout_notes;
drop policy if exists "Allow anon delete team_layout_notes" on public.team_layout_notes;
drop policy if exists team_layout_notes_select on public.team_layout_notes;
drop policy if exists team_layout_notes_insert on public.team_layout_notes;
drop policy if exists team_layout_notes_update on public.team_layout_notes;
drop policy if exists team_layout_notes_delete on public.team_layout_notes;

create policy team_layout_notes_select
  on public.team_layout_notes for select to anon, authenticated using (true);
create policy team_layout_notes_insert
  on public.team_layout_notes for insert to anon, authenticated with check (true);
create policy team_layout_notes_update
  on public.team_layout_notes for update to anon, authenticated using (true) with check (true);
create policy team_layout_notes_delete
  on public.team_layout_notes for delete to anon, authenticated using (true);
