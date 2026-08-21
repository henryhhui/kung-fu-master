/**
 * Structured match event tokens and human-readable log labels.
 *
 * Aligned with ABU Robocon 2026 Kung Fu Quest rulebook:
 *   §6.1 weapon assembly (+10)   → Z1_WEAPON_ASSEMBLE_*
 *   §6.2 KFS arena entry (+10)    → Z3_KFS_ARENA_ENTRY (forest collect is timing-only, 0 pts)
 *   §6.3 TTT placement            → Z3_{RED|BLUE}_{cell} at 30/40/80 by row
 *   §5.1 KFM absolute win         → KFM_WIN_* (0 pts — displayed as KFM)
 *   §8 violations                 → VIOLATION, Z2_FAKE_TOUCH_* (0 pts — forced retry)
 */

import type { CourtSide } from "@/features/match/types";

export const MatchEvents = {
  prepComplete: "PREP_COMPLETE",
  staffPickup: (index: number) => `Z1_STAFF_PICKUP_S${index + 1}`,
  staffReturn: (index: number) => `Z1_STAFF_RETURN_S${index + 1}`,
  staffPickupQuick: "Z1_STAFF_PICKUP_QUICK",
  spearheadPickup: (index: number) => `Z1_SPEAR_PICKUP_SP${index + 1}`,
  spearheadReturn: (index: number) => `Z1_SPEAR_RETURN_SP${index + 1}`,
  spearheadPickupQuick: "Z1_SPEAR_PICKUP_QUICK",
  weaponAssemble: (staffIndex: number, spearheadIndex: number) =>
    `Z1_WEAPON_ASSEMBLE_S${staffIndex + 1}_SP${spearheadIndex + 1}`,
  r1Collected: (block: number) => `Z2_R1_COLLECTED_B${block + 1}`,
  r2Collected: (block: number) => `Z2_R2_COLLECTED_B${block + 1}`,
  r1Returned: (block: number) => `Z2_R1_RETURNED_B${block + 1}`,
  r2Returned: (block: number) => `Z2_R2_RETURNED_B${block + 1}`,
  fakeTouch: (block: number) => `Z2_FAKE_TOUCH_B${block + 1}`,
  fakeReturned: (block: number) => `Z2_FAKE_RETURNED_B${block + 1}`,
  arenaPlace: (court: CourtSide, cell: string) => `Z3_${court.toUpperCase()}_${cell}`,
  arenaPoke: (cell: string) => `Z3_POKE_${cell}`,
  opponentArenaPoke: (attacker: CourtSide, victim: CourtSide, cell: string) =>
    `Z3_${attacker.toUpperCase()}_POKE_${victim.toUpperCase()}_${cell}`,
  arenaKfsEntry: "Z3_KFS_ARENA_ENTRY",
  violation: "VIOLATION",
  kfmWin: (winner: CourtSide) => `KFM_WIN_${winner.toUpperCase()}`,
} as const;

export function describeStaffPickup(index: number, picked: boolean, quick = false) {
  if (picked && quick) {
    return { type: MatchEvents.staffPickupQuick, text: "Zone 1 · Staff collected from rack", points: 0 };
  }
  return picked
    ? { type: MatchEvents.staffPickup(index), text: `Zone 1 · Staff S${index + 1} collected from rack`, points: 0 }
    : { type: MatchEvents.staffReturn(index), text: `Zone 1 · Staff S${index + 1} returned to rack`, points: 0 };
}

export function describeSpearheadPickup(index: number, picked: boolean, quick = false) {
  if (picked && quick) {
    return { type: MatchEvents.spearheadPickupQuick, text: "Zone 1 · Spearhead collected from rack", points: 0 };
  }
  return picked
    ? { type: MatchEvents.spearheadPickup(index), text: `Zone 1 · Spearhead SP${index + 1} collected from rack`, points: 0 }
    : { type: MatchEvents.spearheadReturn(index), text: `Zone 1 · Spearhead SP${index + 1} returned to rack`, points: 0 };
}

export function describeWeaponAssembly(staffIndex: number, spearheadIndex: number, count: number) {
  return {
    type: MatchEvents.weaponAssemble(staffIndex, spearheadIndex),
    text: `Zone 1 · Weapon assembled · S${staffIndex + 1}+SP${spearheadIndex + 1} · #${count}`,
    points: 10,
  };
}

export function describeForestCollect(blockIndex: number, scroll: "r1" | "r2" | "fake") {
  const block = blockIndex + 1;
  if (scroll === "r1") {
    return { type: MatchEvents.r1Collected(blockIndex), text: `Zone 2 · R1 KFS collected at block ${block}`, points: 0 };
  }
  if (scroll === "r2") {
    return { type: MatchEvents.r2Collected(blockIndex), text: `Zone 2 · R2 KFS collected at block ${block}`, points: 0 };
  }
  return {
    type: MatchEvents.fakeTouch(blockIndex),
    text: `Violation · Zone 2 fake KFS touched at block ${block}`,
    points: 0,
  };
}

export function describeForestReturn(blockIndex: number, scroll: "r1" | "r2" | "fake") {
  const block = blockIndex + 1;
  if (scroll === "r1") {
    return {
      type: MatchEvents.r1Returned(blockIndex),
      text: `Zone 2 · R1 KFS returned to block ${block}`,
      points: 0,
    };
  }
  if (scroll === "r2") {
    return {
      type: MatchEvents.r2Returned(blockIndex),
      text: `Zone 2 · R2 KFS returned to block ${block}`,
      points: 0,
    };
  }
  return {
    type: MatchEvents.fakeReturned(blockIndex),
    text: `Zone 2 · Fake KFS returned to block ${block}`,
    points: 0,
  };
}

export function describeArenaPlace(court: CourtSide, cellLabel: string, points: number) {
  return {
    type: MatchEvents.arenaPlace(court, cellLabel),
    text: `Zone 3 · ${court.toUpperCase()} placed KFS at ${cellLabel}`,
    points,
  };
}

export function describeArenaPoke(cellLabel: string, points: number) {
  return {
    type: MatchEvents.arenaPoke(cellLabel),
    text: `Zone 3 · KFS removed from ${cellLabel}`,
    points: -points,
  };
}

export function describeOpponentArenaPoke(
  attacker: CourtSide,
  victim: CourtSide,
  cellLabel: string,
  points: number,
) {
  return {
    type: MatchEvents.opponentArenaPoke(attacker, victim, cellLabel),
    text: `Zone 3 · ${attacker.toUpperCase()} poked ${victim.toUpperCase()} KFS at ${cellLabel} (−${points} ${victim.toUpperCase()})`,
    points: 0,
  };
}

export function describeVictimArenaPoke(
  attacker: CourtSide,
  victim: CourtSide,
  cellLabel: string,
  points: number,
) {
  return {
    type: MatchEvents.opponentArenaPoke(attacker, victim, cellLabel),
    text: `Zone 3 · ${attacker.toUpperCase()} poked your KFS at ${cellLabel}`,
    points: -points,
  };
}

export function describeArenaKfsEntry(count: number) {
  return {
    type: MatchEvents.arenaKfsEntry,
    text: `Zone 3 · KFS entered Arena · #${count}`,
    points: 10,
  };
}

export function describeKfmWin(winner: CourtSide) {
  return {
    type: MatchEvents.kfmWin(winner),
    text: `Zone 3 · Kung Fu Master (${winner.toUpperCase()}) — vertical/diagonal complete`,
    points: 0,
  };
}

export function describeViolation() {
  return {
    type: MatchEvents.violation,
    text: "Violation · Rule breach recorded",
    points: 0,
  };
}

export function describePrepComplete() {
  return {
    type: MatchEvents.prepComplete,
    text: "Preparation complete · match phase started",
    points: 0,
  };
}

/** Human-readable label for event log UI (legacy + new tokens). */
export function formatEventLogLabel(type: string, description: string): string {
  if (description.trim()) return description;
  if (type.startsWith("Z1_STAFF")) return type.replace("Z1_STAFF_", "Z1 Staff · ");
  if (type.startsWith("Z1_SPEAR")) return type.replace("Z1_SPEAR_", "Z1 Spear · ");
  if (type.startsWith("Z2_")) return type.replace(/_/g, " · ");
  if (type.startsWith("Z3_")) return type.replace(/_/g, " · ");
  if (type.startsWith("KFM_WIN")) return "Z3 · Kung Fu Master win";
  if (type === MatchEvents.violation) return "Violation · Rule breach recorded";
  if (type === "PREP_COMPLETE" || type === "PREP_TIMEOUT") return "Prep complete";
  return type;
}

/** Backward-compatible metric filters for legacy event type strings. */
export function isWeaponAssemblyEvent(type: string) {
  return type === "Z1_WEAPON_ASSEMBLE" || type.startsWith("Z1_WEAPON_ASSEMBLE_");
}

export function isR1CollectEvent(type: string) {
  return type === "Z2_R1_COLLECTED" || type.startsWith("Z2_R1_COLLECTED");
}

export function isR2CollectEvent(type: string) {
  return type === "Z2_R2_COLLECTED" || type.startsWith("Z2_R2_COLLECTED");
}

export function isArenaPlaceEvent(type: string) {
  return (
    type.startsWith("Z3_") &&
    !type.includes("POKE") &&
    !type.startsWith("KFM") &&
    type !== MatchEvents.arenaKfsEntry
  );
}

/** Parse `Z3_RED_A1` / `Z3_BLUE_B2` → court + cell label. */
export function parseArenaPlaceEvent(
  type: string,
): { court: CourtSide; cellLabel: string } | null {
  if (!isArenaPlaceEvent(type)) return null;
  const match = type.match(/^Z3_(RED|BLUE)_([A-C][1-3])$/);
  if (!match) return null;
  return {
    court: match[1].toLowerCase() as CourtSide,
    cellLabel: match[2],
  };
}

export function isOpponentArenaPokeEvent(type: string) {
  return /^Z3_(RED|BLUE)_POKE_(RED|BLUE)_/.test(type);
}

/** True when `attacker` is the poking side (excludes victim sibling copies of the same token). */
export function isAttackerOpponentArenaPokeEvent(type: string, attacker: CourtSide) {
  return type.startsWith(`Z3_${attacker.toUpperCase()}_POKE_`);
}

export function isFakeTouchEvent(type: string) {
  return type.startsWith("Z2_FAKE_TOUCH");
}

export function isArenaKfsEntryEvent(type: string) {
  return type === MatchEvents.arenaKfsEntry;
}

export function isKfmWinEvent(type: string) {
  return type === "KFM_WIN" || type.startsWith("KFM_WIN_");
}

export function isPrepCompleteEvent(type: string) {
  return type === "PREP_COMPLETE" || type === "PREP_TIMEOUT";
}

export function isSpearheadPickupEvent(type: string) {
  return type.startsWith("Z1_SPEAR_PICKUP");
}

export function isQuickZone1Event(type: string) {
  return type === MatchEvents.staffPickupQuick || type === MatchEvents.spearheadPickupQuick;
}
