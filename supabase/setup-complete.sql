-- Kung Fu Master — Supabase schema (idempotent)
-- Run in the SQL editor (SQL → New query). Safe to re-run; does not drop rows.
--
-- Tables:
--   match_sessions       — one row per court (paired by match_id)
--   team_forest_layouts  — saved Zone 2 layouts per team
--   team_layout_notes    — planner notes per team
--   team_robot_names     — R1/R2 labels per team
--
-- Shared across courts: arena_grid, match_finished, match_timer, mode
-- Per court: recorders, team, robots, events, notes, points, forest/gear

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
  mode text not null default 'international'
    check (mode in ('local', 'practice', 'international')),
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
  court text not null default 'blue' check (court in ('red', 'blue')),
  forest_blocks jsonb not null default '[]'::jsonb,
  catalog_layout_id text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_forest_layouts_team_idx
  on public.team_forest_layouts (team_value, sort_order);

drop trigger if exists team_forest_layouts_set_updated_at on public.team_forest_layouts;
create trigger team_forest_layouts_set_updated_at
  before update on public.team_forest_layouts
  for each row execute function public.kfm_set_updated_at();

alter table public.team_forest_layouts enable row level security;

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

drop trigger if exists team_robot_names_set_updated_at on public.team_robot_names;
create trigger team_robot_names_set_updated_at
  before update on public.team_robot_names
  for each row execute function public.kfm_set_updated_at();

alter table public.team_robot_names enable row level security;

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

drop trigger if exists team_layout_notes_set_updated_at on public.team_layout_notes;
create trigger team_layout_notes_set_updated_at
  before update on public.team_layout_notes
  for each row execute function public.kfm_set_updated_at();

alter table public.team_layout_notes enable row level security;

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
