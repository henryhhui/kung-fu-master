/**
 * Competition team roster — single source of truth for practice & scout dropdowns.
 */

export interface TeamRosterEntry {
  value: string;
  label: string;
  uni: string;
  robot1: string;
  robot2: string;
}

type RobotNameOverrideMap = Record<string, { robot1: string; robot2: string }>;

let rosterOverrideCache: RobotNameOverrideMap = {};

export function applyRosterOverrides(overrides: RobotNameOverrideMap) {
  rosterOverrideCache = overrides;
}

export function getRosterOverrides(): RobotNameOverrideMap {
  return rosterOverrideCache;
}

export function mergeTeamEntry(base: TeamRosterEntry): TeamRosterEntry {
  const override = rosterOverrideCache[base.value];
  if (!override) return base;
  return {
    ...base,
    robot1: override.robot1 || base.robot1,
    robot2: override.robot2 || base.robot2,
  };
}

export const COMPETITION_TEAMS: TeamRosterEntry[] = [
  { value: "CityU - DreamComeTrue", label: "CityU - DreamComeTrue", uni: "CityU", robot1: "R1", robot2: "R2" },
  { value: "CityU - DreamWalk", label: "CityU - DreamWalk", uni: "CityU", robot1: "R1", robot2: "R2" },
  { value: "CUHK - Power Builder", label: "CUHK - Power Builder", uni: "CUHK", robot1: "R1", robot2: "R2" },
  { value: "CUHK - Power Shuttle", label: "CUHK - Power Shuttle", uni: "CUHK", robot1: "R1", robot2: "R2" },
  { value: "EdUHK - Architeacher", label: "EdUHK - Architeacher", uni: "EdUHK", robot1: "R1", robot2: "R2" },
  { value: "HKBU - HKBU Robotics", label: "HKBU - HKBU Robotics", uni: "HKBU", robot1: "R1", robot2: "R2" },
  { value: "HKU - Sapientia", label: "HKU - Sapientia", uni: "HKU", robot1: "Nezha", robot2: "Wukong" },
  { value: "HKU - Virtus", label: "HKU - Virtus", uni: "HKU", robot1: "Po", robot2: "Oogway" },
  { value: "HKUST - Fiery Dragon", label: "HKUST - Fiery Dragon", uni: "HKUST", robot1: "R1", robot2: "R2" },
  { value: "HKUST - War Dragon", label: "HKUST - War Dragon", uni: "HKUST", robot1: "R1", robot2: "R2" },
  { value: "IVE - Adversity Saga", label: "IVE - Adversity Saga", uni: "IVE", robot1: "R1", robot2: "R2" },
  { value: "IVE - Autobots Fighter", label: "IVE - Autobots Fighter", uni: "IVE", robot1: "R1", robot2: "R2" },
  { value: "LingU - LU Robotics Team", label: "LingU - LU Robotics Team", uni: "LingU", robot1: "R1", robot2: "R2" },
  { value: "PolyU - PolyBotics", label: "PolyU - PolyBotics", uni: "PolyU", robot1: "R1", robot2: "R2" },
  { value: "PolyU - Redbricks", label: "PolyU - Redbricks", uni: "PolyU", robot1: "R1", robot2: "R2" },
];

export const DEFAULT_TEAM = "HKU - Virtus";
/** @deprecated Use DEFAULT_TEAM */
export const DEFAULT_PRACTICE_TEAM = DEFAULT_TEAM;
/** @deprecated Use DEFAULT_TEAM */
export const DEFAULT_SCOUT_TEAM = DEFAULT_TEAM;

export function findTeam(value: string | undefined): TeamRosterEntry | undefined {
  if (!value) return undefined;
  const base = COMPETITION_TEAMS.find((team) => team.value === value);
  if (!base) return undefined;
  return mergeTeamEntry(base);
}

export function teamSelectPayload(value: string) {
  const roster = findTeam(value);
  return {
    team: value,
    university: roster?.uni ?? value.split(" - ")[0]?.trim(),
    robot1: roster?.robot1 ?? "R1",
    robot2: roster?.robot2 ?? "R2",
  };
}

/** Institution code (e.g. HKU) for filters — works with legacy rows that stored full team name. */
export function getSessionInstitution(session?: {
  team?: string;
  university?: string;
}): string | undefined {
  const name = session?.team ?? session?.university;
  if (!name?.trim()) return undefined;
  const roster = findTeam(name);
  if (roster) return roster.uni;
  if (session?.university && !session.university.includes(" - ")) return session.university;
  return name.split(" - ")[0]?.trim();
}

/** Full team label for display and summary filters. */
export function getSessionTeamName(session?: {
  team?: string;
  university?: string;
}): string | undefined {
  const name = session?.team ?? session?.university;
  return name?.trim() || undefined;
}

export function sessionHasTeam(session?: { team?: string; university?: string }): boolean {
  const name = session?.team ?? session?.university;
  return Boolean(name?.trim());
}

export function clearTeamPayload() {
  return { team: undefined, university: undefined, robot1: undefined, robot2: undefined };
}

/** HKU teams first (Virtus, Sapientia), then all others A–Z. */
export function teamsForDropdown(): TeamRosterEntry[] {
  const hkuOrder = ["HKU - Virtus", "HKU - Sapientia"];
  const hkuTeams = hkuOrder
    .map((value) => findTeam(value))
    .filter((team): team is TeamRosterEntry => team !== undefined);
  const others = COMPETITION_TEAMS.filter((team) => team.uni !== "HKU")
    .map(mergeTeamEntry)
    .sort((a, b) => a.label.localeCompare(b.label));
  return [...hkuTeams, ...others];
}
