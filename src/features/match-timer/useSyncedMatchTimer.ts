/**
 * Cloud-synced match timer — shared clock; host-only when both courts have teams.
 */

import { useCallback, useEffect, useState } from "react";
import { MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import type { CourtSide, MatchSession } from "@/features/match/types";
import {
  canControlMatchTimer,
  computeGoCountdownRemaining,
  computePrepRemaining,
  computeSliceRemaining,
  formatClockDisplay,
  freezeGoCountdown,
  freezePrep,
  freezePrepAtZero,
  freezeSlice,
  GO_COUNTDOWN_SECONDS,
  goCountdownResetFields,
  PREP_DURATION_SECONDS,
  resetGoCountdown,
  startGoCountdown,
  startPrep,
  startSlice,
  type MatchTimerState,
} from "@/features/match-timer/matchTimerState";

interface UseSyncedMatchTimerOptions {
  activeSession: MatchSession | null;
  controlCourt?: CourtSide;
  timerSynced: boolean;
  matchFinished?: boolean;
  onTimerChange: (timer: MatchTimerState, syncShared?: boolean) => void;
  onEnterMatchPhase?: () => void;
}

export function useSyncedMatchTimer({
  activeSession,
  controlCourt,
  timerSynced,
  matchFinished = false,
  onTimerChange,
  onEnterMatchPhase,
}: UseSyncedMatchTimerOptions) {
  const [tick, setTick] = useState(0);

  const timerState = activeSession?.matchTimer;
  const court = controlCourt ?? activeSession?.court ?? "red";
  const isHost = timerState?.hostCourt === court;
  const canControl =
    !matchFinished && timerState ? canControlMatchTimer(timerState, court, timerSynced) : false;

  const isPrepRunning = timerState?.isPrepRunning ?? false;
  const isGoCountdownRunning = timerState?.isGoCountdownRunning ?? false;
  const sharedRunning = timerState?.shared?.isRunning ?? false;

  useEffect(() => {
    const running =
      !matchFinished &&
      (isPrepRunning || isGoCountdownRunning || (!timerState?.isPrepPhase && sharedRunning));
    if (!running) return;

    const interval = window.setInterval(() => setTick((value) => value + 1), 250);
    return () => clearInterval(interval);
  }, [timerState, isPrepRunning, isGoCountdownRunning, sharedRunning, matchFinished]);

  const publish = useCallback(
    (next: MatchTimerState, syncShared = timerSynced) => {
      if (matchFinished) return;
      onTimerChange(next, syncShared);
    },
    [onTimerChange, timerSynced, matchFinished],
  );

  const prepSecondsLeft = timerState ? computePrepRemaining(timerState) : 60;
  const goSecondsLeft = timerState ? computeGoCountdownRemaining(timerState) : GO_COUNTDOWN_SECONDS;
  const sharedSlice = timerState?.shared ?? null;
  const remainingSeconds = sharedSlice
    ? matchFinished
      ? sharedSlice.remainingSeconds
      : computeSliceRemaining(sharedSlice)
    : MATCH_DURATION_SECONDS;
  const elapsedSeconds = Math.max(0, Math.floor(MATCH_DURATION_SECONDS - remainingSeconds));
  const isPrepPhase = timerState?.isPrepPhase ?? true;
  const isRunning = matchFinished ? false : (sharedSlice?.isRunning ?? false);
  const isFinished = matchFinished ? true : (sharedSlice?.isFinished ?? false);

  const startPrepTimer = useCallback(() => {
    if (!timerState || !canControl) return;
    publish(startPrep(timerState));
  }, [timerState, canControl, publish]);

  const stopPrepTimer = useCallback(() => {
    if (!timerState || !canControl) return;
    publish(freezePrep(timerState));
  }, [timerState, canControl, publish]);

  const enterMatchPhase = useCallback(() => {
    if (!timerState || !canControl) return;
    publish({
      ...freezePrep(timerState),
      ...resetGoCountdown(freezePrep(timerState)),
      isPrepPhase: false,
      isPrepRunning: false,
    });
    onEnterMatchPhase?.();
  }, [timerState, canControl, publish, onEnterMatchPhase]);

  const startGoCountdownTimer = useCallback(() => {
    if (!timerState || !canControl || isPrepPhase || isRunning) return;
    publish(startGoCountdown(resetGoCountdown(timerState)));
  }, [timerState, canControl, isPrepPhase, isRunning, publish]);

  const startMatchTimer = useCallback(() => {
    if (!timerState || !canControl || isPrepPhase || isGoCountdownRunning) return;
    const frozenGo = freezeGoCountdown(timerState);
    const nextSlice = startSlice(frozenGo.shared);
    publish({ ...resetGoCountdown(frozenGo), shared: nextSlice });
  }, [timerState, canControl, isPrepPhase, isGoCountdownRunning, publish]);

  const stopGoCountdownTimer = useCallback(() => {
    if (!timerState || !canControl || !timerState.isGoCountdownRunning) return;
    publish(freezeGoCountdown(timerState));
  }, [timerState, canControl, publish]);

  const stopMatchTimer = useCallback(() => {
    if (!timerState || !canControl || isPrepPhase) return;
    publish({
      ...freezeGoCountdown(timerState),
      shared: freezeSlice(timerState.shared),
    });
  }, [timerState, canControl, isPrepPhase, publish]);

  const resetTimers = useCallback(() => {
    if (!timerState || !canControl || matchFinished) return;
    publish({
      ...timerState,
      isPrepPhase: true,
      prepSecondsLeft: PREP_DURATION_SECONDS,
      isPrepRunning: false,
      prepRunStartedAt: null,
      prepAnchorSeconds: PREP_DURATION_SECONDS,
      ...goCountdownResetFields(),
      shared: {
        remainingSeconds: MATCH_DURATION_SECONDS,
        isRunning: false,
        isFinished: false,
        runStartedAt: null,
        anchorRemaining: MATCH_DURATION_SECONDS,
      },
      red: {
        remainingSeconds: MATCH_DURATION_SECONDS,
        isRunning: false,
        isFinished: false,
        runStartedAt: null,
        anchorRemaining: MATCH_DURATION_SECONDS,
      },
      blue: {
        remainingSeconds: MATCH_DURATION_SECONDS,
        isRunning: false,
        isFinished: false,
        runStartedAt: null,
        anchorRemaining: MATCH_DURATION_SECONDS,
      },
    });
  }, [timerState, canControl, matchFinished, publish]);

  const setPrepPhase = useCallback(
    (enabled: boolean) => {
      if (!timerState || !canControl) return;
      if (!enabled) {
        enterMatchPhase();
        return;
      }
      publish({
        ...freezeGoCountdown(timerState),
        ...freezePrep(timerState),
        isPrepPhase: true,
        isPrepRunning: false,
        shared: freezeSlice(timerState.shared),
      });
    },
    [timerState, canControl, enterMatchPhase, publish],
  );

  // Prep timer ends at 0 — stay in setup phase for Zone 2 layout
  useEffect(() => {
    if (!timerState?.isPrepRunning || prepSecondsLeft > 0 || !canControl) return;
    publish(freezePrepAtZero(timerState));
  }, [timerState, prepSecondsLeft, canControl, publish, tick]);

  // Go countdown ends — start 3-min match clock (does not consume match time during countdown)
  useEffect(() => {
    if (!timerState?.isGoCountdownRunning || goSecondsLeft > 0 || !canControl) return;
    const frozenGo = freezeGoCountdown(timerState);
    const nextSlice = startSlice(frozenGo.shared);
    publish({ ...resetGoCountdown(frozenGo), shared: nextSlice });
  }, [timerState, goSecondsLeft, canControl, publish, tick]);

  useEffect(() => {
    if (!sharedSlice?.isRunning || remainingSeconds > 0 || !canControl) return;
    stopMatchTimer();
  }, [sharedSlice?.isRunning, remainingSeconds, canControl, stopMatchTimer, tick]);

  const displaySeconds = isGoCountdownRunning
    ? Math.ceil(goSecondsLeft)
    : isPrepPhase
      ? Math.ceil(prepSecondsLeft)
      : Math.ceil(remainingSeconds);

  return {
    isHost,
    canControl,
    matchFinished,
    timerSynced,
    isPrepPhase,
    isPrepRunning,
    isGoCountdownRunning,
    prepSecondsLeft,
    goSecondsLeft,
    remainingSeconds,
    elapsedSeconds,
    displaySeconds,
    isRunning,
    isFinished,
    formattedDisplay: formatClockDisplay(displaySeconds),
    formattedElapsed: formatClockDisplay(elapsedSeconds),
    startPrepTimer,
    stopPrepTimer,
    enterMatchPhase,
    startGoCountdownTimer,
    stopGoCountdownTimer,
    startMatchTimer,
    stopMatchTimer,
    resetTimers,
    setPrepPhase,
  };
}
