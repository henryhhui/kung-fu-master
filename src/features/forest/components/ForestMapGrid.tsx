/**
 * Read-only Zone 2 Meihua Forest grid — used in summary history and layout browsers.
 */

import type { CourtSide, ForestBlock } from "@/features/match/types";
import { ForestBlockLabels } from "@/features/forest/components/ForestBlockLabels";
import type { ForestBlockLabelSize } from "@/features/forest/components/ForestBlockLabels";
import {
  getForestBlockColor,
  getForestBlockRenderOrder,
  getForestSideLabels,
} from "@/features/game-rules/meihuaForest";

interface ForestMapGridProps {
  blocks: ForestBlock[];
  court?: CourtSide;
  compact?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  labelSize?: ForestBlockLabelSize;
  showSideLabels?: boolean;
}

const SIZE_CLASS = {
  sm: "h-6 w-6",
  md: "h-8 w-8",
  lg: "h-11 w-11",
  xl: "h-[3.25rem] w-[3.25rem] sm:h-[4.25rem] sm:w-[4.25rem]",
};

export function ForestMapGrid({
  blocks,
  court = "red",
  compact = false,
  size,
  labelSize,
  showSideLabels,
}: ForestMapGridProps) {
  const resolvedSize = size ?? (compact ? "sm" : "md");
  const gridGap = resolvedSize === "xl" ? "gap-1.5 sm:gap-2" : "gap-0.5";
  const showLabels = showSideLabels ?? !compact;
  const renderOrder = getForestBlockRenderOrder(court);
  const sideLabels = getForestSideLabels(court);

  return (
    <div className="inline-flex flex-col gap-0.5">
      {showLabels && (
        <div className="flex justify-between type-mono-micro uppercase text-muted-foreground/50 px-0.5 leading-none">
          <span>{sideLabels.left}</span>
          <span className="opacity-60">{court}</span>
          <span>{sideLabels.right}</span>
        </div>
      )}
      <div className={`grid grid-cols-3 w-fit ${gridGap}`}>
        {renderOrder.map((blockIndex) => {
          const block = blocks[blockIndex];
          if (!block) return null;
          const blockNumber = blockIndex + 1;
          return (
            <div
              key={blockIndex}
              title={`Block ${blockNumber}: ${block.kfsType ?? "empty"}${block.collected ? " (collected)" : ""}`}
              className={`relative rounded-sm border border-black/20 flex items-center justify-center overflow-hidden ${SIZE_CLASS[resolvedSize]}`}
              style={{ backgroundColor: getForestBlockColor(blockNumber) }}
            >
              <ForestBlockLabels
                blockNumber={blockNumber}
                kfsType={block.kfsType}
                court={court}
                size={labelSize ?? resolvedSize}
                collected={block.collected}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
