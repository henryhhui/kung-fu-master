/**
 * Meihua Forest (Zone 2) helpers — block geometry, colours, and scroll cycling.
 *
 * The forest is a 3×4 grid (12 blocks). During opponent KFS setup (1-minute setup),
 * recorders place 8 KFS per ABU Robocon 2026 §3.3.3–3.3.5 / §4.1:
 * 3× R1 (pathway), 4× R2 (any vacant), 1× Fake (not entrance 1–3).
 * Tap cycle: R1 → R2 → F → blank → R1… (illegal options skipped).
 */

import type { CourtSide, ScrollType } from "@/features/match/types";

/** Column order left→right — red IN 3,2,1 OUT; blue OUT 1,2,3 IN. */
export function getForestColumnOrder(court: CourtSide): readonly [number, number, number] {
  return court === "red" ? [2, 1, 0] : [0, 1, 2];
}

/** Side labels for Zone 2 — aligned with Zone 1 staff rack per court. */
export function getForestSideLabels(court: CourtSide): { left: "IN" | "OUT"; right: "IN" | "OUT" } {
  return court === "blue" ? { left: "OUT", right: "IN" } : { left: "IN", right: "OUT" };
}

/** Block indices in dashboard render order (top→bottom, entrance row 1–3 left→right). */
export function getForestBlockRenderOrder(court: CourtSide): number[] {
  const rows = [3, 2, 1, 0];
  const columns = getForestColumnOrder(court);
  return rows.flatMap((row) => columns.map((col) => row * 3 + col));
}

/** Interior blocks (0-indexed) where R1 scrolls cannot be placed — rulebook blocks 5 & 8. */
export const INTERIOR_BLOCK_INDICES = new Set([4, 7]);

/** Entrance blocks where Fake KFS cannot be placed — rulebook blocks 1–3 (§3.3.5 / §4.1.4). */
export const ENTRANCE_BLOCK_INDICES = new Set([0, 1, 2]);

/** Blocks eligible for R1 KFS — pathway perimeter adjacent to Pathway (§3.3.3). */
export const R1_PATHWAY_BLOCK_INDICES: readonly number[] = Array.from({ length: 12 }, (_, i) => i).filter(
  (index) => !INTERIOR_BLOCK_INDICES.has(index),
);

/** §3.3.3 — R1 KFS only on pathway / boundary blocks (not interior 5 & 8). */
export function canPlaceR1OnBlock(blockIndex: number): boolean {
  return !INTERIOR_BLOCK_INDICES.has(blockIndex);
}

/** §3.3.5 / §4.1.4 — Fake KFS not on entrance blocks 1–3. */
export function canPlaceFakeOnBlock(blockIndex: number): boolean {
  return !ENTRANCE_BLOCK_INDICES.has(blockIndex);
}

/** §3.3.4 — R2 KFS on any forest block. */
export function canPlaceR2OnBlock(_blockIndex: number): boolean {
  return true;
}

/** Return the Meihua column height (mm) for a 1-based block number. */
export function getForestBlockHeight(blockNumber: number): 200 | 400 | 600 {
  if (blockNumber <= 4) return 200;
  if (blockNumber <= 8) return 400;
  return 600;
}

/** Background colour for a forest block — varies by position to mirror the physical field. */
export function getForestBlockColor(blockNumber: number): string {
  if ([2, 4, 10, 12].includes(blockNumber)) return "rgb(41, 82, 16)";
  if ([1, 3, 5, 7, 9, 11].includes(blockNumber)) return "rgb(42, 113, 56)";
  if ([6, 8].includes(blockNumber)) return "rgb(152, 166, 80)";
  return "rgb(42, 113, 56)";
}

/** Standard red for fake KFS on every court. */
export const KFS_FAKE_COLOR = "rgb(239, 68, 68)"; // red-500

/** Per-court KFS bar colours — high contrast pairs; readable beside white labels on green blocks. */
export const KFS_PALETTE = {
  red: {
    r1: "rgb(239, 68, 68)", // red-500
    r2: "rgb(245, 158, 11)", // amber-500 — warm gold, distinct from R1
    fake: KFS_FAKE_COLOR,
  },
  blue: {
    r1: "rgb(34, 211, 238)", // cyan-400 — bright aqua
    r2: "rgb(99, 102, 241)", // indigo-500 — deep violet-blue
    fake: KFS_FAKE_COLOR,
  },
} as const;

/** Short label for scroll type on forest block buttons. */
export function getForestScrollLabel(scrollType: ScrollType): string | null {
  if (scrollType === "r1") return "R1";
  if (scrollType === "r2") return "R2";
  if (scrollType === "fake") return "F";
  return null;
}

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
    if (kind === "r1") return `${base} bg-red-500/20 text-red-900 border-red-500/40`;
    return `${base} bg-amber-500/20 text-amber-950 border-amber-500/40`;
  }
  if (kind === "r1") return `${base} bg-cyan-400/20 text-cyan-950 border-cyan-500/40`;
  return `${base} bg-indigo-500/20 text-indigo-950 border-indigo-500/40`;
}

/**
 * Cycle forest block KFS on click during setup (§4.1 / §3.3.3–3.3.5).
 *
 * Tap order: R1 → R2 → F → blank → R1 → …
 * Skips options that break placement rules or match quotas so a wrong press
 * can still be cleared (blank) and re-selected.
 *
 * Rules:
 * - 3× R1 on pathway / boundary blocks adjacent to Pathway (not interior 5 & 8)
 * - 4× R2 on any vacant forest blocks
 * - 1× Fake on any vacant block except entrance 1–3
 * - One KFS per block
 */
export function cycleForestScrollType(
  current: ScrollType,
  blockIndex: number,
  r1Count: number,
  r2Count: number,
  fakeCount: number,
): ScrollType {
  // Counts on other blocks — this cell’s current type is freeable when replacing.
  const r1Others = current === "r1" ? Math.max(0, r1Count - 1) : r1Count;
  const r2Others = current === "r2" ? Math.max(0, r2Count - 1) : r2Count;
  const fakeOthers = current === "fake" ? Math.max(0, fakeCount - 1) : fakeCount;

  const ring: ScrollType[] = [];
  // §3.3.3 — R1 only on pathway / boundary (not blocks 5 & 8)
  if (canPlaceR1OnBlock(blockIndex) && r1Others < 3) ring.push("r1");
  // §3.3.4 — R2 on any vacant forest block
  if (canPlaceR2OnBlock(blockIndex) && r2Others < 4) ring.push("r2");
  // §3.3.5 / §4.1.4 — Fake not on entrance 1–3
  if (canPlaceFakeOnBlock(blockIndex) && fakeOthers < 1) ring.push("fake");
  // Always allow blank so the loop recovers from a wrong selection
  ring.push(null);

  const idx = ring.indexOf(current);
  if (idx === -1) return ring[0] ?? null;
  return ring[(idx + 1) % ring.length] ?? null;
}
