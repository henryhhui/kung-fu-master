/**
 * Per-team R1/R2 robot name overrides.
 * Maps TeamRobotNames (camelCase) ↔ public.team_robot_names (snake_case).
 * Column names follow supabase/setup-complete.sql.
 */

import { SUPABASE_TEAM_ROBOT_NAMES_TABLE } from "@/lib/supabaseConfig";

export interface TeamRobotNames {
  teamValue: string;
  robot1: string;
  robot2: string;
  updatedAt: string;
}

/** Postgres row for public.team_robot_names. */
interface TeamRobotNamesRow {
  team_value: string;
  robot1: string;
  robot2: string;
  updated_at: string;
}

export const TEAM_ROBOT_NAMES_TABLE = SUPABASE_TEAM_ROBOT_NAMES_TABLE;
export type RobotNameOverrideMap = Record<string, { robot1: string; robot2: string }>;

export function mapTeamRobotNamesRow(row: Record<string, unknown>): TeamRobotNames {
  return {
    teamValue: String(row.team_value ?? ""),
    robot1: String(row.robot1 ?? "R1"),
    robot2: String(row.robot2 ?? "R2"),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapTeamRobotNamesToRow(entry: TeamRobotNames): TeamRobotNamesRow {
  return {
    team_value: entry.teamValue,
    robot1: entry.robot1,
    robot2: entry.robot2,
    updated_at: new Date().toISOString(),
  };
}

export function overridesFromRows(rows: TeamRobotNames[]): RobotNameOverrideMap {
  const map: RobotNameOverrideMap = {};
  for (const row of rows) {
    map[row.teamValue] = { robot1: row.robot1, robot2: row.robot2 };
  }
  return map;
}
