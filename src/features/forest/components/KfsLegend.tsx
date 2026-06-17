/**
 * KFS colour key — R1, R2, and Fake scroll indicators for forest maps.
 */

import type { CourtSide, ForestBlock } from "@/features/match/types";
import { getKfsBadgeClass, getKfsIndicatorStyle } from "@/features/game-rules/meihuaForest";
import { cn } from "@/lib/utils";

interface KfsLegendProps {
  court: CourtSide;
  blocks?: ForestBlock[];
  className?: string;
  variant?: "chips" | "inline";
}

const LEGEND_ITEMS = [
  { kind: "r1" as const, label: "R1 KFS" },
  { kind: "r2" as const, label: "R2 KFS" },
  { kind: "fake" as const, label: "Fake KFS" },
];

export function KfsLegend({ court, blocks, className, variant = "inline" }: KfsLegendProps) {
  const counts = blocks
    ? {
        r1: blocks.filter((b) => b.kfsType === "r1").length,
        r2: blocks.filter((b) => b.kfsType === "r2").length,
        fake: blocks.filter((b) => b.kfsType === "fake").length,
      }
    : null;

  if (variant === "chips") {
    return (
      <div className={cn("flex flex-wrap justify-center gap-1.5", className)}>
        {LEGEND_ITEMS.map(({ kind, label }) => (
          <span
            key={kind}
            className={cn(
              getKfsBadgeClass(court, kind),
              "text-[8px] px-1 py-0 h-5 font-mono",
            )}
          >
            {label.replace(" KFS", "")}
            {counts ? ` ${counts[kind]}` : ""}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-wrap justify-center gap-x-3 gap-y-1 text-[8px] font-mono text-muted-foreground",
        className,
      )}
    >
      {LEGEND_ITEMS.map(({ kind, label }) => (
        <span key={kind} className="inline-flex items-center gap-1">
          <span
            className="h-1 w-3.5 rounded-full border border-black/15 shrink-0"
            style={getKfsIndicatorStyle(kind, court)}
            aria-hidden
          />
          <span>{label.replace(" KFS", "")}</span>
          {counts ? <span className="tabular-nums opacity-80">{counts[kind]}</span> : null}
        </span>
      ))}
    </div>
  );
}
