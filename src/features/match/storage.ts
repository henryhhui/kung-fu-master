/**
 * Match session factories and shared-field helpers (cloud persistence via Supabase).
 */

import { SPEARHEAD_RACK_SIZE, STAFF_RACK_SIZE, DEFAULT_COURT } from "@/features/game-rules/gameConstants";
import { getForestBlockHeight } from "@/features/game-rules/meihuaForest";
import { findTeam, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { buildRecorderRowId, generateMatchId } from "@/features/match/ids";
import { getSessionRecorderNames, normalizeRecorderNames } from "@/features/match/recorders";
import type { ArenaTeam, CourtSide, ForestBlock, LoggingMode, MatchSession, TimeEvent } from "@/features/match/types";
import { createDefaultMatchTimerState, endMatchClock, isMatchClockStarted, migrateMatchTimerState } from "@/features/match-timer/matchTimerState";
import { isOpponentArenaPokeEvent, isPrepCompleteEvent } from "@/features/match/events/matchEvents";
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
  return states?.length === STAFF_RACK_SIZE ? states : Array(STAFF_RACK_SIZE).fill(false);
}

function normalizeSpearheadStates(states?: boolean[]): boolean[] {
  if (states?.length === SPEARHEAD_RACK_SIZE) return states;
  // Rows saved before the six-position rack stored four held slots.
  if (states?.length === 4) return [...states, false, false];
  return Array(SPEARHEAD_RACK_SIZE).fill(false);
}

function normalizeArenaGrid(grid?: ArenaTeam[]): ArenaTeam[] {
  return grid?.length === 9 ? grid : (Array(9).fill(null) as ArenaTeam[]);
}

export function migrateSession(session: MatchSession): MatchSession {
  const rest = session;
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
    arenaGrid: normalizeArenaGrid(session.arenaGrid),
    matchFinished: session.matchFinished ?? false,
    opponentScore: session.opponentScore ?? 0,
    matchTimer: migrateMatchTimerState(session.matchTimer, court),
    recorders: parsedRecorders,
    mode: normalizeLoggingMode(session.mode),
  };
}

interface CreateSessionOptions {
  court: CourtSide;
  existingSessions: MatchSession[];
  matchId?: string;
  recorder?: string;
  mode?: LoggingMode;
  sharedTemplate?: Pick<MatchSession, "arenaGrid" | "matchFinished" | "matchTimer" | "mode">;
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
    arenaGrid: sharedTemplate?.arenaGrid ?? (Array(9).fill(null) as ArenaTeam[]),
    forestBlocks: createDefaultForestBlocks(),
    staffStates: Array(STAFF_RACK_SIZE).fill(false),
    spearheadStates: Array(SPEARHEAD_RACK_SIZE).fill(false),
    matchFinished: sharedTemplate?.matchFinished ?? false,
    matchTimer: sharedTemplate?.matchTimer ?? createDefaultMatchTimerState(court),
    createdAt: Date.now(),
  });
}

export type SharedMatchFields = Pick<
  MatchSession,
  "arenaGrid" | "matchFinished" | "matchTimer" | "mode"
>;

export function pickSharedFields(session: MatchSession): SharedMatchFields {
  return {
    arenaGrid: session.arenaGrid,
    matchFinished: session.matchFinished,
    matchTimer: session.matchTimer,
    mode: session.mode,
  };
}

export function mergeSharedFields(session: MatchSession, shared: Partial<SharedMatchFields>): MatchSession {
  const matchFinished = Boolean(shared.matchFinished ?? session.matchFinished);
  const rawTimer = shared.matchTimer ?? session.matchTimer;
  return migrateSession({
    ...session,
    arenaGrid: shared.arenaGrid ?? session.arenaGrid,
    matchFinished,
    // Finished matches must keep a stopped clock — stale sibling/timer patches can still be running.
    matchTimer: matchFinished ? endMatchClock(rawTimer) : rawTimer,
    mode: shared.mode ?? session.mode,
  });
}

function mergeEvents(local: TimeEvent[], remote: TimeEvent[]): TimeEvent[] {
  const byId = new Map<string, TimeEvent>();
  const upsert = (event: TimeEvent) => {
    const previous = byId.get(event.id);
    if (!previous) {
      byId.set(event.id, event);
      return;
    }
    const description =
      (event.description?.trim() ? event.description : previous.description) ||
      previous.description ||
      event.description ||
      "";
    byId.set(event.id, {
      ...previous,
      ...event,
      description,
      loggedAt:
        Math.max(previous.loggedAt ?? 0, event.loggedAt ?? 0) ||
        event.loggedAt ||
        previous.loggedAt,
    });
  };
  for (const event of remote) upsert(event);
  for (const event of local) upsert(event);
  return [...byId.values()].sort((a, b) => {
    const aLogged = a.loggedAt ?? 0;
    const bLogged = b.loggedAt ?? 0;
    if (aLogged !== bLogged) return aLogged - bLogged;
    if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
    return a.id.localeCompare(b.id);
  });
}

/** Union two event logs by id (same-court multi-recorder safe). */
export function mergeSessionEvents(local: TimeEvent[], remote: TimeEvent[]): TimeEvent[] {
  return mergeEvents(local, remote);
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
    if (preferLocalOnConflict) {
      // Local/writer wins on every conflict, including intentional null clears (pokes).
      return localCell;
    }
    // Soft union for display: fill empties from either side.
    if (localCell == null) return remoteCell;
    if (remoteCell == null) return localCell;
    return remoteCell;
  }) as ArenaTeam[];
}

/** Cell-wise arena merge for cross-court display / sibling sync (fills empties from either side). */
export function mergeArenaGrids(
  local: ArenaTeam[] | undefined,
  remote: ArenaTeam[] | undefined,
  preferLocalOnConflict = false,
): ArenaTeam[] {
  const localGrid = normalizeArenaGrid(local);
  const remoteGrid = normalizeArenaGrid(remote);
  return mergeArenaGrid(localGrid, remoteGrid, preferLocalOnConflict);
}

/**
 * Apply only the cells the writer changed (prev → next) onto the sibling grid.
 * Preserves the sibling’s other cells, and keeps intentional clears (pokes) instead of
 * re-filling them from a stale sibling occupancy.
 */
export function applyArenaWriterChanges(
  siblingGrid: ArenaTeam[] | undefined,
  previousWriterGrid: ArenaTeam[] | undefined,
  nextWriterGrid: ArenaTeam[] | undefined,
): ArenaTeam[] {
  const sibling = normalizeArenaGrid(siblingGrid);
  const previous = normalizeArenaGrid(previousWriterGrid);
  const next = normalizeArenaGrid(nextWriterGrid);
  return sibling.map((cell, index) =>
    next[index] !== previous[index] ? next[index] : cell,
  ) as ArenaTeam[];
}

function mergeBooleanRack(
  local: boolean[] | undefined,
  remote: boolean[] | undefined,
  size: number,
  preferLocalOnConflict: boolean,
): boolean[] {
  const localNorm = local?.length ? local : Array(size).fill(false);
  const remoteNorm = remote?.length ? remote : Array(size).fill(false);
  return Array.from({ length: size }, (_, index) => {
    const localValue = Boolean(localNorm[index]);
    const remoteValue = Boolean(remoteNorm[index]);
    if (localValue === remoteValue) return localValue;
    return preferLocalOnConflict ? localValue : remoteValue;
  });
}

function sortEventsForReplay(events: TimeEvent[]): TimeEvent[] {
  return [...events].sort((a, b) => {
    const aLogged = a.loggedAt ?? 0;
    const bLogged = b.loggedAt ?? 0;
    if (aLogged !== bLogged) return aLogged - bLogged;
    if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
    return a.id.localeCompare(b.id);
  });
}

/** Rebuild Zone 1 staff rack from the merged event log (multi-user safe). */
function deriveStaffStatesFromEvents(events: TimeEvent[]): boolean[] | null {
  let touched = false;
  const states = Array(STAFF_RACK_SIZE).fill(false) as boolean[];
  const locked = new Set<number>();
  for (const event of sortEventsForReplay(events)) {
    const type = event.type;
    const quickPickup = type.match(/^Z1_STAFF_PICKUP_QUICK(?:_S(\d+))?$/);
    if (quickPickup) {
      touched = true;
      const index =
        quickPickup[1] != null
          ? Number(quickPickup[1]) - 1
          : states.findIndex((picked) => !picked);
      if (index >= 0 && index < states.length) states[index] = true;
      continue;
    }
    const pickup = type.match(/^Z1_STAFF_PICKUP_S(\d+)$/);
    if (pickup) {
      touched = true;
      const index = Number(pickup[1]) - 1;
      if (index >= 0 && index < states.length) states[index] = true;
      continue;
    }
    const returned = type.match(/^Z1_STAFF_RETURN_S(\d+)$/);
    if (returned) {
      touched = true;
      const index = Number(returned[1]) - 1;
      if (index >= 0 && index < states.length && !locked.has(index)) states[index] = false;
      continue;
    }
    const assembled = type.match(/^Z1_WEAPON_ASSEMBLE_S(\d+)_SP(\d+)$/);
    if (assembled) {
      locked.add(Number(assembled[1]) - 1);
      continue;
    }
    // Attacker poke consumes one held staff. The victim copy has negative points.
    if (isOpponentArenaPokeEvent(type) && event.points === 0) {
      touched = true;
      const index = states.findIndex((held, slot) => held && !locked.has(slot));
      if (index >= 0) states[index] = false;
    }
  }
  return touched ? states : null;
}

/** Rebuild Zone 1 spearhead rack from the merged event log (multi-user safe). */
function deriveSpearheadStatesFromEvents(events: TimeEvent[]): boolean[] | null {
  let touched = false;
  const states = Array(SPEARHEAD_RACK_SIZE).fill(false) as boolean[];
  for (const event of sortEventsForReplay(events)) {
    const type = event.type;
    const quickPickup = type.match(/^Z1_SPEAR_PICKUP_QUICK(?:_SP(\d+))?$/);
    if (quickPickup) {
      touched = true;
      const index =
        quickPickup[1] != null
          ? Number(quickPickup[1]) - 1
          : states.findIndex((picked) => !picked);
      if (index >= 0 && index < states.length) states[index] = true;
      continue;
    }
    const pickup = type.match(/^Z1_SPEAR_PICKUP_SP(\d+)$/);
    if (pickup) {
      touched = true;
      const index = Number(pickup[1]) - 1;
      if (index >= 0 && index < states.length) states[index] = true;
      continue;
    }
    const returned = type.match(/^Z1_SPEAR_RETURN_SP(\d+)$/);
    if (returned) {
      touched = true;
      const index = Number(returned[1]) - 1;
      if (index >= 0 && index < states.length) states[index] = false;
    }
  }
  return touched ? states : null;
}

function mergeForestBlocks(
  local: ForestBlock[],
  remote: ForestBlock[],
  events: TimeEvent[],
  preferLocalOnConflict: boolean,
): ForestBlock[] {
  const localBlocks = normalizeForestBlocks(local);
  const remoteBlocks = normalizeForestBlocks(remote);
  const merged = localBlocks.map((localBlock, index) => {
    const remoteBlock = remoteBlocks[index] ?? localBlock;
    let kfsType = localBlock.kfsType;
    if (localBlock.kfsType !== remoteBlock.kfsType) {
      if (preferLocalOnConflict) {
        // Local/writer wins including intentional blank clears (R1→R2→F→blank loop).
        kfsType = localBlock.kfsType;
      } else if (localBlock.kfsType == null) {
        kfsType = remoteBlock.kfsType;
      } else if (remoteBlock.kfsType == null) {
        kfsType = localBlock.kfsType;
      } else {
        kfsType = remoteBlock.kfsType;
      }
    }
    const collected = preferLocalOnConflict
      ? localBlock.collected
      : Boolean(localBlock.collected || remoteBlock.collected);
    return {
      kfsType,
      collected,
      height: localBlock.height ?? remoteBlock.height,
    };
  });

  let hasForestEvents = false;
  const collected = merged.map((block) => block.collected);
  for (const event of events) {
    const type = event.type;
    const collect = type.match(/^Z2_(?:R1_COLLECTED|R2_COLLECTED|FAKE_TOUCH)_B(\d+)$/);
    if (collect) {
      hasForestEvents = true;
      const index = Number(collect[1]) - 1;
      if (index >= 0 && index < collected.length) collected[index] = true;
      continue;
    }
    const returned = type.match(/^Z2_(?:R1_RETURNED|R2_RETURNED|FAKE_RETURNED)_B(\d+)$/);
    if (returned) {
      hasForestEvents = true;
      const index = Number(returned[1]) - 1;
      if (index >= 0 && index < collected.length) collected[index] = false;
    }
  }

  if (!hasForestEvents) return merged;
  return merged.map((block, index) => ({ ...block, collected: collected[index] ?? false }));
}

/**
 * Merge a realtime update into the court we own.
 * Events are unioned; Zone 1 racks / Zone 2 collected flags rebuild from that log so
 * multiple recorders on the same court stay aligned. While local writes are in flight,
 * conflicting shared/arena cells keep local to avoid stale-echo rollback.
 */
export function mergeSessionFromRemote(
  local: MatchSession,
  remote: MatchSession,
  options?: {
    preferLocalShared?: boolean;
    preferLocalCourtGear?: boolean;
    /** Skip event union — keep local log as-is (reset / intentional clear). */
    replaceEvents?: boolean;
  },
): MatchSession {
  const preferLocalShared = options?.preferLocalShared ?? false;
  const preferLocalCourtGear = options?.preferLocalCourtGear ?? preferLocalShared;
  const replaceEvents = options?.replaceEvents ?? false;
  const events = replaceEvents ? local.events : mergeEvents(local.events, remote.events);
  const shared = pickSharedFields(remote);
  const mergedRecorders = normalizeRecorderNames(local.recorders, remote.recorders);
  // While local writes are in flight, allow un-finishing (Reset). Otherwise OR keeps
  // finished sticky across both courts.
  const matchFinished = preferLocalShared
    ? local.matchFinished
    : remote.matchFinished || local.matchFinished;
  const rawTimer = preferLocalShared ? local.matchTimer : (shared.matchTimer ?? local.matchTimer);

  const derivedStaff = replaceEvents ? null : deriveStaffStatesFromEvents(events);
  const derivedSpearheads = replaceEvents ? null : deriveSpearheadStatesFromEvents(events);

  return migrateSession({
    ...mergeSharedFields(local, {
      ...shared,
      matchFinished,
      matchTimer: matchFinished ? endMatchClock(rawTimer) : rawTimer,
    }),
    arenaGrid: mergeArenaGrid(local.arenaGrid, remote.arenaGrid, preferLocalShared),
    // Keep local clock while writes are in flight so remote timer echoes do not reset prep/host.
    matchTimer: matchFinished
      ? endMatchClock(rawTimer)
      : preferLocalShared
        ? local.matchTimer
        : (shared.matchTimer ?? local.matchTimer),
    events,
    totalPoints: sumEventPoints(events),
    staffStates:
      derivedStaff ??
      mergeBooleanRack(local.staffStates, remote.staffStates, STAFF_RACK_SIZE, preferLocalCourtGear),
    spearheadStates:
      derivedSpearheads ??
      mergeBooleanRack(
        local.spearheadStates,
        remote.spearheadStates,
        SPEARHEAD_RACK_SIZE,
        preferLocalCourtGear,
      ),
    forestBlocks: mergeForestBlocks(
      local.forestBlocks,
      remote.forestBlocks,
      replaceEvents ? [] : events,
      preferLocalCourtGear,
    ),
    notes: preferLocalShared ? local.notes : remote.notes,
    team: local.team ?? remote.team,
    university: local.university ?? remote.university,
    robot1: local.robot1 ?? remote.robot1,
    robot2: local.robot2 ?? remote.robot2,
    matchLabel: remote.matchLabel ?? local.matchLabel,
    opponentTeam: remote.opponentTeam ?? local.opponentTeam,
    opponentScore: preferLocalShared
      ? local.opponentScore
      : (remote.opponentScore ?? local.opponentScore),
    recorders: mergedRecorders,
    matchFinished,
    mode: preferLocalShared
      ? normalizeLoggingMode(local.mode ?? remote.mode)
      : normalizeLoggingMode(remote.mode ?? local.mode),
  });
}

/**
 * Merge the opponent court row from realtime — per-court gear (spearheads, staff, forest) is authoritative on their row.
 */
export function mergeOpponentSessionFromRemote(local: MatchSession, remote: MatchSession): MatchSession {
  const matchFinished = remote.matchFinished || local.matchFinished;
  return migrateSession({
    ...remote,
    // Opponent row is the source for shared clears (pokes). Do not fill those nulls back in.
    arenaGrid: normalizeArenaGrid(remote.arenaGrid),
    recorders: getSessionRecorderNames(remote),
    matchFinished,
    matchTimer: matchFinished ? endMatchClock(remote.matchTimer) : remote.matchTimer,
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

/** True once live match phase has begun or the 3-minute clock has run on this court row. */
function isMatchJoinClosed(session: MatchSession): boolean {
  const row = migrateSession(session);
  if (row.matchFinished) return true;
  if (isMatchClockStarted(row.matchTimer, row.court)) return true;
  if (!row.matchTimer.isPrepPhase) return true;
  return false;
}

function isMatchJoinClosedForMatch(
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
  return UI.joinClosed;
}

/**
 * A session appears in history once this court has a team (or real gameplay) and
 * the 3-minute match clock has started / finished.
 * Empty TBD sibling drafts stay hidden even when the shared timer is mirrored from the other court.
 */
export function isTouchedSession(session: MatchSession): boolean {
  const hasGameplay = session.events.some((event) => !isPrepCompleteEvent(event.type));
  if (!sessionHasTeam(session) && !hasGameplay) return false;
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
