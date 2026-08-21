/**
 * Maps between app MatchSession objects and public.match_sessions rows.
 * Column names are the snake_case of MatchSession fields (see supabase/setup-complete.sql).
 */

import type { MatchSession, TimeEvent } from "@/features/match/types";
import { migrateSession } from "@/features/match/storage";
import { getSessionRecorderNames } from "@/features/match/recorders";
import { parseMatchIdFromRowId } from "@/features/match/ids";
import { createDefaultMatchTimerState } from "@/features/match-timer/matchTimerState";
import { normalizeLoggingMode } from "@/features/match/loggingMode";

function normalizeTimeEvents(raw: unknown): TimeEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry, index) => {
    const event = (entry ?? {}) as Record<string, unknown>;
    const description = String(event.description ?? event.text ?? "").trim();
    return {
      id: String(event.id ?? `legacy_${index}`),
      loggedAt: typeof event.loggedAt === "number" ? event.loggedAt : undefined,
      matchTime: Number(event.matchTime ?? 0),
      type: String(event.type ?? "UNKNOWN"),
      description,
      points: Number(event.points ?? 0),
    };
  });
}

/** Postgres row for public.match_sessions. */
export interface MatchSessionRow {
  id: string;
  match_id: string;
  match_label: string | null;
  recorders: string[];
  court: MatchSession["court"];
  mode: MatchSession["mode"];
  team: string | null;
  robot1: string | null;
  robot2: string | null;
  university: string | null;
  opponent_team: string | null;
  opponent_score: number;
  events: MatchSession["events"];
  notes: string;
  total_points: number;
  ttt_grid: MatchSession["tttGrid"];
  forest_blocks: MatchSession["forestBlocks"];
  staff_states: boolean[];
  spearhead_states: boolean[];
  match_finished: boolean;
  match_timer: MatchSession["matchTimer"];
  created_at: string;
  updated_at: string;
}

export function mapDbRowToSession(row: Record<string, unknown>): MatchSession {
  const rawCreatedAt = row.created_at ?? row.createdAt;
  const createdAt =
    typeof rawCreatedAt === "number"
      ? rawCreatedAt
      : typeof rawCreatedAt === "string"
        ? Date.parse(rawCreatedAt)
        : Date.now();

  const sessionId = String(row.id);
  const matchId = String(row.match_id ?? row.matchId ?? parseMatchIdFromRowId(sessionId));
  const recorders = getSessionRecorderNames({
    recorders: row.recorders,
    recorder: row.recorder ?? row.recorder_name,
  });

  return migrateSession({
    id: sessionId,
    matchId,
    matchLabel: (row.match_label ?? row.matchLabel) as string | undefined,
    court: (row.court ?? row.court_side ?? "red") as MatchSession["court"],
    mode: normalizeLoggingMode(row.mode ?? row.session_mode),
    team: (row.team ?? row.team_name) as string | undefined,
    robot1: row.robot1 as string | undefined,
    robot2: row.robot2 as string | undefined,
    university: row.university as string | undefined,
    opponentTeam: (row.opponent_team ?? row.opponentTeam) as string | undefined,
    opponentScore: Number(row.opponent_score ?? row.opponentScore ?? 0),
    events: normalizeTimeEvents(row.events ?? row.match_events ?? []),
    notes: String(row.notes ?? ""),
    totalPoints: Number(row.total_points ?? row.total_score ?? 0),
    tttGrid: (row.ttt_grid ?? row.arena_grid ?? Array(9).fill(null)) as MatchSession["tttGrid"],
    forestBlocks: (row.forest_blocks ??
      row.meihua_columns ??
      []) as MatchSession["forestBlocks"],
    staffStates: (row.staff_states ?? Array(4).fill(false)) as boolean[],
    spearheadStates: (row.spearhead_states ?? Array(6).fill(false)) as boolean[],
    matchFinished: Boolean(row.match_finished ?? row.is_finished ?? false),
    matchTimer: (row.match_timer ?? row.matchTimer ?? createDefaultMatchTimerState("red")) as MatchSession["matchTimer"],
    recorders,
    createdAt,
  });
}

export function mapSessionToDbRow(session: MatchSession): MatchSessionRow {
  return {
    id: session.id,
    match_id: session.matchId,
    match_label: session.matchLabel ?? null,
    court: session.court,
    mode: session.mode,
    team: session.team ?? null,
    robot1: session.robot1 ?? null,
    robot2: session.robot2 ?? null,
    university: session.university ?? null,
    opponent_team: session.opponentTeam ?? null,
    opponent_score: session.opponentScore ?? 0,
    events: session.events,
    notes: session.notes,
    total_points: session.totalPoints,
    ttt_grid: session.tttGrid,
    forest_blocks: session.forestBlocks,
    staff_states: session.staffStates,
    spearhead_states: session.spearheadStates,
    match_finished: session.matchFinished,
    match_timer: session.matchTimer,
    recorders: getSessionRecorderNames(session),
    created_at: new Date(session.createdAt).toISOString(),
    updated_at: new Date().toISOString(),
  };
}
