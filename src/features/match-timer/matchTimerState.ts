/**
 * Shared match timer state — synced between red/blue recorders via Supabase.
 */

import { MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import type { CourtSide, MatchSession } from "@/features/match/types";
import { sessionHasTeam } from "@/features/game-rules/teamRoster";

export interface TimerSlice {
  remainingSeconds: number;
  isRunning: boolean;
  isFinished: boolean;
  /** Epoch ms when the current run segment started. */
  runStartedAt: number | null;
  /** Remaining seconds at runStartedAt. */
  anchorRemaining: number;
}

export interface MatchTimerState {
  /** When false, both courts share `shared`. When true, each court uses its own slice. */
  splitTimers: boolean;
  /** Court that created the match — controls shared timer start/stop. */
  hostCourt: CourtSide;
  /** Setup phase — 1-min prep + extended Zone 2 layout until user enters match. */
  isPrepPhase: boolean;
  prepSecondsLeft: number;
  isPrepRunning: boolean;
  prepRunStartedAt: number | null;
  prepAnchorSeconds: number;
  /** Optional 5s pre-start countdown — separate from the 3-min match clock. */
  goCountdownSecondsLeft: number;
  isGoCountdownRunning: boolean;
  goCountdownRunStartedAt: number | null;
  goCountdownAnchorSeconds: number;
  shared: TimerSlice;
  red: TimerSlice;
  blue: TimerSlice;
  /** Epoch ms when red court first picked a team (stored in synced match_timer JSON). */
  redTeamSelectedAt?: number;
  /** Epoch ms when blue court first picked a team (stored in synced match_timer JSON). */
  blueTeamSelectedAt?: number;
}

export const PREP_DURATION_SECONDS = 60;
export const GO_COUNTDOWN_SECONDS = 5;

function createTimerSlice(remaining = MATCH_DURATION_SECONDS): TimerSlice {
  return {
    remainingSeconds: remaining,
    isRunning: false,
    isFinished: false,
    runStartedAt: null,
    anchorRemaining: remaining,
  };
}

export function createDefaultMatchTimerState(hostCourt: CourtSide): MatchTimerState {
  const slice = createTimerSlice();
  return {
    splitTimers: false,
    hostCourt,
    isPrepPhase: true,
    prepSecondsLeft: PREP_DURATION_SECONDS,
    isPrepRunning: false,
    prepRunStartedAt: null,
    prepAnchorSeconds: PREP_DURATION_SECONDS,
    goCountdownSecondsLeft: GO_COUNTDOWN_SECONDS,
    isGoCountdownRunning: false,
    goCountdownRunStartedAt: null,
    goCountdownAnchorSeconds: GO_COUNTDOWN_SECONDS,
    shared: { ...slice },
    red: createTimerSlice(),
    blue: createTimerSlice(),
  };
}

export function resolveTimerSlice(state: MatchTimerState, court: CourtSide): TimerSlice {
  if (!state.splitTimers) return state.shared;
  return court === "red" ? state.red : state.blue;
}

/** True once the 3-minute match clock has started (running, paused mid-match, or finished). */
export function isMatchClockStarted(state: MatchTimerState, court: CourtSide): boolean {
  if (state.isPrepPhase) return false;
  const slice = resolveTimerSlice(state, court);
  if (slice.isRunning || slice.isFinished) return true;
  if (slice.remainingSeconds < MATCH_DURATION_SECONDS) return true;
  return false;
}

/** True only while the 3-minute match clock is actively running (paused/stopped = no scoring). */
export function isWithinMatchGameTime(state: MatchTimerState, court: CourtSide): boolean {
  if (state.isPrepPhase || state.isGoCountdownRunning) return false;
  if (!isMatchClockStarted(state, court)) return false;
  const slice = resolveTimerSlice(state, court);
  if (slice.isFinished || !slice.isRunning) return false;
  return computeSliceRemaining(slice) > 0;
}

export function computeSliceRemaining(slice: TimerSlice, now = Date.now()): number {
  if (!slice.isRunning || slice.runStartedAt === null) {
    return slice.remainingSeconds;
  }
  const elapsed = (now - slice.runStartedAt) / 1000;
  return Math.max(0, slice.anchorRemaining - elapsed);
}

export function computePrepRemaining(state: MatchTimerState, now = Date.now()): number {
  if (!state.isPrepRunning || state.prepRunStartedAt === null) {
    return state.prepSecondsLeft;
  }
  const elapsed = (now - state.prepRunStartedAt) / 1000;
  return Math.max(0, state.prepAnchorSeconds - elapsed);
}

export function freezeSlice(slice: TimerSlice, now = Date.now()): TimerSlice {
  const remainingSeconds = computeSliceRemaining(slice, now);
  return {
    ...slice,
    remainingSeconds,
    isRunning: false,
    runStartedAt: null,
    anchorRemaining: remainingSeconds,
    isFinished: remainingSeconds <= 0,
  };
}

/** Stop the match clock immediately (Kung Fu Master win or manual end). */
export function endMatchClock(state: MatchTimerState, now = Date.now()): MatchTimerState {
  const stopped = freezeGoCountdown(state, now);
  const frozenShared = freezeSlice(stopped.shared, now);
  const frozenRed = freezeSlice(stopped.red, now);
  const frozenBlue = freezeSlice(stopped.blue, now);
  return {
    ...stopped,
    isPrepRunning: false,
    isPrepPhase: false,
    shared: {
      ...frozenShared,
      isRunning: false,
      isFinished: true,
    },
    red: {
      ...frozenRed,
      isRunning: false,
      isFinished: true,
    },
    blue: {
      ...frozenBlue,
      isRunning: false,
      isFinished: true,
    },
  };
}

export function freezePrep(state: MatchTimerState, now = Date.now()): MatchTimerState {
  const prepSecondsLeft = computePrepRemaining(state, now);
  return {
    ...state,
    prepSecondsLeft,
    isPrepRunning: false,
    prepRunStartedAt: null,
    prepAnchorSeconds: prepSecondsLeft,
  };
}

export function startSlice(slice: TimerSlice, now = Date.now()): TimerSlice {
  const remainingSeconds = computeSliceRemaining(slice, now);
  if (remainingSeconds <= 0 || slice.isFinished) return { ...slice, isFinished: true, isRunning: false };
  return {
    ...slice,
    remainingSeconds,
    isRunning: true,
    runStartedAt: now,
    anchorRemaining: remainingSeconds,
    isFinished: false,
  };
}

export function computeGoCountdownRemaining(state: MatchTimerState, now = Date.now()): number {
  if (!state.isGoCountdownRunning || state.goCountdownRunStartedAt === null) {
    return state.goCountdownSecondsLeft;
  }
  const elapsed = (now - state.goCountdownRunStartedAt) / 1000;
  return Math.max(0, state.goCountdownAnchorSeconds - elapsed);
}

export function freezeGoCountdown(state: MatchTimerState, now = Date.now()): MatchTimerState {
  const goCountdownSecondsLeft = computeGoCountdownRemaining(state, now);
  return {
    ...state,
    goCountdownSecondsLeft,
    isGoCountdownRunning: false,
    goCountdownRunStartedAt: null,
    goCountdownAnchorSeconds: goCountdownSecondsLeft,
  };
}

export function startGoCountdown(state: MatchTimerState, now = Date.now()): MatchTimerState {
  const goCountdownSecondsLeft = computeGoCountdownRemaining(state, now);
  return {
    ...state,
    goCountdownSecondsLeft,
    isGoCountdownRunning: true,
    goCountdownRunStartedAt: now,
    goCountdownAnchorSeconds: goCountdownSecondsLeft,
  };
}

/** MM:SS display for prep and match clocks (no centiseconds). */
export function formatClockDisplay(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Red styling when countdown is 1–10 seconds (not at 0). */
export function isCountdownUrgent(seconds: number): boolean {
  return seconds > 0 && seconds <= 10;
}

export function freezePrepAtZero(state: MatchTimerState, now = Date.now()): MatchTimerState {
  return {
    ...freezePrep(state, now),
    prepSecondsLeft: 0,
    prepAnchorSeconds: 0,
    isPrepRunning: false,
  };
}

export function startPrep(state: MatchTimerState, now = Date.now()): MatchTimerState {
  const prepSecondsLeft = computePrepRemaining(state, now);
  return {
    ...state,
    prepSecondsLeft,
    isPrepRunning: true,
    prepRunStartedAt: now,
    prepAnchorSeconds: prepSecondsLeft,
  };
}

export function goCountdownResetFields(): Pick<
  MatchTimerState,
  | "goCountdownSecondsLeft"
  | "isGoCountdownRunning"
  | "goCountdownRunStartedAt"
  | "goCountdownAnchorSeconds"
> {
  return {
    goCountdownSecondsLeft: GO_COUNTDOWN_SECONDS,
    isGoCountdownRunning: false,
    goCountdownRunStartedAt: null,
    goCountdownAnchorSeconds: GO_COUNTDOWN_SECONDS,
  };
}

export function resetGoCountdown(state: MatchTimerState): MatchTimerState {
  return { ...state, ...goCountdownResetFields() };
}

export function resetMatchTimerState(hostCourt: CourtSide): MatchTimerState {
  return createDefaultMatchTimerState(hostCourt);
}

function normalizeTimerSlice(
  partial: Partial<TimerSlice> | undefined,
  fallback: TimerSlice,
): TimerSlice {
  return {
    remainingSeconds: partial?.remainingSeconds ?? fallback.remainingSeconds,
    isRunning: partial?.isRunning ?? false,
    isFinished: partial?.isFinished ?? false,
    runStartedAt: partial?.runStartedAt ?? null,
    anchorRemaining: partial?.anchorRemaining ?? fallback.anchorRemaining,
  };
}

/** Repair partial/empty JSON from Supabase (`{}`) into a valid timer state. */
export function migrateMatchTimerState(raw: unknown, court: CourtSide): MatchTimerState {
  const defaults = createDefaultMatchTimerState(court);
  if (!raw || typeof raw !== "object") return defaults;

  const value = raw as Partial<MatchTimerState>;
  if (!value.shared || typeof value.shared !== "object") return defaults;

  return {
    splitTimers: false,
    hostCourt: value.hostCourt ?? defaults.hostCourt,
    isPrepPhase: value.isPrepPhase ?? defaults.isPrepPhase,
    prepSecondsLeft: value.prepSecondsLeft ?? defaults.prepSecondsLeft,
    isPrepRunning: value.isPrepRunning ?? false,
    prepRunStartedAt: value.prepRunStartedAt ?? null,
    prepAnchorSeconds: value.prepAnchorSeconds ?? defaults.prepAnchorSeconds,
    goCountdownSecondsLeft: value.goCountdownSecondsLeft ?? defaults.goCountdownSecondsLeft,
    isGoCountdownRunning: value.isGoCountdownRunning ?? false,
    goCountdownRunStartedAt: value.goCountdownRunStartedAt ?? null,
    goCountdownAnchorSeconds: value.goCountdownAnchorSeconds ?? defaults.goCountdownAnchorSeconds,
    shared: normalizeTimerSlice(value.shared, defaults.shared),
    red: normalizeTimerSlice(value.red, defaults.red),
    blue: normalizeTimerSlice(value.blue, defaults.blue),
    redTeamSelectedAt: value.redTeamSelectedAt,
    blueTeamSelectedAt: value.blueTeamSelectedAt,
  };
}

/** First court to pick a team controls the shared timer; tie → red. */
export function resolveMatchTimerHost(
  red: MatchSession | undefined,
  blue: MatchSession | undefined,
  timer: MatchTimerState,
): MatchTimerState {
  const redReady = red && sessionHasTeam(red);
  const blueReady = blue && sessionHasTeam(blue);

  if (!redReady && !blueReady) {
    return { ...timer, hostCourt: "red" };
  }
  if (redReady && !blueReady) {
    return { ...timer, hostCourt: "red" };
  }
  if (blueReady && !redReady) {
    return { ...timer, hostCourt: "blue" };
  }

  const redAt =
    timer.redTeamSelectedAt ?? red!.teamSelectedAt ?? Number.MAX_SAFE_INTEGER;
  const blueAt =
    timer.blueTeamSelectedAt ?? blue!.teamSelectedAt ?? Number.MAX_SAFE_INTEGER;
  const hostCourt: CourtSide = redAt <= blueAt ? "red" : "blue";
  return { ...timer, hostCourt };
}

/** Match host controls timer when both courts are paired with teams; otherwise local control. */
export function canControlMatchTimer(
  state: MatchTimerState,
  court: CourtSide,
  timerSynced: boolean,
): boolean {
  if (!timerSynced) return true;
  return state.hostCourt === court;
}
