/**
 * Key match timings — labels aligned with ABU Robocon 2026 Kung Fu Quest rulebook.
 *
 * Match clock: 0:00 at game start (after 1-min setup) through 3:00.
 * Stage Δ: elapsed time since the previous milestone in game-flow order.
 */

import type { MatchSession } from "@/features/match/types";
import { computeMatchSessionMetrics, type MatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";

export type TimingDisplayMode = "absolute" | "interval";

export type KeyTimingZone = "Z1" | "Z2" | "Z3";

export interface KeyTimingDefinition {
  id: string;
  /** Compact label for the timing strip */
  shortLabel: string;
  /** Full rulebook-aligned name */
  fullLabel: string;
  zone: KeyTimingZone;
  robot?: "R1" | "R2" | "Team";
  getAbsolute: (metrics: MatchSessionMetrics) => number | null;
}

/** Milestones shown in timing table & key timing strip (game-flow order). */
export const KEY_TIMING_MILESTONES: KeyTimingDefinition[] = [
  {
    id: "weapon",
    shortLabel: "Weapon",
    fullLabel: "Z1 · 1st Assembled Weapon",
    zone: "Z1",
    robot: "Team",
    getAbsolute: (m) => m.firstWeaponAssemblyTime,
  },
  {
    id: "r1_kfs",
    shortLabel: "1st Z2 KFS",
    fullLabel: "Z2 · 1st KFS collected",
    zone: "Z2",
    robot: "Team",
    getAbsolute: (m) => m.firstZone2KfsTime,
  },
  {
    id: "r2_kfs",
    shortLabel: "2nd Z2 KFS",
    fullLabel: "Z2 · 2nd KFS collected",
    zone: "Z2",
    robot: "Team",
    getAbsolute: (m) => m.secondZone2KfsTime,
  },
  {
    id: "arena_entry",
    shortLabel: "Arena Entry",
    fullLabel: "Z3 · 1st KFS entered Arena",
    zone: "Z3",
    robot: "Team",
    getAbsolute: (m) => m.firstKfsArenaEntryTime,
  },
  {
    id: "z3_bottom",
    shortLabel: "1st Z3 Place",
    fullLabel: "Z3 · 1st KFS placed",
    zone: "Z3",
    robot: "Team",
    getAbsolute: (m) => m.firstZ3PlacementTime,
  },
  {
    id: "z3_middle",
    shortLabel: "2nd Z3 Place",
    fullLabel: "Z3 · 2nd KFS placed",
    zone: "Z3",
    robot: "Team",
    getAbsolute: (m) => m.secondZ3PlacementTime,
  },
  {
    id: "z3_top",
    shortLabel: "3rd Z3 Place",
    fullLabel: "Z3 · 3rd KFS placed",
    zone: "Z3",
    robot: "Team",
    getAbsolute: (m) => m.thirdZ3PlacementTime,
  },
  {
    id: "kfm",
    shortLabel: "KFM Win",
    fullLabel: "Z3 · Kung Fu Master Victory",
    zone: "Z3",
    robot: "Team",
    getAbsolute: (m) => m.kungFuMasterTime,
  },
];

export interface KeyTimingRow {
  definition: KeyTimingDefinition;
  absolute: number | null;
  /** Seconds since previous recorded milestone; first hit uses match-start (0s) as anchor. */
  stageDelta: number | null;
}

export function computeKeyTimingRows(metrics: MatchSessionMetrics): KeyTimingRow[] {
  let previousAbsolute: number | null = null;

  return KEY_TIMING_MILESTONES.map((definition) => {
    const absolute = definition.getAbsolute(metrics);
    let stageDelta: number | null = null;

    if (absolute !== null) {
      stageDelta = previousAbsolute === null ? absolute : absolute - previousAbsolute;
      previousAbsolute = absolute;
    }

    return { definition, absolute, stageDelta };
  });
}

export interface KeyTimingAverage {
  id: string;
  fullLabel: string;
  zone: KeyTimingZone;
  sampleCount: number;
  averageAbsolute: number | null;
  averageStageDelta: number | null;
}

export function computeKeyTimingAverages(sessions: MatchSession[]): KeyTimingAverage[] {
  const rowsBySession = sessions.map((session) => computeKeyTimingRows(computeMatchSessionMetrics(session)));

  return KEY_TIMING_MILESTONES.map((definition, index) => {
    const absolutes = rowsBySession
      .map((rows) => rows[index].absolute)
      .filter((value): value is number => value !== null);
    const deltas = rowsBySession
      .map((rows) => rows[index].stageDelta)
      .filter((value): value is number => value !== null);

    const average = (values: number[]) =>
      values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

    return {
      id: definition.id,
      fullLabel: definition.fullLabel,
      zone: definition.zone,
      sampleCount: absolutes.length,
      averageAbsolute: average(absolutes),
      averageStageDelta: average(deltas),
    };
  });
}

export function getKeyTimingDefinition(id: string): KeyTimingDefinition | undefined {
  return KEY_TIMING_MILESTONES.find((definition) => definition.id === id);
}
