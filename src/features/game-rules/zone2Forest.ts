/**
 * Zone 2 forest — collect/return gating (mirrors Zone 3 placement budget rules).
 */

import type { ForestBlock } from "@/features/match/types";

function countCollectedByType(blocks: ForestBlock[], kfsType: "r1" | "r2"): number {
  return blocks.filter((block) => block.kfsType === kfsType && block.collected).length;
}

/**
 * Whether a collected KFS can be returned to its forest block.
 * Blocked when arena placements or logged arena entries would exceed remaining inventory.
 */
export function canReturnForestBlock(
  blockIndex: number,
  blocks: ForestBlock[],
  r1ArenaPlacedCount: number,
  r2ArenaPlacedCount: number,
  kfsArenaEntryCount: number,
): boolean {
  const block = blocks[blockIndex];
  if (!block?.collected || !block.kfsType) return false;

  if (block.kfsType === "fake") return true;

  const r1Collected = countCollectedByType(blocks, "r1");
  const r2Collected = countCollectedByType(blocks, "r2");
  const totalCollected = r1Collected + r2Collected;

  if (block.kfsType === "r1") {
    if (r1Collected <= r1ArenaPlacedCount) return false;
    if (totalCollected - 1 < kfsArenaEntryCount) return false;
    return true;
  }

  if (r2Collected <= r2ArenaPlacedCount) return false;
  if (totalCollected - 1 < kfsArenaEntryCount) return false;
  return true;
}
