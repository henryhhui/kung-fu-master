/**
 * Maps MatchSession (camelCase) ↔ public.match_sessions (snake_case).
 * Column names follow supabase/setup-complete.sql.
 */

import type { MatchSession, TimeEvent } from "@/features/match/types";
import { SPEARHEAD_RACK_SIZE, STAFF_RACK_SIZE } from "@/features/game-rules/gameConstants";
import { migrateSession } from "@/features/match/storage";
import { getSessionRecorderNames } from "@/features/match/recorders";
import { parseMatchIdFromRowId } from "@/features/match/ids";
import { createDefaultMatchTimerState } from "@/features/match-timer/matchTimerState";
import { normalizeLoggingMode } from "@/features/match/loggingMode";

function normalizeTimeEvents(raw: unknown): TimeEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry, index) => {
    const event = (entry ?? {}) as Record<string, unknown>;
    return {
      id: String(event.id ?? `evt_${index}`),
      loggedAt: typeof event.loggedAt === "number" ? event.loggedAt : undefined,
      matchTime: Number(event.matchTime ?? 0),
      type: String(event.type ?? "UNKNOWN"),
      description: String(event.description ?? "").trim(),
      points: Number(event.points ?? 0),
    };
  });
}

/** Postgres row shape for public.match_sessions. */
interface MatchSessionRow {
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
  arena_grid: MatchSession["arenaGrid"];
  forest_blocks: MatchSession["forestBlocks"];
  staff_states: boolean[];
  spearhead_states: boolean[];
  match_finished: boolean;
  match_timer: MatchSession["matchTimer"];
  created_at: string;
  updated_at: string;
}

export function mapDbRowToSession(row: Record<string, unknown>): MatchSession {
  const rawCreatedAt = row.created_at;
  const parsedCreatedAt =
    typeof rawCreatedAt === "number"
      ? rawCreatedAt
      : typeof rawCreatedAt === "string"
        ? Date.parse(rawCreatedAt)
        : Number.NaN;
  const createdAt = Number.isFinite(parsedCreatedAt) ? parsedCreatedAt : Date.now();

  const sessionId = String(row.id);

  return migrateSession({
    id: sessionId,
    matchId: String(row.match_id ?? parseMatchIdFromRowId(sessionId)),
    matchLabel: (row.match_label as string | undefined) || undefined,
    court: (row.court as MatchSession["court"]) || "red",
    mode: normalizeLoggingMode(row.mode),
    team: (row.team as string | undefined) || undefined,
    robot1: (row.robot1 as string | undefined) || undefined,
    robot2: (row.robot2 as string | undefined) || undefined,
    university: (row.university as string | undefined) || undefined,
    opponentTeam: (row.opponent_team as string | undefined) || undefined,
    opponentScore: Number(row.opponent_score ?? 0),
    events: normalizeTimeEvents(row.events),
    notes: String(row.notes ?? ""),
    totalPoints: Number(row.total_points ?? 0),
    arenaGrid: (row.arena_grid ?? Array(9).fill(null)) as MatchSession["arenaGrid"],
    forestBlocks: (row.forest_blocks ?? []) as MatchSession["forestBlocks"],
    staffStates: (row.staff_states ?? Array(STAFF_RACK_SIZE).fill(false)) as boolean[],
    spearheadStates: (row.spearhead_states ?? Array(SPEARHEAD_RACK_SIZE).fill(false)) as boolean[],
    matchFinished: Boolean(row.match_finished),
    matchTimer: (row.match_timer ?? createDefaultMatchTimerState("red")) as MatchSession["matchTimer"],
    recorders: getSessionRecorderNames({ recorders: row.recorders }),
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
    arena_grid: session.arenaGrid,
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
