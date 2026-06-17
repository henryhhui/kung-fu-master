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

/** Format a session creation timestamp for display in the Hong Kong locale. */
export function formatSessionDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-HK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
