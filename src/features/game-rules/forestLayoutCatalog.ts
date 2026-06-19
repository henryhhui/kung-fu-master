/**
 * Zone 2 forest layout catalog — all rulebook-valid KFS placements (3×R1, 4×R2, 1×Fake).
 *
 * Rules (ABU Robocon 2026 §3.3.3–3.3.5, §4.1.4):
 * - 3× R1 KFS on pathway blocks (not interior blocks 5 & 8)
 * - 4× R2 KFS on any remaining forest blocks
 * - 1× Fake KFS on any remaining block except entrance blocks 1–3
 *
 * Total valid combinations: 57,960 — each assigned ID `Z2-00001` … `Z2-57960`.
 */

import type { ForestBlock, ScrollType } from "@/features/match/types";
import {
  ENTRANCE_BLOCK_INDICES,
  R1_PATHWAY_BLOCK_INDICES,
} from "@/features/game-rules/meihuaForest";

const ALL_BLOCK_INDICES = Array.from({ length: 12 }, (_, index) => index);

export const FOREST_LAYOUT_CATALOG_SIZE = 57_960;

export interface ForestLayoutCatalogEntry {
  /** Canonical ID, e.g. Z2-00042 */
  id: string;
  /** 1-based index in generation order */
  index: number;
  /** 12-char encoding: 1=R1, 2=R2, F=Fake, .=empty */
  signature: string;
  /** Scroll type per block index 0–11 */
  blocks: ScrollType[];
}

function scrollToChar(scroll: ScrollType): string {
  if (scroll === "r1") return "1";
  if (scroll === "r2") return "2";
  if (scroll === "fake") return "F";
  return ".";
}

export function blocksToSignature(types: readonly (ScrollType | null)[]): string {
  return types.map((type) => scrollToChar(type)).join("");
}

export function signatureToBlocks(signature: string): ScrollType[] {
  return signature.split("").map((char) => {
    if (char === "1") return "r1";
    if (char === "2") return "r2";
    if (char === "F") return "fake";
    return null;
  });
}

export function formatForestLayoutId(index: number): string {
  return `Z2-${String(index).padStart(5, "0")}`;
}

export function parseForestLayoutId(raw: string): number | null {
  const match = raw.trim().toUpperCase().match(/^Z2-(\d{1,5})$/);
  if (!match) return null;
  const index = Number.parseInt(match[1], 10);
  if (!Number.isFinite(index) || index < 1 || index > FOREST_LAYOUT_CATALOG_SIZE) return null;
  return index;
}

/** Random catalog ID in Z2-00001 … Z2-57960 for practice lookups. */
export function randomForestLayoutCatalogId(): string {
  const index = 1 + Math.floor(Math.random() * FOREST_LAYOUT_CATALOG_SIZE);
  return formatForestLayoutId(index);
}

/** Parse catalog or custom ID (Z2-00001 or Z2-C-0001). */
export function parseAnyForestLayoutId(raw: string): string | null {
  const trimmed = raw.trim().toUpperCase();
  if (/^Z2-C-\d{1,4}$/.test(trimmed)) return trimmed;
  const index = parseForestLayoutId(trimmed);
  if (index) return formatForestLayoutId(index);
  return null;
}

function* combinations<T>(items: readonly T[], size: number): Generator<T[]> {
  if (size === 0) {
    yield [];
    return;
  }
  if (items.length < size) return;

  function* pick(start: number, chosen: T[]): Generator<T[]> {
    if (chosen.length === size) {
      yield [...chosen];
      return;
    }
    for (let i = start; i <= items.length - (size - chosen.length); i += 1) {
      chosen.push(items[i]);
      yield* pick(i + 1, chosen);
      chosen.pop();
    }
  }

  yield* pick(0, []);
}

function buildLayoutTypes(r1Blocks: number[], r2Blocks: number[], fakeBlock: number): ScrollType[] {
  const types: ScrollType[] = Array(12).fill(null);
  for (const index of r1Blocks) types[index] = "r1";
  for (const index of r2Blocks) types[index] = "r2";
  types[fakeBlock] = "fake";
  return types;
}

function generateCatalogEntries(): ForestLayoutCatalogEntry[] {
  const entries: ForestLayoutCatalogEntry[] = [];
  let index = 1;

  for (const r1Blocks of combinations(R1_PATHWAY_BLOCK_INDICES, 3)) {
    const r1Set = new Set(r1Blocks);
    const afterR1 = ALL_BLOCK_INDICES.filter((block) => !r1Set.has(block));

    for (const r2Blocks of combinations(afterR1, 4)) {
      const r2Set = new Set(r2Blocks);
      const afterR2 = afterR1.filter((block) => !r2Set.has(block));
      const fakeCandidates = afterR2.filter((block) => !ENTRANCE_BLOCK_INDICES.has(block));

      for (const fakeBlock of fakeCandidates) {
        const blocks = buildLayoutTypes(r1Blocks, r2Blocks, fakeBlock);
        const signature = blocksToSignature(blocks);
        entries.push({ id: formatForestLayoutId(index), index, signature, blocks });
        index += 1;
      }
    }
  }

  return entries;
}

interface ForestLayoutCatalog {
  entries: ForestLayoutCatalogEntry[];
  bySignature: Map<string, ForestLayoutCatalogEntry>;
  byId: Map<string, ForestLayoutCatalogEntry>;
}

let catalogCache: ForestLayoutCatalog | null = null;

export function getForestLayoutCatalog(): ForestLayoutCatalog {
  if (catalogCache) return catalogCache;

  const entries = generateCatalogEntries();
  const bySignature = new Map<string, ForestLayoutCatalogEntry>();
  const byId = new Map<string, ForestLayoutCatalogEntry>();

  for (const entry of entries) {
    bySignature.set(entry.signature, entry);
    byId.set(entry.id, entry);
  }

  catalogCache = { entries, bySignature, byId };
  return catalogCache;
}

export function getForestLayoutById(id: string): ForestLayoutCatalogEntry | null {
  const normalized = id.trim().toUpperCase();
  const custom = getCustomLayouts().entries.find((entry) => entry.id === normalized);
  if (custom) return custom;
  return getForestLayoutCatalog().byId.get(normalized) ?? null;
}

export function getForestLayoutByIndex(index: number): ForestLayoutCatalogEntry | null {
  return getForestLayoutCatalog().entries[index - 1] ?? null;
}

/** Whether blocks satisfy setup quotas and placement rules. */
export function isValidForestLayout(types: readonly (ScrollType | null)[]): boolean {
  if (types.length !== 12) return false;

  let r1 = 0;
  let r2 = 0;
  let fake = 0;

  for (let index = 0; index < types.length; index += 1) {
    const type = types[index];
    if (type === "r1") {
      if (!R1_PATHWAY_BLOCK_INDICES.includes(index)) return false;
      r1 += 1;
    } else if (type === "r2") {
      r2 += 1;
    } else if (type === "fake") {
      if (ENTRANCE_BLOCK_INDICES.has(index)) return false;
      fake += 1;
    }
  }

  return r1 === 3 && r2 === 4 && fake === 1;
}

export function forestBlocksToTypes(blocks: ForestBlock[]): ScrollType[] {
  return blocks.map((block) => block.kfsType);
}

export function typesToForestBlocks(types: readonly ScrollType[]): ForestBlock[] {
  return types.map((kfsType, index) => ({
    kfsType,
    collected: false,
    height: index + 1 <= 4 ? 200 : index + 1 <= 8 ? 400 : 600,
  }));
}

/** Resolve catalog ID from recorded forest blocks; null if incomplete or invalid. */
export function resolveForestLayoutId(blocks: ForestBlock[]): string | null {
  const types = forestBlocksToTypes(blocks);
  if (!isValidForestLayout(types)) return null;
  const signature = blocksToSignature(types);
  const custom = getCustomLayouts().bySignature.get(signature);
  if (custom) return custom.id;
  return getForestLayoutCatalog().bySignature.get(signature)?.id ?? null;
}

// ── Custom layouts (in-memory session cache) — for layouts missing from generated catalog ──

let customEntries: ForestLayoutCatalogEntry[] = [];

interface CustomLayoutStore {
  bySignature: Map<string, ForestLayoutCatalogEntry>;
  entries: ForestLayoutCatalogEntry[];
}

function loadCustomLayoutsRaw(): ForestLayoutCatalogEntry[] {
  return customEntries;
}

function saveCustomLayoutsRaw(entries: ForestLayoutCatalogEntry[]) {
  customEntries = entries;
}

let customCache: CustomLayoutStore | null = null;

export function getCustomLayouts(): CustomLayoutStore {
  if (customCache) return customCache;
  const entries = loadCustomLayoutsRaw();
  const bySignature = new Map(entries.map((entry) => [entry.signature, entry]));
  customCache = { entries, bySignature };
  return customCache;
}

export function invalidateCustomLayoutCache() {
  customCache = null;
}

/** Register a valid layout; returns custom ID (Z2-C-###) or existing catalog ID. */
export function registerCustomForestLayout(types: ScrollType[]): {
  ok: true;
  id: string;
  created: boolean;
} | { ok: false; reason: string } {
  if (!isValidForestLayout(types)) {
    return { ok: false, reason: "Invalid layout — check R1/R2/Fake counts and block rules." };
  }
  const signature = blocksToSignature(types);
  const catalog = getForestLayoutCatalog();
  const existing = catalog.bySignature.get(signature);
  if (existing) return { ok: true, id: existing.id, created: false };

  const custom = getCustomLayouts();
  const existingCustom = custom.bySignature.get(signature);
  if (existingCustom) return { ok: true, id: existingCustom.id, created: false };

  const index = custom.entries.length + 1;
  const entry: ForestLayoutCatalogEntry = {
    id: `Z2-C-${String(index).padStart(4, "0")}`,
    index: FOREST_LAYOUT_CATALOG_SIZE + index,
    signature,
    blocks: [...types],
  };
  const next = [...custom.entries, entry];
  saveCustomLayoutsRaw(next);
  invalidateCustomLayoutCache();
  return { ok: true, id: entry.id, created: true };
}

export function verifyCatalogGeneration(): { count: number; expected: number; valid: boolean } {
  const catalog = getForestLayoutCatalog();
  return {
    count: catalog.entries.length,
    expected: FOREST_LAYOUT_CATALOG_SIZE,
    valid: catalog.entries.length === FOREST_LAYOUT_CATALOG_SIZE,
  };
}

/** Compact legend for tooltips, e.g. "B1:R1 B4:R2 B7:Fake" */
export function formatForestLayoutLegend(types: readonly ScrollType[]): string {
  return types
    .map((type, index) => (type ? `B${index + 1}:${type === "fake" ? "Fake" : type.toUpperCase()}` : null))
    .filter((part): part is string => part !== null)
    .join(" · ");
}

export function formatForestLayoutCounts(types: readonly ScrollType[]): string {
  const r1 = types.filter((type) => type === "r1").length;
  const r2 = types.filter((type) => type === "r2").length;
  const fake = types.filter((type) => type === "fake").length;
  return `R1×${r1} R2×${r2} Fake×${fake}`;
}
