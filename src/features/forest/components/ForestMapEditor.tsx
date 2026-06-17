/**
 * Interactive Zone 2 map editor — tap blocks to cycle scroll types during setup.
 */

import type { CourtSide, ForestBlock, ScrollType } from "@/features/match/types";
import {
  cycleForestScrollType,
  getForestBlockColor,
  getForestBlockRenderOrder,
  getKfsIndicatorStyle,
} from "@/features/game-rules/meihuaForest";

interface ForestMapEditorProps {
  blocks: ForestBlock[];
  court: CourtSide;
  onBlockChange: (index: number, kfsType: ScrollType) => void;
  size?: "md" | "lg";
  disabled?: boolean;
}

export function ForestMapEditor({
  blocks,
  court,
  onBlockChange,
  size = "md",
  disabled = false,
}: ForestMapEditorProps) {
  const renderOrder = getForestBlockRenderOrder(court);
  const r1Count = blocks.filter((b) => b.kfsType === "r1").length;
  const r2Count = blocks.filter((b) => b.kfsType === "r2").length;
  const fakeCount = blocks.filter((b) => b.kfsType === "fake").length;
  const cellClass = size === "lg" ? "h-12 w-12 sm:h-14 sm:w-14 text-sm" : "h-10 w-10 sm:h-11 sm:w-11 text-xs";

  return (
    <div className="inline-flex flex-col gap-1">
      <div className="flex justify-between text-[6px] font-mono uppercase text-muted-foreground/50 px-0.5">
        <span>{court === "blue" ? "IN" : "OUT"}</span>
        <span>{court}</span>
        <span>{court === "blue" ? "OUT" : "IN"}</span>
      </div>
      <div className="grid grid-cols-3 gap-1 w-fit">
        {renderOrder.map((blockIndex) => {
          const block = blocks[blockIndex];
          const blockNumber = blockIndex + 1;
          return (
            <button
              key={blockIndex}
              type="button"
              disabled={disabled}
              onClick={() => {
                const next = cycleForestScrollType(
                  block.kfsType,
                  blockIndex,
                  r1Count,
                  r2Count,
                  fakeCount,
                );
                onBlockChange(blockIndex, next);
              }}
              style={{ backgroundColor: getForestBlockColor(blockNumber) }}
              className={`relative rounded-md border border-white/15 flex items-center justify-center font-bold text-white shadow-sm transition-transform active:scale-95 disabled:opacity-50 ${cellClass}`}
            >
              {blockNumber}
              {block.kfsType && (
                <span
                  className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full"
                  style={getKfsIndicatorStyle(block.kfsType, court)}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 text-[9px] font-mono justify-center pt-1">
        <span className={court === "red" ? "text-red-700" : "text-sky-700"}>R1 {r1Count}/3</span>
        <span className={court === "red" ? "text-amber-800" : "text-blue-800"}>R2 {r2Count}/4</span>
        <span className="text-red-600">Fake {fakeCount}/1</span>
      </div>
    </div>
  );
}

export function createEmptyForestBlocks(): ForestBlock[] {
  return Array.from({ length: 12 }, (_, index) => ({
    kfsType: null,
    collected: false,
    height: index + 1 <= 4 ? 200 : index + 1 <= 8 ? 400 : 600,
  })) as ForestBlock[];
}
