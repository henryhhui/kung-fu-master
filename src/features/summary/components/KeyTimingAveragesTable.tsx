/**
 * Aggregate average key timings across sessions.
 */

import { useState } from "react";
import { Clock, Timer } from "lucide-react";
import {
  computeKeyTimingAverages,
  type KeyTimingAverage,
  type TimingDisplayMode,
} from "@/features/match-analytics/keyTimings";
import type { MatchSession } from "@/features/match/types";
import { formatMatchTime } from "@/lib/matchTimeFormat";

function timeCell(value: number | null) {
  return value === null ? "—" : formatMatchTime(value);
}

const ZONE_CLASS: Record<string, string> = {
  Z1: "text-amber-700",
  Z2: "text-emerald-700",
  Z3: "text-sky-700",
};

interface KeyTimingAveragesTableProps {
  sessions: MatchSession[];
}

export function KeyTimingAveragesTable({ sessions }: KeyTimingAveragesTableProps) {
  const [mode, setMode] = useState<TimingDisplayMode>("absolute");
  const averages = computeKeyTimingAverages(sessions);
  const hasData = averages.some((row) => row.sampleCount > 0);

  if (!hasData) return null;

  return (
    <div className="border border-border/70 rounded-xl overflow-hidden bg-card shadow-sm">
      <div className="px-3 py-2 border-b border-border/50 bg-muted/25 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.08em] font-mono text-primary">
            Key Timing Averages
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "absolute" ? "interval" : "absolute"))}
          className="flex items-center gap-1 text-[9px] font-mono px-2 py-1 rounded border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
        >
          {mode === "absolute" ? (
            <>
              <Clock className="h-3 w-3" /> Match time
            </>
          ) : (
            <>
              <Timer className="h-3 w-3" /> Stage Δ
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[10px]">
          <thead className="bg-muted/20 text-muted-foreground uppercase font-mono">
            <tr>
              <th className="text-left px-2 py-2">Milestone</th>
              <th className="px-2 py-2 text-center">Zone</th>
              <th className="px-2 py-2 text-center">
                {mode === "absolute" ? "Avg Match Time" : "Avg Stage Δ"}
              </th>
              <th className="px-2 py-2 text-center">Samples</th>
            </tr>
          </thead>
          <tbody>
            {averages.map((row: KeyTimingAverage) => (
              <tr key={row.id} className="border-t border-border/50">
                <td className="px-2 py-1.5">{row.fullLabel}</td>
                <td className={`px-2 py-1.5 font-bold font-mono text-center ${ZONE_CLASS[row.zone]}`}>
                  {row.zone}
                </td>
                <td className="px-2 py-1.5 font-mono tabular-nums text-foreground text-center">
                  {timeCell(mode === "absolute" ? row.averageAbsolute : row.averageStageDelta)}
                </td>
                <td className="px-2 py-1.5 text-center text-muted-foreground">{row.sampleCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
