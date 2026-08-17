/**
 * Session database — browse, filter, and analyse saved match profiles.
 */

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useMatchSession } from "@/features/match-session/useMatchSession";
import type { LoggingMode, MatchSession } from "@/features/match/types";
import {
  LOGGING_MODES,
  LOGGING_MODE_LABELS,
  normalizeLoggingMode,
} from "@/features/match/loggingMode";
import { sessionHasTeam, teamsForDropdown, getSessionTeamName, PRIORITY_TEAM_VALUES, formatTeamPickerLabel, formatTeamPickerLabelFromValue } from "@/features/game-rules/teamRoster";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import { computeMatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { formatPairedRecorderSummary, getCourtRecorderNames, getSessionRecorderNames } from "@/features/match/recorders";
import { isTouchedSession } from "@/features/match/storage";
import { formatMatchTime, formatSessionDate } from "@/lib/timeFormat";
import { Badge } from "@/components/ui/badge";
import { CloudSyncBadge } from "@/components/layout/CloudSyncBadge";
import { PageShell } from "@/components/layout/PageShell";
import {
  ANALYTICS_CARD_CLASS,
  ANALYTICS_PAGE_MAIN_CLASS,
  ANALYTICS_TOOLBAR_CLASS,
} from "@/components/layout/pageLayout";
import { NotesPanel } from "@/components/layout/NotesPanel";
import { PageHeader } from "@/components/layout/PageHeader";
import { EventLog } from "@/components/match/EventLog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MatchAnalyticsTable } from "@/features/summary/components/MatchAnalyticsTable";
import { SummaryLeaderboards } from "@/features/summary/components/SummaryLeaderboards";
import { ForestMapGrid } from "@/features/forest/components/ForestMapGrid";
import { ForestLayoutIdLink } from "@/features/summary/components/ForestLayoutIdLink";
import { KeyTimingStrip } from "@/features/summary/components/KeyTimingStrip";
import { KeyTimingAveragesTable } from "@/features/summary/components/KeyTimingAveragesTable";
import { LiveMatchInsights } from "@/features/summary/components/LiveMatchInsights";
import { SpearheadRackStrip } from "@/features/summary/components/SpearheadRackStrip";
import { ArenaHistoryGrid } from "@/features/summary/components/ArenaHistoryGrid";
import { StatCard } from "@/features/summary/components/StatCard";
import { UI } from "@/lib/uiCopy";
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  Trophy,
  Zap,
  Target,
  Clock,
  Grid3x3,
  BarChart2,
  Search,
  Users,
} from "lucide-react";

type SummarySection = "overview" | "timing" | "leaderboards" | "history";

const SUMMARY_SECTIONS: SummarySection[] = ["overview", "timing", "leaderboards", "history"];

function isSummarySection(value: string | null): value is SummarySection {
  return value !== null && SUMMARY_SECTIONS.includes(value as SummarySection);
}

function readSummarySearch() {
  if (typeof window === "undefined") {
    return { section: null as SummarySection | null, match: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const sectionParam = params.get("section");
  return {
    section: isSummarySection(sectionParam) ? sectionParam : null,
    match: params.get("match") ?? "",
  };
}

interface SessionRowProps {
  session: MatchSession;
  sibling?: MatchSession;
  opponentTeam?: string;
  onLoad: () => void;
  onDelete: () => void;
  onTeamChange: (teamValue: string) => void;
  onEventTimeChange: (eventId: string, matchTime: number) => void;
  onNotesChange: (notes: string) => void;
}

function SessionRow({
  session,
  sibling,
  opponentTeam,
  onLoad,
  onDelete,
  onTeamChange,
  onEventTimeChange,
  onNotesChange,
}: SessionRowProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notesDraft, setNotesDraft] = useState(session.notes);
  const { revision: rosterRevision } = useTeamRobotNames();
  const teamOptions = useMemo(() => teamsForDropdown(), [rosterRevision]);
  const sessionMetrics = useMemo(() => computeMatchSessionMetrics(session), [session]);
  const recorderNames = getCourtRecorderNames(session, sibling);
  const courtColor = session.court === "red" ? "text-red-600" : "text-blue-600";
  const teamLocked =
    Boolean(session.matchFinished) || !(session.matchTimer?.isPrepPhase ?? true);

  useEffect(() => {
    setNotesDraft(session.notes);
  }, [session.id, session.notes]);

  return (
    <div className={ANALYTICS_CARD_CLASS}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 stack-tight">
          <div className="flex items-center gap-2">
            <span className={`type-label font-bold uppercase ${courtColor}`}>{session.court}</span>
            <Badge variant="outline" className="type-micro shrink-0">
              {LOGGING_MODE_LABELS[normalizeLoggingMode(session.mode)]}
            </Badge>
            <span className="font-mono type-caption text-muted-foreground">{formatSessionDate(session.createdAt)}</span>
          </div>
          <div className="type-ui font-semibold truncate">
            <Select
              value={session.team ?? session.university ?? ""}
              onValueChange={onTeamChange}
              disabled={teamLocked}
            >
              <SelectTrigger
                className={`h-8 type-body font-semibold glass-input max-w-full${teamLocked ? " opacity-70" : ""}`}
                title={teamLocked ? UI.lockedAfterStart : undefined}
              >
                <SelectValue placeholder={UI.selectTeam} />
              </SelectTrigger>
              <SelectContent>
                {teamOptions.map((team) => {
                  const takenByOpponent =
                    Boolean(opponentTeam?.trim()) &&
                    team.value === opponentTeam &&
                    team.value !== (session.team ?? session.university);
                  return (
                    <SelectItem
                      key={team.value}
                      value={team.value}
                      disabled={takenByOpponent}
                      className={`type-body${takenByOpponent ? " opacity-40" : ""}`}
                    >
                      {formatTeamPickerLabel(team)}
                      {takenByOpponent ? " · other court" : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="type-caption text-muted-foreground truncate">
            Recorder · {recorderNames.length > 0 ? recorderNames.join(" · ") : "—"}
          </div>
        </div>
        <div className="text-right shrink-0">
          {sessionMetrics.kungFuMasterWinner === session.court && (
            <Badge variant="secondary" className="type-micro mb-1 gap-1">
              <Trophy className="h-3 w-3" />
              KFM
            </Badge>
          )}
          <div className="type-display text-primary">
            {session.totalPoints}
          </div>
          <div className="type-caption text-muted-foreground">points</div>
        </div>
      </div>

      <div className="stack-tight">
        <div className="type-heading text-muted-foreground flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          Key timings
        </div>
        <KeyTimingStrip metrics={sessionMetrics} compact />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-section">
        <div className="stack-tight min-w-0">
          <div className="type-heading text-muted-foreground">
            Zone 1 · Spearhead rack
          </div>
          <SpearheadRackStrip states={session.spearheadStates} court={session.court} />
        </div>

        <div className="stack-tight min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="type-heading text-muted-foreground flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5" />
              Zone 2 layout
            </div>
            <ForestLayoutIdLink blocks={session.forestBlocks} />
          </div>
          <ForestMapGrid
            blocks={session.forestBlocks}
            court={session.court}
            showSideLabels={false}
          />
        </div>

        <div className="stack-tight min-w-0">
          <div className="type-heading text-muted-foreground flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5" />
            Zone 3 arena
          </div>
          <ArenaHistoryGrid grid={session.tttGrid} court={session.court} />
        </div>

      </div>

      <div className="stack-tight">
        <div className="type-heading text-muted-foreground flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5" />
          Event log
        </div>
        <div className="rounded-lg border border-border/60 overflow-hidden max-h-44">
          <EventLog
            events={session.events}
            compact
            autoScroll={false}
            editable
            className="max-h-44"
            onEventTimeChange={onEventTimeChange}
          />
        </div>
      </div>

      <NotesPanel
        title={UI.notesTitle}
        value={notesDraft}
        onChange={setNotesDraft}
        onBlur={() => {
          if (notesDraft !== session.notes) onNotesChange(notesDraft);
        }}
        placeholder={UI.notesPlaceholder}
        compact
      />

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onLoad}
          className="h-8 px-4 type-body rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
        >
          Load session
        </button>
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="type-body text-destructive">{UI.deleteSession}</span>
            <button
              type="button"
              onClick={onDelete}
              className="h-8 px-3 type-body rounded-lg bg-destructive text-destructive-foreground"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-8 px-3 type-body rounded-lg border"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-8 px-3 type-body rounded-lg border text-muted-foreground hover:text-destructive flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

interface MatchGroup {
  matchId: string;
  label?: string;
  red?: MatchSession;
  blue?: MatchSession;
  createdAt: number;
}

function buildMatchGroups(sessions: MatchSession[]): MatchGroup[] {
  const groups = new Map<string, MatchGroup>();

  for (const session of sessions) {
    const existing = groups.get(session.matchId);
    if (!existing) {
      const group: MatchGroup = {
        matchId: session.matchId,
        label: session.matchLabel,
        createdAt: session.createdAt,
      };
      if (session.court === "red") group.red = session;
      else group.blue = session;
      groups.set(session.matchId, group);
    } else {
      if (session.court === "red") existing.red = session;
      else existing.blue = session;
      if (session.createdAt > existing.createdAt) existing.createdAt = session.createdAt;
      if (!existing.label && session.matchLabel) existing.label = session.matchLabel;
    }
  }

  return Array.from(groups.values()).sort((a, b) => b.createdAt - a.createdAt);
}

function MatchGroupCard({
  group,
  onLoad,
  onDelete,
  onTeamChange,
  onEventTimeChange,
  onNotesChange,
  defaultExpanded = false,
}: {
  group: MatchGroup;
  onLoad: (session: MatchSession) => void;
  onDelete: (id: string) => void;
  onTeamChange: (sessionId: string, teamValue: string) => void;
  onEventTimeChange: (sessionId: string, eventId: string, matchTime: number) => void;
  onNotesChange: (sessionId: string, notes: string) => void;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const isPaired = Boolean(group.red && group.blue && sessionHasTeam(group.red) && sessionHasTeam(group.blue));
  const redKfm = group.red ? detectKungFuMasterWin(group.red.tttGrid) === "red" : false;
  const blueKfm = group.blue ? detectKungFuMasterWin(group.blue.tttGrid) === "blue" : false;
  const recorderLabel = formatPairedRecorderSummary(group.blue, group.red);

  return (
    <div
      className={`rounded-lg overflow-hidden border shadow-sm ${
        isPaired ? "border-primary/35 bg-primary/[0.03]" : "border-border/70 bg-card"
      }`}
    >
      <button
        type="button"
        className="w-full flex items-center gap-2 px-2.5 py-2.5 hover:bg-muted/20 text-left"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
        <div className="min-w-0">
          <div className="font-mono type-ui font-bold text-primary truncate">{group.label || group.matchId}</div>
          <div className="type-caption text-muted-foreground truncate">
            {recorderLabel || "Recorder · —"}
            <span className="font-mono sm:hidden"> · {formatSessionDate(group.createdAt)}</span>
          </div>
        </div>
        {isPaired && (
          <Badge variant="secondary" className="type-micro h-5 shrink-0">
            Paired
          </Badge>
        )}
        <div className="flex gap-1.5 shrink-0 ml-auto">
          {group.blue && (
            <span className="type-caption font-bold px-2 py-0.5 rounded-md border bg-blue-500/10 text-blue-600 border-blue-500/20">
              BLUE {group.blue.totalPoints}
              {blueKfm ? " · KFM" : ""}
            </span>
          )}
          {group.red && (
            <span className="type-caption font-bold px-2 py-0.5 rounded-md border bg-red-500/10 text-red-600 border-red-500/20">
              RED {group.red.totalPoints}
              {redKfm ? " · KFM" : ""}
            </span>
          )}
        </div>
        <div className="type-caption text-muted-foreground font-mono shrink-0 hidden sm:block">
          {formatSessionDate(group.createdAt)}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border/60 pad-panel stack-tight bg-muted/5">
          <div className={`grid gap-2 ${group.red && group.blue ? "lg:grid-cols-2" : "grid-cols-1"}`}>
            {group.blue && (
              <SessionRow
                session={group.blue}
                sibling={group.red}
                opponentTeam={group.red?.team ?? group.red?.university}
                onLoad={() => onLoad(group.blue!)}
                onDelete={() => onDelete(group.blue!.id)}
                onTeamChange={(team) => onTeamChange(group.blue!.id, team)}
                onEventTimeChange={(eventId, matchTime) =>
                  onEventTimeChange(group.blue!.id, eventId, matchTime)
                }
                onNotesChange={(notes) => onNotesChange(group.blue!.id, notes)}
              />
            )}
            {group.red && (
              <SessionRow
                session={group.red}
                sibling={group.blue}
                opponentTeam={group.blue?.team ?? group.blue?.university}
                onLoad={() => onLoad(group.red!)}
                onDelete={() => onDelete(group.red!.id)}
                onTeamChange={(team) => onTeamChange(group.red!.id, team)}
                onEventTimeChange={(eventId, matchTime) =>
                  onEventTimeChange(group.red!.id, eventId, matchTime)
                }
                onNotesChange={(notes) => onNotesChange(group.red!.id, notes)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SECTION_LABELS: Record<SummarySection, string> = {
  overview: "Overview",
  timing: "Timing",
  leaderboards: "Leaderboards",
  history: "History",
};

export default function SummaryPage() {
  const { sessions, activeSession, loadSession, deleteSession, syncStatus, syncHint, updateSessionTeam, updateSessionEventTime, updateSessionNotes } =
    useMatchSession();
  const [location, setLocation] = useLocation();
  const historyRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<SummarySection>("overview");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<"all" | LoggingMode>("all");
  const [historySearch, setHistorySearch] = useState("");
  const [historyFocusMatchId, setHistoryFocusMatchId] = useState<string | null>(null);

  const openMatchHistory = useCallback((matchId: string) => {
    setSection("history");
    setHistorySearch(matchId);
    setHistoryFocusMatchId(matchId);
    const base = import.meta.env.BASE_URL.replace(/\/$/, "") || "";
    const path = `${base}/summary?section=history&match=${encodeURIComponent(matchId)}`;
    window.history.replaceState(null, "", path);
  }, []);

  useEffect(() => {
    const { section: sectionParam, match } = readSummarySearch();
    if (sectionParam) setSection(sectionParam);
    if (match) {
      setHistorySearch(match);
      setHistoryFocusMatchId(match);
    }
  }, [location]);

  useEffect(() => {
    if (section !== "history" || !historyFocusMatchId) return;
    const timer = window.setTimeout(() => {
      historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [section, historyFocusMatchId]);

  const teamOptions = useMemo(() => {
    const values = new Set<string>();
    for (const session of sessions) {
      const team = getSessionTeamName(session);
      if (team) values.add(team);
    }
    const priority = new Set<string>(PRIORITY_TEAM_VALUES);
    const ordered = PRIORITY_TEAM_VALUES.filter((team) => values.has(team));
    const rest = Array.from(values)
      .filter((team) => !priority.has(team))
      .sort((a, b) => a.localeCompare(b));
    return [...ordered, ...rest];
  }, [sessions]);

  const touchedSessions = useMemo(() => {
    return sessions.filter((session) => {
      if (!isTouchedSession(session)) return false;
      if (teamFilter !== "all" && getSessionTeamName(session) !== teamFilter) return false;
      if (modeFilter !== "all" && normalizeLoggingMode(session.mode) !== modeFilter) return false;
      return true;
    });
  }, [sessions, teamFilter, modeFilter]);

  const matchGroups = useMemo(() => buildMatchGroups(touchedSessions), [touchedSessions]);

  const filteredMatchGroups = useMemo(() => {
    const q = historySearch.trim().toUpperCase();
    if (!q) return matchGroups;
    return matchGroups.filter((group) => {
      const recorderMatches = (session: MatchSession | undefined) =>
        Boolean(
          session &&
          getSessionRecorderNames(session).some((name) => name.toUpperCase().includes(q)),
        );

      return (
        group.matchId.toUpperCase().includes(q) ||
        (group.label?.toUpperCase().includes(q) ?? false) ||
        recorderMatches(group.red) ||
        recorderMatches(group.blue)
      );
    });
  }, [matchGroups, historySearch]);

  const globalStats = useMemo(() => {
    if (section !== "overview" || touchedSessions.length === 0) return null;
    const metricsPerSession = touchedSessions.map(computeMatchSessionMetrics);
    const avg = (values: (number | null)[]) => {
      const valid = values.filter((v): v is number => v !== null);
      return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
    };
    const kfmTimes = metricsPerSession
      .map((m) => m.kungFuMasterTime)
      .filter((v): v is number => v !== null);
    const firstWeaponTimes = metricsPerSession
      .map((m) => m.firstWeaponAssemblyTime)
      .filter((v): v is number => v !== null);
    const firstR1KfsTimes = metricsPerSession
      .map((m) => m.firstR1KfsZone2Time)
      .filter((v): v is number => v !== null);
    const firstR2KfsTimes = metricsPerSession
      .map((m) => m.firstR2KfsZone2Time)
      .filter((v): v is number => v !== null);
    const arenaEntryTimes = metricsPerSession
      .map((m) => m.firstKfsArenaEntryTime)
      .filter((v): v is number => v !== null);
    const kfmWins = metricsPerSession.filter((m) => m.kungFuMasterWinner).length;

    return {
      averageFirstWeaponTime: avg(metricsPerSession.map((m) => m.firstWeaponAssemblyTime)),
      fastestFirstWeaponTime: firstWeaponTimes.length ? Math.min(...firstWeaponTimes) : null,
      fastestFirstR1KfsTime: firstR1KfsTimes.length ? Math.min(...firstR1KfsTimes) : null,
      fastestFirstR2KfsTime: firstR2KfsTimes.length ? Math.min(...firstR2KfsTimes) : null,
      fastestKfmTime: kfmTimes.length ? Math.min(...kfmTimes) : null,
      fastestArenaEntryTime: arenaEntryTimes.length ? Math.min(...arenaEntryTimes) : null,
      kungFuMasterWins: kfmWins,
      averageScore: touchedSessions.reduce((s, x) => s + x.totalPoints, 0) / touchedSessions.length,
    };
  }, [section, touchedSessions]);

  return (
    <PageShell>
      <PageHeader
        title={UI.summary}
        icon={<BarChart2 className="h-5 w-5 text-primary shrink-0" />}
        backLabel={UI.goToDashboard}
        onBack={() => setLocation("/")}
        trailing={
          <>
            <Badge variant="secondary" className="type-mono-caption shrink-0 tabular-nums">
              {matchGroups.length} matches
            </Badge>
            <CloudSyncBadge status={syncStatus} hint={syncHint} />
          </>
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
            <button type="button" onClick={() => setLocation("/team-layouts")} className="btn-glass">
              <Users className="h-3 w-3" />
              <span>{UI.teamPlanner}</span>
            </button>
            <button type="button" onClick={() => setLocation("/forest-layouts")} className="btn-glass">
              <Grid3x3 className="h-3 w-3" />
              <span>{UI.zone2Catalog}</span>
            </button>
            <button
              type="button"
              onClick={() => setLocation("/")}
              className="btn-glass-primary"
            >
              {UI.goToDashboard}
            </button>
          </div>
        }
      />

      <main className={ANALYTICS_PAGE_MAIN_CLASS}>
        <div className={ANALYTICS_TOOLBAR_CLASS}>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <Select value={section} onValueChange={(v) => setSection(v as SummarySection)}>
              <SelectTrigger className="h-7 type-caption w-full sm:w-44 glass-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SECTION_LABELS) as SummarySection[]).map((key) => (
                  <SelectItem key={key} value={key} className="type-body">
                    {SECTION_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={modeFilter}
              onValueChange={(value) => setModeFilter(value as "all" | LoggingMode)}
            >
              <SelectTrigger className="h-7 type-caption w-full sm:w-40 glass-input">
                <SelectValue placeholder={UI.modeFilter} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="type-body">
                  {UI.allModes}
                </SelectItem>
                {LOGGING_MODES.map((mode) => (
                  <SelectItem key={mode} value={mode} className="type-body">
                    {LOGGING_MODE_LABELS[mode]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {teamOptions.length > 0 && (
              <Select value={teamFilter} onValueChange={setTeamFilter}>
                <SelectTrigger className="h-7 type-caption w-full sm:w-48 glass-input">
                  <SelectValue placeholder={UI.teamFilter} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="type-body">
                    {UI.allTeams}
                  </SelectItem>
                  {teamOptions.map((team) => (
                    <SelectItem key={team} value={team} className="type-body">
                      {formatTeamPickerLabelFromValue(team)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {activeSession && section === "overview" && (
          <LiveMatchInsights session={activeSession} onOpenDashboard={() => setLocation("/")} />
        )}

        {touchedSessions.length === 0 ? (
          <div className="empty-state py-12">
            <BarChart2 className="h-9 w-9 text-muted-foreground/40" />
            <p className="empty-state-title">{UI.noSessionsTitle}</p>
            <p className="empty-state-copy">
              {UI.noSessionsCopy}
            </p>
            <button
              type="button"
              onClick={() => setLocation("/")}
              className="btn-glass-primary mt-1 px-4"
            >
              {UI.goToDashboard}
            </button>
          </div>
        ) : (
          <>
            {section === "overview" && globalStats && (
              <div className="stack-panel">
                <section className="glass-panel pad-section bg-gradient-to-br from-primary/[0.08] via-white/40 to-white/30">
                  <div className="type-heading text-primary flex items-center gap-2 mb-2.5">
                    <Trophy className="h-4 w-4" />
                    {UI.fleetOverview} · {touchedSessions.length} session
                    {touchedSessions.length !== 1 ? "s" : ""}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-section">
                    <StatCard
                      label="Fastest 1st weapon"
                      value={formatMatchTime(globalStats.fastestFirstWeaponTime ?? -1)}
                      accent="amber"
                    />
                    <StatCard
                      label="Avg 1st weapon"
                      value={formatMatchTime(globalStats.averageFirstWeaponTime ?? -1)}
                      accent="amber"
                    />
                    <StatCard
                      label="Fastest 1st R1 KFS"
                      value={formatMatchTime(globalStats.fastestFirstR1KfsTime ?? -1)}
                      accent="green"
                    />
                    <StatCard
                      label="Fastest 1st R2 KFS"
                      value={formatMatchTime(globalStats.fastestFirstR2KfsTime ?? -1)}
                      accent="green"
                    />
                    <StatCard
                      label="Fastest 1st Arena Entry"
                      value={formatMatchTime(globalStats.fastestArenaEntryTime ?? -1)}
                      accent="blue"
                    />
                    <StatCard
                      label="Fastest KFM"
                      value={formatMatchTime(globalStats.fastestKfmTime ?? -1)}
                      accent="primary"
                    />
                    <StatCard
                      label="Avg score"
                      value={`${globalStats.averageScore.toFixed(0)}pt`}
                    />
                    <StatCard label="KFM wins" value={`${globalStats.kungFuMasterWins}/${touchedSessions.length}`} accent="primary" />
                  </div>
                </section>

                <KeyTimingAveragesTable sessions={touchedSessions} />
              </div>
            )}

            {section === "timing" && (
              <MatchAnalyticsTable sessions={touchedSessions} onOpenMatchHistory={openMatchHistory} />
            )}

            {section === "leaderboards" && <SummaryLeaderboards sessions={touchedSessions} />}

            {section === "history" && (
              <div ref={historyRef} className="stack-section">
                <div className={ANALYTICS_TOOLBAR_CLASS}>
                  <div className="relative max-w-md">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="search"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder={UI.searchMatches}
                      className="w-full h-9 pl-9 pr-3 type-ui border border-border/70 rounded-lg bg-background"
                    />
                  </div>
                </div>
                {filteredMatchGroups.length === 0 ? (
                  <p className="empty-state-copy text-center py-8">{UI.noMatches}</p>
                ) : (
                  filteredMatchGroups.map((group) => (
                    <MatchGroupCard
                      key={group.matchId}
                      group={group}
                      defaultExpanded={
                        historyFocusMatchId !== null &&
                        group.matchId.toUpperCase() === historyFocusMatchId.toUpperCase()
                      }
                      onLoad={(session) => {
                        loadSession(session.id, { claimControlled: true });
                        setLocation("/");
                      }}
                      onDelete={deleteSession}
                      onTeamChange={updateSessionTeam}
                      onEventTimeChange={updateSessionEventTime}
                      onNotesChange={updateSessionNotes}
                    />
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>
    </PageShell>
  );
}
