/**
 * Recorder profile — device-local metadata (name + access verified).
 * Stored in localStorage so returning visits skip the access-code gate.
 */

const RECORDER_STORAGE_KEY = "trackmaster_recorder_profile";

export interface RecorderProfile {
  name: string;
  verifiedAt: number;
}

export function getRecorderProfile(): RecorderProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(RECORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RecorderProfile;
    if (!parsed?.name?.trim()) return null;
    return { name: parsed.name.trim(), verifiedAt: parsed.verifiedAt ?? Date.now() };
  } catch {
    return null;
  }
}

export function saveRecorderProfile(name: string): RecorderProfile {
  const profile: RecorderProfile = { name: name.trim(), verifiedAt: Date.now() };
  if (typeof window !== "undefined") {
    localStorage.setItem(RECORDER_STORAGE_KEY, JSON.stringify(profile));
  }
  return profile;
}

export function isRecorderVerified(): boolean {
  return Boolean(getRecorderProfile()?.name);
}

export function clearRecorderProfile() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(RECORDER_STORAGE_KEY);
  }
}
