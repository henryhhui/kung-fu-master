/**
 * Synced match timer controls — host-only when both courts are paired with teams.
 */

import { Clock, Play, RotateCcw, Square, AlertTriangle } from "lucide-react";
import { MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import {
  GO_COUNTDOWN_SECONDS,
  isCountdownUrgent,
  PREP_DURATION_SECONDS,
} from "@/features/match-timer/matchTimerState";
import { useSyncedMatchTimer } from "@/features/match-timer/useSyncedMatchTimer";
import type { CourtSide, MatchSession } from "@/features/match/types";
import type { MatchTimerState } from "@/features/match-timer/matchTimerState";

interface MatchTimerPanelProps {
  activeSession: MatchSession;
  controlCourt?: CourtSide;
  timerSynced: boolean;
  hasMyTeam: boolean;
  setupComplete: boolean;
  matchFinished?: boolean;
  className?: string;
  canLogViolation?: boolean;
  onTimerChange: (timer: MatchTimerState, syncShared?: boolean) => void;
  onEnterMatchPhase?: () => void;
  onViolation?: () => void;
}

export function MatchTimerPanel({
  activeSession,
  controlCourt,
  timerSynced,
  hasMyTeam,
  setupComplete,
  matchFinished = false,
  className,
  canLogViolation = false,
  onTimerChange,
  onEnterMatchPhase,
  onViolation,
}: MatchTimerPanelProps) {
  const timer = useSyncedMatchTimer({
    activeSession,
    controlCourt,
    timerSynced,
    setupComplete,
    matchFinished,
    onTimerChange,
    onEnterMatchPhase,
  });

  const canStartSetup = hasMyTeam;
  const canEnterMatch = setupComplete && hasMyTeam;
  const prepExpired = timer.isPrepPhase && timer.prepSecondsLeft <= 0 && !timer.isPrepRunning;
  const matchClockStarted =
    timer.isRunning || timer.isFinished || timer.remainingSeconds < MATCH_DURATION_SECONDS;

  const progressPercent = timer.isGoCountdownRunning
    ? (timer.goSecondsLeft / GO_COUNTDOWN_SECONDS) * 100
    : timer.isPrepPhase
      ? (timer.prepSecondsLeft / PREP_DURATION_SECONDS) * 100
      : (timer.remainingSeconds / MATCH_DURATION_SECONDS) * 100;

  const urgent = isCountdownUrgent(timer.displaySeconds);

  const phaseLabel = matchFinished
    ? "Kung Fu Master"
    : timer.isGoCountdownRunning
      ? "5s GO Countdown"
      : timer.isPrepPhase
        ? prepExpired
          ? "Setup — finish Zone 2"
          : "1-Min Prep"
        : "3-Min Match";

  const handleStart = () => {
    if (timer.isPrepPhase) timer.startPrepTimer();
    else timer.startMatchTimer();
  };

  const handleStop = () => {
    if (timer.isGoCountdownRunning) {
      timer.stopGoCountdownTimer();
      return;
    }
    if (timer.isPrepPhase) timer.stopPrepTimer();
    else timer.stopMatchTimer();
  };

  const showGoButton =
    !matchFinished &&
    !timer.isPrepPhase &&
    setupComplete &&
    !matchClockStarted &&
    !timer.isRunning &&
    !timer.isGoCountdownRunning &&
    !timer.isFinished;

  return (
    <div className={`w-full border border-border/70 rounded-xl bg-card overflow-hidden shadow-sm ${className ?? ""}`}>
      <div
        className={`h-1 transition-[width] duration-500 ease-out ${urgent ? "bg-red-500" : "bg-primary"}`}
        style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
      />

      <div className="p-2 space-y-2">
        <div className="flex gap-3 items-stretch">
          {/* Clock — uses full horizontal space */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider font-mono text-muted-foreground">
              <Clock className="h-3 w-3 shrink-0" />
              <span className="truncate">{phaseLabel}</span>
            </div>

            <div
              className={`text-4xl sm:text-5xl font-mono font-black tabular-nums tracking-tight leading-none ${
                urgent ? "text-red-500" : "text-foreground"
              }`}
            >
              {timer.isGoCountdownRunning
                ? Math.ceil(timer.goSecondsLeft).toString()
                : timer.formattedDisplay}
            </div>

            <div className="text-[9px] font-mono text-muted-foreground/80 truncate">
              {!timer.isPrepPhase && `Elapsed ${timer.formattedElapsed}`}
              {timerSynced ? " · synced" : " · local"}
              {timerSynced && !timer.canControl ? " · host controls" : ""}
            </div>
          </div>

          {/* Controls — fixed column on the right */}
          <div className="shrink-0 flex flex-col items-center justify-center gap-1.5 border-l border-border/40 pl-3">
            <div className="flex gap-1">
              <button
                type="button"
                disabled={matchFinished || !timer.isPrepPhase || !timer.canControl || !canStartSetup}
                onClick={() => timer.setPrepPhase(true)}
                className={`text-[9px] font-mono px-2 py-0.5 rounded border ${
                  timer.isPrepPhase
                    ? "bg-amber-500/10 border-amber-500/40 text-amber-600"
                    : "border-border text-muted-foreground"
                } disabled:opacity-40`}
              >
                Setup
              </button>
              <button
                type="button"
                disabled={matchFinished || !timer.canControl || !canEnterMatch}
                onClick={() => timer.setPrepPhase(false)}
                className={`text-[9px] font-mono px-2 py-0.5 rounded border ${
                  !timer.isPrepPhase
                    ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-600"
                    : "border-border text-muted-foreground"
                } disabled:opacity-40`}
              >
                Match
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {showGoButton && (
                <button
                  type="button"
                  disabled={!timer.canControl}
                  onClick={timer.startGoCountdownTimer}
                  className="text-[9px] font-mono px-2 py-1 rounded border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40"
                >
                  5s GO
                </button>
              )}

              {((timer.isPrepPhase && !timer.isPrepRunning) ||
                (!timer.isPrepPhase && !timer.isRunning && !timer.isGoCountdownRunning)) ? (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={
                    matchFinished ||
                    !timer.canControl ||
                    !canStartSetup ||
                    (!timer.isPrepPhase && (!setupComplete || timer.isFinished))
                  }
                  className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30 shadow-sm"
                >
                  <Play className="h-4 w-4 ml-0.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={!timer.canControl}
                  className="h-9 w-9 rounded-full bg-red-600 text-white flex items-center justify-center disabled:opacity-30 shadow-sm"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={timer.resetTimers}
                disabled={matchFinished || !timer.isHost || !hasMyTeam}
                className="h-9 w-9 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center disabled:opacity-30 hover:bg-muted/40 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {matchFinished && (
          <p className="text-[9px] text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 rounded px-2 py-1 font-mono text-center">
            Match ended — Kung Fu Master
          </p>
        )}

        {!hasMyTeam && !matchFinished && (
          <p className="text-[9px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-1 font-mono text-center">
            Select your team before setup
          </p>
        )}

        {timer.isPrepPhase && !setupComplete && prepExpired && (
          <p className="text-[9px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-1 font-mono text-center">
            Prep time ended — complete Zone 2 setup
          </p>
        )}

        {onViolation && (
          <button
            type="button"
            onClick={onViolation}
            disabled={!canLogViolation}
            className="w-full py-2 rounded-lg border border-red-300/50 bg-red-50 text-red-700 text-[10px] font-mono font-semibold disabled:opacity-40 flex items-center justify-center gap-1.5 hover:bg-red-100/80 transition-colors"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Record Violation
          </button>
        )}
      </div>
    </div>
  );
}
