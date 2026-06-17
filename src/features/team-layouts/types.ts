/**
 * Team competition forest layouts — persisted in Supabase.
 */

import type { CourtSide, ForestBlock } from "@/features/match/types";

export interface TeamForestLayout {
  id: string;
  teamValue: string;
  label: string;
  court: CourtSide;
  forestBlocks: ForestBlock[];
  catalogLayoutId: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const TEAM_LAYOUTS_TABLE =
  (import.meta.env.VITE_SUPABASE_TEAM_LAYOUTS_TABLE as string | undefined) ||
  "team_forest_layouts";

export const TEAM_LAYOUT_NOTES_TABLE =
  (import.meta.env.VITE_SUPABASE_TEAM_LAYOUT_NOTES_TABLE as string | undefined) ||
  "team_layout_notes";
