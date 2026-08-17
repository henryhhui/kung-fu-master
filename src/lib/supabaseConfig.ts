/**
 * Supabase env + table names (Vite embeds VITE_* at build time).
 */

function readViteEnv(name: string): string {
  const value = import.meta.env[name];
  return typeof value === "string" ? value.trim() : "";
}

/** True when both Supabase Vite env vars are non-empty after trim. */
export function isSupabaseEnabled(): boolean {
  return Boolean(readViteEnv("VITE_SUPABASE_URL") && readViteEnv("VITE_SUPABASE_ANON_KEY"));
}

export const SUPABASE_TABLE =
  readViteEnv("VITE_SUPABASE_TABLE_NAME") || "match_sessions";

export const SUPABASE_TEAM_LAYOUTS_TABLE =
  readViteEnv("VITE_SUPABASE_TEAM_LAYOUTS_TABLE") || "team_forest_layouts";

export const SUPABASE_TEAM_LAYOUT_NOTES_TABLE =
  readViteEnv("VITE_SUPABASE_TEAM_LAYOUT_NOTES_TABLE") || "team_layout_notes";

export const SUPABASE_TEAM_ROBOT_NAMES_TABLE =
  readViteEnv("VITE_SUPABASE_TEAM_ROBOT_NAMES_TABLE") || "team_robot_names";
