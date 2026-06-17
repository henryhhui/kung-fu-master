/** True when Vite env vars for Supabase are present. */
export function isSupabaseEnabled(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

export const SUPABASE_TABLE =
  (import.meta.env.VITE_SUPABASE_TABLE_NAME as string | undefined) || "match_sessions";
