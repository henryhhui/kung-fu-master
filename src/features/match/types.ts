/**
 * Core domain types for HKU Robocon 2026 TrackMaster.
 */

import type { MatchTimerState } from "@/features/match-timer/matchTimerState";

export type ArenaTeam = "blue" | "red" | null;
export type ScrollType = "r1" | "r2" | "fake" | null;

export interface ForestBlock {
  kfsType: ScrollType;
  collected: boolean;
  height: 200 | 400 | 600;
}

export interface TimeEvent {
  id: string;
  /** Local wall-clock timestamp when recorder logged this event (ms). */
  loggedAt?: number;
  matchTime: number;
  type: string;
  description: string;
  points: number;
}

/** @deprecated Legacy values migrated to "match" on load. */
export type SessionMode = "match" | "practice" | "scout";
export type CourtSide = "red" | "blue";

export interface MatchSession {
  id: string;
  matchId: string;
  matchLabel?: string;
  recorder?: string;
  recorders: string[];
  court: CourtSide;
  mode: SessionMode;
  team?: string;
  robot1?: string;
  robot2?: string;
  university?: string;
  opponentTeam?: string;
  opponentScore?: number;
  events: TimeEvent[];
  notes: string;
  totalPoints: number;
  tttGrid: ArenaTeam[];
  /** Recorders currently logging this court row. */
  recorders: string[];
  /** Per-court Zone 2 layout — NOT synced between red/blue recorders. */
  forestBlocks: ForestBlock[];
  staffStates: boolean[];
  spearheadStates: boolean[];
  matchFinished: boolean;
  matchTimer: MatchTimerState;
  /** @deprecated Stored in matchTimer.redTeamSelectedAt / blueTeamSelectedAt */
  teamSelectedAt?: number;
  createdAt: number;
}
