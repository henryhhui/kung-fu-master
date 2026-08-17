/**
 * Supabase env + table names (Vite embeds VITE_* at build time).
 */

export function isSupabaseEnabled(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

export const SUPABASE_TABLE =
  (import.meta.env.VITE_SUPABASE_TABLE_NAME as string | undefined) || "match_sessions";

export const SUPABASE_TEAM_LAYOUTS_TABLE =
  (import.meta.env.VITE_SUPABASE_TEAM_LAYOUTS_TABLE as string | undefined) || "team_forest_layouts";

export const SUPABASE_TEAM_LAYOUT_NOTES_TABLE =
  (import.meta.env.VITE_SUPABASE_TEAM_LAYOUT_NOTES_TABLE as string | undefined) || "team_layout_notes";

export const SUPABASE_TEAM_ROBOT_NAMES_TABLE =
  (import.meta.env.VITE_SUPABASE_TEAM_ROBOT_NAMES_TABLE as string | undefined) || "team_robot_names";
