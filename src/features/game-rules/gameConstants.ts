/**
 * Kung Fu Quest game constants — point values, arena layout, and team metadata.
 *
 * Point values follow ABU Robocon 2026 Kung Fu Quest zone scoring:
 *   Zone 3 top row (A3/B3/C3) = 80 pts, middle = 40 pts, bottom = 30 pts
 *   Zone 3 arena-entry milestone is tracked as a separate +10 event in match logs.
 */

import type { CourtSide } from "@/features/match/types";

/** Zone 3 Tic-Tac-Toe cell definition (rendered top row first). */
export interface ArenaCell {
  label: string;
  row: 1 | 2 | 3;
  points: number;
  index: number; // 0–8 index into tttGrid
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

/** Arena cell labels in display order (top row first). */
export function getArenaCellRenderOrder(court: CourtSide): number[] {
  const columns = court === "blue" ? [2, 1, 0] : [0, 1, 2];
  return [0, 1, 2].flatMap((row) => columns.map((col) => row * 3 + col));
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

/** Standard dashboard court colours (red / blue sides). */
export const COURT_RED_RGB = "rgb(223, 34, 34)";
export const COURT_BLUE_RGB = "rgb(50, 0, 255)";
