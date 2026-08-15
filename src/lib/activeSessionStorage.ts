/**
 * Remembers the last active match row within this browser tab (navigation + refresh).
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

export function getPersistedActiveSessionId(): string | null {
  return readSessionKey(ACTIVE_SESSION_KEY, LEGACY_ACTIVE_SESSION_KEY);
}

export function persistActiveSessionId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) {
    sessionStorage.setItem(ACTIVE_SESSION_KEY, id);
    sessionStorage.removeItem(LEGACY_ACTIVE_SESSION_KEY);
  } else {
    sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    sessionStorage.removeItem(LEGACY_ACTIVE_SESSION_KEY);
  }
}

/** Court row this recorder owns — stays fixed while viewing the other side. */
export function getPersistedControlledSessionId(): string | null {
  return readSessionKey(CONTROLLED_SESSION_KEY, LEGACY_CONTROLLED_SESSION_KEY);
}

export function persistControlledSessionId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) {
    sessionStorage.setItem(CONTROLLED_SESSION_KEY, id);
    sessionStorage.removeItem(LEGACY_CONTROLLED_SESSION_KEY);
  } else {
    sessionStorage.removeItem(CONTROLLED_SESSION_KEY);
    sessionStorage.removeItem(LEGACY_CONTROLLED_SESSION_KEY);
  }
}

/** Row id to restore after refresh — owned court wins over view-only court. */
export function getPersistedSessionRestoreId(): string | null {
  return getPersistedControlledSessionId() ?? getPersistedActiveSessionId();
}
