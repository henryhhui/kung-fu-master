/**
 * Key match timings — labels aligned with ABU Robocon 2026 Kung Fu Quest rulebook.
 *
 * Match clock: 0:00 at game start (after 1-min setup) through 3:00.
 * Stage Δ: elapsed since the previous milestone in game-flow order.
 * Z2 R1/R2 and Z3 row boxes store Δ by collection/placement order in each box.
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
    shortLabel: "1st R1 KFS",
    fullLabel: "Z2 · 1st R1 KFS collected",
    zone: "Z2",
    robot: "R1",
    getAbsolute: (m) => m.firstR1KfsZone2Time,
  },
  {
    id: "r2_kfs",
    shortLabel: "1st R2 KFS",
    fullLabel: "Z2 · 1st R2 KFS collected",
    zone: "Z2",
    robot: "R2",
    getAbsolute: (m) => m.firstR2KfsZone2Time,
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
    shortLabel: "Bottom Row",
    fullLabel: "Z3 · 1st KFS bottom row",
    zone: "Z3",
    robot: "R1",
    getAbsolute: (m) => m.firstZ3Row1Time,
  },
  {
    id: "z3_middle",
    shortLabel: "Mid Row",
    fullLabel: "Z3 · 1st KFS mid row",
    zone: "Z3",
    robot: "R2",
    getAbsolute: (m) => m.firstZ3Row2Time,
  },
  {
    id: "z3_top",
    shortLabel: "Top Row",
    fullLabel: "Z3 · 1st KFS top row",
    zone: "Z3",
    robot: "R2",
    getAbsolute: (m) => m.firstZ3Row3Time,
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
  /** Seconds since previous milestone; Z2 KFS + Z3 rows use order-based Δ per box. */
  stageDelta: number | null;
}

const Z2_KFS_MILESTONE_IDS = new Set(["r1_kfs", "r2_kfs"]);
const Z3_ROW_MILESTONE_IDS = new Set(["z3_bottom", "z3_middle", "z3_top"]);

function latestMilestoneTime(metrics: MatchSessionMetrics, milestoneIds: Set<string>): number | null {
  const times = KEY_TIMING_MILESTONES.filter((definition) => milestoneIds.has(definition.id))
    .map((definition) => definition.getAbsolute(metrics))
    .filter((value): value is number => value !== null);
  return times.length > 0 ? Math.max(...times) : null;
}

/** Stage Δ per box when milestones share a zone but order varies (Z2 R1/R2, Z3 rows). */
function computeOrderedStageDeltas(
  metrics: MatchSessionMetrics,
  milestoneIds: Set<string>,
  anchorBeforeFirst: number | null,
): Map<string, number | null> {
  const deltas = new Map<string, number | null>();
  const placed = KEY_TIMING_MILESTONES.filter((definition) => milestoneIds.has(definition.id))
    .map((definition) => ({
      id: definition.id,
      absolute: definition.getAbsolute(metrics),
    }))
    .filter((entry): entry is { id: string; absolute: number } => entry.absolute !== null)
    .sort((a, b) => a.absolute - b.absolute);

  let previous = anchorBeforeFirst;
  for (const entry of placed) {
    deltas.set(entry.id, previous === null ? entry.absolute : entry.absolute - previous);
    previous = entry.absolute;
  }

  for (const id of milestoneIds) {
    if (!deltas.has(id)) deltas.set(id, null);
  }

  return deltas;
}

export function computeKeyTimingRows(metrics: MatchSessionMetrics): KeyTimingRow[] {
  let chainAnchor: number | null = null;
  const rows: KeyTimingRow[] = [];
  let z2Deltas: Map<string, number | null> | null = null;
  let z3Deltas: Map<string, number | null> | null = null;

  for (const definition of KEY_TIMING_MILESTONES) {
    const absolute = definition.getAbsolute(metrics);

    if (Z2_KFS_MILESTONE_IDS.has(definition.id)) {
      if (!z2Deltas) {
        z2Deltas = computeOrderedStageDeltas(metrics, Z2_KFS_MILESTONE_IDS, chainAnchor);
      }
      rows.push({
        definition,
        absolute,
        stageDelta: absolute !== null ? (z2Deltas.get(definition.id) ?? null) : null,
      });
      continue;
    }

    if (definition.id === "arena_entry") {
      const z2Latest = latestMilestoneTime(metrics, Z2_KFS_MILESTONE_IDS);
      if (z2Latest !== null) chainAnchor = z2Latest;
    }

    if (Z3_ROW_MILESTONE_IDS.has(definition.id)) {
      if (!z3Deltas) {
        z3Deltas = computeOrderedStageDeltas(metrics, Z3_ROW_MILESTONE_IDS, chainAnchor);
      }
      rows.push({
        definition,
        absolute,
        stageDelta: absolute !== null ? (z3Deltas.get(definition.id) ?? null) : null,
      });
      continue;
    }

    let stageDelta: number | null = null;
    if (absolute !== null) {
      stageDelta = chainAnchor === null ? absolute : absolute - chainAnchor;
      chainAnchor = absolute;
    }

    rows.push({ definition, absolute, stageDelta });
  }

  const z3Latest = latestMilestoneTime(metrics, Z3_ROW_MILESTONE_IDS);
  if (z3Latest !== null) chainAnchor = z3Latest;

  const kfmRow = rows.find((row) => row.definition.id === "kfm");
  if (kfmRow && kfmRow.absolute !== null) {
    kfmRow.stageDelta =
      chainAnchor === null ? kfmRow.absolute : kfmRow.absolute - chainAnchor;
  }

  return rows;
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
