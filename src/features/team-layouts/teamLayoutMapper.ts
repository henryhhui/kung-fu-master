/**
 * Supabase row mapper for team forest layouts.
 */

import type { TeamForestLayout } from "@/features/team-layouts/types";
import type { ForestBlock } from "@/features/match/types";

export function mapTeamLayoutRow(row: Record<string, unknown>): TeamForestLayout {
  return {
    id: String(row.id),
    teamValue: String(row.team_value ?? row.teamValue ?? ""),
    label: String(row.label ?? "Layout"),
    court: (row.court ?? "red") as TeamForestLayout["court"],
    forestBlocks: (row.forest_blocks ?? row.forestBlocks ?? []) as ForestBlock[],
    catalogLayoutId: (row.catalog_layout_id ?? row.catalogLayoutId ?? null) as string | null,
    sortOrder: Number(row.sort_order ?? row.sortOrder ?? 0),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? new Date().toISOString()),
  };
}

export function mapTeamLayoutToRow(layout: TeamForestLayout): Record<string, unknown> {
  return {
    id: layout.id,
    team_value: layout.teamValue,
    label: layout.label,
    court: layout.court,
    forest_blocks: layout.forestBlocks,
    catalog_layout_id: layout.catalogLayoutId,
    sort_order: layout.sortOrder,
    updated_at: new Date().toISOString(),
  };
}
