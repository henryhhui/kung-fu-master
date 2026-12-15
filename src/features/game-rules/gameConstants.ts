/**
 * Kung Fu Quest game constants — point values, arena layout, and team metadata.
 *
 * Point values follow ABU Robocon 2026 Kung Fu Quest scoring (§6):
 *   Weapon assembly = 10 pts; KFS carried into arena = 10 pts (ramp entry event)
 *   Zone 3 top row (A3/B3/C3) = 80 pts, middle = 40 pts, bottom = 30 pts
 *   Zone 2 forest collection is logged for timing only (0 pts until arena entry).
 */

import type { CourtSide } from "@/features/match/types";

/** Zone 3 Tic-Tac-Toe cell definition (rendered top row first). */
export interface ArenaCell {
  label: string;
  row: 1 | 2 | 3;
  points: number;
  index: number; // 0–8 index into arenaGrid
}

export const ARENA_CELLS: ArenaCell[] = [
  { label: "A3", row: 3, points: 80, index: 0 },
  { label: "B3", row: 3, points: 80, index: 1 },
  { label: "C3", row: 3, points: 80, index: 2 },
  { label: "A2", row: 2, points: 40, index: 3 },
  { label: "B2", row: 2, points: 40, index: 4 },
  { label: "C2", row: 2, points: 40, index: 5 },
  { label: "A1", row: 1, points: 30, index: 6 },
  { label: "B1", row: 1, points: 30, index: 7 },
  { label: "C1", row: 1, points: 30, index: 8 },
];

/** Arena cell indices in display order (top row first, A→C left to right — not mirrored per court). */
export function getArenaCellRenderOrder(_court: CourtSide = DEFAULT_COURT): number[] {
  return [0, 1, 2, 3, 4, 5, 6, 7, 8];
}

/** Zone 3 side labels — fixed for every court: left OUT, right IN. */
export function getArenaSideLabels(_court?: CourtSide): { left: "OUT"; right: "IN" } {
  return { left: "OUT", right: "IN" };
}

/** Staff rack slot order left→right — OUT is S1, IN is S4. */
export function getStaffRackRenderOrder(court: CourtSide): number[] {
  return court === "blue" ? [0, 1, 2, 3] : [3, 2, 1, 0];
}

/** Rulebook KFM lines: vertical columns and diagonals only. */
export const KUNG_FU_MASTER_LINES = [
  [0, 3, 6], // column A
  [1, 4, 7], // column B
  [2, 5, 8], // column C
  [0, 4, 8], // diagonal \
  [2, 4, 6], // diagonal /
] as const;

/** Official match duration in seconds (ABU Robocon 2026). */
export const MATCH_DURATION_SECONDS = 180;

/** Zone 1 staff rack slots per court (S1–S4). */
export const STAFF_RACK_SIZE = 4;

/** Zone 1 spearhead rack positions on the physical rack (SP1–SP6). */
export const SPEARHEAD_RACK_SIZE = 6;

/** Max spearheads one team may hold at once (matches staff rack size). */
export const MAX_SPEARHEADS_PER_TEAM = 4;

/** Whether a spearhead slot can be picked (not returned). Staff does not gate pickup. */
export function canPickupSpearheadAtSlot(
  index: number,
  spearheadStates: boolean[],
  _weaponsAssembled: number,
  opponentSpearheads: boolean[],
): boolean {
  if (spearheadStates[index]) return true;
  if (opponentSpearheads[index]) return false;
  const activeSpearheadCount = spearheadStates.filter(Boolean).length;
  return activeSpearheadCount < MAX_SPEARHEADS_PER_TEAM;
}

/** Default court for new matches, login, and layout previews. */
export const DEFAULT_COURT: CourtSide = "blue";
export const COURT_RED_RGB = "rgb(223, 34, 34)";
export const COURT_BLUE_RGB = "rgb(50, 0, 255)";

/** Tailwind classes for court badges on planner and summary cards. */
export function courtBadgeClass(court: CourtSide): string {
  return court === "red"
    ? "border-red-300/80 bg-red-500/10 text-red-700"
    : "border-blue-300/80 bg-blue-500/10 text-blue-700";
}
