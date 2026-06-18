/**
 * Match session factories and shared-field helpers (cloud persistence via Supabase).
 */

import { getForestBlockHeight } from "@/features/game-rules/meihuaForest";
import { findTeam, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { buildRecorderRowId, generateMatchId } from "@/features/match/ids";
import type { ArenaTeam, CourtSide, ForestBlock, MatchSession, TimeEvent } from "@/features/match/types";
import { createDefaultMatchTimerState, isMatchClockStarted, migrateMatchTimerState } from "@/features/match-timer/matchTimerState";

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
  return states?.length === 6 ? states : Array(6).fill(false);
}

function normalizeArenaGrid(grid?: ArenaTeam[]): ArenaTeam[] {
  return grid?.length === 9 ? grid : (Array(9).fill(null) as ArenaTeam[]);
}

export function migrateSession(session: MatchSession): MatchSession {
  const matchId = session.matchId ?? session.id.split("__")[0] ?? session.id;
  const court = session.court ?? "red";
  const focusTeam = session.team ?? session.university;
  const roster = focusTeam ? findTeam(focusTeam) : undefined;

  return {
    ...session,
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
    mode: "match",
  };
}

export interface CreateSessionOptions {
  court: CourtSide;
  existingSessions: MatchSession[];
  matchId?: string;
  recorder?: string;
  sharedTemplate?: Pick<MatchSession, "tttGrid" | "spearheadStates" | "matchFinished" | "matchTimer">;
}

export function createSession(options: CreateSessionOptions): MatchSession {
  const { court, existingSessions, recorder, sharedTemplate } = options;
  const matchId =
    options.matchId ?? generateMatchId(existingSessions.map((session) => session.matchId));

  return migrateSession({
    id: buildRecorderRowId(matchId, court),
    matchId,
    recorder,
    court,
    mode: "match",
    events: [],
    notes: "",
    totalPoints: 0,
    tttGrid: sharedTemplate?.tttGrid ?? (Array(9).fill(null) as ArenaTeam[]),
    forestBlocks: createDefaultForestBlocks(),
    staffStates: Array(4).fill(false),
    spearheadStates: sharedTemplate?.spearheadStates ?? Array(6).fill(false),
    matchFinished: sharedTemplate?.matchFinished ?? false,
    matchTimer: sharedTemplate?.matchTimer ?? createDefaultMatchTimerState("red"),
    createdAt: Date.now(),
  });
}

export const SHARED_MATCH_FIELDS = ["tttGrid", "spearheadStates", "matchFinished", "matchTimer"] as const;
export type SharedMatchFields = Pick<MatchSession, (typeof SHARED_MATCH_FIELDS)[number]>;

export function pickSharedFields(session: MatchSession): SharedMatchFields {
  return {
    tttGrid: session.tttGrid,
    spearheadStates: session.spearheadStates,
    matchFinished: session.matchFinished,
    matchTimer: session.matchTimer,
  };
}

export function mergeSharedFields(session: MatchSession, shared: Partial<SharedMatchFields>): MatchSession {
  return migrateSession({
    ...session,
    tttGrid: shared.tttGrid ?? session.tttGrid,
    spearheadStates: shared.spearheadStates ?? session.spearheadStates,
    matchFinished: shared.matchFinished ?? session.matchFinished,
    matchTimer: shared.matchTimer ?? session.matchTimer,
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
function sumEventPoints(events: TimeEvent[]): number {
  return events.reduce((sum, event) => sum + event.points, 0);
}
function mergeArenaGrid(local: ArenaTeam[], remote: ArenaTeam[]): ArenaTeam[] {
  return local.map((cell, index) => cell ?? remote[index] ?? null) as ArenaTeam[];
}
/** Merge a realtime row into local state without dropping newer local events. */
export function mergeSessionFromRemote(local: MatchSession, remote: MatchSession): MatchSession {
  const events = mergeEvents(local.events, remote.events);
  const shared = pickSharedFields(remote);
  const spearheadStates = (shared.spearheadStates ?? remote.spearheadStates).map(
    (picked, index) => picked || local.spearheadStates[index],
  );
  return migrateSession({
    ...mergeSharedFields(local, { ...shared, spearheadStates }),
    tttGrid: mergeArenaGrid(local.tttGrid, remote.tttGrid),
    events,
    totalPoints: sumEventPoints(events),
    staffStates: local.staffStates.map((picked, index) => picked || remote.staffStates[index]),
    forestBlocks: local.forestBlocks.map((block, index) => {
      const other = remote.forestBlocks[index] ?? block;
      return {
        ...block,
        kfsType: block.kfsType ?? other.kfsType,
        collected: block.collected || other.collected,
      };
    }),
    notes: remote.notes.length > local.notes.length ? remote.notes : local.notes,
    recorder: remote.recorder ?? local.recorder,
    team: remote.team ?? local.team,
    university: remote.university ?? local.university,
    robot1: remote.robot1 ?? local.robot1,
    robot2: remote.robot2 ?? local.robot2,
    matchLabel: remote.matchLabel ?? local.matchLabel,
    opponentTeam: remote.opponentTeam ?? local.opponentTeam,
    opponentScore: remote.opponentScore ?? local.opponentScore,
    matchFinished: remote.matchFinished || local.matchFinished,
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

/** Sibling counts as a live opponent only once they have a team, events, or a running match clock. */
export function isEngagedOpponentSession(session?: MatchSession): boolean {
  if (!session) return false;
  if (sessionHasTeam(session)) return true;
  if (session.events.length > 0) return true;
  return isMatchClockStarted(session.matchTimer, session.court);
}

/**
 * A session appears in history once the 3-minute match clock has started.
 * Draft/setup sessions stay saved to cloud (for match ID pairing) but remain hidden.
 */
export function isTouchedSession(session: MatchSession): boolean {
  if (session.matchFinished) return true;
  return isMatchClockStarted(session.matchTimer, session.court);
}
