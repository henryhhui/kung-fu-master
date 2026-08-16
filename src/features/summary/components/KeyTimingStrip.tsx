/**
 * Horizontal key-timing strip — tap header to toggle match clock vs stage deltas.
 */

import { useState } from "react";
import { Clock, Timer } from "lucide-react";
import {
  computeKeyTimingRows,
  type KeyTimingRow,
  type TimingDisplayMode,
} from "@/features/match-analytics/keyTimings";
import type { MatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";
import { formatMatchTime } from "@/lib/matchTimeFormat";
import { UI } from "@/lib/uiCopy";

interface KeyTimingStripProps {
  metrics: MatchSessionMetrics;
  compact?: boolean;
  className?: string;
}

export type { TimingDisplayMode };

const ZONE_CHIP_CLASS: Record<string, string> = {
  Z1: "border-amber-500/30 bg-amber-500/5 text-amber-800",
  Z2: "border-emerald-500/30 bg-emerald-500/5 text-emerald-800",
  Z3: "border-sky-500/30 bg-sky-500/5 text-sky-800",
};

function TimingChip({
  row,
  mode,
  compact,
  onToggleMode,
}: {
  row: KeyTimingRow;
  mode: TimingDisplayMode;
  compact?: boolean;
  onToggleMode: () => void;
}) {
  const value = mode === "absolute" ? row.absolute : row.stageDelta;
  const zoneClass = ZONE_CHIP_CLASS[row.definition.zone] ?? "border-border bg-muted/30";

  return (
    <button
      type="button"
      onClick={onToggleMode}
      title={`${row.definition.fullLabel}\nClick to switch ${mode === "absolute" ? "stage Δ" : "match time"}`}
      className={`shrink-0 rounded-md border px-1.5 py-1 text-left transition-colors hover:brightness-95 ${zoneClass} ${
        value === null ? "opacity-40" : ""
      } ${compact ? "min-w-[72px]" : "min-w-[88px]"}`}
    >
      <div className="type-micro uppercase tracking-wide font-mono opacity-70 truncate">
        {row.definition.shortLabel}
      </div>
      <div className={`font-mono font-bold tabular-nums ${compact ? "type-caption" : "type-label"}`}>
        {value === null ? "—" : formatMatchTime(value)}
      </div>
      {mode === "interval" && row.absolute !== null && (
        <div className="type-mono-micro opacity-50 tabular-nums">
          @ {formatMatchTime(row.absolute)}
        </div>
      )}
    </button>
  );
}

export function KeyTimingStrip({ metrics, compact = false, className = "" }: KeyTimingStripProps) {
  const [mode, setMode] = useState<TimingDisplayMode>("absolute");
  const rows = computeKeyTimingRows(metrics);
  const hitCount = rows.filter((row) => row.absolute !== null).length;
  const toggleMode = () => setMode((current) => (current === "absolute" ? "interval" : "absolute"));

  if (hitCount === 0) {
    return (
      <div className={`rounded-lg border border-dashed border-border/70 bg-muted/10 px-2.5 py-3 ${className}`}>
        <p className="type-body text-muted-foreground text-center leading-relaxed">
          {UI.noTimings}
        </p>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border border-border/70 bg-card overflow-hidden shadow-sm ${className}`}>
      <button
        type="button"
        onClick={toggleMode}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 border-b border-border/50 bg-muted/30 hover:bg-muted/40 transition-colors"
      >
        <span className="type-heading text-muted-foreground">
          Key timings
        </span>
        <span className="flex items-center gap-1.5 type-mono-caption font-semibold text-primary">
          {mode === "absolute" ? (
            <>
              <Clock className="h-3 w-3" /> Match 0–3:00
            </>
          ) : (
            <>
              <Timer className="h-3 w-3" /> Stage Δ
            </>
          )}
        </span>
      </button>

      <div className="flex gap-1 p-1.5 overflow-x-auto scrollbar-none">
        {rows.map((row) => (
          <TimingChip
            key={row.definition.id}
            row={row}
            mode={mode}
            compact={compact}
            onToggleMode={toggleMode}
          />
        ))}
      </div>

      <p className="px-2 pb-1.5 type-micro text-muted-foreground/70 font-mono">
        Tap strip to toggle match clock ↔ stage Δ (Z2 KFS + Z3 rows use collection order)
      </p>
    </div>
  );
}
