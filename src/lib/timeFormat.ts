/**
 * Match and event time formatting (display + parse).
 */

import { isPrepCompleteEvent } from "@/features/match/events/matchEvents";

/** Format elapsed match time as MM:SS.CS. Returns "—" for invalid input. */
export function formatMatchTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
  const centiseconds = Math.floor((seconds % 1) * 100).toString().padStart(2, "0");
  return `${minutes}:${secs}.${centiseconds}`;
}

/** Parse MM:SS or MM:SS.CS from history edits; returns null if invalid. */
export function parseMatchTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const minutes = Number.parseInt(match[1], 10);
  const seconds = Number.parseInt(match[2], 10);
  if (seconds >= 60 || !Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
  const centiseconds = match[3] ? Number.parseInt(match[3].padEnd(2, "0").slice(0, 2), 10) : 0;
  if (!Number.isFinite(centiseconds)) return null;
  return minutes * 60 + seconds + centiseconds / 100;
}

/** Session creation timestamp (Hong Kong locale). */
export function formatSessionDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-HK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Event log label — "Setup" during prep, otherwise match clock. */
export function formatEventMatchTime(matchTime: number, type: string): string {
  if (isPrepCompleteEvent(type) || type.startsWith("Z0")) return "Setup";
  if (matchTime <= 0 && (type.includes("STAFF") || type.includes("SPEAR") || type.includes("PREP"))) {
    return "Setup";
  }
  return formatMatchTime(matchTime);
}

export function getEventZone(type: string, description: string): "Z0" | "Z1" | "Z2" | "Z3" | null {
  const source = description.trim() || type;
  if (source.startsWith("Z0") || isPrepCompleteEvent(type)) return "Z0";
  if (source.startsWith("Z1") || type.startsWith("Z1_")) return "Z1";
  if (source.startsWith("Z2") || type.startsWith("Z2_")) return "Z2";
  if (source.startsWith("Z3") || type.startsWith("Z3_") || type.startsWith("KFM")) return "Z3";
  return null;
}
