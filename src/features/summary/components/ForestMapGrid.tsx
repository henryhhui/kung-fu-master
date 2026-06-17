/**
 * Zone 2 Meihua Forest grid — mirrors dashboard layout per court.
 */

import type { CourtSide, ForestBlock } from "@/features/match/types";
import {
  getForestBlockColor,
  getForestBlockRenderOrder,
  getKfsIndicatorStyle,
} from "@/features/game-rules/meihuaForest";

interface ForestMapGridProps {
  blocks: ForestBlock[];
  court?: CourtSide;
  compact?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  showSideLabels?: boolean;
}

const SIZE_CLASS = {
  sm: "h-6 w-6 text-[8px]",
  md: "h-8 w-8 text-[9px]",
  lg: "h-11 w-11 text-xs",
  xl: "h-[3.25rem] w-[3.25rem] sm:h-[4.25rem] sm:w-[4.25rem] text-sm sm:text-base",
};

export function ForestMapGrid({
  blocks,
  court = "red",
  compact = false,
  size,
  showSideLabels,
}: ForestMapGridProps) {
  const resolvedSize = size ?? (compact ? "sm" : "md");
  const cellClass = SIZE_CLASS[resolvedSize];
  const gridGap = resolvedSize === "xl" ? "gap-1.5 sm:gap-2" : "gap-0.5";
  const showLabels = showSideLabels ?? !compact;
  const renderOrder = getForestBlockRenderOrder(court);

  return (
    <div className="inline-flex flex-col gap-0.5">
      {showLabels && (
        <div className="flex justify-between text-[6px] font-mono uppercase text-muted-foreground/50 px-0.5 leading-none">
          <span>{court === "blue" ? "IN" : "OUT"}</span>
          <span className="opacity-60">{court}</span>
          <span>{court === "blue" ? "OUT" : "IN"}</span>
        </div>
      )}
      <div className={`grid grid-cols-3 w-fit ${gridGap}`}>
        {renderOrder.map((blockIndex) => {
          const block = blocks[blockIndex];
          const blockNumber = blockIndex + 1;
          if (!block) return null;
          return (
            <div
              key={blockIndex}
              title={`Block ${blockNumber}: ${block.kfsType ?? "empty"}${block.collected ? " (collected)" : ""}`}
              className={`relative rounded-sm border border-black/20 flex items-center justify-center font-mono font-bold text-white/90 ${cellClass}`}
              style={{ backgroundColor: getForestBlockColor(blockNumber) }}
            >
              {blockNumber}
              {block.kfsType && (
                <span
                  className="absolute bottom-0 left-0 right-0 h-0.5 sm:h-1 rounded-b-sm"
                  style={getKfsIndicatorStyle(block.kfsType, court)}
                />
              )}
              {block.collected && (
                <span className="absolute inset-0 bg-black/35 rounded-sm flex items-center justify-center text-[7px]">
                  ✓
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface CourtToggleProps {
  court: CourtSide;
  onChange: (court: CourtSide) => void;
  className?: string;
}

export function CourtSideToggle({ court, onChange, className = "" }: CourtToggleProps) {
  return (
    <div className={`inline-flex rounded-lg border border-border/70 overflow-hidden ${className}`}>
      {(["red", "blue"] as const).map((side) => (
        <button
          key={side}
          type="button"
          onClick={() => onChange(side)}
          className={`px-3 py-1.5 text-[10px] font-bold uppercase transition-colors ${
            court === side
              ? side === "red"
                ? "bg-red-500 text-white"
                : "bg-blue-600 text-white"
              : "bg-background text-muted-foreground hover:bg-muted/40"
          }`}
        >
          {side}
        </button>
      ))}
    </div>
  );
}
