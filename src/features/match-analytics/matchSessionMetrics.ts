/**
 * Match session metrics — derive performance statistics from saved match data.
 */

import { resolveForestLayoutId } from "@/features/game-rules/forestLayoutCatalog";
import { formatTeamLabel } from "@/features/game-rules/teamRoster";
import type { ArenaTeam, CourtSide, MatchSession } from "@/features/match/types";
import { ARENA_CELLS } from "@/features/game-rules/gameConstants";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import {
  isArenaKfsEntryEvent,
  isArenaPlaceEvent,
  isFakeTouchEvent,
  isKfmWinEvent,
  isPrepCompleteEvent,
  isR1CollectEvent,
  isR2CollectEvent,
  isSpearheadPickupEvent,
  isWeaponAssemblyEvent,
  parseArenaPlaceEvent,
} from "@/features/match/events/matchEvents";

export interface MatchSessionMetrics {
  firstSpearheadPickupTime: number | null;
  firstWeaponAssemblyTime: number | null;
  weaponAssemblyCount: number;
  firstR1KfsZone2Time: number | null;
  firstR2KfsZone2Time: number | null;
  firstZone2KfsTime: number | null;
  secondZone2KfsTime: number | null;
  firstScrollCollectedTime: number | null;
  firstZ3PlacementTime: number | null;
  secondZ3PlacementTime: number | null;
  thirdZ3PlacementTime: number | null;
  firstKfsArenaEntryTime: number | null;
  firstZ3Row3Time: number | null;
  firstZ3Row2Time: number | null;
  firstZ3Row1Time: number | null;
  firstScrollPlacedInArenaTime: number | null;
  kungFuMasterTime: number | null;
  prepCompleteTime: number | null;
  r1ScrollsCollected: number;
  r2ScrollsCollected: number;
  kfsArenaEntryCount: number;
  fakeScrollTouches: number;
  arenaPlacementsBlue: number;
  arenaPlacementsRed: number;
  kungFuMasterWinner: ArenaTeam;
  forestLayoutKey: string;
  equipmentStatsLabel: string;
  spearheadsTaken: string[];
}

function chronologicalEvents(session: MatchSession) {
  return [...session.events].sort((a, b) => {
    if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
    const aLogged = a.loggedAt ?? 0;
    const bLogged = b.loggedAt ?? 0;
    if (aLogged !== bLogged) return aLogged - bLogged;
    return a.id.localeCompare(b.id);
  });
}

function firstEventTime(events: MatchSession["events"], predicate: (type: string) => boolean): number | null {
  return events.find((event) => predicate(event.type))?.matchTime ?? null;
}

function nthEventTime(
  events: MatchSession["events"],
  predicate: (type: string) => boolean,
  n: number,
): number | null {
  const matches = events.filter((event) => predicate(event.type));
  return matches[n - 1]?.matchTime ?? null;
}

/** First placement time on a Zone 3 row for this court (A1–C1 / A2–C2 / A3–C3). */
function firstZ3RowTime(
  events: MatchSession["events"],
  row: 1 | 2 | 3,
  court: CourtSide,
): number | null {
  const labels = new Set(
    ARENA_CELLS.filter((cell) => cell.row === row).map((cell) => cell.label),
  );
  for (const event of events) {
    const placed = parseArenaPlaceEvent(event.type);
    if (!placed) continue;
    if (placed.court !== court) continue;
    if (!labels.has(placed.cellLabel)) continue;
    return event.matchTime;
  }
  return null;
}

export function buildForestLayoutKey(session: MatchSession): string {
  const blocks = (session.forestBlocks ?? []).map((block) => block.kfsType ?? "-").join("");
  const team = session.team ?? session.university ?? "—";
  return `${team}:${session.court}:${blocks}`;
}

export function formatSessionLeaderboardLabel(session: MatchSession): string {
  return session.matchLabel || session.matchId;
}

export function formatSessionTeamLabel(session: MatchSession): string {
  return formatTeamLabel(session.team ?? session.university);
}

export function buildEquipmentStatsLabel(session: MatchSession, weaponCount: number): string {
  const spears = (session.spearheadStates ?? [])
    .map((taken, index) => (taken ? `SP${index + 1}` : null))
    .filter((value): value is string => value !== null);
  const spearPart = spears.length > 0 ? ` · ${spears.join(", ")}` : "";
  return `Wpn×${weaponCount}${spearPart}`;
}

/** Zone 2 scroll placement summary (no fake count). */
export function buildForestLayoutLabel(session: MatchSession): string {
  const blocks = session.forestBlocks ?? [];
  const r1 = blocks.filter((block) => block.kfsType === "r1").length;
  const r2 = blocks.filter((block) => block.kfsType === "r2").length;
  return `${session.court.toUpperCase()} · R1×${r1} R2×${r2}`;
}

export function computeMatchSessionMetrics(session: MatchSession): MatchSessionMetrics {
  const events = chronologicalEvents(session);
  const weaponAssemblyEvents = events.filter((event) => isWeaponAssemblyEvent(event.type));
  const blocks = session.forestBlocks ?? [];

  return {
    firstSpearheadPickupTime: firstEventTime(events, isSpearheadPickupEvent),
    firstWeaponAssemblyTime: firstEventTime(events, isWeaponAssemblyEvent),
    weaponAssemblyCount: weaponAssemblyEvents.length,
    firstR1KfsZone2Time: firstEventTime(events, isR1CollectEvent),
    firstR2KfsZone2Time: firstEventTime(events, isR2CollectEvent),
    firstZone2KfsTime: nthEventTime(
      events,
      (type) => isR1CollectEvent(type) || isR2CollectEvent(type),
      1,
    ),
    secondZone2KfsTime: nthEventTime(
      events,
      (type) => isR1CollectEvent(type) || isR2CollectEvent(type),
      2,
    ),
    firstScrollCollectedTime: firstEventTime(
      events,
      (type) => isR1CollectEvent(type) || isR2CollectEvent(type),
    ),
    firstZ3PlacementTime: nthEventTime(events, isArenaPlaceEvent, 1),
    secondZ3PlacementTime: nthEventTime(events, isArenaPlaceEvent, 2),
    thirdZ3PlacementTime: nthEventTime(events, isArenaPlaceEvent, 3),
    firstKfsArenaEntryTime: firstEventTime(events, isArenaKfsEntryEvent),
    firstZ3Row3Time: firstZ3RowTime(events, 3, session.court),
    firstZ3Row2Time: firstZ3RowTime(events, 2, session.court),
    firstZ3Row1Time: firstZ3RowTime(events, 1, session.court),
    firstScrollPlacedInArenaTime: firstEventTime(events, isArenaPlaceEvent),
    kungFuMasterTime: firstEventTime(events, isKfmWinEvent),
    prepCompleteTime: firstEventTime(events, isPrepCompleteEvent),
    r1ScrollsCollected: blocks.filter((block) => block.kfsType === "r1" && block.collected).length,
    r2ScrollsCollected: blocks.filter((block) => block.kfsType === "r2" && block.collected).length,
    kfsArenaEntryCount: events.filter((event) => isArenaKfsEntryEvent(event.type)).length,
    fakeScrollTouches: events.filter((event) => isFakeTouchEvent(event.type)).length,
    arenaPlacementsBlue: events.filter(
      (event) => isArenaPlaceEvent(event.type) && event.type.startsWith("Z3_BLUE_"),
    ).length,
    arenaPlacementsRed: events.filter(
      (event) => isArenaPlaceEvent(event.type) && event.type.startsWith("Z3_RED_"),
    ).length,
    kungFuMasterWinner: detectKungFuMasterWin(session.arenaGrid ?? []),
    forestLayoutKey: buildForestLayoutKey(session),
    equipmentStatsLabel: buildEquipmentStatsLabel(session, weaponAssemblyEvents.length),
    spearheadsTaken: (session.spearheadStates ?? [])
      .map((taken, index) => (taken ? `SP${index + 1}` : null))
      .filter((value): value is string => value !== null),
  };
}

export interface DailyRobotExtremes {
  date: string;
  metric: string;
  robot: "R1" | "R2" | "Team";
  fastest: { time: number; sessionId: string; label: string; team: string } | null;
  slowest: { time: number; sessionId: string; label: string; team: string } | null;
}

const DAILY_TIMING_METRICS: Array<{
  key: keyof MatchSessionMetrics;
  label: string;
  robot: "R1" | "R2" | "Team";
}> = [
  { key: "firstWeaponAssemblyTime", label: "Z1 · 1st Assembled Weapon", robot: "Team" },
  { key: "firstR1KfsZone2Time", label: "Z2 · 1st R1 KFS collected", robot: "R1" },
  { key: "firstR2KfsZone2Time", label: "Z2 · 1st R2 KFS collected", robot: "R2" },
  { key: "firstKfsArenaEntryTime", label: "Z3 · 1st KFS entered Arena", robot: "Team" },
  { key: "firstZ3Row1Time", label: "Z3 · 1st KFS bottom row", robot: "R1" },
  { key: "firstZ3Row2Time", label: "Z3 · 1st KFS mid row", robot: "R2" },
  { key: "firstZ3Row3Time", label: "Z3 · 1st KFS top row", robot: "R2" },
  { key: "kungFuMasterTime", label: "Z3 · Kung Fu Master Victory", robot: "Team" },
];

/** Stable local-calendar key for grouping sessions by day (YYYY-MM-DD). */
export function getSessionDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatSessionDayLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Unique session days, newest first. */
export function listSessionDayKeys(sessions: MatchSession[]): string[] {
  const keys = new Set<string>();
  for (const session of sessions) {
    keys.add(getSessionDayKey(session.createdAt));
  }
  return Array.from(keys).sort((a, b) => b.localeCompare(a));
}

export function computeDailyRobotExtremes(
  sessions: MatchSession[],
  dayKey?: string,
): DailyRobotExtremes[] {
  const byDay = new Map<string, MatchSession[]>();
  for (const session of sessions) {
    const day = getSessionDayKey(session.createdAt);
    if (dayKey && day !== dayKey) continue;
    const bucket = byDay.get(day) ?? [];
    bucket.push(session);
    byDay.set(day, bucket);
  }

  const results: DailyRobotExtremes[] = [];
  for (const [day, daySessions] of byDay) {
    for (const def of DAILY_TIMING_METRICS) {
      const entries = daySessions
        .map((session) => {
          const metrics = computeMatchSessionMetrics(session);
          const time = metrics[def.key];
          return typeof time === "number"
            ? {
                time,
                sessionId: session.id,
                label: formatSessionLeaderboardLabel(session),
                team: formatSessionTeamLabel(session),
              }
            : null;
        })
        .filter(
          (entry): entry is { time: number; sessionId: string; label: string; team: string } =>
            entry !== null,
        );

      if (entries.length === 0) continue;

      const fastest = entries.reduce((best, entry) => (entry.time < best.time ? entry : best));
      const slowest = entries.reduce((worst, entry) => (entry.time > worst.time ? entry : worst));
      results.push({
        date: formatSessionDayLabel(day),
        metric: def.label,
        robot: def.robot,
        fastest,
        slowest,
      });
    }
  }

  return results.sort((a, b) => b.date.localeCompare(a.date));
}

export interface ForestLayoutStats {
  layoutKey: string;
  layoutLabel: string;
  forestLayoutId: string | null;
  team: string;
  court: MatchSession["court"];
  sessionCount: number;
  fastestKfs: { time: number; sessionId: string; label: string; team: string } | null;
  slowestKfs: { time: number; sessionId: string; label: string; team: string } | null;
  fastestKfm: { time: number; sessionId: string; label: string; team: string } | null;
}

export function computeForestLayoutStats(sessions: MatchSession[]): ForestLayoutStats[] {
  const groups = new Map<string, MatchSession[]>();

  for (const session of sessions) {
    const key = buildForestLayoutKey(session);
    const bucket = groups.get(key) ?? [];
    bucket.push(session);
    groups.set(key, bucket);
  }

  return Array.from(groups.entries()).map(([layoutKey, groupSessions]) => {
    const metrics = groupSessions.map((session) => ({
      session,
      m: computeMatchSessionMetrics(session),
    }));

    const kfsTimes = metrics
      .map(({ session, m }) =>
        m.firstScrollCollectedTime !== null
          ? {
              time: m.firstScrollCollectedTime,
              sessionId: session.id,
              label: formatSessionLeaderboardLabel(session),
              team: formatSessionTeamLabel(session),
            }
          : null,
      )
      .filter(
        (entry): entry is { time: number; sessionId: string; label: string; team: string } =>
          entry !== null,
      );

    const kfmTimes = metrics
      .map(({ session, m }) =>
        m.kungFuMasterTime !== null
          ? {
              time: m.kungFuMasterTime,
              sessionId: session.id,
              label: formatSessionLeaderboardLabel(session),
              team: formatSessionTeamLabel(session),
            }
          : null,
      )
      .filter(
        (entry): entry is { time: number; sessionId: string; label: string; team: string } =>
          entry !== null,
      );

    return {
      layoutKey,
      layoutLabel: buildForestLayoutLabel(groupSessions[0]),
      forestLayoutId: resolveForestLayoutId(groupSessions[0].forestBlocks ?? []),
      team: formatSessionTeamLabel(groupSessions[0]),
      court: groupSessions[0].court,
      sessionCount: groupSessions.length,
      fastestKfs: kfsTimes.length ? kfsTimes.reduce((a, b) => (a.time < b.time ? a : b)) : null,
      slowestKfs: kfsTimes.length ? kfsTimes.reduce((a, b) => (a.time > b.time ? a : b)) : null,
      fastestKfm: kfmTimes.length ? kfmTimes.reduce((a, b) => (a.time < b.time ? a : b)) : null,
    };
  }).sort((a, b) => b.sessionCount - a.sessionCount);
}
