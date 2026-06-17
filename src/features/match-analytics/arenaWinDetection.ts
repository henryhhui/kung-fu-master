/**
 * Kung Fu Master (KFM) win detection for Zone 3.
 *
 * A KFM win occurs when one court side places three KFS on one of the
 * rulebook-defined lines: vertical columns or diagonals.
 */

import type { ArenaTeam } from "@/features/match/types";
import { KUNG_FU_MASTER_LINES } from "@/features/game-rules/gameConstants";

/**
 * Detect a Kung Fu Master win on the Zone 3 arena grid.
 * @returns The winning court side ("red" | "blue"), or null if no win yet.
 */
export function detectKungFuMasterWin(grid: ArenaTeam[]): ArenaTeam {
  for (const [a, b, c] of KUNG_FU_MASTER_LINES) {
    // All three cells must be occupied by the same non-null side
    if (grid[a] && grid[a] === grid[b] && grid[a] === grid[c]) {
      return grid[a];
    }
  }
  return null;
}
