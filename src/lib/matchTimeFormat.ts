/**
 * Shared formatting utilities for match times and session timestamps.
 */

/** Format elapsed match time as MM:SS.CS (centiseconds). Returns "—" for invalid input. */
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

/** Format a session creation timestamp for display in the Hong Kong locale. */
export function formatSessionDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-HK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
