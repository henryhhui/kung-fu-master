/**
 * Session database — browse, filter, and analyse saved match profiles.
 */

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useMatchSession } from "@/features/match-session/useMatchSession";
import type { MatchSession } from "@/features/match/types";
import { sessionHasTeam } from "@/features/game-rules/teamRoster";
import { computeMatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { isTouchedSession } from "@/features/match/storage";
import { formatMatchTime, formatSessionDate } from "@/lib/matchTimeFormat";
import { Badge } from "@/components/ui/badge";
import { CloudSyncBadge } from "@/components/CloudSyncBadge";
import { PageShell } from "@/components/layout/Panel";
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
import { ForestMapGrid } from "@/features/summary/components/ForestMapGrid";
import { ForestLayoutIdLink } from "@/features/summary/components/ForestLayoutIdLink";
import { KeyTimingStrip } from "@/features/summary/components/KeyTimingStrip";
import { KeyTimingAveragesTable } from "@/features/summary/components/KeyTimingAveragesTable";
import { LiveMatchInsights } from "@/features/summary/components/LiveMatchInsights";
import { SpearheadRackStrip } from "@/features/summary/components/SpearheadRackStrip";
import { ArenaHistoryGrid } from "@/features/summary/components/ArenaHistoryGrid";
import { StatCard } from "@/features/summary/components/StatCard";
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
  onLoad: () => void;
  onDelete: () => void;
}

function SessionRow({ session, onLoad, onDelete }: SessionRowProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sessionMetrics = useMemo(() => computeMatchSessionMetrics(session), [session]);
  const kfmResult = sessionMetrics.kungFuMasterWinner === session.court;
  const courtColor = session.court === "red" ? "text-red-600" : "text-blue-600";

  return (
    <div className="border rounded-xl border-border/70 bg-card p-3 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-bold uppercase ${courtColor}`}>{session.court}</span>
            <span className="font-mono text-[10px] text-muted-foreground">{formatSessionDate(session.createdAt)}</span>
          </div>
          <div className="text-sm font-semibold truncate">{session.team ?? session.university ?? "—"}</div>
          {session.recorder && (
            <Badge variant="outline" className="text-[9px] font-normal">Rec: {session.recorder}</Badge>
          )}
        </div>
        <div className="text-right shrink-0">
          {sessionMetrics.kungFuMasterWinner && (
            <Badge variant="secondary" className="text-[9px] mb-1 gap-1">
              <Trophy className="h-3 w-3" />
              KFM
            </Badge>
          )}
          <div className="text-xl font-black text-primary tabular-nums">
            {kfmResult ? "KFM" : session.totalPoints}
          </div>
          <div className="text-[10px] text-muted-foreground">points</div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          Key timings
        </div>
        <KeyTimingStrip metrics={sessionMetrics} compact />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
            Zone 1 · Spearhead rack
          </div>
          <SpearheadRackStrip states={session.spearheadStates} court={session.court} />
        </div>

        <div className="space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold flex items-center gap-1.5">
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

        <div className="space-y-2 min-w-0">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5" />
            Zone 3 arena
          </div>
          <ArenaHistoryGrid grid={session.tttGrid} court={session.court} />
        </div>

      </div>

      <div className="space-y-2">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5" />
          Event log
        </div>
        <div className="rounded-lg border border-border/60 overflow-hidden max-h-44">
          <EventLog events={session.events} compact autoScroll={false} className="max-h-44" />
        </div>
      </div>

      {session.notes.trim() && (
        <NotesPanel title="Field Notes" value={session.notes} readOnly compact />
      )}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onLoad}
          className="h-8 px-4 text-xs rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
        >
          Load session
        </button>
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-destructive">Delete this session?</span>
            <button
              type="button"
              onClick={onDelete}
              className="h-8 px-3 text-xs rounded-lg bg-destructive text-destructive-foreground"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-8 px-3 text-xs rounded-lg border"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-8 px-3 text-xs rounded-lg border text-muted-foreground hover:text-destructive flex items-center gap-1.5"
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
  defaultExpanded = false,
}: {
  group: MatchGroup;
  onLoad: (session: MatchSession) => void;
  onDelete: (id: string) => void;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const isPaired = Boolean(group.red && group.blue && sessionHasTeam(group.red) && sessionHasTeam(group.blue));
  const redKfm = group.red ? detectKungFuMasterWin(group.red.tttGrid) === "red" : false;
  const blueKfm = group.blue ? detectKungFuMasterWin(group.blue.tttGrid) === "blue" : false;

  return (
    <div
      className={`rounded-xl overflow-hidden border shadow-sm ${
        isPaired ? "border-primary/35 bg-primary/[0.03]" : "border-border/70 bg-card"
      }`}
    >
      <button
        type="button"
        className="w-full flex items-center gap-2 px-3 py-3 hover:bg-muted/20 text-left"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
        <div className="min-w-0">
          <div className="font-mono text-sm font-bold text-primary truncate">{group.label || group.matchId}</div>
          <div className="text-[10px] text-muted-foreground font-mono sm:hidden">
            {formatSessionDate(group.createdAt)}
          </div>
        </div>
        {isPaired && (
          <Badge variant="secondary" className="text-[9px] h-5 shrink-0">
            Paired
          </Badge>
        )}
        <div className="flex gap-1.5 shrink-0 ml-auto">
          {group.red && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-red-500/10 text-red-600 border-red-500/20">
              RED {redKfm ? "KFM" : group.red.totalPoints}
            </span>
          )}
          {group.blue && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-blue-500/10 text-blue-600 border-blue-500/20">
              BLUE {blueKfm ? "KFM" : group.blue.totalPoints}
            </span>
          )}
        </div>
        <div className="text-[10px] text-muted-foreground font-mono shrink-0 hidden sm:block">
          {formatSessionDate(group.createdAt)}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border/60 p-2 space-y-2 bg-muted/5">
          <div className={`grid gap-2 ${group.red && group.blue ? "lg:grid-cols-2" : "grid-cols-1"}`}>
            {group.red && (
              <SessionRow session={group.red} onLoad={() => onLoad(group.red!)} onDelete={() => onDelete(group.red!.id)} />
            )}
            {group.blue && (
              <SessionRow session={group.blue} onLoad={() => onLoad(group.blue!)} onDelete={() => onDelete(group.blue!.id)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SECTION_LABELS: Record<SummarySection, string> = {
  overview: "Overview",
  timing: "Timing table",
  leaderboards: "Leaderboards",
  history: "Match history",
};

export default function SummaryPage() {
  const { sessions, activeSession, loadSession, deleteSession, syncStatus, syncHint } =
    useMatchSession();
  const [location, setLocation] = useLocation();
  const historyRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<SummarySection>("overview");
  const [universityFilter, setUniversityFilter] = useState<string>("all");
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

  const universities = useMemo(() => {
    const values = Array.from(new Set(sessions.filter((s) => s.university).map((s) => s.university!)));
    const nonHku = values.filter((value) => value !== "HKU").sort((a, b) => a.localeCompare(b));
    return values.includes("HKU") ? ["HKU", ...nonHku] : nonHku;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      if (!isTouchedSession(session)) return false;
      if (universityFilter !== "all" && session.university !== universityFilter) return false;
      return true;
    });
  }, [sessions, universityFilter]);

  const historySessions = useMemo(() => {
    return sessions.filter((session) => {
      if (!isTouchedSession(session)) return false;
      if (universityFilter !== "all" && session.university !== universityFilter) return false;
      return true;
    });
  }, [sessions, universityFilter]);

  const matchGroups = useMemo(() => buildMatchGroups(historySessions), [historySessions]);

  const filteredMatchGroups = useMemo(() => {
    const q = historySearch.trim().toUpperCase();
    if (!q) return matchGroups;
    return matchGroups.filter(
      (group) =>
        group.matchId.toUpperCase().includes(q) ||
        (group.label?.toUpperCase().includes(q) ?? false) ||
        group.red?.recorder?.toUpperCase().includes(q) ||
        group.blue?.recorder?.toUpperCase().includes(q),
    );
  }, [matchGroups, historySearch]);

  const globalStats = useMemo(() => {
    if (filteredSessions.length === 0) return null;
    const metricsPerSession = filteredSessions.map(computeMatchSessionMetrics);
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
      averageScore: filteredSessions.reduce((s, x) => s + x.totalPoints, 0) / filteredSessions.length,
    };
  }, [filteredSessions]);

  return (
    <PageShell>
      <PageHeader
        title="Match Summary"
        icon={<BarChart2 className="h-5 w-5 text-primary shrink-0" />}
        backLabel="Dashboard"
        onBack={() => setLocation("/")}
        trailing={
          <>
            <Badge variant="secondary" className="text-[10px] font-mono shrink-0 tabular-nums">
              {matchGroups.length} matches
            </Badge>
            <CloudSyncBadge status={syncStatus} hint={syncHint} />
          </>
        }
        toolbar={
          <div className="flex flex-col sm:flex-row gap-2">
            <Select value={section} onValueChange={(v) => setSection(v as SummarySection)}>
              <SelectTrigger className="h-7 text-[10px] w-full sm:w-44 glass-input border-white/55">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SECTION_LABELS) as SummarySection[]).map((key) => (
                  <SelectItem key={key} value={key} className="text-xs">
                    {SECTION_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {universities.length > 0 && (
              <Select value={universityFilter} onValueChange={setUniversityFilter}>
                <SelectTrigger className="h-7 text-[10px] w-full sm:w-40 glass-input border-white/55">
                  <SelectValue placeholder="Team filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All teams
                  </SelectItem>
                  {universities.map((uni) => (
                    <SelectItem key={uni} value={uni} className="text-xs">
                      {uni}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <button type="button" onClick={() => setLocation("/team-layouts")} className="btn-glass">
              <Users className="h-3 w-3" />
              <span>Team Layout Planner</span>
            </button>

            <button type="button" onClick={() => setLocation("/forest-layouts")} className="btn-glass">
              <Grid3x3 className="h-3 w-3" />
              <span>Z2 Layout Catalog</span>
            </button>

            <button
              type="button"
              onClick={() => setLocation("/")}
              className="btn-glass-primary sm:ml-auto"
            >
              New match
            </button>
          </div>
        }
      />

      <main className="flex-1 p-3 sm:p-5 max-w-6xl mx-auto w-full space-y-4">
        {activeSession && section === "overview" && (
          <LiveMatchInsights session={activeSession} onOpenDashboard={() => setLocation("/")} />
        )}

        {filteredSessions.length === 0 ? (
          <div className="text-center py-20 rounded-xl border border-dashed border-white/50 bg-white/25 backdrop-blur-md">
            <BarChart2 className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-[11px] text-muted-foreground font-medium">No sessions yet</p>
            <p className="text-[10px] text-muted-foreground/70 mt-1">Start a match on the dashboard to collect data.</p>
            <button type="button" onClick={() => setLocation("/")} className="mt-4 btn-glass-primary px-4">
              Go to dashboard
            </button>
          </div>
        ) : (
          <>
            {section === "overview" && globalStats && (
              <div className="space-y-5">
                <section className="glass-panel p-4 sm:p-5 bg-gradient-to-br from-primary/[0.08] via-white/40 to-white/30">
                  <div className="text-[10px] text-primary uppercase tracking-wider font-semibold flex items-center gap-2 mb-4">
                    <Trophy className="h-4 w-4" />
                    Fleet overview — {filteredSessions.length} session
                    {filteredSessions.length !== 1 ? "s" : ""}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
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
                    <StatCard label="KFM wins" value={`${globalStats.kungFuMasterWins}/${filteredSessions.length}`} accent="primary" />
                  </div>
                </section>

                <KeyTimingAveragesTable sessions={filteredSessions} />
              </div>
            )}

            {section === "timing" && (
              <MatchAnalyticsTable sessions={filteredSessions} onOpenMatchHistory={openMatchHistory} />
            )}

            {section === "leaderboards" && <SummaryLeaderboards sessions={filteredSessions} />}

            {section === "history" && (
              <div ref={historyRef} className="space-y-3">
                <div className="rounded-xl border border-border/70 bg-card/70 backdrop-blur-sm p-3 space-y-2">
                  <div className="relative max-w-md">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="search"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search match ID, label, or recorder…"
                      className="w-full h-9 pl-9 pr-3 text-sm border border-border/70 rounded-lg bg-background"
                    />
                  </div>
                </div>
                {filteredMatchGroups.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No matches found.</p>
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
