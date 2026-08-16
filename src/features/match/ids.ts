/**
 * Match ID helpers — Kung Fu Master themed ids shared by both court recorders.
 *
 * Format: `KFM-YYMMDD-NN` (e.g. KFM-260823-01)
 * - KFM — ABU Robocon 2026 theme "Kung Fu Master"
 * - YYMMDD — match day (local venue date) for daily uniqueness
 * - NN — sequence on that day (01, 02, …) when multiple runs share a field
 *
 * Per-court storage row: `KFM-260823-01__red` | `__blue` (one recorder per court).
 * The match id itself is immutable — copy/share via clipboard only.
 */

import type { CourtSide } from "@/features/match/types";

const ID_SEPARATOR = "__";

/** Shown as placeholder in match ID join fields. */
export const DEFAULT_MATCH_ID_HINT = "KFM-260823";

/** Build row primary key: `KFM-260611-01__red` */
export function buildRecorderRowId(matchId: string, court: CourtSide): string {
  return `${matchId}${ID_SEPARATOR}${court}`;
}

export function parseMatchIdFromRowId(rowId: string): string {
  const separatorIndex = rowId.lastIndexOf(ID_SEPARATOR);
  if (separatorIndex === -1) return rowId;
  return rowId.slice(0, separatorIndex);
}

export function parseCourtFromRowId(rowId: string): CourtSide | null {
  if (rowId.endsWith(`${ID_SEPARATOR}red`)) return "red";
  if (rowId.endsWith(`${ID_SEPARATOR}blue`)) return "blue";
  return null;
}

export function oppositeCourt(court: CourtSide): CourtSide {
  return court === "red" ? "blue" : "red";
}

/** Normalize user input when joining an existing match. */
export function normalizeMatchIdInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Generate ids like `KFM-260611-01` (theme + YYMMDD + daily sequence).
 */
export function generateMatchId(existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  const now = new Date();
  const datePart = [
    now.getFullYear().toString().slice(2),
    (now.getMonth() + 1).toString().padStart(2, "0"),
    now.getDate().toString().padStart(2, "0"),
  ].join("");

  let sequence = 1;
  let candidate = `KFM-${datePart}-${sequence.toString().padStart(2, "0")}`;
  while (used.has(candidate)) {
    sequence += 1;
    candidate = `KFM-${datePart}-${sequence.toString().padStart(2, "0")}`;
  }
  return candidate;
}
