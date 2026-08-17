/**
 * Team competition forest layouts — persisted in Supabase.
 */

import type { CourtSide, ForestBlock } from "@/features/match/types";
import {
  SUPABASE_TEAM_LAYOUTS_TABLE,
  SUPABASE_TEAM_LAYOUT_NOTES_TABLE,
} from "@/lib/supabaseConfig";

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

export const TEAM_LAYOUTS_TABLE = SUPABASE_TEAM_LAYOUTS_TABLE;
export const TEAM_LAYOUT_NOTES_TABLE = SUPABASE_TEAM_LAYOUT_NOTES_TABLE;