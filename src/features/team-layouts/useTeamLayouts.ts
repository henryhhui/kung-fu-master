/**
 * CRUD for per-team competition Zone 2 layouts (Supabase).
 */

import { useCallback, useEffect, useState } from "react";
import type { CourtSide, ForestBlock } from "@/features/match/types";
import { resolveForestLayoutId } from "@/features/game-rules/forestLayoutCatalog";
import { forestBlocksToTypes, typesToForestBlocks } from "@/features/game-rules/forestLayoutCatalog";
import { mapTeamLayoutRow, mapTeamLayoutToRow } from "@/features/team-layouts/teamLayoutMapper";
import {
  TEAM_LAYOUT_NOTES_TABLE,
  TEAM_LAYOUTS_TABLE,
  type TeamForestLayout,
} from "@/features/team-layouts/types";
import { isSupabaseEnabled } from "@/lib/supabaseConfig";
import { supabase } from "@/lib/supabaseClient";

export function useTeamLayouts() {
  const [layouts, setLayouts] = useState<TeamForestLayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teamNotes, setTeamNotes] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!isSupabaseEnabled()) {
      setError("Cloud database not configured.");
      setLayouts([]);
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase
      .from(TEAM_LAYOUTS_TABLE)
      .select("*")
      .order("team_value")
      .order("sort_order");

    const { data: notesData, error: notesError } = await supabase
      .from(TEAM_LAYOUT_NOTES_TABLE)
      .select("team_value,note");

    if (fetchError) {
      setError(fetchError.message);
      setLayouts([]);
    } else {
      setLayouts((data ?? []).map((row) => mapTeamLayoutRow(row as Record<string, unknown>)));
    }
    if (!notesError) {
      const nextNotes: Record<string, string> = {};
      for (const row of notesData ?? []) {
        nextNotes[String(row.team_value)] = String(row.note ?? "");
      }
      setTeamNotes(nextNotes);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const persist = useCallback(async (layout: TeamForestLayout) => {
    if (!isSupabaseEnabled()) {
      throw new Error("Cloud database not configured.");
    }

    const { error: upsertError } = await supabase
      .from(TEAM_LAYOUTS_TABLE)
      .upsert(mapTeamLayoutToRow(layout), { onConflict: "id" });
    if (upsertError) throw new Error(upsertError.message);

    setLayouts((prev) => [layout, ...prev.filter((entry) => entry.id !== layout.id)]);
  }, []);

  const createLayout = useCallback(
    async (teamValue: string, court: CourtSide, label: string, blocks: ForestBlock[]) => {
      const catalogLayoutId = resolveForestLayoutId(blocks);
      const teamLayouts = layouts.filter((l) => l.teamValue === teamValue);
      const layout: TeamForestLayout = {
        id: crypto.randomUUID(),
        teamValue,
        label: label || `Layout ${teamLayouts.length + 1}`,
        court,
        forestBlocks: blocks,
        catalogLayoutId,
        sortOrder: teamLayouts.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await persist(layout);
      return layout;
    },
    [layouts, persist],
  );

  const updateLayout = useCallback(
    async (id: string, patch: Partial<Pick<TeamForestLayout, "label" | "court" | "forestBlocks">>) => {
      const existing = layouts.find((l) => l.id === id);
      if (!existing) return;
      const blocks = patch.forestBlocks ?? existing.forestBlocks;
      const updated: TeamForestLayout = {
        ...existing,
        ...patch,
        forestBlocks: blocks,
        catalogLayoutId: resolveForestLayoutId(blocks),
        updatedAt: new Date().toISOString(),
      };
      await persist(updated);
    },
    [layouts, persist],
  );

  const deleteLayout = useCallback(async (id: string) => {
    if (!isSupabaseEnabled()) {
      throw new Error("Cloud database not configured.");
    }

    const { error: delError } = await supabase.from(TEAM_LAYOUTS_TABLE).delete().eq("id", id);
    if (delError) throw new Error(delError.message);
    setLayouts((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const swapCourt = useCallback(
    async (id: string) => {
      const existing = layouts.find((l) => l.id === id);
      if (!existing) return;
      await updateLayout(id, { court: existing.court === "red" ? "blue" : "red" });
    },
    [layouts, updateLayout],
  );

  const saveTeamNote = useCallback(async (teamValue: string, note: string) => {
    if (!isSupabaseEnabled()) {
      throw new Error("Cloud database not configured.");
    }
    const { error: upsertError } = await supabase
      .from(TEAM_LAYOUT_NOTES_TABLE)
      .upsert({ team_value: teamValue, note, updated_at: new Date().toISOString() }, { onConflict: "team_value" });
    if (upsertError) throw new Error(upsertError.message);
    setTeamNotes((prev) => ({ ...prev, [teamValue]: note }));
  }, []);

  return {
    layouts,
    teamNotes,
    loading,
    error,
    refresh,
    createLayout,
    updateLayout,
    deleteLayout,
    swapCourt,
    saveTeamNote,
    isCloudEnabled: isSupabaseEnabled(),
  };
}

export { typesToForestBlocks };
