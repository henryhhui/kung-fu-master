/**
 * Event log time labels — prep/setup vs live match clock.
 */

import { isPrepCompleteEvent } from "@/features/match/events/matchEvents";
import { formatMatchTime } from "@/lib/matchTimeFormat";

export function formatEventMatchTime(matchTime: number, type: string): string {
  if (isPrepCompleteEvent(type) || type.startsWith("Z0")) return "Setup";
  if (matchTime <= 0 && (type.includes("STAFF") || type.includes("SPEAR") || type.includes("PREP"))) {
    return "Setup";
  }
  return formatMatchTime(matchTime);
}

export function getEventZone(type: string, description: string): "Z0" | "Z1" | "Z2" | "Z3" | null {
  const source = description.trim() || type;
  if (source.startsWith("Z0") || isPrepCompleteEvent(type)) return "Z0";
  if (source.startsWith("Z1") || type.startsWith("Z1_")) return "Z1";
  if (source.startsWith("Z2") || type.startsWith("Z2_")) return "Z2";
  if (source.startsWith("Z3") || type.startsWith("Z3_") || type.startsWith("KFM")) return "Z3";
  return null;
}
