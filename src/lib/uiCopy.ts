/**
 * Shared UI copy — keep short and consistent across start/join, dashboard, summary, and planner.
 */

export const UI = {
  loading: "Loading…",
  connecting: "Connecting…",
  starting: "Starting…",

  notesTitle: "Notes",
  notesPlaceholder: "Add notes…",
  notesEmpty: "No notes yet",

  noEvents: "No events yet",
  noTimings: "No timings yet",
  noSessionsTitle: "No sessions yet",
  noSessionsCopy: "Start a match to collect data.",
  goToDashboard: "Dashboard",
  noMatches: "No matches found",
  noLayouts: "No layouts yet",
  createFirstLayout: "Create first layout",
  noTimingData: "No timing data",

  selectTeam: "Select team…",
  selectTeamFirst: "Select a team",
  noTeam: "No team",
  noTeamTbd: "No team / TBD",
  allTeams: "All teams",
  teamFilter: "Filter team",
  allModes: "All modes",
  loggingMode: "Match mode",
  lockedAfterStart: "locked",
  modeFilter: "Filter mode",
  searchMatches: "Search matches…",

  scoreboard: "Scoreboard",
  eventLog: "Event log",
  liveMatch: "Live match",
  summary: "Match Summary",
  summaryNav: "Summary",
  back: "Back",
  newMatch: "New match",
  startMatch: "Start match",
  joinMatch: "Join match",
  join: "Join",
  reset: "Reset",
  teamPlanner: "Team planner",
  zone2Catalog: "Zone 2 catalog",
  findLayout: "Find layout",
  showLayout: "Show layout",
  randomLayout: "Random layout",
  browseCatalog: "Browse catalog",

  startOrJoin: "Start or join",
  recorderName: "Recorder name",
  yourName: "Your name",
  yourCourt: "Your court",
  matchId: "Match ID",
  joinById: "Join by ID",

  cloudOffline: "Cloud offline",
  cloudRequired: "Cloud sync unavailable — redeploy after setting build env vars",
  cloudNotConfigured: "Cloud database not configured.",

  enterName: "Enter your name.",
  enterMatchId: "Enter a match ID.",
  couldNotJoin: "Could not join.",
  couldNotStart: "Could not start.",
  layoutNotFound: "Layout not found. Use Z2-00001.",
  otherCourtMissing: "Other court is not set up yet.",
  joinClosed: "Match started — other court is locked.",
  resetConfirm: "Clear scoring, logs, timer, and Zone boards for this match?",
  deleteSession: "Delete this session?",

  soloTimerHost: "Solo · you run the timer",
  soloTimer: "Solo · local timer",
  pairedTimerHost: "Paired · you run the timer",
  pairedPickTeams: "Paired · pick both teams",
  timerHostTitle: "Timer host",
  viewingCourt: "Viewing this court",

  sessionHistory: "Session history",
  hideHistory: "Hide history",
  fleetOverview: "Overview",
  dailyTimings: "Daily timings",
  matchTimingTable: "Timing table",
} as const;

export function pairedTimerLabel(hostCourt: string): string {
  return `Paired · ${hostCourt.toUpperCase()} runs the timer`;
}

export function pairedPickTeamsLabel(hostCourt: string): string {
  return `Paired · ${hostCourt.toUpperCase()} hosts · pick both teams`;
}
