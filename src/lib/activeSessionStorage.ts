/**
 * Tab-scoped session ids (sessionStorage), keyed with the `kfm_` prefix.
 */

const ACTIVE_SESSION_KEY = "kfm_active_session_id";
const CONTROLLED_SESSION_KEY = "kfm_controlled_session_id";

function readSessionKey(key: string): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(key);
}

function writeSessionKey(key: string, id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) sessionStorage.setItem(key, id);
  else sessionStorage.removeItem(key);
}

/** Court currently shown in the UI. */
export function getPersistedActiveSessionId(): string | null {
  return readSessionKey(ACTIVE_SESSION_KEY);
}

export function persistActiveSessionId(id: string | null): void {
  writeSessionKey(ACTIVE_SESSION_KEY, id);
}

/** Court row this recorder owns (writes go here). */
export function getPersistedControlledSessionId(): string | null {
  return readSessionKey(CONTROLLED_SESSION_KEY);
}

export function persistControlledSessionId(id: string | null): void {
  writeSessionKey(CONTROLLED_SESSION_KEY, id);
}

/** Prefer owned court when restoring after refresh. */
export function getPersistedSessionRestoreId(): string | null {
  return getPersistedControlledSessionId() ?? getPersistedActiveSessionId();
}
