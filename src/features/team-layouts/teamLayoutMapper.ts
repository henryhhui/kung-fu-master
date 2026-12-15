/**
 * Maps team layout / note types (camelCase) ↔ Supabase rows (snake_case).
 * Schema: supabase/setup-complete.sql
 */

import type { TeamForestLayout } from "@/features/team-layouts/types";
import type { ForestBlock } from "@/features/match/types";

/** Postgres row for public.team_forest_layouts. */
export interface TeamForestLayoutRow {
  id: string;
  team_value: string;
  label: string;
  court: TeamForestLayout["court"];
  forest_blocks: ForestBlock[];
  catalog_layout_id: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Postgres row for public.team_layout_notes. */
export interface TeamLayoutNotesRow {
  team_value: string;
  note: string;
  updated_at: string;
}

export function mapTeamLayoutRow(row: Record<string, unknown>): TeamForestLayout {
  return {
    id: String(row.id),
    teamValue: String(row.team_value ?? ""),
    label: String(row.label ?? "Layout"),
    court: (row.court as TeamForestLayout["court"]) || "red",
    forestBlocks: (row.forest_blocks ?? []) as ForestBlock[],
    catalogLayoutId: (row.catalog_layout_id as string | null) ?? null,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapTeamLayoutToRow(layout: TeamForestLayout): TeamForestLayoutRow {
  return {
    id: layout.id,
    team_value: layout.teamValue,
    label: layout.label,
    court: layout.court,
    forest_blocks: layout.forestBlocks,
    catalog_layout_id: layout.catalogLayoutId,
    sort_order: layout.sortOrder,
    created_at: layout.createdAt,
    updated_at: new Date().toISOString(),
  };
}

export function mapTeamLayoutNotesRow(row: Record<string, unknown>): {
  teamValue: string;
  note: string;
} {
  return {
    teamValue: String(row.team_value ?? ""),
    note: String(row.note ?? ""),
  };
}

export function mapTeamLayoutNotesToRow(
  teamValue: string,
  note: string,
): TeamLayoutNotesRow {
  return {
    team_value: teamValue,
    note,
    updated_at: new Date().toISOString(),
  };
}
