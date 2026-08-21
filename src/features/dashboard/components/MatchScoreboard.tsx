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
import { teamsForDropdown, clearTeamPayload, findTeam, formatTeamPickerLabel, formatTeamShortLabel, sessionHasTeam, teamSelectPayload } from "@/features/game-rules/teamRoster";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import { LoggingModeToggle } from "@/components/layout/LoggingModeToggle";
import { normalizeLoggingMode } from "@/features/match/loggingMode";
import type { CourtSide, LoggingMode, MatchSession } from "@/features/match/types";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { cn } from "@/lib/utils";
import { UI, pairedTimerLabel, pairedPickTeamsLabel } from "@/lib/uiCopy";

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
  onLoggingModeChange: (mode: LoggingMode) => void;
}

function shortTeamName(value?: string) {
  return formatTeamShortLabel(value);
}

/** Score-card color bands — add a third court here when needed. */
const COURT_SCORE_ZONES: Record<
  CourtSide,
  {
    border: string;
    header: string;
    body: string;
    footer: string;
    score: string;
    hostBadge: string;
  }
> = {
  blue: {
    border: "border-blue-500/45",
    header: "bg-blue-500/30 text-blue-800",
    body: "bg-blue-500/[0.08]",
    footer: "bg-blue-500/15 text-blue-900/70",
    score: "text-blue-600",
    hostBadge: "bg-white/80 border-blue-400/40 text-blue-700 shadow-sm shadow-blue-500/10",
  },
  red: {
    border: "border-red-500/45",
    header: "bg-red-500/30 text-red-800",
    body: "bg-red-500/[0.08]",
    footer: "bg-red-500/15 text-red-900/70",
    score: "text-red-600",
    hostBadge: "bg-white/80 border-red-400/40 text-red-700 shadow-sm shadow-red-500/10",
  },
};

function HostBadge({ side }: { side: CourtSide }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 px-1 py-px rounded-full border shrink-0 leading-none",
        COURT_SCORE_ZONES[side].hostBadge,
      )}
      title={UI.timerHostTitle}
    >
      <Crown className="h-2 w-2 shrink-0" strokeWidth={2.25} aria-hidden />
      <span className="type-micro font-bold uppercase tracking-wide">Host</span>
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
  const zones = COURT_SCORE_ZONES[side];
  const hasTeam = sessionHasTeam({ team: teamValue, university: teamValue });
  const isKfmResult = kfmWinner === side;

  return (
    <button
      type="button"
      onClick={onClick}
      title={isViewing ? `Viewing ${side}` : `Switch to ${side}`}
      className={cn(
        "relative flex flex-col w-full h-full rounded-lg border-2 overflow-hidden text-left isolate",
        zones.border,
        zones.body,
        isViewing && "ring-2 ring-inset ring-primary/60",
        onClick ? "cursor-pointer" : "cursor-default",
      )}
    >
      {/* Zone 1 — court header (edge-to-edge) */}
      <div
        className={cn(
          "w-full px-2 py-1 min-h-[22px] flex items-center justify-between gap-1 shrink-0",
          zones.header,
        )}
      >
        <span className="type-micro font-bold uppercase tracking-widest shrink-0">{side}</span>
        <div className="flex items-center gap-1 shrink-0">
          {isViewing && !isControlled && (
            <span
              className="inline-flex items-center gap-0.5 type-micro font-semibold uppercase text-primary"
              title={UI.viewingCourt}
            >
              <Eye className="h-2 w-2" aria-hidden />
            </span>
          )}
          {isControlled && (
            <span className="type-micro font-bold uppercase tracking-wide opacity-90">YOU</span>
          )}
          {isHost && hasTeam ? <HostBadge side={side} /> : null}
        </div>
      </div>

      {/* Zone 2 — score (grows so bg fills when sibling card shows KFM) */}
      <div
        className={cn(
          "w-full flex-1 px-2 py-1.5 text-center flex flex-col items-center justify-center",
          zones.body,
        )}
      >
        <div
          className={cn(
            "type-micro font-bold uppercase tracking-wide mb-0.5",
            isKfmResult ? "text-primary" : "invisible",
          )}
          aria-hidden={!isKfmResult}
        >
          KFM
        </div>
        <div className={cn("type-score leading-none", zones.score)}>{score}</div>
      </div>

      {/* Zone 3 — team */}
      <div
        className={cn(
          "w-full px-2 py-1 text-center type-micro truncate font-medium shrink-0",
          zones.body,
        )}
      >
        <span className={cn(!hasTeam && "italic text-muted-foreground/60")}>
          {shortTeamName(teamValue)}
        </span>
      </div>
    </button>
  );
}

function CourtRobotChips({
  court,
  robot1,
  robot2,
}: {
  court: CourtSide;
  robot1?: string;
  robot2?: string;
}) {
  const isRed = court === "red";
  return (
    <div className="flex gap-1">
      <div
        className={cn(
          "flex-1 text-center py-1 rounded-md border",
          isRed ? "bg-red-400/15 border-red-400/25" : "bg-cyan-500/10 border-cyan-500/20",
        )}
      >
        <div
          className={cn(
            "type-micro uppercase font-mono",
            isRed ? "text-red-600/80" : "text-cyan-600/80",
          )}
        >
          R1
        </div>
        <div
          className={cn(
            "type-caption font-bold truncate px-1",
            isRed ? "text-red-700" : "text-cyan-700",
          )}
        >
          {robot1 ?? "—"}
        </div>
      </div>
      <div
        className={cn(
          "flex-1 text-center py-1 rounded-md border",
          isRed ? "bg-amber-500/10 border-amber-500/20" : "bg-indigo-500/10 border-indigo-500/25",
        )}
      >
        <div
          className={cn(
            "type-micro uppercase font-mono",
            isRed ? "text-amber-600/70" : "text-indigo-600/70",
          )}
        >
          R2
        </div>
        <div
          className={cn(
            "type-caption font-bold truncate px-1",
            isRed ? "text-amber-700" : "text-indigo-800",
          )}
        >
          {robot2 ?? "—"}
        </div>
      </div>
    </div>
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
  onLoggingModeChange,
}: MatchScoreboardProps) {
  const controlledTeam = controlledSession.team ?? controlledSession.university ?? "";
  const { revision: rosterRevision } = useTeamRobotNames();
  const roster = useMemo(() => findTeam(controlledTeam), [controlledTeam, rosterRevision]);
  const hasControlledTeam = sessionHasTeam(controlledSession);
  const hostCourt = activeSession.matchTimer?.hostCourt ?? "red";
  const redTeamValue = redSession?.team ?? redSession?.university;
  const blueTeamValue = blueSession?.team ?? blueSession?.university;
  const kfmWinner = detectKungFuMasterWin(activeSession.tttGrid);
  const iAmHost = controlledCourt === hostCourt;
  const opponentSession = controlledCourt === "red" ? blueSession : redSession;
  const opponentTeam = opponentSession?.team ?? opponentSession?.university ?? "";
  /** Team + mode lock once prep ends (match phase / GO / 3-min clock). */
  const setupLocked =
    Boolean(controlledSession.matchFinished) ||
    !(controlledSession.matchTimer?.isPrepPhase ?? true);

  const handleTeamChange = (value: string) => {
    if (setupLocked) return;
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
          side="blue"
          isViewing={viewCourt === "blue"}
          isControlled={controlledCourt === "blue"}
          isHost={hostCourt === "blue"}
          teamValue={blueTeamValue}
          score={blueSession?.totalPoints ?? 0}
          kfmWinner={kfmWinner}
          onClick={onSwitchCourt ? () => onSwitchCourt("blue") : undefined}
        />
        <ScoreCard
          side="red"
          isViewing={viewCourt === "red"}
          isControlled={controlledCourt === "red"}
          isHost={hostCourt === "red"}
          teamValue={redTeamValue}
          score={redSession?.totalPoints ?? 0}
          kfmWinner={kfmWinner}
          onClick={onSwitchCourt ? () => onSwitchCourt("red") : undefined}
        />
      </div>

      <div className="rounded-lg border border-border/60 bg-muted/20 p-1.5 space-y-1">
        <div className="type-micro uppercase tracking-widest text-muted-foreground font-mono px-0.5">
          {UI.loggingMode}
          {setupLocked ? ` · ${UI.lockedAfterStart}` : ""}
        </div>
        <LoggingModeToggle
          value={normalizeLoggingMode(controlledSession.mode ?? activeSession.mode)}
          onChange={onLoggingModeChange}
          disabled={setupLocked}
          className="w-full [&>button]:flex-1"
          aria-label={UI.loggingMode}
        />
      </div>

      <div className="rounded-lg border border-border/60 bg-muted/20 p-1.5 space-y-1.5">
        <div className="type-micro uppercase tracking-widest text-muted-foreground font-mono px-0.5">
          Your team · <span className="font-bold">{controlledCourt}</span>
          {setupLocked ? ` · ${UI.lockedAfterStart}` : ""}
        </div>
        <Select
          value={controlledTeam || "none"}
          onValueChange={handleTeamChange}
          disabled={setupLocked}
        >
          <SelectTrigger
            className={cn(
              "h-7 type-caption bg-background",
              !hasControlledTeam && !setupLocked && "border-amber-500/40 text-amber-900",
              setupLocked && "opacity-70",
            )}
          >
            <SelectValue placeholder={UI.selectTeam} />
          </SelectTrigger>
          <SelectContent className="max-h-[min(20rem,var(--radix-select-content-available-height))]">
            <SelectItem value="none" className="type-body text-muted-foreground italic">
              {UI.noTeamTbd}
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
                  className={cn("type-body", takenByOpponent && "opacity-40")}
                >
                  {formatTeamPickerLabel(team)}
                  {takenByOpponent ? " · other court" : ""}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        {hasControlledTeam ? (
          <CourtRobotChips
            court={controlledCourt}
            robot1={controlledSession.robot1 ?? roster?.robot1}
            robot2={controlledSession.robot2 ?? roster?.robot2}
          />
        ) : (
          <p
            role="status"
            className="type-micro text-center font-mono text-amber-800 bg-amber-500/10 border border-amber-500/25 rounded-md py-1"
          >
            {UI.selectTeamFirst}
          </p>
        )}
      </div>

      {isPaired ? (
        <div className="type-micro text-center font-mono text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 rounded-md py-1">
          {timerSynced && iAmHost
            ? UI.pairedTimerHost
            : timerSynced
              ? pairedTimerLabel(hostCourt)
              : iAmHost
                ? UI.pairedPickTeams
                : pairedPickTeamsLabel(hostCourt)}
        </div>
      ) : (
        <div className="type-micro text-center font-mono text-muted-foreground bg-muted/30 border border-border/50 rounded-md py-1">
          {iAmHost ? UI.soloTimerHost : UI.soloTimer}
        </div>
      )}
    </div>
  );
}
