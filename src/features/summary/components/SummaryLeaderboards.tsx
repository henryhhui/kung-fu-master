/**
 * Daily fastest/slowest robot timings and forest layout practice leaderboard.
 */

import { useMemo, useState } from "react";
import {
  computeDailyRobotExtremes,
  computeForestLayoutStats,
  formatSessionDayLabel,
  getSessionDayKey,
  listSessionDayKeys,
  type DailyRobotExtremes,
  type ForestLayoutStats,
} from "@/features/match-analytics/matchSessionMetrics";
import type { MatchSession } from "@/features/match/types";
import { formatMatchTime } from "@/lib/matchTimeFormat";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "wouter";

function ExtremesTable({
  title,
  rows,
  dayKey,
  dayKeys,
  sessionCount,
  onDayChange,
}: {
  title: string;
  rows: DailyRobotExtremes[];
  dayKey: string | null;
  dayKeys: string[];
  sessionCount: number;
  onDayChange: (dayKey: string) => void;
}) {
  if (dayKeys.length === 0) return null;

  const dayIndex = dayKey ? dayKeys.indexOf(dayKey) : -1;
  const canGoOlder = dayIndex >= 0 && dayIndex < dayKeys.length - 1;
  const canGoNewer = dayIndex > 0;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <div className="px-3 py-2 border-b border-border bg-muted/30 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-widest font-mono">{title}</h3>
          {dayKey && (
            <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
              {sessionCount} session{sessionCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            disabled={!canGoOlder || !dayKey}
            onClick={() => dayKey && canGoOlder && onDayChange(dayKeys[dayIndex + 1])}
            className="btn-glass disabled:opacity-40"
            title="Older day"
          >
            <ChevronLeft className="h-3 w-3" />
            Older
          </button>

          <span className="text-[10px] font-mono text-foreground px-1 min-w-[9rem] text-center tabular-nums">
            {dayKey ? formatSessionDayLabel(dayKey) : "—"}
          </span>

          <button
            type="button"
            disabled={!canGoNewer || !dayKey}
            onClick={() => dayKey && canGoNewer && onDayChange(dayKeys[dayIndex - 1])}
            className="btn-glass disabled:opacity-40"
            title="Newer day"
          >
            Newer
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-[11px] text-muted-foreground text-center py-8 font-mono">
          No timing data for {dayKey ? formatSessionDayLabel(dayKey) : "this day"}.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead className="bg-muted/20 text-muted-foreground uppercase font-mono">
              <tr>
                <th className="text-left px-2 py-2">Metric</th>
                <th className="px-2 py-2 text-center">Robot</th>
                <th className="px-2 py-2 text-center">Fastest</th>
                <th className="text-left px-2 py-2">Team</th>
                <th className="text-left px-2 py-2">Session</th>
                <th className="px-2 py-2 text-center">Slowest</th>
                <th className="text-left px-2 py-2">Team</th>
                <th className="text-left px-2 py-2">Session</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.date}-${row.metric}-${row.robot}`} className="border-t border-border/50">
                  <td className="px-2 py-1.5">{row.metric}</td>
                  <td className="px-2 py-1.5 font-bold text-center">{row.robot}</td>
                  <td className="px-2 py-1.5 font-mono text-emerald-600 tabular-nums text-center">
                    {row.fastest ? formatMatchTime(row.fastest.time) : "—"}
                  </td>
                  <td className="px-2 py-1.5 truncate max-w-[120px] font-medium">{row.fastest?.team ?? "—"}</td>
                  <td className="px-2 py-1.5 truncate max-w-[100px]">{row.fastest?.label ?? "—"}</td>
                  <td className="px-2 py-1.5 font-mono text-red-500 tabular-nums text-center">
                    {row.slowest ? formatMatchTime(row.slowest.time) : "—"}
                  </td>
                  <td className="px-2 py-1.5 truncate max-w-[120px] font-medium">{row.slowest?.team ?? "—"}</td>
                  <td className="px-2 py-1.5 truncate max-w-[100px]">{row.slowest?.label ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ForestLayoutTable({ rows }: { rows: ForestLayoutStats[] }) {
  if (rows.length === 0) return null;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <div className="px-3 py-2 border-b border-border bg-muted/30">
        <h3 className="text-xs font-bold uppercase tracking-widest font-mono text-emerald-700">
          Meihua Forest Layouts
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-[10px]">
          <thead className="bg-muted/20 text-muted-foreground uppercase font-mono">
            <tr>
              <th className="text-left px-2 py-2">Team</th>
              <th className="text-left px-2 py-2">Court</th>
              <th className="text-left px-2 py-2">Z2 ID</th>
              <th className="text-left px-2 py-2">Summary</th>
              <th className="px-2 py-2 text-center">Runs</th>
              <th className="px-2 py-2 text-center">Fastest 1st KFS</th>
              <th className="px-2 py-2 text-center">Slowest 1st KFS</th>
              <th className="px-2 py-2 text-center">Fastest KFM</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.layoutKey} className="border-t border-border/50">
                <td className="px-2 py-1.5 font-medium truncate max-w-[140px]" title={row.team}>
                  {row.team}
                </td>
                <td
                  className={`px-2 py-1.5 font-bold uppercase ${
                    row.court === "red" ? "text-red-400" : "text-blue-400"
                  }`}
                >
                  {row.court}
                </td>
                <td className="px-2 py-1.5 font-mono">
                  {row.forestLayoutId ? (
                    <Link
                      href={`/forest-layouts?id=${row.forestLayoutId}`}
                      className="text-primary font-semibold hover:underline"
                    >
                      {row.forestLayoutId}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-2 py-1.5 font-mono text-muted-foreground">{row.layoutLabel}</td>
                <td className="px-2 py-1.5 text-center">{row.sessionCount}</td>
                <td className="px-2 py-1.5 font-mono text-emerald-600 text-center tabular-nums">
                  {row.fastestKfs ? formatMatchTime(row.fastestKfs.time) : "—"}
                </td>
                <td className="px-2 py-1.5 font-mono text-red-500 text-center tabular-nums">
                  {row.slowestKfs ? formatMatchTime(row.slowestKfs.time) : "—"}
                </td>
                <td className="px-2 py-1.5 font-mono text-primary text-center tabular-nums">
                  {row.fastestKfm ? formatMatchTime(row.fastestKfm.time) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface SummaryLeaderboardsProps {
  sessions: MatchSession[];
}

export function SummaryLeaderboards({ sessions }: SummaryLeaderboardsProps) {
  const dayKeys = useMemo(() => listSessionDayKeys(sessions), [sessions]);
  const [selectedDayKey, setSelectedDayKey] = useState<string | undefined>(undefined);

  const activeDayKey = useMemo(() => {
    if (dayKeys.length === 0) return null;
    if (selectedDayKey && dayKeys.includes(selectedDayKey)) return selectedDayKey;
    const todayKey = getSessionDayKey(Date.now());
    return dayKeys.includes(todayKey) ? todayKey : dayKeys[0];
  }, [dayKeys, selectedDayKey]);

  const sessionsOnDay = useMemo(() => {
    if (!activeDayKey) return [];
    return sessions.filter((session) => getSessionDayKey(session.createdAt) === activeDayKey);
  }, [sessions, activeDayKey]);

  const dailyExtremes = useMemo(
    () => (activeDayKey ? computeDailyRobotExtremes(sessions, activeDayKey) : []),
    [sessions, activeDayKey],
  );
  const forestLayouts = computeForestLayoutStats(sessions);

  return (
    <div className="space-y-3">
      <ExtremesTable
        title="Daily Fastest / Slowest Timings"
        rows={dailyExtremes}
        dayKey={activeDayKey}
        dayKeys={dayKeys}
        sessionCount={sessionsOnDay.length}
        onDayChange={setSelectedDayKey}
      />
      <ForestLayoutTable rows={forestLayouts} />
    </div>
  );
}
