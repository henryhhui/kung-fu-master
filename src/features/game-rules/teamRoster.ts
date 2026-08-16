/**
 * Competition team roster — ABU Robocon 2026 international contest (16 teams / 15 regions).
 */

export interface TeamRosterEntry {
  value: string;
  /** Plain display name (no flag). */
  label: string;
  /** Country / region code used for filters. */
  uni: string;
  flag: string;
  /** Compact scoreboard name (without flag). */
  shortName: string;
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

function entry(
  region: string,
  flag: string,
  options?: {
    value?: string;
    shortName?: string;
    robot1?: string;
    robot2?: string;
  },
): TeamRosterEntry {
  const value = options?.value ?? region;
  return {
    value,
    label: value,
    uni: region,
    flag,
    shortName: options?.shortName ?? region,
    robot1: options?.robot1 ?? "R1",
    robot2: options?.robot2 ?? "R2",
  };
}

/** Home team shown first in dropdowns (HKU representative). */
export const PRIORITY_TEAM_VALUES = ["Hong Kong - HKU"] as const;

export const COMPETITION_TEAMS: TeamRosterEntry[] = [
  entry("Cambodia", "🇰🇭"),
  entry("China", "🇨🇳"),
  entry("Egypt", "🇪🇬"),
  entry("Fiji", "🇫🇯"),
  entry("Hong Kong", "🇭🇰", {
    value: "Hong Kong - HKU",
    shortName: "HKU",
    robot1: "Po",
    robot2: "Oogway",
  }),
  entry("Hong Kong", "🇭🇰", {
    value: "Hong Kong - CUHK",
    shortName: "CUHK",
  }),
  entry("India", "🇮🇳"),
  entry("Indonesia", "🇮🇩"),
  entry("Japan", "🇯🇵"),
  entry("Kazakhstan", "🇰🇿"),
  entry("Macao", "🇲🇴"),
  entry("Malaysia", "🇲🇾"),
  entry("Mongolia", "🇲🇳"),
  entry("Nepal", "🇳🇵"),
  entry("Thailand", "🇹🇭"),
  entry("Vietnam", "🇻🇳"),
];

export const DEFAULT_TEAM = PRIORITY_TEAM_VALUES[0];

export function findTeam(value: string | undefined): TeamRosterEntry | undefined {
  if (!value) return undefined;
  const base = COMPETITION_TEAMS.find((team) => team.value === value);
  if (!base) return undefined;
  return mergeTeamEntry(base);
}

/** Plain team name when known; otherwise the raw stored value. */
export function formatTeamLabel(value: string | undefined): string {
  if (!value?.trim()) return "TBD";
  return findTeam(value)?.label ?? value;
}

/** Dropdown-only label with country flag. */
export function formatTeamPickerLabel(team: TeamRosterEntry): string {
  return `${team.flag} ${team.label}`;
}

/** Dropdown label from a stored team value (falls back to plain text). */
export function formatTeamPickerLabelFromValue(value: string | undefined): string {
  const team = findTeam(value);
  if (team) return formatTeamPickerLabel(team);
  return formatTeamLabel(value);
}

/** Compact scoreboard label without flag. */
export function formatTeamShortLabel(value: string | undefined): string {
  if (!value?.trim()) return "TBD";
  const team = findTeam(value);
  if (!team) return value.split(" - ").pop() ?? value;
  return team.shortName;
}

/** Compact scoreboard label with country flag (e.g. 🇭🇰 HKU). */
export function formatTeamShortLabelWithFlag(value: string | undefined): string {
  if (!value?.trim()) return "TBD";
  const team = findTeam(value);
  if (!team) return formatTeamShortLabel(value);
  return `${team.flag} ${team.shortName}`;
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

/** Region / institution code for filters — works with legacy rows that stored full team name. */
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

/** Hong Kong - HKU first, then all others A–Z. */
export function teamsForDropdown(): TeamRosterEntry[] {
  const priority = new Set<string>(PRIORITY_TEAM_VALUES);
  const homeTeams = PRIORITY_TEAM_VALUES.map((value) => findTeam(value)).filter(
    (team): team is TeamRosterEntry => team !== undefined,
  );
  const others = COMPETITION_TEAMS.filter((team) => !priority.has(team.value))
    .map(mergeTeamEntry)
    .sort((a, b) => a.value.localeCompare(b.value));
  return [...homeTeams, ...others];
}
