/**
 * Interactive Zone 2 map editor — tap blocks to cycle scroll types during setup.
 */

import type { CourtSide, ForestBlock, ScrollType } from "@/features/match/types";
import { ForestBlockLabels } from "@/features/forest/components/ForestBlockLabels";
import {
  cycleForestScrollType,
  getForestBlockColor,
  getForestBlockRenderOrder,
  getForestSideLabels,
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
  const sideLabels = getForestSideLabels(court);
  const r1Count = blocks.filter((b) => b.kfsType === "r1").length;
  const r2Count = blocks.filter((b) => b.kfsType === "r2").length;
  const fakeCount = blocks.filter((b) => b.kfsType === "fake").length;
  const cellClass = size === "lg" ? "h-12 w-12 sm:h-14 sm:w-14" : "h-10 w-10 sm:h-11 sm:w-11";
  const labelSize = size === "lg" ? "lg" : "md";

  return (
    <div className="inline-flex flex-col gap-1">
      <div className="flex justify-between text-[6px] font-mono uppercase text-muted-foreground/50 px-0.5">
        <span>{sideLabels.left}</span>
        <span>{court}</span>
        <span>{sideLabels.right}</span>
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
              className={`relative rounded-md border border-white/15 flex items-center justify-center overflow-hidden shadow-sm transition-transform active:scale-95 disabled:opacity-50 ${cellClass}`}
            >
              <ForestBlockLabels
                blockNumber={blockNumber}
                kfsType={block.kfsType}
                court={court}
                size={labelSize}
              />
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 text-[9px] font-mono justify-center pt-1">
        <span className={court === "red" ? "text-red-600" : "text-cyan-600"}>R1 {r1Count}/3</span>
        <span className={court === "red" ? "text-amber-600" : "text-indigo-600"}>R2 {r2Count}/4</span>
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
