/**
 * Logging context for match data — local contest, practice, or international.
 */

export const LOGGING_MODES = ["local", "practice", "international"] as const;
export type LoggingMode = (typeof LOGGING_MODES)[number];

export const DEFAULT_LOGGING_MODE: LoggingMode = "international";

export const LOGGING_MODE_LABELS: Record<LoggingMode, string> = {
  local: "Local",
  practice: "Practice",
  international: "International",
};

/** Compact header / filter labels. */
export const LOGGING_MODE_SHORT_LABELS: Record<LoggingMode, string> = {
  local: "Local",
  practice: "Practice",
  international: "Intl",
};

export function isLoggingMode(value: unknown): value is LoggingMode {
  return typeof value === "string" && (LOGGING_MODES as readonly string[]).includes(value);
}

/** Coerce unknown / legacy values onto LoggingMode. */
export function normalizeLoggingMode(raw: unknown): LoggingMode {
  if (isLoggingMode(raw)) return raw;
  return DEFAULT_LOGGING_MODE;
}
