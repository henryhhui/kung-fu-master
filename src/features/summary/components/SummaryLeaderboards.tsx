/**
 * Daily fastest/slowest robot timings and forest layout practice leaderboard.
 */

import {
  computeDailyRobotExtremes,
  computeForestLayoutStats,
  type DailyRobotExtremes,
  type ForestLayoutStats,
} from "@/features/match-analytics/matchSessionMetrics";
import type { MatchSession } from "@/features/match/types";
import { formatMatchTime } from "@/lib/matchTimeFormat";
import { Link } from "wouter";

function ExtremesTable({ title, rows }: { title: string; rows: DailyRobotExtremes[] }) {
  if (rows.length === 0) return null;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <div className="px-3 py-2 border-b border-border bg-muted/30">
        <h3 className="text-xs font-bold uppercase tracking-widest font-mono">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[10px]">
          <thead className="bg-muted/20 text-muted-foreground uppercase font-mono">
            <tr>
              <th className="text-left px-2 py-2">Day</th>
              <th className="text-left px-2 py-2">Metric</th>
              <th className="px-2 py-2">Robot</th>
              <th className="px-2 py-2">Fastest</th>
              <th className="text-left px-2 py-2">Session</th>
              <th className="px-2 py-2">Slowest</th>
              <th className="text-left px-2 py-2">Session</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.date}-${row.metric}-${row.robot}`} className="border-t border-border/50">
                <td className="px-2 py-1.5 whitespace-nowrap">{row.date}</td>
                <td className="px-2 py-1.5">{row.metric}</td>
                <td className="px-2 py-1.5 font-bold">{row.robot}</td>
                <td className="px-2 py-1.5 font-mono text-emerald-600 tabular-nums">
                  {row.fastest ? formatMatchTime(row.fastest.time) : "—"}
                </td>
                <td className="px-2 py-1.5 truncate max-w-[100px]">{row.fastest?.label ?? "—"}</td>
                <td className="px-2 py-1.5 font-mono text-red-500 tabular-nums">
                  {row.slowest ? formatMatchTime(row.slowest.time) : "—"}
                </td>
                <td className="px-2 py-1.5 truncate max-w-[100px]">{row.slowest?.label ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
              <th className="text-left px-2 py-2">Court</th>
              <th className="text-left px-2 py-2">Z2 ID</th>
              <th className="text-left px-2 py-2">Summary</th>
              <th className="px-2 py-2">Runs</th>
              <th className="px-2 py-2">Fastest 1st KFS</th>
              <th className="px-2 py-2">Slowest 1st KFS</th>
              <th className="px-2 py-2">Fastest KFM</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.layoutKey} className="border-t border-border/50">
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
                <td className="px-2 py-1.5 font-mono text-emerald-600">
                  {row.fastestKfs ? `${formatMatchTime(row.fastestKfs.time)} · ${row.fastestKfs.label}` : "—"}
                </td>
                <td className="px-2 py-1.5 font-mono text-red-500">
                  {row.slowestKfs ? `${formatMatchTime(row.slowestKfs.time)} · ${row.slowestKfs.label}` : "—"}
                </td>
                <td className="px-2 py-1.5 font-mono text-primary">
                  {row.fastestKfm ? `${formatMatchTime(row.fastestKfm.time)} · ${row.fastestKfm.label}` : "—"}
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
  const dailyExtremes = computeDailyRobotExtremes(sessions);
  const forestLayouts = computeForestLayoutStats(sessions);

  return (
    <div className="space-y-3">
      <ExtremesTable title="Daily Fastest / Slowest Timings" rows={dailyExtremes} />
      <ForestLayoutTable rows={forestLayouts} />
    </div>
  );
}
