/**
 * Remembers the last active match row within this browser tab (navigation + refresh).
 */

const ACTIVE_SESSION_KEY = "trackmaster_active_session_id";
const CONTROLLED_SESSION_KEY = "trackmaster_controlled_session_id";

export function getPersistedActiveSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACTIVE_SESSION_KEY);
}

export function persistActiveSessionId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) sessionStorage.setItem(ACTIVE_SESSION_KEY, id);
  else sessionStorage.removeItem(ACTIVE_SESSION_KEY);
}

/** Court row this recorder owns — stays fixed while viewing the other side. */
export function getPersistedControlledSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(CONTROLLED_SESSION_KEY);
}

export function persistControlledSessionId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) sessionStorage.setItem(CONTROLLED_SESSION_KEY, id);
  else sessionStorage.removeItem(CONTROLLED_SESSION_KEY);
}

/** Row id to restore after refresh — owned court wins over view-only court. */
export function getPersistedSessionRestoreId(): string | null {
  return getPersistedControlledSessionId() ?? getPersistedActiveSessionId();
}
