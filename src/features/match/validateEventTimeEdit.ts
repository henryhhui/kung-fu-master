/**
 * Validate history event-log time edits against match bounds, adjacent events,
 * and arena-entry-before-Zone-3 ordering.
 */

import { MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import {
  isArenaKfsEntryEvent,
  isArenaPlaceEvent,
  isKfmWinEvent,
  isOpponentArenaPokeEvent,
} from "@/features/match/events/matchEvents";
import type { TimeEvent } from "@/features/match/types";

/** Round to centiseconds — match clock display precision. */
export function roundMatchTimeCs(seconds: number): number {
  return Math.round(seconds * 100) / 100;
}

export function compareEventsChronological(a: TimeEvent, b: TimeEvent): number {
  if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
  const aLogged = a.loggedAt ?? 0;
  const bLogged = b.loggedAt ?? 0;
  if (aLogged !== bLogged) return aLogged - bLogged;
  return a.id.localeCompare(b.id);
}

/** Zone 3 actions that must occur at/after arena entry (placements, pokes, KFM). */
export function isZone3GameplayEvent(type: string): boolean {
  if (isArenaKfsEntryEvent(type)) return false;
  return (
    isArenaPlaceEvent(type) ||
    isOpponentArenaPokeEvent(type) ||
    type.startsWith("Z3_POKE_") ||
    isKfmWinEvent(type)
  );
}

export interface EventTimeEditBounds {
  min: number;
  max: number;
}

function firstArenaEntryTime(events: TimeEvent[], excludeId?: string): number | null {
  const times = events
    .filter((event) => event.id !== excludeId && isArenaKfsEntryEvent(event.type))
    .map((event) => event.matchTime);
  return times.length > 0 ? Math.min(...times) : null;
}

function earliestZone3GameplayTime(events: TimeEvent[], excludeId?: string): number | null {
  const times = events
    .filter((event) => event.id !== excludeId && isZone3GameplayEvent(event.type))
    .map((event) => event.matchTime);
  return times.length > 0 ? Math.min(...times) : null;
}

/** Allowed match-time range — neighbors + arena entry before Zone 3. */
export function getEventTimeEditBounds(
  events: TimeEvent[],
  eventId: string,
): EventTimeEditBounds | null {
  const ordered = [...events].sort(compareEventsChronological);
  const index = ordered.findIndex((event) => event.id === eventId);
  if (index < 0) return null;

  const target = ordered[index];
  let min = index > 0 ? ordered[index - 1].matchTime : 0;
  let max =
    index < ordered.length - 1 ? ordered[index + 1].matchTime : MATCH_DURATION_SECONDS;

  if (isArenaKfsEntryEvent(target.type)) {
    const earliestZ3 = earliestZone3GameplayTime(events, eventId);
    if (earliestZ3 !== null) max = Math.min(max, earliestZ3);
  }

  if (isZone3GameplayEvent(target.type)) {
    const entryTime = firstArenaEntryTime(events, eventId);
    if (entryTime !== null) min = Math.max(min, entryTime);
  }

  min = roundMatchTimeCs(Math.max(0, min));
  max = roundMatchTimeCs(Math.min(MATCH_DURATION_SECONDS, max));
  if (min > max) {
    // Impossible window — keep a degenerate range so UI still shows something.
    return { min: max, max };
  }

  return { min, max };
}

export type EventTimeEditResult =
  | { ok: true; matchTime: number }
  | { ok: false; reason: string };

/**
 * Reject out-of-match times, jumps past adjacent events, and Zone 3 times
 * before arena entry (or arena entry after a Zone 3 action).
 */
export function validateEventTimeEdit(
  events: TimeEvent[],
  eventId: string,
  matchTime: number,
): EventTimeEditResult {
  if (!Number.isFinite(matchTime)) {
    return { ok: false, reason: "Invalid time" };
  }

  const rounded = roundMatchTimeCs(matchTime);
  if (rounded < 0 || rounded > MATCH_DURATION_SECONDS) {
    return { ok: false, reason: "Out of match time" };
  }

  const bounds = getEventTimeEditBounds(events, eventId);
  if (!bounds) {
    return { ok: false, reason: "Event not found" };
  }

  if (rounded < bounds.min || rounded > bounds.max) {
    return { ok: false, reason: "Rejected" };
  }

  const proposed = events.map((event) =>
    event.id === eventId ? { ...event, matchTime: rounded } : event,
  );
  const entryTime = firstArenaEntryTime(proposed);
  const earliestZ3 = earliestZone3GameplayTime(proposed);
  if (entryTime !== null && earliestZ3 !== null && earliestZ3 < entryTime) {
    return { ok: false, reason: "Rejected" };
  }

  return { ok: true, matchTime: rounded };
}
