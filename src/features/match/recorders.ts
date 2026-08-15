/**
 * Per-court recorder names. The only persisted field is `recorders: string[]`.
 * Legacy `recorder` text is accepted only when reading old database rows.
 */

import type { MatchSession } from "@/features/match/types";

export type RecorderFields = {
  recorders?: unknown;
  /** Legacy text column — ignored once `recorders` has real names. */
  recorder?: unknown;
};

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function looksLikeSplitName(items: string[]): boolean {
  return items.length > 1 && items.every((item) => item.length === 1);
}

function parseNameList(value?: unknown): string[] {
  if (value == null || value === "") return [];

  if (Array.isArray(value)) {
    const items = uniqueNames(value.flatMap((item) => parseNameList(String(item ?? ""))));
    return looksLikeSplitName(items) ? [items.join("")] : items;
  }

  if (typeof value !== "string") return [];

  const trimmed = value.trim();
  if (!trimmed) return [];

  if (
    (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      return parseNameList(JSON.parse(trimmed) as unknown);
    } catch {
      // fall through
    }
  }

  const parts = uniqueNames(trimmed.split(/\s*,\s*/));
  return looksLikeSplitName(parts) ? [parts.join("")] : parts;
}

export function parseRecorderField(value?: unknown): string[] {
  return parseNameList(value);
}

export function normalizeRecorderNames(...sources: unknown[]): string[] {
  return uniqueNames(sources.flatMap((source) => parseNameList(source)));
}

/** Names on this court row. */
export function getSessionRecorderNames(session: RecorderFields): string[] {
  const fromArray = parseNameList(session.recorders);
  if (fromArray.length > 0 && !looksLikeSplitName(fromArray)) {
    return fromArray;
  }
  const fromText = parseNameList(session.recorder);
  if (looksLikeSplitName(fromArray) && fromText.length === 1) return fromText;
  return uniqueNames([...fromArray, ...fromText]);
}

export function formatRecorderDisplay(session: RecorderFields): string {
  return getSessionRecorderNames(session).join(", ") || "—";
}

export function formatCourtRecorderLabel(
  session: MatchSession,
  sibling?: MatchSession,
): string {
  const names = getCourtRecorderNames(session, sibling);
  const court = session.court.toUpperCase();
  return names.length > 0 ? `${court} ${names.join(", ")}` : `${court} —`;
}

/** Paired-match header: `BLUE Alice · RED Bob`. */
export function formatPairedRecorderSummary(
  blue?: MatchSession,
  red?: MatchSession,
): string {
  const parts: string[] = [];
  if (blue) parts.push(formatCourtRecorderLabel(blue, red));
  if (red) parts.push(formatCourtRecorderLabel(red, blue));
  return parts.join(" · ");
}

/**
 * Names to store when someone claims a court.
 * Drops names that only exist because the sibling-court recorder created a draft row.
 */
export function recordersForClaimedCourt(
  existing: RecorderFields,
  joiner: string | undefined,
  sibling?: RecorderFields,
): string[] {
  const existingNames = getSessionRecorderNames(existing);
  const siblingNames = new Set(sibling ? getSessionRecorderNames(sibling) : []);
  const kept = existingNames.filter((name) => !siblingNames.has(name));
  return normalizeRecorderNames(kept, joiner);
}

export function replaceRecorderName(
  recorders: unknown,
  previous: string | undefined,
  next: string,
): string[] {
  const incoming = next.trim();
  const current = parseNameList(recorders);
  if (!incoming) return current;
  const previousNames = new Set(parseNameList(previous));
  const kept = current.filter((name) => !previousNames.has(name));
  return uniqueNames([...kept, incoming]);
}

/**
 * Court-local names for Summary. Drops names copied from the sibling draft
 * without hiding a solo recorder who legitimately logged both courts.
 */
export function getCourtRecorderNames(
  session: RecorderFields,
  sibling?: RecorderFields,
): string[] {
  const mine = getSessionRecorderNames(session);
  if (!sibling) return mine;
  const theirs = getSessionRecorderNames(sibling);
  if (theirs.length === 0) return mine;
  const same =
    mine.length === theirs.length && mine.every((name) => theirs.includes(name));
  if (same) return mine;
  const extra = mine.filter((name) => !theirs.includes(name));
  if (extra.length > 0 && mine.some((name) => theirs.includes(name))) return extra;
  return mine;
}
