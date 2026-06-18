/**
 * Zone 3 arena grid — mirrors dashboard layout per court (red A→C, blue C→A).
 */

import { ARENA_CELLS, getArenaCellRenderOrder } from "@/features/game-rules/gameConstants";
import type { ArenaTeam, CourtSide } from "@/features/match/types";

interface ArenaHistoryGridProps {
  grid?: ArenaTeam[];
  court: CourtSide;
  className?: string;
  showSideLabels?: boolean;
}

export function ArenaHistoryGrid({
  grid = [],
  court,
  className = "",
  showSideLabels = false,
}: ArenaHistoryGridProps) {
  const renderOrder = getArenaCellRenderOrder(court);

  return (
    <div className={`inline-flex flex-col gap-0.5 ${className}`}>
      {showSideLabels && (
        <div className="flex justify-between text-[6px] font-mono uppercase text-muted-foreground/50 px-0.5 leading-none">
          <span>{court === "blue" ? "IN" : "OUT"}</span>
          <span className="opacity-60">{court}</span>
          <span>{court === "blue" ? "OUT" : "IN"}</span>
        </div>
      )}
      <div className="grid grid-cols-3 gap-1 w-fit">
        {renderOrder.map((index) => {
          const cell = ARENA_CELLS[index];
          const occupant = grid[index] ?? null;
          return (
            <div
              key={cell.label}
              className={`w-9 h-9 rounded-md border flex items-center justify-center text-[9px] font-mono font-bold
                ${
                  occupant === "blue"
                    ? "bg-blue-500/15 border-blue-500/30 text-blue-600"
                    : occupant === "red"
                      ? "bg-red-500/15 border-red-500/30 text-red-600"
                      : "bg-muted/40 border-border/60 text-muted-foreground/50"
                }`}
            >
              {cell.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
