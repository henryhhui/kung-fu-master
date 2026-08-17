/**
 * Match session factories and shared-field helpers (cloud persistence via Supabase).
 */

import { SPEARHEAD_RACK_SIZE, DEFAULT_COURT } from "@/features/game-rules/gameConstants";
import { getForestBlockHeight } from "@/features/game-rules/meihuaForest";
import { findTeam, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { buildRecorderRowId, generateMatchId } from "@/features/match/ids";
import { getSessionRecorderNames, normalizeRecorderNames } from "@/features/match/recorders";
import type { ArenaTeam, CourtSide, ForestBlock, LoggingMode, MatchSession, TimeEvent } from "@/features/match/types";
import { createDefaultMatchTimerState, isMatchClockStarted, migrateMatchTimerState } from "@/features/match-timer/matchTimerState";
import { DEFAULT_LOGGING_MODE, normalizeLoggingMode } from "@/features/match/loggingMode";
import { UI } from "@/lib/uiCopy";

function createDefaultForestBlocks(): ForestBlock[] {
  return Array.from({ length: 12 }, (_, index) => ({
    kfsType: null,
    collected: false,
    height: getForestBlockHeight(index + 1),
  }));
}

function normalizeForestBlocks(blocks?: ForestBlock[]): ForestBlock[] {
  return blocks?.length === 12 ? blocks : createDefaultForestBlocks();
}

function normalizeStaffStates(states?: boolean[]): boolean[] {
  return states?.length === 4 ? states : Array(4).fill(false);
}

function normalizeSpearheadStates(states?: boolean[]): boolean[] {
  if (states?.length === SPEARHEAD_RACK_SIZE) return states;
  if (states?.length === 4) return [...states, false, false];
  if (states?.length === 6) return states;
  return Array(SPEARHEAD_RACK_SIZE).fill(false);
}

function normalizeArenaGrid(grid?: ArenaTeam[]): ArenaTeam[] {
  return grid?.length === 9 ? grid : (Array(9).fill(null) as ArenaTeam[]);
}

export function migrateSession(session: MatchSession & { recorder?: string }): MatchSession {
  const { recorder: _legacyRecorder, ...rest } = session;
  const matchId = rest.matchId ?? rest.id.split("__")[0] ?? rest.id;
  const court = rest.court ?? DEFAULT_COURT;
  const focusTeam = rest.team ?? rest.university;
  const roster = focusTeam ? findTeam(focusTeam) : undefined;
  const parsedRecorders = getSessionRecorderNames(session);

  return {
    ...rest,
    matchId,
    court,
    team: focusTeam || undefined,
    university: (session.university ?? focusTeam) || undefined,
    robot1: session.robot1 ?? roster?.robot1,
    robot2: session.robot2 ?? roster?.robot2,
    forestBlocks: normalizeForestBlocks(session.forestBlocks),
    staffStates: normalizeStaffStates(session.staffStates),
    spearheadStates: normalizeSpearheadStates(session.spearheadStates),
    tttGrid: normalizeArenaGrid(session.tttGrid),
    matchFinished: session.matchFinished ?? false,
    opponentScore: session.opponentScore ?? 0,
    matchTimer: migrateMatchTimerState(session.matchTimer, court),
    recorders: parsedRecorders,
    mode: normalizeLoggingMode(session.mode),
  };
}

export interface CreateSessionOptions {
  court: CourtSide;
  existingSessions: MatchSession[];
  matchId?: string;
  recorder?: string;
  mode?: LoggingMode;
  sharedTemplate?: Pick<MatchSession, "tttGrid" | "matchFinished" | "matchTimer" | "mode">;
}

export function createSession(options: CreateSessionOptions): MatchSession {
  const { court, existingSessions, recorder, sharedTemplate } = options;
  const matchId =
    options.matchId ?? generateMatchId(existingSessions.map((session) => session.matchId));
  const mode =
    options.mode ??
    (sharedTemplate?.mode ? normalizeLoggingMode(sharedTemplate.mode) : DEFAULT_LOGGING_MODE);

  return migrateSession({
    id: buildRecorderRowId(matchId, court),
    matchId,
    recorders: recorder ? [recorder] : [],
    court,
    mode,
    events: [],
    notes: "",
    totalPoints: 0,
    tttGrid: sharedTemplate?.tttGrid ?? (Array(9).fill(null) as ArenaTeam[]),
    forestBlocks: createDefaultForestBlocks(),
    staffStates: Array(4).fill(false),
    spearheadStates: Array(SPEARHEAD_RACK_SIZE).fill(false),
    matchFinished: sharedTemplate?.matchFinished ?? false,
    matchTimer: sharedTemplate?.matchTimer ?? createDefaultMatchTimerState(court),
    createdAt: Date.now(),
  });
}

export const SHARED_MATCH_FIELDS = ["tttGrid", "matchFinished", "matchTimer", "mode"] as const;
export type SharedMatchFields = Pick<MatchSession, (typeof SHARED_MATCH_FIELDS)[number]>;

export function pickSharedFields(session: MatchSession): SharedMatchFields {
  return {
    tttGrid: session.tttGrid,
    matchFinished: session.matchFinished,
    matchTimer: session.matchTimer,
    mode: session.mode,
  };
}

export function mergeSharedFields(session: MatchSession, shared: Partial<SharedMatchFields>): MatchSession {
  return migrateSession({
    ...session,
    tttGrid: shared.tttGrid ?? session.tttGrid,
    matchFinished: shared.matchFinished ?? session.matchFinished,
    matchTimer: shared.matchTimer ?? session.matchTimer,
    mode: shared.mode ?? session.mode,
  });
}

function mergeEvents(local: TimeEvent[], remote: TimeEvent[]): TimeEvent[] {
  const byId = new Map<string, TimeEvent>();
  for (const event of remote) byId.set(event.id, event);
  for (const event of local) byId.set(event.id, event);
  return [...byId.values()].sort((a, b) => {
    const aLogged = a.loggedAt ?? 0;
    const bLogged = b.loggedAt ?? 0;
    if (aLogged !== bLogged) return aLogged - bLogged;
    if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
    return a.id.localeCompare(b.id);
  });
}

export function sumEventPoints(events: TimeEvent[]): number {
  return events.reduce((sum, event) => sum + event.points, 0);
}

function mergeArenaGrid(
  local: ArenaTeam[],
  remote: ArenaTeam[],
  preferLocalOnConflict = false,
): ArenaTeam[] {
  if (remote?.length !== 9) return local;
  if (local?.length !== 9) return [...remote] as ArenaTeam[];
  return local.map((localCell, index) => {
    const remoteCell = remote[index] ?? null;
    if (localCell === remoteCell) return localCell;
    if (localCell == null) return remoteCell;
    if (remoteCell == null) return localCell;
    return preferLocalOnConflict ? localCell : remoteCell;
  }) as ArenaTeam[];
}

/**
 * Merge a realtime echo into the court we own.
 * Per-court gear always keeps local (we are the writer) so stale upserts cannot roll back clicks.
 * Shared arena grid merges cell-wise; prefer local on conflict while local writes are in flight.
 */
export function mergeSessionFromRemote(
  local: MatchSession,
  remote: MatchSession,
  options?: { preferLocalShared?: boolean },
): MatchSession {
  const preferLocalShared = options?.preferLocalShared ?? false;
  const events = mergeEvents(local.events, remote.events);
  const shared = pickSharedFields(remote);
  const mergedRecorders = normalizeRecorderNames(local.recorders, remote.recorders);

  return migrateSession({
    ...mergeSharedFields(local, shared),
    tttGrid: mergeArenaGrid(local.tttGrid, remote.tttGrid, preferLocalShared),
    events,
    totalPoints: sumEventPoints(events),
    // Owned court — never let a stale cloud echo undo zone clicks.
    staffStates: local.staffStates,
    spearheadStates: local.spearheadStates,
    forestBlocks: local.forestBlocks,
    notes: remote.notes.length > local.notes.length ? remote.notes : local.notes,
    team: local.team ?? remote.team,
    university: local.university ?? remote.university,
    robot1: local.robot1 ?? remote.robot1,
    robot2: local.robot2 ?? remote.robot2,
    matchLabel: remote.matchLabel ?? local.matchLabel,
    opponentTeam: remote.opponentTeam ?? local.opponentTeam,
    opponentScore: remote.opponentScore ?? local.opponentScore,
    recorders: mergedRecorders,
    matchFinished: remote.matchFinished || local.matchFinished,
    mode: local.mode ?? remote.mode,
  });
}

/**
 * Merge the opponent court row from realtime — per-court gear (spearheads, staff, forest) is authoritative on their row.
 */
export function mergeOpponentSessionFromRemote(_local: MatchSession, remote: MatchSession): MatchSession {
  return migrateSession({
    ...remote,
    tttGrid: mergeArenaGrid(_local.tttGrid, remote.tttGrid, false),
    recorders: getSessionRecorderNames(remote),
    matchFinished: remote.matchFinished || _local.matchFinished,
  });
}

export function getSiblingSession(sessions: MatchSession[], session: MatchSession): MatchSession | undefined {
  return sessions.find((entry) => entry.matchId === session.matchId && entry.court !== session.court);
}

export function getCourtSession(
  sessions: MatchSession[],
  matchId: string,
  court: CourtSide,
): MatchSession | undefined {
  return sessions.find((entry) => entry.matchId === matchId && entry.court === court);
}

/** Both courts have teams — enables paired timer sync and court switching during match clock. */
export function isPairedMatch(sessions: MatchSession[], matchId: string): boolean {
  const red = getCourtSession(sessions, matchId, "red");
  const blue = getCourtSession(sessions, matchId, "blue");
  return sessionHasTeam(red) && sessionHasTeam(blue);
}

/** Match clock running on either court row for this match id. */
export function isMatchClockActiveForMatch(
  sessions: MatchSession[],
  matchId: string,
): boolean {
  for (const court of ["red", "blue"] as const) {
    const session = getCourtSession(sessions, matchId, court);
    if (session && isMatchClockStarted(session.matchTimer, court)) return true;
  }
  return false;
}

/** Shown when a second recorder tries to claim the open court after match phase has begun. */
export const MATCH_JOIN_CLOSED_MESSAGE =
  UI.joinClosed;

/** True once live match phase has begun or the 3-minute clock has run on this court row. */
export function isMatchJoinClosed(session: MatchSession): boolean {
  const row = migrateSession(session);
  if (row.matchFinished) return true;
  if (isMatchClockStarted(row.matchTimer, row.court)) return true;
  if (!row.matchTimer.isPrepPhase) return true;
  return false;
}

export function isMatchJoinClosedForMatch(
  sessions: MatchSession[],
  matchId: string,
  extra?: { courtRow?: MatchSession; siblingRow?: MatchSession },
): boolean {
  const seen = new Set<string>();
  const candidates = [
    extra?.courtRow,
    extra?.siblingRow,
    getCourtSession(sessions, matchId, "red"),
    getCourtSession(sessions, matchId, "blue"),
  ];
  for (const row of candidates) {
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    if (isMatchJoinClosed(row)) return true;
  }
  return false;
}

/**
 * Block claiming or switching control to another court row once the match has left setup.
 * Only the session id this device already controls may be reopened.
 */
export function getLateJoinBlockReason(
  sessions: MatchSession[],
  matchId: string,
  courtRow: MatchSession | undefined,
  siblingRow: MatchSession | undefined,
  options: { targetSessionId: string; controlledSessionId?: string | null },
): string | null {
  if (!isMatchJoinClosedForMatch(sessions, matchId, { courtRow, siblingRow })) {
    return null;
  }
  if (options.controlledSessionId && options.controlledSessionId === options.targetSessionId) {
    return null;
  }
  return MATCH_JOIN_CLOSED_MESSAGE;
}

/**
 * A session appears in history once the 3-minute match clock has started.
 * Draft/setup sessions stay saved to cloud (for match ID pairing) but remain hidden.
 */
export function isTouchedSession(session: MatchSession): boolean {
  if (session.matchFinished) return true;
  return isMatchClockStarted(session.matchTimer, session.court);
}

/**
 * Whether a court row should be written to Supabase.
 * The first row for a match id is kept as the join anchor; empty TBD sibling drafts stay local only.
 */
export function shouldPersistSessionToCloud(
  session: MatchSession,
  allSessions: MatchSession[],
): boolean {
  if (isTouchedSession(session)) return true;
  if (sessionHasTeam(session)) return true;
  if (session.recorders.length > 0) return true;
  const matchRows = allSessions.filter((entry) => entry.matchId === session.matchId);
  return matchRows.length <= 1;
}

/** Court is part of the live match UI (team picked, clock started, or this recorder's owned row). */
export function isEngagedCourtSession(
  session: MatchSession | undefined,
  ownedSessionId?: string | null,
): boolean {
  if (!session) return false;
  if (session.id === ownedSessionId) return true;
  if (sessionHasTeam(session)) return true;
  return isTouchedSession(session);
}
