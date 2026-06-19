-- TrackMaster — Supabase schema (match_sessions, team tables, RLS, Realtime)

-- ── Match sessions (live scoring + sync) ─────────────────────────────────────

create table if not exists public.match_sessions (
  id text primary key,
  match_id text not null,
  match_label text,
  recorder text,
  recorders jsonb not null default '[]'::jsonb,
  court text not null check (court in ('red', 'blue')),
  mode text not null default 'match',
  team_name text,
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
  is_finished boolean not null default false,
  match_timer jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, court)
);

alter table public.match_sessions
  add column if not exists match_timer jsonb not null default '{}'::jsonb;

alter table public.match_sessions add column if not exists recorders jsonb not null default '[]'::jsonb;
create index if not exists match_sessions_match_id_idx on public.match_sessions (match_id);
create index if not exists match_sessions_created_at_idx on public.match_sessions (created_at desc);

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

-- ── Team forest layouts (competition planning page) ──────────────────────────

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

create index if not exists idx_team_forest_layouts_team on public.team_forest_layouts (team_value);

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

-- ── Team robot names (R1/R2 labels for dashboard) ────────────────────────────

create table if not exists public.team_robot_names (
  team_value text primary key,
  robot1 text not null default 'R1',
  robot2 text not null default 'R2',
  updated_at timestamptz not null default now()
);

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

-- ── Team planner notes (per-team note pad) ────────────────────────────────────

create table if not exists public.team_layout_notes (
  team_value text primary key,
  note text not null default '',
  updated_at timestamptz not null default now()
);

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

-- Done.
