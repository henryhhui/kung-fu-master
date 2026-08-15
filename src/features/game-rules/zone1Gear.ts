/**
 * Zone 1 gear — staff/spearhead slots committed to assembled weapons (rulebook §4.3).
 * After assembly, linked staff and spearhead cannot be returned to racks.
 */

import type { TimeEvent } from "@/features/match/types";
import { isWeaponAssemblyEvent } from "@/features/match/events/matchEvents";

function parseStaffIndex(type: string): number | null {
  const match = type.match(/Z1_STAFF_(?:PICKUP|RETURN)_S(\d+)/);
  return match ? Number.parseInt(match[1], 10) - 1 : null;
}

function parseSpearheadIndex(type: string): number | null {
  const match = type.match(/Z1_SPEAR_(?:PICKUP|RETURN)_SP(\d+)/);
  return match ? Number.parseInt(match[1], 10) - 1 : null;
}

function parseAssemblyIndices(type: string): { staffIndex: number; spearheadIndex: number } | null {
  const match = type.match(/Z1_WEAPON_ASSEMBLE_S(\d+)_SP(\d+)/);
  if (!match) return null;
  return {
    staffIndex: Number.parseInt(match[1], 10) - 1,
    spearheadIndex: Number.parseInt(match[2], 10) - 1,
  };
}

function sortEventsChronologically(events: TimeEvent[]): TimeEvent[] {
  return [...events].sort((a, b) => {
    const aLogged = a.loggedAt ?? 0;
    const bLogged = b.loggedAt ?? 0;
    if (aLogged !== bLogged) return aLogged - bLogged;
    if (a.matchTime !== b.matchTime) return a.matchTime - b.matchTime;
    return a.id.localeCompare(b.id);
  });
}

/** Next staff + spearhead pair to commit when assembling a weapon. */
export function pickGearForAssembly(
  staffStates: boolean[],
  spearheadStates: boolean[],
  lockedStaff: ReadonlySet<number>,
  lockedSpearheads: ReadonlySet<number>,
): { staffIndex: number; spearheadIndex: number } | null {
  const staffIndex = staffStates.findIndex((picked, index) => picked && !lockedStaff.has(index));
  const spearheadIndex = spearheadStates.findIndex((picked, index) => picked && !lockedSpearheads.has(index));
  if (staffIndex < 0 || spearheadIndex < 0) return null;
  return { staffIndex, spearheadIndex };
}

/** Staff slot to clear on opponent poke — never consume an assembly-locked staff. */
export function pickStaffForOpponentPoke(
  staffStates: boolean[],
  lockedStaff: ReadonlySet<number>,
): number {
  return staffStates.findIndex((picked, index) => picked && !lockedStaff.has(index));
}

/** Staff/spearhead slots locked by weapon assembly. */
export function getAssembledGearLocks(events: TimeEvent[]): {
  lockedStaff: ReadonlySet<number>;
  lockedSpearheads: ReadonlySet<number>;
} {
  const heldStaff: number[] = [];
  const heldSpearheads: number[] = [];
  const lockedStaff = new Set<number>();
  const lockedSpearheads = new Set<number>();

  for (const event of sortEventsChronologically(events)) {
    const staffIndex = parseStaffIndex(event.type);
    if (staffIndex !== null) {
      if (event.type.includes("PICKUP")) {
        if (!heldStaff.includes(staffIndex)) heldStaff.push(staffIndex);
      } else if (!lockedStaff.has(staffIndex)) {
        const heldAt = heldStaff.indexOf(staffIndex);
        if (heldAt >= 0) heldStaff.splice(heldAt, 1);
      }
      continue;
    }

    const spearIndex = parseSpearheadIndex(event.type);
    if (spearIndex !== null) {
      if (event.type.includes("PICKUP")) {
        if (!heldSpearheads.includes(spearIndex)) heldSpearheads.push(spearIndex);
      } else if (!lockedSpearheads.has(spearIndex)) {
        const heldAt = heldSpearheads.indexOf(spearIndex);
        if (heldAt >= 0) heldSpearheads.splice(heldAt, 1);
      }
      continue;
    }

    if (isWeaponAssemblyEvent(event.type)) {
      const explicit = parseAssemblyIndices(event.type);
      if (explicit) {
        lockedStaff.add(explicit.staffIndex);
        lockedSpearheads.add(explicit.spearheadIndex);
        continue;
      }

      // Legacy events without encoded gear — FIFO among held items.
      const staff = heldStaff.find((index) => !lockedStaff.has(index));
      const spear = heldSpearheads.find((index) => !lockedSpearheads.has(index));
      if (staff !== undefined) lockedStaff.add(staff);
      if (spear !== undefined) lockedSpearheads.add(spear);
    }
  }

  return { lockedStaff, lockedSpearheads };
}

export function canReturnStaffSlot(
  index: number,
  events: TimeEvent[],
  staffStates: boolean[],
): boolean {
  if (!staffStates[index]) return false;
  return !getAssembledGearLocks(events).lockedStaff.has(index);
}

export function canReturnSpearheadSlot(
  index: number,
  events: TimeEvent[],
  spearheadStates: boolean[],
): boolean {
  if (!spearheadStates[index]) return false;
  return !getAssembledGearLocks(events).lockedSpearheads.has(index);
}
