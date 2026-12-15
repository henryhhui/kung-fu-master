/**
 * Load & save per-team robot names from Supabase.
 */

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { applyRosterOverrides, getRosterOverrides } from "@/features/game-rules/teamRoster";
import {
  mapTeamRobotNamesRow,
  mapTeamRobotNamesToRow,
  overridesFromRows,
  TEAM_ROBOT_NAMES_TABLE,
  type TeamRobotNames,
} from "@/features/team-roster/teamRobotNames";
import { isSupabaseEnabled } from "@/lib/supabaseConfig";
import { supabase } from "@/lib/supabaseClient";
import { UI } from "@/lib/uiCopy";

interface TeamRobotNamesContextValue {
  loading: boolean;
  error: string | null;
  revision: number;
  saveRobotNames: (teamValue: string, robot1: string, robot2: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const TeamRobotNamesContext = createContext<TeamRobotNamesContextValue | null>(null);

export function TeamRobotNamesProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!isSupabaseEnabled()) {
      applyRosterOverrides({});
      setRevision((value) => value + 1);
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase.from(TEAM_ROBOT_NAMES_TABLE).select("*");

    if (fetchError) {
      setError(fetchError.message);
      applyRosterOverrides({});
    } else {
      const rows = (data ?? []).map((row) => mapTeamRobotNamesRow(row as Record<string, unknown>));
      applyRosterOverrides(overridesFromRows(rows));
    }

    setRevision((value) => value + 1);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveRobotNames = useCallback(async (teamValue: string, robot1: string, robot2: string) => {
    const entry: TeamRobotNames = {
      teamValue,
      robot1: robot1.trim() || "R1",
      robot2: robot2.trim() || "R2",
      updatedAt: new Date().toISOString(),
    };

    applyRosterOverrides({
      ...getRosterOverrides(),
      [entry.teamValue]: { robot1: entry.robot1, robot2: entry.robot2 },
    });
    setRevision((value) => value + 1);

    if (!isSupabaseEnabled()) {
      throw new Error(UI.cloudNotConfigured);
    }

    const { error: upsertError } = await supabase
      .from(TEAM_ROBOT_NAMES_TABLE)
      .upsert(mapTeamRobotNamesToRow(entry), { onConflict: "team_value" });

    if (upsertError) throw new Error(upsertError.message);
  }, []);

  return (
    <TeamRobotNamesContext.Provider value={{ loading, error, revision, saveRobotNames, refresh }}>
      {children}
    </TeamRobotNamesContext.Provider>
  );
}

export function useTeamRobotNames() {
  const context = useContext(TeamRobotNamesContext);
  if (!context) {
    throw new Error("useTeamRobotNames must be used within TeamRobotNamesProvider");
  }
  return context;
}
