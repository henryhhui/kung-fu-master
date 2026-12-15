/**
 * Device-local recorder profile (saved name).
 * Stored in localStorage so returning visits keep the recorder name.
 */

const RECORDER_STORAGE_KEY = "kfm_recorder_profile";

export interface RecorderProfile {
  name: string;
}

export function getRecorderProfile(): RecorderProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(RECORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string };
    if (!parsed?.name?.trim()) return null;
    return { name: parsed.name.trim() };
  } catch {
    return null;
  }
}

export function saveRecorderProfile(name: string): RecorderProfile {
  const profile: RecorderProfile = { name: name.trim() };
  if (typeof window !== "undefined") {
    localStorage.setItem(RECORDER_STORAGE_KEY, JSON.stringify(profile));
  }
  return profile;
}

/** True when this browser has a saved recorder name. */
export function hasRecorderProfile(): boolean {
  return Boolean(getRecorderProfile()?.name);
}
