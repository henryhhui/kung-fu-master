/**
 * Tab-scoped session ids (sessionStorage).
 * Keys use the `kfm_` prefix; one-time migrate from older `trackmaster_` keys.
 */

const ACTIVE_SESSION_KEY = "kfm_active_session_id";
const CONTROLLED_SESSION_KEY = "kfm_controlled_session_id";
const LEGACY_ACTIVE_SESSION_KEY = "trackmaster_active_session_id";
const LEGACY_CONTROLLED_SESSION_KEY = "trackmaster_controlled_session_id";

function readSessionKey(currentKey: string, legacyKey: string): string | null {
  if (typeof window === "undefined") return null;
  const current = sessionStorage.getItem(currentKey);
  if (current) return current;
  const legacy = sessionStorage.getItem(legacyKey);
  if (!legacy) return null;
  sessionStorage.setItem(currentKey, legacy);
  sessionStorage.removeItem(legacyKey);
  return legacy;
}

function writeSessionKey(currentKey: string, legacyKey: string, id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) {
    sessionStorage.setItem(currentKey, id);
  } else {
    sessionStorage.removeItem(currentKey);
  }
  sessionStorage.removeItem(legacyKey);
}

/** Court currently shown in the UI. */
export function getPersistedActiveSessionId(): string | null {
  return readSessionKey(ACTIVE_SESSION_KEY, LEGACY_ACTIVE_SESSION_KEY);
}

export function persistActiveSessionId(id: string | null): void {
  writeSessionKey(ACTIVE_SESSION_KEY, LEGACY_ACTIVE_SESSION_KEY, id);
}

/** Court row this recorder owns (writes go here). */
export function getPersistedControlledSessionId(): string | null {
  return readSessionKey(CONTROLLED_SESSION_KEY, LEGACY_CONTROLLED_SESSION_KEY);
}

export function persistControlledSessionId(id: string | null): void {
  writeSessionKey(CONTROLLED_SESSION_KEY, LEGACY_CONTROLLED_SESSION_KEY, id);
}

/** Prefer owned court when restoring after refresh. */
export function getPersistedSessionRestoreId(): string | null {
  return getPersistedControlledSessionId() ?? getPersistedActiveSessionId();
}
