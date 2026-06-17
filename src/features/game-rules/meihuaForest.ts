/**
 * Meihua Forest (Zone 2) helpers — block geometry, colours, and scroll cycling.
 *
 * The forest is a 3×4 grid (12 blocks). During setup (before the timer starts),
 * scouts tap blocks to cycle scroll assignments: 3× R1, 4× R2, 1× fake.
 */

import type { CourtSide, ScrollType } from "@/features/match/types";

/** Block indices in dashboard render order (top→bottom, mirrored for blue court). */
export function getForestBlockRenderOrder(court: CourtSide): number[] {
  const rows = [3, 2, 1, 0];
  const columns = court === "blue" ? [2, 1, 0] : [0, 1, 2];
  return rows.flatMap((row) => columns.map((col) => row * 3 + col));
}

/** Interior blocks (0-indexed) where R1 scrolls cannot be placed per game rules. */
export const INTERIOR_BLOCK_INDICES = new Set([4, 7]);

/** Entrance blocks where fake scrolls cannot be placed (blocks 1–3). */
export const ENTRANCE_BLOCK_INDICES = new Set([0, 1, 2]);

/** Blocks eligible for R1 KFS — pathway perimeter, excluding interior blocks 5 & 8. */
export const R1_PATHWAY_BLOCK_INDICES: readonly number[] = Array.from({ length: 12 }, (_, i) => i).filter(
  (index) => !INTERIOR_BLOCK_INDICES.has(index),
);

/** Return the Meihua column height (mm) for a 1-based block number. */
export function getForestBlockHeight(blockNumber: number): 200 | 400 | 600 {
  if (blockNumber <= 4) return 200;
  if (blockNumber <= 8) return 400;
  return 600;
}

/** Background colour for a forest block — varies by position to mirror the physical field. */
export function getForestBlockColor(blockNumber: number): string {
  if ([1, 3, 5, 7, 9, 11].includes(blockNumber)) return "rgb(41, 82, 16)";
  if ([2, 4, 10, 12].includes(blockNumber)) return "rgb(42, 113, 56)";
  if ([6, 8].includes(blockNumber)) return "rgb(152, 166, 80)";
  return "rgb(42, 113, 56)";
}

/** Per-court KFS palette — lighter tints than the court side colour; fake is always red. */
export const KFS_PALETTE = {
  red: {
    r1: "rgb(252, 165, 165)", // red-300 — softer than court red
    r2: "rgb(251, 191, 36)", // amber — original R2
    fake: "rgb(239, 68, 68)",
  },
  blue: {
    r1: "rgb(56, 189, 248)", // sky — original R1
    r2: "rgb(147, 197, 253)", // blue-300 — softer than court blue
    fake: "rgb(239, 68, 68)",
  },
} as const;

/** Indicator dot colour shown at the bottom of a block for its scroll type. */
export function getScrollIndicatorColor(scrollType: ScrollType, court: CourtSide = "red"): string {
  if (!scrollType) return "transparent";
  if (scrollType === "fake") return KFS_PALETTE.red.fake;
  return KFS_PALETTE[court][scrollType];
}

type ActiveScrollType = Exclude<ScrollType, null>;

export function getKfsIndicatorStyle(
  scrollType: ActiveScrollType,
  court: CourtSide = "red",
): { backgroundColor: string } {
  return { backgroundColor: getScrollIndicatorColor(scrollType, court) };
}

/** Tailwind badge classes for dashboard Zone 2 counters. */
export function getKfsBadgeClass(court: CourtSide, kind: "r1" | "r2" | "fake"): string {
  const base = "px-1.5 py-0.5 rounded backdrop-blur-md font-bold border";
  if (kind === "fake") {
    return `${base} bg-red-500/15 text-red-700 border-red-500/30`;
  }
  if (court === "red") {
    if (kind === "r1") return `${base} bg-red-400/20 text-red-800 border-red-400/40`;
    return `${base} bg-amber-500/15 text-amber-900 border-amber-500/30`;
  }
  if (kind === "r1") return `${base} bg-sky-500/15 text-sky-800 border-sky-500/30`;
  return `${base} bg-blue-400/20 text-blue-900 border-blue-400/40`;
}

/**
 * Cycle to the next valid scroll type for a forest block during setup.
 * Respects per-match quotas (3× R1, 4× R2, 1× fake) and placement rules.
 */
export function cycleForestScrollType(
  current: ScrollType,
  blockIndex: number,
  r1Count: number,
  r2Count: number,
  fakeCount: number,
): ScrollType {
  const isEntrance = ENTRANCE_BLOCK_INDICES.has(blockIndex);
  const isInterior = INTERIOR_BLOCK_INDICES.has(blockIndex);

  // Build the list of types this block can cycle through
  const options: ScrollType[] = [null];
  if (!isInterior && (current === "r1" || r1Count < 3)) options.push("r1");
  if (current === "r2" || r2Count < 4) options.push("r2");
  if (!isEntrance && (current === "fake" || fakeCount < 1)) options.push("fake");

  return options[(options.indexOf(current) + 1) % options.length];
}
