/**
 * Dashboard top bar — mobile-friendly, read-only match ID, join by ID.
 */

import { useState } from "react";
import { BarChart2, LogIn, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CloudSyncBadge } from "@/components/CloudSyncBadge";
import type { SyncStatus } from "@/features/match-session/useMatchSession";
import type { CourtSide, MatchSession } from "@/features/match/types";
import { COURT_BLUE_RGB, COURT_RED_RGB } from "@/features/game-rules/gameConstants";
import { getRecorderProfile } from "@/lib/recorderProfile";
import { DEFAULT_MATCH_ID_HINT } from "@/features/match/ids";
import { cn } from "@/lib/utils";

interface DashboardHeaderProps {
  basePath: string;
  activeSession: MatchSession;
  viewCourt: CourtSide;
  controlledCourt: CourtSide;
  syncStatus: SyncStatus;
  syncHint: string | null;
  courtSwitching: boolean;
  joinBusy: boolean;
  joinError: string;
  onCourtSwitch: (court: CourtSide) => void;
  onJoinMatch: (matchId: string, court: CourtSide) => void | Promise<void>;
  onNewMatch: () => void;
  onOpenSummary: () => void;
  onReset: () => void;
}

export function DashboardHeader({
  basePath,
  activeSession,
  viewCourt,
  controlledCourt,
  syncStatus,
  syncHint,
  courtSwitching,
  joinBusy,
  joinError,
  onCourtSwitch,
  onJoinMatch,
  onNewMatch,
  onOpenSummary,
  onReset,
}: DashboardHeaderProps) {
  const [joinInput, setJoinInput] = useState("");
  const [joinCourt, setJoinCourt] = useState<CourtSide>("red");
  const recorder = getRecorderProfile()?.name ?? activeSession.recorder ?? "—";

  const submitJoin = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = joinInput.trim() || activeSession.matchId;
    if (!trimmed || joinBusy) return;
    void onJoinMatch(trimmed, joinCourt);
    setJoinInput("");
  };

  const selectJoinCourt = (side: CourtSide) => {
    setJoinCourt(side);
  };

  return (
    <header className="glass-header relative">
      <div className="px-2 sm:px-3 py-2 flex items-center gap-2 min-w-0">
        <a href={basePath} className="shrink-0">
          <img src={`${basePath}hku-robocon-logo-01.png`} alt="HKU" className="h-8 sm:h-9 w-auto" />
        </a>

        <span className="font-mono text-[10px] sm:text-[11px] text-primary border border-primary/30 px-1.5 py-0.5 rounded truncate min-w-0">
          {activeSession.matchId}
        </span>

        <CloudSyncBadge status={syncStatus} hint={syncHint} />
      </div>

      <div className="px-2 sm:px-3 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <Badge variant="secondary" className="text-[9px] h-5 shrink-0 max-w-[160px]">
            <span className="truncate">Rec: {recorder}</span>
          </Badge>

          <div className="flex items-center gap-0.5 shrink-0">
            {(["red", "blue"] as const).map((side) => (
              <button
                key={side}
                type="button"
                disabled={courtSwitching}
                onClick={() => onCourtSwitch(side)}
                style={{
                  backgroundColor:
                    viewCourt === side
                      ? side === "red"
                        ? COURT_RED_RGB
                        : COURT_BLUE_RGB
                      : "transparent",
                }}
                className={cn(
                  "relative text-[9px] px-2.5 py-1 border font-bold disabled:opacity-50",
                  side === "red" ? "rounded-l" : "rounded-r",
                  viewCourt === side
                    ? "text-white border-transparent"
                    : side === "red"
                      ? "border-red-400/45 text-red-600"
                      : "border-[rgb(50,0,255)]/45 text-[rgb(50,0,255)]",
                  controlledCourt === side && viewCourt !== side && "ring-1 ring-inset ring-primary/50",
                )}
              >
                {side.toUpperCase()}
                {controlledCourt === side && (
                  <span
                    className={cn(
                      "absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full border border-white/80",
                      viewCourt === side ? "bg-white" : "bg-primary",
                    )}
                    aria-hidden
                  />
                )}
              </button>
            ))}
          </div>

          <Badge
            variant="outline"
            className="font-mono text-[9px] shrink-0 cursor-pointer hover:border-primary/50"
            onClick={() => void navigator.clipboard.writeText(activeSession.matchId)}
          >
            Copy ID ⧉
          </Badge>

          <form onSubmit={submitJoin} className="flex items-center gap-1 shrink-0 min-w-0">
            <div className="flex shrink-0 rounded border border-border/50 overflow-hidden h-7">
              {(["red", "blue"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => selectJoinCourt(side)}
                  style={{
                    backgroundColor:
                      joinCourt === side
                        ? side === "red"
                          ? COURT_RED_RGB
                          : COURT_BLUE_RGB
                        : side === "red"
                          ? "rgba(223, 34, 34, 0.12)"
                          : "rgba(50, 0, 255, 0.12)",
                    color:
                      joinCourt === side
                        ? "#fff"
                        : side === "red"
                          ? COURT_RED_RGB
                          : COURT_BLUE_RGB,
                  }}
                  className="px-1.5 text-[8px] font-bold uppercase min-w-[26px]"
                >
                  {side[0]}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={joinInput}
              onChange={(event) => setJoinInput(event.target.value)}
              placeholder={DEFAULT_MATCH_ID_HINT}
              className="h-7 w-[80px] sm:w-[96px] px-1.5 text-[10px] font-mono glass-input placeholder:text-muted-foreground/50"
              aria-label="Match ID to join"
            />
            <button
              type="submit"
              disabled={joinBusy || (!joinInput.trim() && !activeSession.matchId)}
              className="btn-glass disabled:opacity-40"
            >
              <LogIn className="h-3 w-3" />
              <span className="hidden sm:inline">Join</span>
            </button>
          </form>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap sm:justify-end">
          <button type="button" onClick={onNewMatch} className="btn-glass">
            <Plus className="h-3 w-3" />
            <span>New match</span>
          </button>
          <button type="button" onClick={onOpenSummary} className="btn-glass">
            <BarChart2 className="h-3 w-3" />
            <span>Summary</span>
          </button>
          <button type="button" onClick={onReset} className="btn-glass-danger-labeled">
            <Trash2 className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {joinError && (
        <span className="absolute top-full left-2 right-2 text-[9px] text-red-500 bg-card px-1 z-10">
          {joinError}
        </span>
      )}
    </header>
  );
}
