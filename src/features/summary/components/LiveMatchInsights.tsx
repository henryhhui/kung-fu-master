/**
 * Live match insights — key timings and event log for the active session.
 */

import { useMemo } from "react";
import { Radio } from "lucide-react";
import { computeMatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";
import { KeyTimingStrip } from "@/features/summary/components/KeyTimingStrip";
import { EventLog } from "@/components/match/EventLog";
import { Panel } from "@/components/layout/Panel";
import type { MatchSession } from "@/features/match/types";
import { Badge } from "@/components/ui/badge";
import { formatTeamLabel, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { formatRecorderDisplay } from "@/features/match/recorders";

interface LiveMatchInsightsProps {
  session: MatchSession;
  onOpenDashboard?: () => void;
}

export function LiveMatchInsights({ session, onOpenDashboard }: LiveMatchInsightsProps) {
  const metrics = useMemo(() => computeMatchSessionMetrics(session), [session]);
  const teamLabel = sessionHasTeam(session)
    ? formatTeamLabel(session.team ?? session.university)
    : "No team";

  return (
    <Panel
      title="Current Match"
      badge={
        <Badge variant="outline" className="text-[9px] font-mono gap-1 border-emerald-500/30 text-emerald-700">
          <Radio className="h-3 w-3" />
          Live
        </Badge>
      }
      action={
        onOpenDashboard ? (
          <button
            type="button"
            onClick={onOpenDashboard}
            className="text-[10px] font-medium text-primary hover:underline"
          >
            Open dashboard
          </button>
        ) : undefined
      }
      className="border-primary/25 bg-gradient-to-br from-primary/[0.04] to-transparent"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-bold text-primary">{session.matchId}</span>
          <span
            className={`font-bold uppercase text-[10px] px-1.5 py-0.5 rounded ${
              session.court === "red" ? "bg-red-500/10 text-red-600" : "bg-blue-500/10 text-blue-600"
            }`}
          >
            {session.court}
          </span>
          <span className="text-muted-foreground truncate">
            {sessionHasTeam(session) ? teamLabel : "Team not set"}
          </span>
          <span className="text-muted-foreground truncate">
            Recorder · {formatRecorderDisplay(session)}
          </span>
          <span className="ml-auto font-mono font-black text-primary tabular-nums">
            {metrics.kungFuMasterWinner === session.court ? "KFM" : `${session.totalPoints} pts`}
          </span>
        </div>

        <KeyTimingStrip metrics={metrics} />

        <div className="rounded-lg border border-border/60 overflow-hidden max-h-48">
          <div className="px-3 py-1.5 border-b border-border/50 bg-muted/20 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Event log
          </div>
          <EventLog
            events={session.events}
            compact
            autoScroll={false}
            emptyMessage="Key timings appear as events are logged"
            className="max-h-36"
          />
        </div>
      </div>
    </Panel>
  );
}
