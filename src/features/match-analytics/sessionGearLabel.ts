/**
 * Session gear label — spearheads taken, weapons assembled, KFS blocks collected.
 */

import type { MatchSession } from "@/features/match/types";
import {
  isR1CollectEvent,
  isR2CollectEvent,
  isWeaponAssemblyEvent,
} from "@/features/match/events/matchEvents";

interface SessionGearSummary {
  spearheads: string;
  spearheadIds: string[];
  spearheadCount: number;
  weapons: string;
  r1Count: number;
  r1Ids: string;
  r2Count: number;
  r2Ids: string;
  allKfsCount: number;
  /** All collected KFS block IDs (any type). */
  kfsCollected: string;
}

function blockIdFromCollectEvent(type: string): string | null {
  const match = type.match(/_B(\d+)$/);
  return match ? `B${match[1]}` : null;
}

function collectIdsFromEvents(
  session: MatchSession,
  predicate: (type: string) => boolean,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const event of session.events ?? []) {
    if (!predicate(event.type)) continue;
    const id = blockIdFromCollectEvent(event.type);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

function collectIdsFromBlocks(
  session: MatchSession,
  kfsType: "r1" | "r2",
): string[] {
  return (session.forestBlocks ?? [])
    .map((block, index) =>
      block.collected && block.kfsType === kfsType ? `B${index + 1}` : null,
    )
    .filter((value): value is string => value !== null);
}

function resolveKfsIds(
  session: MatchSession,
  kfsType: "r1" | "r2",
  eventPredicate: (type: string) => boolean,
): string[] {
  const fromBlocks = collectIdsFromBlocks(session, kfsType);
  if (fromBlocks.length > 0) return fromBlocks;
  return collectIdsFromEvents(session, eventPredicate);
}

function formatCountAndIds(count: number, ids: string[]): { count: number; label: string } {
  if (count === 0) return { count: 0, label: "—" };
  return { count, label: `${count} · ${ids.join(", ")}` };
}

function spearheadIdsFromEvents(session: MatchSession): string[] {
  const seen = new Set<string>();
  for (const event of session.events ?? []) {
    const match = event.type.match(/^Z1_SPEAR_PICKUP_SP(\d+)$/);
    if (!match) continue;
    seen.add(`SP${match[1]}`);
  }
  return Array.from(seen).sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)));
}

function quickSpearheadPickupCount(session: MatchSession): number {
  return (session.events ?? []).filter((event) =>
    event.type.startsWith("Z1_SPEAR_PICKUP_QUICK"),
  ).length;
}

export function buildSessionGearSummary(session: MatchSession): SessionGearSummary {
  const quickCount = quickSpearheadPickupCount(session);
  const fromEvents = spearheadIdsFromEvents(session);
  const spearheadIds =
    quickCount > 0
      ? []
      : fromEvents.length > 0
      ? fromEvents
      : (session.spearheadStates ?? [])
          .map((taken, index) => (taken ? `SP${index + 1}` : null))
          .filter((value): value is string => value !== null);

  const weaponCount =
    session.events?.filter((event) => isWeaponAssemblyEvent(event.type)).length ?? 0;

  const r1BlockIds = resolveKfsIds(session, "r1", isR1CollectEvent);
  const r2BlockIds = resolveKfsIds(session, "r2", isR2CollectEvent);
  const r1 = formatCountAndIds(r1BlockIds.length, r1BlockIds);
  const r2 = formatCountAndIds(r2BlockIds.length, r2BlockIds);

  const allKfsIds = [...r1BlockIds, ...r2BlockIds];
  const fakeIds = (session.forestBlocks ?? [])
    .map((block, index) =>
      block.collected && block.kfsType === "fake" ? `B${index + 1}` : null,
    )
    .filter((value): value is string => value !== null);
  const kfsCollected =
    [...allKfsIds, ...fakeIds].length > 0 ? [...allKfsIds, ...fakeIds].join(", ") : "—";
  const allKfsCount = [...allKfsIds, ...fakeIds].length;

  return {
    spearheads:
      quickCount > 0
        ? `SP x${quickCount}`
        : spearheadIds.length > 0
          ? spearheadIds.join(", ")
          : "—",
    spearheadIds,
    spearheadCount: quickCount > 0 ? quickCount : spearheadIds.length,
    weapons: weaponCount > 0 ? String(weaponCount) : "—",
    r1Count: r1.count,
    r1Ids: r1.label,
    r2Count: r2.count,
    r2Ids: r2.label,
    allKfsCount,
    kfsCollected,
  };
}
