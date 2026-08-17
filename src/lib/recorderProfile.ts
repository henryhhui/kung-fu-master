/**
 * Device-local recorder profile (name + verified access).
 * Stored in localStorage so returning visits skip the access-code gate.
 * Migrates once from legacy `trackmaster_recorder_profile`.
 */

const RECORDER_STORAGE_KEY = "kfm_recorder_profile";
const LEGACY_RECORDER_STORAGE_KEY = "trackmaster_recorder_profile";

export interface RecorderProfile {
  name: string;
  verifiedAt: number;
}

function readProfile(key: string): RecorderProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RecorderProfile;
    if (!parsed?.name?.trim()) return null;
    return { name: parsed.name.trim(), verifiedAt: parsed.verifiedAt ?? Date.now() };
  } catch {
    return null;
  }
}

export function getRecorderProfile(): RecorderProfile | null {
  const current = readProfile(RECORDER_STORAGE_KEY);
  if (current) return current;

  const legacy = readProfile(LEGACY_RECORDER_STORAGE_KEY);
  if (!legacy) return null;

  saveRecorderProfile(legacy.name);
  localStorage.removeItem(LEGACY_RECORDER_STORAGE_KEY);
  return getRecorderProfile();
}

export function saveRecorderProfile(name: string): RecorderProfile {
  const profile: RecorderProfile = { name: name.trim(), verifiedAt: Date.now() };
  if (typeof window !== "undefined") {
    localStorage.setItem(RECORDER_STORAGE_KEY, JSON.stringify(profile));
    localStorage.removeItem(LEGACY_RECORDER_STORAGE_KEY);
  }
  return profile;
}

export function isRecorderVerified(): boolean {
  return Boolean(getRecorderProfile()?.name);
}
