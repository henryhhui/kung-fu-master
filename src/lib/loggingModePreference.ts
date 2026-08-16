/**
 * Device preference for new-match logging mode (local / practice / international).
 */

import {
  DEFAULT_LOGGING_MODE,
  isLoggingMode,
  type LoggingMode,
} from "@/features/match/loggingMode";

const STORAGE_KEY = "kfm_logging_mode";

export function getLoggingModePreference(): LoggingMode {
  if (typeof window === "undefined") return DEFAULT_LOGGING_MODE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (isLoggingMode(raw)) return raw;
  } catch {
    /* ignore */
  }
  return DEFAULT_LOGGING_MODE;
}

export function saveLoggingModePreference(mode: LoggingMode): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}
