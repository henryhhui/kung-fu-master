/**
 * Maps between app MatchSession objects and Supabase table rows.
 */

import type { MatchSession } from "@/features/match/types";
import { migrateSession } from "@/features/match/storage";
import { parseMatchIdFromRowId } from "@/features/match/ids";
import { createDefaultMatchTimerState } from "@/features/match-timer/matchTimerState";

function parseRecorderField(value?: unknown): string[] {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (!value || typeof value !== "string") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatRecorderField(recorders: string[]): string | undefined {
  const unique = Array.from(new Set(recorders.map((name) => name.trim()).filter(Boolean)));
  if (unique.length === 0) return undefined;
  return unique.length === 1 ? unique[0] : unique.join(", ");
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
  const recorderValue = row.recorder ?? row.recorder_name;

  return migrateSession({
    id: sessionId,
    matchId,
    matchLabel: (row.match_label ?? row.matchLabel) as string | undefined,
    recorder: typeof recorderValue === "string" ? recorderValue : undefined,
    court: (row.court ?? row.court_side ?? "red") as MatchSession["court"],
    mode: (row.mode ?? row.session_mode ?? "match") as MatchSession["mode"],
    team: (row.team_name ?? row.team) as string | undefined,
    robot1: row.robot1 as string | undefined,
    robot2: row.robot2 as string | undefined,
    university: row.university as string | undefined,
    opponentTeam: (row.opponent_team ?? row.opponentTeam) as string | undefined,
    opponentScore: Number(row.opponent_score ?? row.opponentScore ?? 0),
    events: (row.events ?? row.match_events ?? []) as MatchSession["events"],
    notes: String(row.notes ?? ""),
    totalPoints: Number(row.total_points ?? row.total_score ?? 0),
    tttGrid: (row.ttt_grid ?? row.arena_grid ?? Array(9).fill(null)) as MatchSession["tttGrid"],
    forestBlocks: (row.forest_blocks ??
      row.meihua_columns ??
      []) as MatchSession["forestBlocks"],
    staffStates: (row.staff_states ?? Array(4).fill(false)) as boolean[],
    spearheadStates: (row.spearhead_states ?? Array(6).fill(false)) as boolean[],
    matchFinished: Boolean(row.is_finished ?? row.match_finished ?? false),
    matchTimer: (row.match_timer ?? row.matchTimer ?? createDefaultMatchTimerState("red")) as MatchSession["matchTimer"],
    recorders: parseRecorderField(row.recorders ?? recorderValue),
    createdAt,
  });
}

export function mapSessionToDbRow(session: MatchSession): Record<string, unknown> {
  const recorder = formatRecorderField(session.recorders) ?? session.recorder ?? null;
  return {
    id: session.id,
    match_id: session.matchId,
    match_label: session.matchLabel ?? null,
    recorder,
    court: session.court,
    mode: session.mode,
    team_name: session.team ?? null,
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
    is_finished: session.matchFinished,
    match_timer: session.matchTimer,
    recorders: session.recorders,
    created_at: new Date(session.createdAt).toISOString(),
    updated_at: new Date().toISOString(),
  };
}
