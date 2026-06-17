/**
 * Match scoreboard — red/blue scores, team picker, timer host indicator.
 */

import { useMemo } from "react";
import { Crown, Eye } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { teamsForDropdown, clearTeamPayload, findTeam, sessionHasTeam, teamSelectPayload } from "@/features/game-rules/teamRoster";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import type { CourtSide, MatchSession } from "@/features/match/types";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { cn } from "@/lib/utils";

interface MatchScoreboardProps {
  activeSession: MatchSession;
  controlledSession: MatchSession;
  redSession?: MatchSession;
  blueSession?: MatchSession;
  viewCourt: CourtSide;
  controlledCourt: CourtSide;
  isPaired: boolean;
  timerSynced: boolean;
  onSwitchCourt?: (court: CourtSide) => void;
  onTeamChange: (payload: Partial<MatchSession>) => void;
}

function shortTeamName(value?: string) {
  if (!value?.trim()) return "TBD";
  const team = findTeam(value);
  if (!team) return value.split(" - ").pop() ?? value;
  return team.label;
}

function HostBadge({ side }: { side: CourtSide }) {
  const isRed = side === "red";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 px-1 py-px rounded-full border shrink-0 leading-none",
        isRed
          ? "bg-white/75 border-red-400/35 text-red-700 shadow-sm shadow-red-500/10"
          : "bg-white/75 border-blue-400/35 text-blue-700 shadow-sm shadow-blue-500/10",
      )}
      title="Timer host"
    >
      <Crown className="h-2 w-2 shrink-0" strokeWidth={2.25} aria-hidden />
      <span className="text-[6px] font-bold uppercase tracking-wide">Host</span>
    </span>
  );
}

function ScoreCard({
  side,
  isViewing,
  isControlled,
  isHost,
  teamValue,
  score,
  kfmWinner,
  onClick,
}: {
  side: CourtSide;
  isViewing: boolean;
  isControlled: boolean;
  isHost: boolean;
  teamValue?: string;
  score: number;
  kfmWinner?: CourtSide | null;
  onClick?: () => void;
}) {
  const isRed = side === "red";
  const hasTeam = sessionHasTeam({ team: teamValue, university: teamValue });
  const isKfmResult = kfmWinner === side;

  return (
    <button
      type="button"
      onClick={onClick}
      title={isViewing ? `Viewing ${side}` : `Switch to ${side}`}
      className={cn(
        "relative rounded-lg border-2 overflow-hidden text-left",
        isRed
          ? "border-red-500/40 bg-gradient-to-br from-red-500/10 to-red-500/5"
          : "border-blue-500/40 bg-gradient-to-br from-blue-500/10 to-blue-500/5",
        isViewing && "ring-2 ring-primary/55 ring-offset-1 ring-offset-card",
        onClick ? "cursor-pointer" : "cursor-default",
      )}
    >
      <div
        className={cn(
          "px-2 py-1 min-h-[22px] flex items-center justify-between gap-1",
          isRed ? "bg-red-500/20 text-red-600" : "bg-blue-500/20 text-blue-600",
        )}
      >
        <span className="text-[8px] font-black uppercase tracking-widest shrink-0">{side}</span>
        <div className="flex items-center gap-1 shrink-0">
          {isViewing && !isControlled && (
            <span
              className="inline-flex items-center gap-0.5 text-[6px] font-semibold uppercase text-primary/80"
              title="Viewing this court"
            >
              <Eye className="h-2 w-2" aria-hidden />
            </span>
          )}
          {isControlled && (
            <span className="text-[7px] font-bold uppercase tracking-wide opacity-90">YOU</span>
          )}
          {isHost && hasTeam ? <HostBadge side={side} /> : null}
        </div>
      </div>
      <div className="px-2 py-1.5 text-center">
        <div
          className={cn(
            "text-2xl font-black tabular-nums leading-none",
            isRed ? "text-red-600" : "text-blue-600",
          )}
        >
          {isKfmResult ? "KFM" : score}
        </div>
        <div
          className={cn(
            "text-[9px] truncate mt-1 font-medium",
            hasTeam ? "text-muted-foreground" : "text-muted-foreground/50 italic",
          )}
        >
          {shortTeamName(teamValue)}
        </div>
      </div>
    </button>
  );
}

export function MatchScoreboard({
  activeSession,
  controlledSession,
  redSession,
  blueSession,
  viewCourt,
  controlledCourt,
  isPaired,
  timerSynced,
  onSwitchCourt,
  onTeamChange,
}: MatchScoreboardProps) {
  const controlledTeam = controlledSession.team ?? controlledSession.university ?? "";
  const { revision: rosterRevision } = useTeamRobotNames();
  const roster = useMemo(() => findTeam(controlledTeam), [controlledTeam, rosterRevision]);
  const hasControlledTeam = sessionHasTeam(controlledSession);
  const hostCourt = activeSession.matchTimer?.hostCourt ?? "red";

  const redHasTeam = sessionHasTeam(redSession);
  const blueHasTeam = sessionHasTeam(blueSession);
  const kfmWinner = detectKungFuMasterWin(activeSession.tttGrid);
  const hostResolved = redHasTeam || blueHasTeam;
  const iAmHost = hostResolved && controlledCourt === hostCourt;
  const opponentSession = controlledCourt === "red" ? blueSession : redSession;
  const opponentTeam = opponentSession?.team ?? opponentSession?.university ?? "";

  const handleTeamChange = (value: string) => {
    if (value === "none") {
      onTeamChange({ ...clearTeamPayload(), teamSelectedAt: undefined });
      return;
    }
    onTeamChange(teamSelectPayload(value));
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <ScoreCard
          side="red"
          isViewing={viewCourt === "red"}
          isControlled={controlledCourt === "red"}
          isHost={hostCourt === "red" && hostResolved}
          teamValue={redSession?.team ?? redSession?.university}
          score={redSession?.totalPoints ?? 0}
          kfmWinner={kfmWinner}
          onClick={onSwitchCourt ? () => onSwitchCourt("red") : undefined}
        />
        <ScoreCard
          side="blue"
          isViewing={viewCourt === "blue"}
          isControlled={controlledCourt === "blue"}
          isHost={hostCourt === "blue" && hostResolved}
          teamValue={blueSession?.team ?? blueSession?.university}
          score={blueSession?.totalPoints ?? 0}
          kfmWinner={kfmWinner}
          onClick={onSwitchCourt ? () => onSwitchCourt("blue") : undefined}
        />
      </div>

      <div className="rounded-lg border border-border/60 bg-muted/20 p-1.5 space-y-1.5">
        <div className="text-[7px] uppercase tracking-widest text-muted-foreground font-mono px-0.5">
          Your team · <span className="font-bold">{controlledCourt}</span> court
        </div>
        <Select value={controlledTeam || "none"} onValueChange={handleTeamChange}>
          <SelectTrigger className="h-7 text-[10px] bg-background">
            <SelectValue placeholder="Select team" />
          </SelectTrigger>
          <SelectContent className="max-h-48 overflow-y-auto">
            <SelectItem value="none" className="text-xs text-muted-foreground italic">
              No team / TBD
            </SelectItem>
            {teamsForDropdown().map((team) => {
              const takenByOpponent =
                Boolean(opponentTeam?.trim()) &&
                team.value === opponentTeam &&
                team.value !== controlledTeam;
              return (
                <SelectItem
                  key={team.value}
                  value={team.value}
                  disabled={takenByOpponent}
                  className={cn("text-xs", takenByOpponent && "opacity-40")}
                >
                  {team.label}
                  {takenByOpponent ? " · other court" : ""}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        {hasControlledTeam ? (
          <div className="flex gap-1">
            <div
              className={cn(
                "flex-1 text-center py-1 rounded-md border",
                controlledCourt === "red"
                  ? "bg-red-400/15 border-red-400/25"
                  : "bg-sky-500/10 border-sky-500/20",
              )}
            >
              <div
                className={cn(
                  "text-[7px] uppercase font-mono",
                  controlledCourt === "red" ? "text-red-600/80" : "text-sky-600/70",
                )}
              >
                R1
              </div>
              <div
                className={cn(
                  "text-[10px] font-bold truncate px-1",
                  controlledCourt === "red" ? "text-red-700" : "text-sky-700",
                )}
              >
                {roster?.robot1 ?? "—"}
              </div>
            </div>
            <div
              className={cn(
                "flex-1 text-center py-1 rounded-md border",
                controlledCourt === "red"
                  ? "bg-amber-500/10 border-amber-500/20"
                  : "bg-blue-400/15 border-blue-400/25",
              )}
            >
              <div
                className={cn(
                  "text-[7px] uppercase font-mono",
                  controlledCourt === "red" ? "text-amber-600/70" : "text-blue-700/70",
                )}
              >
                R2
              </div>
              <div
                className={cn(
                  "text-[10px] font-bold truncate px-1",
                  controlledCourt === "red" ? "text-amber-700" : "text-blue-800",
                )}
              >
                {roster?.robot2 ?? "—"}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[8px] text-amber-700 font-mono text-center py-1">
            Required before Zone 2 setup
          </p>
        )}
      </div>

      {isPaired ? (
        <div className="text-[8px] text-center font-mono text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 rounded-md py-1">
          {timerSynced && iAmHost
            ? "Paired — you host timer"
            : timerSynced
              ? `Paired — ${hostCourt.toUpperCase()} hosts timer`
              : hostResolved
                ? "Paired — pick both teams"
                : "Paired — first team hosts"}
        </div>
      ) : (
        <div className="text-[8px] text-center font-mono text-muted-foreground bg-muted/30 border border-border/50 rounded-md py-1">
          Solo — local timer
        </div>
      )}
    </div>
  );
}
