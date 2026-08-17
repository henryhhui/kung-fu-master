/**
 * Match session state — Supabase cloud sync with Realtime.
 *
 * Collaborative model:
 * - Shared `matchId` (e.g. KFM-260611-01) links two recorders.
 * - Red recorder → row id `KFM-260611-01__red`, Blue → `KFM-260611-01__blue`.
 * - Zone 3 arena (by cell index) and timer sync live between browsers.
 * - Spearhead rack is per-court (shared physical rack shown with opponent picks grayed).
 */

import { createContext, useContext, createElement, useState, useEffect, useCallback, useRef, useMemo, type ReactNode } from "react";
import type { ArenaTeam, CourtSide, ForestBlock, MatchSession, TimeEvent } from "@/features/match/types";
import { DEFAULT_COURT, MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import { clearTeamPayload, sessionHasTeam, teamSelectPayload } from "@/features/game-rules/teamRoster";
import {
  createSession,
  getSiblingSession,
  getCourtSession,
  getLateJoinBlockReason,
  isMatchClockActiveForMatch,
  isPairedMatch,
  mergeSharedFields,
  mergeSessionFromRemote,
  mergeOpponentSessionFromRemote,
  migrateSession,
  pickSharedFields,
  shouldPersistSessionToCloud,
  sumEventPoints,
} from "@/features/match/storage";
import { buildRecorderRowId, oppositeCourt, parseMatchIdFromRowId, generateMatchId } from "@/features/match/ids";
import { mapDbRowToSession, mapSessionToDbRow } from "@/features/match-session/supabaseMapper";
import { isSupabaseEnabled, SUPABASE_TABLE } from "@/lib/supabaseConfig";
import { supabase } from "@/lib/supabaseClient";
import type { MatchTimerState } from "@/features/match-timer/matchTimerState";
import { resolveMatchTimerHost } from "@/features/match-timer/matchTimerState";
import { recordersForClaimedCourt, replaceRecorderName } from "@/features/match/recorders";
import { getRecorderProfile, isRecorderVerified, saveRecorderProfile } from "@/lib/recorderProfile";
import { getPersistedActiveSessionId, getPersistedControlledSessionId, getPersistedSessionRestoreId, persistActiveSessionId, persistControlledSessionId } from "@/lib/activeSessionStorage";
import { resetMatchTimerState, endMatchClock } from "@/features/match-timer/matchTimerState";
import type { LoggingMode } from "@/features/match/loggingMode";
import { getLoggingModePreference, saveLoggingModePreference } from "@/lib/loggingModePreference";
import { UI } from "@/lib/uiCopy";

export type SyncStatus = "offline" | "connecting" | "live";

function upsertSessionsList(previous: MatchSession[], session: MatchSession): MatchSession[] {
  const without = previous.filter((entry) => entry.id !== session.id);
  return [session, ...without];
}

function resolveHostTimerForSession(session: MatchSession, allSessions: MatchSession[]): MatchTimerState {
  const red = allSessions.find((entry) => entry.matchId === session.matchId && entry.court === "red");
  const blue = allSessions.find((entry) => entry.matchId === session.matchId && entry.court === "blue");
  return resolveMatchTimerHost(red, blue, session.matchTimer);
}

function createEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Row this recorder owns — used for writes even if the UI is viewing the other court. */
function resolveWritableSession(
  sessions: MatchSession[],
  active: MatchSession | null,
): MatchSession | null {
  const controlledId = getPersistedControlledSessionId();
  if (controlledId) {
    const owned = sessions.find((entry) => entry.id === controlledId);
    if (owned) return owned;
  }
  return active;
}

function useMatchSessionState() {
  const [sessions, setSessions] = useState<MatchSession[]>([]);
  const [activeSession, setActiveSession] = useState<MatchSession | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isSupabaseEnabled() ? "connecting" : "offline");
  const [syncHint, setSyncHint] = useState<string | null>(
    isSupabaseEnabled() ? null : UI.cloudRequired,
  );

  const activeSessionRef = useRef<MatchSession | null>(null);
  const sessionsRef = useRef<MatchSession[]>([]);
  const syncStatusRef = useRef<SyncStatus>(syncStatus);
  const hydrateInFlightRef = useRef(false);
  /** Debounce rapid zone clicks into fewer Supabase upserts. */
  const pendingPersistRef = useRef<Map<string, { session: MatchSession; syncShared: boolean; writeSeq: number }>>(new Map());
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localWriteSeqRef = useRef(0);
  const latestWriteSeqByIdRef = useRef<Map<string, number>>(new Map());
  const ackedWriteSeqByIdRef = useRef<Map<string, number>>(new Map());
  const [sessionBootstrapComplete, setSessionBootstrapComplete] = useState(false);
  const [controlledSessionId, setControlledSessionId] = useState<string | null>(() =>
    getPersistedControlledSessionId(),
  );

  const claimControlledSession = useCallback((session: MatchSession) => {
    persistControlledSessionId(session.id);
    setControlledSessionId(session.id);
  }, []);

  const collectUsedMatchIds = useCallback(async (): Promise<Set<string>> => {
    const used = new Set(sessionsRef.current.map((session) => session.matchId));
    if (!isSupabaseEnabled()) return used;

    const { data, error } = await supabase.from(SUPABASE_TABLE).select("id");
    if (error) {
      console.warn("Match id listing failed:", error.message);
      return used;
    }
    for (const row of data ?? []) {
      const id = row.id;
      if (typeof id === "string") used.add(parseMatchIdFromRowId(id));
    }
    return used;
  }, []);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    syncStatusRef.current = syncStatus;
  }, [syncStatus]);

  useEffect(() => {
    persistActiveSessionId(activeSession?.id ?? null);
  }, [activeSession?.id]);

  const persistSessionRemote = useCallback(
    async (session: MatchSession, options?: { reportError?: boolean }) => {
      if (!isSupabaseEnabled()) {
        return { ok: false as const, message: "Cloud database not configured." };
      }

      if (!shouldPersistSessionToCloud(session, sessionsRef.current)) {
        return { ok: true as const };
      }

      const { error } = await supabase
        .from(SUPABASE_TABLE)
        .upsert(mapSessionToDbRow(session), { onConflict: "id" });

      if (error) {
        console.error("Supabase upsert failed:", error.message, session.id);
        if (options?.reportError) {
          setSyncHint(error.message);
        }
        return { ok: false as const, message: error.message };
      }

      setSyncStatus("live");
      if (options?.reportError) {
        setSyncHint(null);
      }
      return { ok: true as const };
    },
    [],
  );

  const syncSharedFieldsToSibling = useCallback(async (session: MatchSession) => {
    if (!isSupabaseEnabled()) return;

    const sibling = getSiblingSession(sessionsRef.current, session);
    if (!sibling) return;
    if (!shouldPersistSessionToCloud(sibling, sessionsRef.current)) return;

    const siblingId = buildRecorderRowId(session.matchId, oppositeCourt(session.court));
    const sharedPatch = {
      ttt_grid: session.tttGrid,
      match_finished: session.matchFinished,
      match_timer: session.matchTimer,
      opponent_score: session.totalPoints,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from(SUPABASE_TABLE).update(sharedPatch).eq("id", siblingId);
    if (error) {
      console.warn("Shared-field sync to sibling failed:", error.message);
    }
  }, []);

  const flushPendingPersists = useCallback(() => {
    if (persistTimerRef.current != null) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const pending = Array.from(pendingPersistRef.current.values());
    pendingPersistRef.current.clear();
    for (const { session, syncShared, writeSeq } of pending) {
      void persistSessionRemote(session).then((result) => {
        if (result.ok) {
          const acked = ackedWriteSeqByIdRef.current.get(session.id) ?? 0;
          if (writeSeq >= acked) {
            ackedWriteSeqByIdRef.current.set(session.id, writeSeq);
          }
        }
      });
      if (syncShared) void syncSharedFieldsToSibling(session);
    }
  }, [persistSessionRemote, syncSharedFieldsToSibling]);

  const schedulePersist = useCallback(
    (session: MatchSession, syncShared: boolean, writeSeq: number) => {
      const previous = pendingPersistRef.current.get(session.id);
      pendingPersistRef.current.set(session.id, {
        session,
        syncShared: Boolean(previous?.syncShared) || syncShared,
        writeSeq: Math.max(previous?.writeSeq ?? 0, writeSeq),
      });
      if (persistTimerRef.current != null) clearTimeout(persistTimerRef.current);
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        flushPendingPersists();
      }, 80);
    },
    [flushPendingPersists],
  );

  useEffect(() => {
    return () => {
      flushPendingPersists();
    };
  }, [flushPendingPersists]);

  const fetchAllSessionsRemote = useCallback(async () => {
    if (!isSupabaseEnabled()) return;

    setSyncStatus("connecting");
    const { data, error } = await supabase
      .from(SUPABASE_TABLE)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase fetch failed:", error.message);
      setSyncStatus("offline");
      setSyncHint(
        `${error.message}\n\nCheck Supabase connection and database tables.`,
      );
      return;
    }

    const mapped = (data ?? []).map((row) => mapDbRowToSession(row as Record<string, unknown>));
    sessionsRef.current = mapped;
    setSessions(mapped);
    setSyncStatus("live");
    setSyncHint(null);
  }, []);

  useEffect(() => {
    if (isSupabaseEnabled()) {
      void fetchAllSessionsRemote();
    }
  }, [fetchAllSessionsRemote]);

  useEffect(() => {
    if (!isSupabaseEnabled()) return;

    const channel = supabase
      .channel("kung-fu-master-match-sessions")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: SUPABASE_TABLE },
        (payload) => {
          const row = (payload.new ?? payload.old) as Record<string, unknown> | null;
          if (!row?.id) return;

          const incoming = mapDbRowToSession(row);
          setSessions((previous) => {
            const existing = previous.find((entry) => entry.id === incoming.id);
            const controlledId = getPersistedControlledSessionId();
            const latestWrite = latestWriteSeqByIdRef.current.get(incoming.id) ?? 0;
            const ackedWrite = ackedWriteSeqByIdRef.current.get(incoming.id) ?? 0;
            const hasUnackedLocalWrites = latestWrite > ackedWrite;
            const mergedIncoming = existing
              ? incoming.id === controlledId
                ? mergeSessionFromRemote(existing, incoming, {
                    preferLocalShared: hasUnackedLocalWrites || pendingPersistRef.current.has(incoming.id),
                  })
                : mergeOpponentSessionFromRemote(existing, incoming)
              : incoming;
            const next = upsertSessionsList(previous, mergedIncoming);
            setSyncStatus("live");

            const current = activeSessionRef.current;
            if (!current) return next;

            if (mergedIncoming.id === current.id) {
              activeSessionRef.current = mergedIncoming;
              setActiveSession(mergedIncoming);
              return next;
            }

            if (mergedIncoming.matchId === current.matchId && mergedIncoming.court !== current.court) {
              const red = next.find((entry) => entry.matchId === current.matchId && entry.court === "red");
              const blue = next.find((entry) => entry.matchId === current.matchId && entry.court === "blue");
              // Opponent row update — take their shared fields, but keep our arena cells if we still have unacked local writes.
              const preferLocalShared =
                (latestWriteSeqByIdRef.current.get(current.id) ?? 0) >
                  (ackedWriteSeqByIdRef.current.get(current.id) ?? 0) ||
                pendingPersistRef.current.has(current.id);
              const sharedFromOpponent = pickSharedFields(mergedIncoming);
              const merged = mergeSharedFields(current, {
                ...sharedFromOpponent,
                tttGrid: preferLocalShared
                  ? current.tttGrid.map((cell, index) => {
                      const remoteCell = mergedIncoming.tttGrid[index] ?? null;
                      if (cell === remoteCell) return cell;
                      if (cell == null) return remoteCell;
                      if (remoteCell == null) return cell;
                      return cell;
                    }) as MatchSession["tttGrid"]
                  : sharedFromOpponent.tttGrid,
              });
              const matchTimer = resolveMatchTimerHost(red, blue, merged.matchTimer);
              const withOpponent = {
                ...merged,
                matchTimer,
                opponentScore: mergedIncoming.totalPoints,
                opponentTeam: mergedIncoming.team ?? mergedIncoming.university ?? merged.opponentTeam,
              };
              activeSessionRef.current = withOpponent;
              setActiveSession(withOpponent);
            }

            return next;
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setSyncStatus("live");
          setSyncHint(null);
        }
        if (status === "CHANNEL_ERROR") {
          setSyncHint("Realtime channel disconnected — data may be stale until refresh.");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  /**
   * Centralized session writer:
   * - updates local active/sessions state
   * - persists to Supabase
   * - optionally mirrors shared fields to sibling court row
   */
  const updateActiveSession = useCallback(
    (updated: MatchSession, options?: { syncShared?: boolean }) => {
      const writeSeq = ++localWriteSeqRef.current;
      latestWriteSeqByIdRef.current.set(updated.id, writeSeq);

      const nextSessions = upsertSessionsList(sessionsRef.current, updated);
      // Keep ref in sync immediately so back-to-back updates don't overwrite each other.
      sessionsRef.current = nextSessions;
      setSessions(nextSessions);

      const viewing = activeSessionRef.current;
      if (!viewing || viewing.id === updated.id) {
        activeSessionRef.current = updated;
        setActiveSession(updated);
      } else if (viewing.matchId === updated.matchId) {
        // Viewing the other court — refresh shared fields without changing view.
        const sibling = updated.id !== viewing.id ? updated : getSiblingSession(nextSessions, viewing);
        const merged = mergeSharedFields(viewing, pickSharedFields(updated));
        const red = nextSessions.find((entry) => entry.matchId === viewing.matchId && entry.court === "red");
        const blue = nextSessions.find((entry) => entry.matchId === viewing.matchId && entry.court === "blue");
        const withShared = {
          ...merged,
          matchTimer: resolveMatchTimerHost(red, blue, merged.matchTimer),
          opponentScore: sibling?.totalPoints ?? merged.opponentScore,
          opponentTeam: sibling?.team ?? sibling?.university ?? merged.opponentTeam,
        };
        activeSessionRef.current = withShared;
        setActiveSession(withShared);
      }

      if (isSupabaseEnabled()) {
        schedulePersist(updated, options?.syncShared !== false, writeSeq);
      } else {
        ackedWriteSeqByIdRef.current.set(updated.id, writeSeq);
      }
    },
    [schedulePersist],
  );

  /** Host: create a new match on the chosen court (generates match id if omitted). */
  const createMatch = useCallback(
    async (court: CourtSide, recorder?: string, matchId?: string, mode?: LoggingMode) => {
      if (!isSupabaseEnabled()) {
        setSyncStatus("offline");
        setSyncHint(UI.cloudRequired);
        return { ok: false as const, reason: "Cloud database not configured." };
      }

      const loggingMode = mode ?? getLoggingModePreference();
      saveLoggingModePreference(loggingMode);

      const usedMatchIds = await collectUsedMatchIds();
      const session = createSession({
        court,
        recorder,
        matchId: matchId ?? generateMatchId(usedMatchIds),
        mode: loggingMode,
        existingSessions: sessionsRef.current,
      });

      const saved = await persistSessionRemote(session, { reportError: true });
      if (!saved.ok) {
        return { ok: false as const, reason: saved.message ?? "Could not save session to cloud." };
      }

      activeSessionRef.current = session;
      setActiveSession(session);
      setSessions((previous) => upsertSessionsList(previous, session));
      claimControlledSession(session);
      return { ok: true as const, session };
    },
    [persistSessionRemote, claimControlledSession, collectUsedMatchIds],
  );
  const hydratePersistedSession = useCallback(async () => {
    if (activeSessionRef.current || hydrateInFlightRef.current) return;
    if (!isSupabaseEnabled()) return;
    if (syncStatusRef.current === "connecting") return;
    if (!isRecorderVerified()) return;

    const preferredId = getPersistedSessionRestoreId();
    if (preferredId) {
      hydrateInFlightRef.current = true;
      try {
        let session = sessionsRef.current.find((entry) => entry.id === preferredId);

        if (!session) {
          const { data, error } = await supabase
            .from(SUPABASE_TABLE)
            .select("*")
            .eq("id", preferredId)
            .maybeSingle();

          if (error) {
            console.warn("Persisted session fetch failed:", error.message);
            return;
          }

          if (data) {
            session = migrateSession(mapDbRowToSession(data as Record<string, unknown>));
            const next = upsertSessionsList(sessionsRef.current, session);
            sessionsRef.current = next;
            setSessions(next);
          }
        }

        if (session) {
          activeSessionRef.current = session;
          setActiveSession(session);
          const controlledId = getPersistedControlledSessionId();
          if (controlledId && sessionsRef.current.some((entry) => entry.id === controlledId)) {
            setControlledSessionId(controlledId);
          } else {
            claimControlledSession(session);
          }
          return;
        }

        const { data: stillExists } = await supabase
          .from(SUPABASE_TABLE)
          .select("id")
          .eq("id", preferredId)
          .maybeSingle();
        if (stillExists) return;

        if (getPersistedControlledSessionId() === preferredId) {
          persistControlledSessionId(null);
          setControlledSessionId(null);
        }
        if (getPersistedActiveSessionId() === preferredId) {
          persistActiveSessionId(null);
        }
      } finally {
        hydrateInFlightRef.current = false;
      }
    }
  }, [claimControlledSession]);

  useEffect(() => {
    if (activeSession) return;

    if (!isRecorderVerified() || !isSupabaseEnabled()) {
      setSessionBootstrapComplete(true);
      return;
    }
    if (syncStatus === "connecting") {
      setSessionBootstrapComplete(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      await hydratePersistedSession();
      if (!cancelled) setSessionBootstrapComplete(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSession, syncStatus, hydratePersistedSession]);

  /** Join an existing match on red or blue court (creates court row if host already started). */
  const joinMatch = useCallback(
    async (matchId: string, court: CourtSide, recorder?: string) => {
      if (!isSupabaseEnabled()) {
        return { ok: false as const, reason: "Cloud database not configured." };
      }

      const sessionId = buildRecorderRowId(matchId, court);
      const siblingCourt = oppositeCourt(court);
      const siblingId = buildRecorderRowId(matchId, siblingCourt);
      const existingLocal = sessionsRef.current.find((session) => session.id === sessionId);
      const localSibling = sessionsRef.current.find((session) => session.id === siblingId);

      const { data: remoteRow, error } = await supabase
        .from(SUPABASE_TABLE)
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (error) {
        console.error("Join match fetch failed:", error.message);
        return { ok: false as const, reason: error.message };
      }

      const { data: siblingRow } = await supabase
        .from(SUPABASE_TABLE)
        .select("*")
        .eq("id", siblingId)
        .maybeSingle();

      const courtRowHint = remoteRow
        ? mapDbRowToSession(remoteRow as Record<string, unknown>)
        : existingLocal;
      const siblingHint = siblingRow
        ? mapDbRowToSession(siblingRow as Record<string, unknown>)
        : localSibling;

      const blockReason = getLateJoinBlockReason(
        sessionsRef.current,
        matchId,
        courtRowHint,
        siblingHint,
        {
          targetSessionId: sessionId,
          controlledSessionId: getPersistedControlledSessionId(),
        },
      );
      if (blockReason) {
        return { ok: false as const, reason: blockReason };
      }

      if (existingLocal) {
        const recorderName = recorder ?? getRecorderProfile()?.name;
        const session = migrateSession({
          ...existingLocal,
          recorders: recordersForClaimedCourt(existingLocal, recorderName, siblingHint),
        });
        activeSessionRef.current = session;
        setActiveSession(session);
        persistActiveSessionId(session.id);
        setSessions((previous) => upsertSessionsList(previous, session));
        claimControlledSession(session);
        void persistSessionRemote(session);
        return { ok: true as const, session };
      }

      if (remoteRow) {
        const mapped = mapDbRowToSession(remoteRow as Record<string, unknown>);
        const recorderName = recorder ?? getRecorderProfile()?.name;
        const session = migrateSession({
          ...mapped,
          recorders: recordersForClaimedCourt(mapped, recorderName, siblingHint),
        });
        activeSessionRef.current = session;
        setActiveSession(session);
        persistActiveSessionId(session.id);
        setSessions((previous) => upsertSessionsList(previous, session));
        claimControlledSession(session);
        void persistSessionRemote(session);
        return { ok: true as const, session };
      }

      const sharedTemplate = siblingHint ? pickSharedFields(siblingHint) : undefined;

      const session = migrateSession(
        createSession({
          court,
          recorder,
          matchId,
          existingSessions: sessionsRef.current,
          sharedTemplate,
        }),
      );

      const saved = await persistSessionRemote(session, { reportError: true });
      if (!saved.ok) {
        return { ok: false as const, reason: saved.message ?? "Could not save session to cloud." };
      }

      activeSessionRef.current = session;
      setActiveSession(session);
      persistActiveSessionId(session.id);
      setSessions((previous) => upsertSessionsList(previous, session));
      claimControlledSession(session);
      return { ok: true as const, session };
    },
    [persistSessionRemote, claimControlledSession],
  );

  const loadSession = useCallback(
    (id: string, options?: { claimControlled?: boolean }) => {
      const raw = sessionsRef.current.find((entry) => entry.id === id);
      if (!raw) return;
      const session = migrateSession(raw);
      activeSessionRef.current = session;
      setActiveSession(session);
      persistActiveSessionId(session.id);
      if (options?.claimControlled !== false) {
        claimControlledSession(session);
      }
    },
    [claimControlledSession],
  );

  const deleteSession = useCallback(async (id: string) => {
    setSessions((previous) => previous.filter((session) => session.id !== id));

    if (isSupabaseEnabled()) {
      await supabase.from(SUPABASE_TABLE).delete().eq("id", id);
    }

    if (activeSessionRef.current?.id === id) {
      activeSessionRef.current = null;
      setActiveSession(null);
      persistActiveSessionId(null);
      setSessionBootstrapComplete(true);
    }
    if (getPersistedControlledSessionId() === id) {
      persistControlledSessionId(null);
      setControlledSessionId(null);
    }
  }, []);

  const addEvents = useCallback(
    (events: Omit<TimeEvent, "id">[]) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current || events.length === 0) return;

      const loggedBase = Date.now();
      const newEvents: TimeEvent[] = events.map((event, index) => ({
        ...event,
        id: createEventId(),
        loggedAt: loggedBase + index,
      }));
      const pointsDelta = events.reduce((sum, event) => sum + event.points, 0);

      updateActiveSession({
        ...current,
        events: [...current.events, ...newEvents],
        totalPoints: current.totalPoints + pointsDelta,
      });
    },
    [updateActiveSession],
  );

  /** Apply court-local state changes and optional log entries in one write (avoids realtime races). */
  const applyWritablePatch = useCallback(
    (
      patch: Partial<MatchSession>,
      logEvents?: Omit<TimeEvent, "id">[],
      options?: { siblingLogEvents?: Omit<TimeEvent, "id">[] },
    ) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;

      let events = current.events;
      let totalPoints = current.totalPoints;

      if (logEvents?.length) {
        const loggedBase = Date.now();
        const newEvents: TimeEvent[] = logEvents.map((event, index) => ({
          ...event,
          id: createEventId(),
          loggedAt: loggedBase + index,
        }));
        events = [...events, ...newEvents];
        totalPoints += logEvents.reduce((sum, event) => sum + event.points, 0);
      }

      updateActiveSession({
        ...current,
        ...patch,
        events,
        totalPoints,
      });

      if (patch.tttGrid) {
        const sibling = getSiblingSession(sessionsRef.current, current);
        if (sibling) {
          updateActiveSession({ ...sibling, tttGrid: patch.tttGrid }, { syncShared: false });
        }
      }

      if (options?.siblingLogEvents?.length) {
        const sibling = getSiblingSession(sessionsRef.current, current);
        if (sibling) {
          const loggedBase = Date.now();
          const siblingEvents: TimeEvent[] = options.siblingLogEvents.map((event, index) => ({
            ...event,
            id: createEventId(),
            loggedAt: loggedBase + index,
          }));
          const pointsDelta = siblingEvents.reduce((sum, event) => sum + event.points, 0);
          updateActiveSession(
            {
              ...sibling,
              events: [...sibling.events, ...siblingEvents],
              totalPoints: sibling.totalPoints + pointsDelta,
            },
            { syncShared: false },
          );
        }
      }
    },
    [updateActiveSession],
  );

  const addEvent = useCallback(
    (event: Omit<TimeEvent, "id">) => {
      addEvents([event]);
    },
    [addEvents],
  );

  const updateNotes = useCallback(
    (notes: string) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;
      updateActiveSession({ ...current, notes });
    },
    [updateActiveSession],
  );

  const updateMetadata = useCallback(
    (data: Partial<MatchSession>) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;

      const teamChanging = "team" in data || "university" in data;
      if (teamChanging && (!(current.matchTimer?.isPrepPhase ?? true) || current.matchFinished)) {
        return;
      }

      let matchTimer = current.matchTimer;

      if (teamChanging) {
        const hadTeam = sessionHasTeam(current);
        const willHaveTeam = sessionHasTeam({ ...current, ...data });
        const nextTeam = (data.team ?? data.university)?.trim();
        if (willHaveTeam && nextTeam) {
          const sibling = getSiblingSession(sessionsRef.current, current);
          const siblingTeam = sibling?.team ?? sibling?.university;
          if (siblingTeam?.trim() && siblingTeam === nextTeam) return;
        }
        if (!hadTeam && willHaveTeam) {
          const at = Date.now();
          matchTimer =
            current.court === "red"
              ? { ...matchTimer, redTeamSelectedAt: at }
              : { ...matchTimer, blueTeamSelectedAt: at };
        }
        if (!willHaveTeam) {
          matchTimer =
            current.court === "red"
              ? { ...matchTimer, redTeamSelectedAt: undefined }
              : { ...matchTimer, blueTeamSelectedAt: undefined };
        }
      }

      const merged = { ...current, ...data, matchTimer };
      const nextSessions = sessionsRef.current.map((entry) =>
        entry.id === merged.id ? merged : entry,
      );
      const withHost = {
        ...merged,
        matchTimer: resolveHostTimerForSession(merged, nextSessions),
      };

      updateActiveSession(withHost, { syncShared: teamChanging });
    },
    [updateActiveSession],
  );

  const updateForestBlock = useCallback(
    (index: number, changes: Partial<ForestBlock>) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;
      const blocks = [...current.forestBlocks];
      blocks[index] = { ...blocks[index], ...changes };
      updateActiveSession({ ...current, forestBlocks: blocks });
    },
    [updateActiveSession],
  );

  const updateRecorderName = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      const previous = getRecorderProfile()?.name;
      saveRecorderProfile(trimmed);
      if (!current) return;
      const recorders = replaceRecorderName(current.recorders, previous, trimmed);
      updateActiveSession({ ...current, recorders });
    },
    [updateActiveSession],
  );

  const finishMatch = useCallback(() => {
    const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
    if (!current || current.matchFinished) return;
    updateActiveSession(
      {
        ...current,
        matchFinished: true,
        matchTimer: endMatchClock(current.matchTimer),
      },
      { syncShared: true },
    );
  }, [updateActiveSession]);

  const updateMatchTimer = useCallback(
    (matchTimer: MatchTimerState, syncShared = true) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;
      updateActiveSession({ ...current, matchTimer }, { syncShared });
    },
    [updateActiveSession],
  );

  const switchCourt = useCallback(
    async (court: CourtSide) => {
      const current = activeSessionRef.current;
      if (!current) return { ok: false as const, reason: "No active session." };
      if (current.court === court) return { ok: true as const, session: current };

      const bothTeamsReady = isPairedMatch(sessionsRef.current, current.matchId);
      if (isMatchClockActiveForMatch(sessionsRef.current, current.matchId) && !bothTeamsReady) {
        return { ok: false as const };
      }

      const targetId = buildRecorderRowId(current.matchId, court);
      let existingTarget = sessionsRef.current.find((session) => session.id === targetId);

      if (!existingTarget && isSupabaseEnabled()) {
        const { data: remoteRow } = await supabase
          .from(SUPABASE_TABLE)
          .select("*")
          .eq("id", targetId)
          .maybeSingle();
        if (remoteRow) {
          existingTarget = mapDbRowToSession(remoteRow as Record<string, unknown>);
          setSessions((previous) => upsertSessionsList(previous, existingTarget!));
        }
      }

      const matchAlreadyStarted =
        !current.matchTimer?.isPrepPhase ||
        current.matchTimer?.shared?.isRunning ||
        current.events.length > 0;

      if (!existingTarget) {
        if (matchAlreadyStarted) {
          return {
            ok: false as const,
            reason: UI.otherCourtMissing,
          };
        }

        if (isSupabaseEnabled()) {
          await persistSessionRemote(current);
        }
        setSessions((previous) => upsertSessionsList(previous, current));

        const target = createSession({
          court,
          matchId: current.matchId,
          existingSessions: sessionsRef.current,
          sharedTemplate: pickSharedFields(current),
        });

        const withHost = migrateSession({
          ...target,
          matchTimer: resolveHostTimerForSession(target, [
            ...sessionsRef.current.filter((entry) => entry.id !== target.id),
            target,
          ]),
        });

        activeSessionRef.current = withHost;
        setActiveSession(withHost);
        persistActiveSessionId(withHost.id);
        setSessions((previous) => upsertSessionsList(previous, withHost));

        if (isSupabaseEnabled()) {
          const saved = await persistSessionRemote(withHost, { reportError: true });
          if (!saved.ok) {
            return { ok: false as const, reason: saved.message ?? "Could not save court switch." };
          }
        }

        return { ok: true as const, session: withHost };
      }

      if (isSupabaseEnabled()) {
        await persistSessionRemote(current);
      }
      setSessions((previous) => upsertSessionsList(previous, current));

      let target = migrateSession({
        ...mergeSharedFields(existingTarget, pickSharedFields(current)),
      });

      target = migrateSession({
        ...target,
        matchTimer: resolveHostTimerForSession(target, [
          ...sessionsRef.current.filter((entry) => entry.id !== target.id),
          target,
        ]),
      });

      activeSessionRef.current = target;
      setActiveSession(target);
      persistActiveSessionId(target.id);
      setSessions((previous) => upsertSessionsList(previous, target));

      if (isSupabaseEnabled()) {
        const saved = await persistSessionRemote(target, { reportError: true });
        if (!saved.ok) {
          return { ok: false as const, reason: saved.message ?? "Could not save court view." };
        }
      }

      return { ok: true as const, session: target };
    },
    [persistSessionRemote],
  );

  const controlledSession = useMemo(() => {
    if (controlledSessionId && activeSession) {
      const found = sessions.find((session) => session.id === controlledSessionId);
      // Controlled row must belong to the currently open match.
      if (found && found.matchId === activeSession.matchId) return found;
    } else if (controlledSessionId) {
      const found = sessions.find((session) => session.id === controlledSessionId);
      if (found) return found;
    }
    return activeSession;
  }, [sessions, controlledSessionId, activeSession]);

  /** Court currently on screen (may differ from owned court when spectating opponent). */
  const viewCourt = activeSession?.court;
  /** Court row this recorder owns — events and scoring always write here. */
  const controlledCourt = controlledSession?.court;
  /** True only when the viewed row is the owned row (editing enabled). */
  const canControl = Boolean(
    activeSession && controlledSession && activeSession.id === controlledSession.id,
  );

  const siblingSession = activeSession ? getSiblingSession(sessions, activeSession) : undefined;
  const isPaired = activeSession ? isPairedMatch(sessions, activeSession.matchId) : false;

  /**
   * Clear match progress while keeping the same session identity/match linkage.
   * Used by dashboard "Reset" action for fast retry of the same match slot.
   */
  const resetSessionData = useCallback(() => {
    const current = activeSessionRef.current;
    if (!current) return;
    const clearedForest = current.forestBlocks.map((block) => ({
      ...block,
      kfsType: null,
      collected: false,
    }));
    updateActiveSession(
      {
        ...current,
        events: [],
        notes: "",
        totalPoints: 0,
        tttGrid: Array(9).fill(null) as ArenaTeam[],
        staffStates: Array(4).fill(false),
        spearheadStates: Array(6).fill(false),
        forestBlocks: clearedForest,
        matchFinished: false,
        matchTimer: resetMatchTimerState(current.court),
      },
      { syncShared: true },
    );
  }, [updateActiveSession]);

  /** Patch any saved session (match history edits) — persists and refreshes analytics. */
  const patchSessionById = useCallback(
    (sessionId: string, patch: Partial<MatchSession>) => {
      const current = sessionsRef.current.find((entry) => entry.id === sessionId);
      if (!current) return;

      let merged: MatchSession = { ...current, ...patch };
      if (patch.events) {
        merged = { ...merged, totalPoints: sumEventPoints(merged.events) };
      }

      updateActiveSession(merged, { syncShared: false });
    },
    [updateActiveSession],
  );

  const updateSessionTeam = useCallback(
    (sessionId: string, teamValue: string) => {
      const current = sessionsRef.current.find((entry) => entry.id === sessionId);
      if (!current) return;
      if (!(current.matchTimer?.isPrepPhase ?? true) || current.matchFinished) return;

      const payload = teamValue ? teamSelectPayload(teamValue) : clearTeamPayload();
      if (teamValue) {
        const sibling = getSiblingSession(sessionsRef.current, current);
        const siblingTeam = sibling?.team ?? sibling?.university;
        if (siblingTeam?.trim() && siblingTeam === teamValue) return;
      }

      patchSessionById(sessionId, payload);
    },
    [patchSessionById],
  );

  const updateSessionEventTime = useCallback(
    (sessionId: string, eventId: string, matchTime: number) => {
      if (!Number.isFinite(matchTime) || matchTime < 0 || matchTime > MATCH_DURATION_SECONDS) return;
      const current = sessionsRef.current.find((entry) => entry.id === sessionId);
      if (!current) return;
      const events = current.events.map((event) =>
        event.id === eventId ? { ...event, matchTime } : event,
      );
      patchSessionById(sessionId, { events });
    },
    [patchSessionById],
  );

  const updateSessionNotes = useCallback(
    (sessionId: string, notes: string) => {
      patchSessionById(sessionId, { notes });
    },
    [patchSessionById],
  );

  const updateLoggingMode = useCallback(
    (mode: LoggingMode) => {
      const current = resolveWritableSession(sessionsRef.current, activeSessionRef.current);
      if (!current) return;
      if (!(current.matchTimer?.isPrepPhase ?? true) || current.matchFinished) return;
      saveLoggingModePreference(mode);
      if (current.mode === mode) return;
      updateActiveSession({ ...current, mode }, { syncShared: true });
    },
    [updateActiveSession],
  );

  return {
    sessions,
    activeSession,
    controlledSession,
    controlledCourt,
    viewCourt,
    canControl,
    siblingSession,
    isPaired,
    syncStatus,
    syncHint,
    isCloudEnabled: isSupabaseEnabled(),
    sessionBootstrapComplete,
    createMatch,
    joinMatch,
    switchCourt,
    resetSessionData,
    loadSession,
    deleteSession,
    addEvent,
    addEvents,
    applyWritablePatch,
    updateNotes,
    updateMetadata,
    updateLoggingMode,
    updateForestBlock,
    updateRecorderName,
    finishMatch,
    updateMatchTimer,
    patchSessionById,
    updateSessionTeam,
    updateSessionEventTime,
    updateSessionNotes,
  };
}

type MatchSessionContextValue = ReturnType<typeof useMatchSessionState>;

const MatchSessionContext = createContext<MatchSessionContextValue | null>(null);

export function MatchSessionProvider({ children }: { children: ReactNode }) {
  const value = useMatchSessionState();
  return createElement(MatchSessionContext.Provider, { value }, children);
}

export function useMatchSession(): MatchSessionContextValue {
  const context = useContext(MatchSessionContext);
  if (!context) {
    throw new Error("useMatchSession must be used within MatchSessionProvider");
  }
  return context;
}
