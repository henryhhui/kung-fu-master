/**
 * Detailed timing analytics table — rulebook-aligned milestones with averages.
 */

import { useMemo, useState } from "react";
import { Clock, Timer } from "lucide-react";
import type { MatchSession } from "@/features/match/types";
import {
  computeKeyTimingAverages,
  computeKeyTimingRows,
  KEY_TIMING_MILESTONES,
  type TimingDisplayMode,
} from "@/features/match-analytics/keyTimings";
import { computeMatchSessionMetrics } from "@/features/match-analytics/matchSessionMetrics";
import { buildSessionGearSummary } from "@/features/match-analytics/sessionGearLabel";
import { isWeaponAssemblyEvent } from "@/features/match/events/matchEvents";
import { formatTeamLabel } from "@/features/game-rules/teamRoster";
import { getCourtRecorderNames } from "@/features/match/recorders";
import { ForestLayoutIdLink } from "@/features/summary/components/ForestLayoutIdLink";
import { formatMatchTime, formatSessionDate } from "@/lib/timeFormat";
import { UI } from "@/lib/uiCopy";

function timeCell(value: number | null) {
  return value === null ? "—" : formatMatchTime(value);
}

interface MatchAnalyticsTableProps {
  sessions: MatchSession[];
  onOpenMatchHistory?: (matchId: string) => void;
}

export function MatchAnalyticsTable({ sessions, onOpenMatchHistory }: MatchAnalyticsTableProps) {
  const [mode, setMode] = useState<TimingDisplayMode>("absolute");

  const rows = useMemo(
    () =>
      sessions.map((session) => {
        const metrics = computeMatchSessionMetrics(session);
        const sibling = sessions.find(
          (entry) => entry.matchId === session.matchId && entry.court !== session.court,
        );
        return {
          session,
          metrics,
          gear: buildSessionGearSummary(session),
          timings: computeKeyTimingRows(metrics),
          recorderLabel: getCourtRecorderNames(session, sibling).join(", ") || "—",
        };
      }),
    [sessions],
  );

  const averages = useMemo(() => computeKeyTimingAverages(sessions), [sessions]);

  const avgScore = useMemo(() => {
    if (rows.length === 0) return null;
    const total = rows.reduce((sum, row) => sum + row.session.totalPoints, 0);
    return Math.round(total / rows.length);
  }, [rows]);

  const avgGear = useMemo(() => {
    if (rows.length === 0) return null;
    const spearheadFrequency = new Map<string, number>();
    for (const row of rows) {
      for (const id of row.gear.spearheadIds) {
        spearheadFrequency.set(id, (spearheadFrequency.get(id) ?? 0) + 1);
      }
    }
    const maxTaken = Math.max(0, ...spearheadFrequency.values());
    const mostTakenSpearheadIds = Array.from(spearheadFrequency.entries())
      .filter(([, count]) => count === maxTaken)
      .map(([id]) => id)
      .sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)));
    const r1 = rows.reduce((sum, row) => sum + row.gear.r1Count, 0) / rows.length;
    const r2 = rows.reduce((sum, row) => sum + row.gear.r2Count, 0) / rows.length;
    const all = rows.reduce((sum, row) => sum + row.gear.allKfsCount, 0) / rows.length;
    const weapons =
      rows.reduce(
        (sum, row) =>
          sum + (row.session.events?.filter((event) => isWeaponAssemblyEvent(event.type)).length ?? 0),
        0,
      ) / rows.length;
    return { r1, r2, all, weapons, mostTakenSpearheadIds };
  }, [rows]);

  if (sessions.length === 0) return null;

  return (
    <div className="border border-border/70 rounded-lg overflow-hidden bg-card shadow-sm">
      <div className="px-2.5 py-2 border-b border-border/50 bg-muted/30 flex items-center justify-between gap-2">
        <h2 className="type-heading text-primary">{UI.matchTimingTable}</h2>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "absolute" ? "interval" : "absolute"))}
          className="flex items-center gap-1 type-mono-micro px-2 py-1 rounded border border-primary/30 bg-primary/5 text-primary shrink-0"
        >
          {mode === "absolute" ? (
            <>
              <Clock className="h-3 w-3" /> Match time
            </>
          ) : (
            <>
              <Timer className="h-3 w-3" /> Stage Δ
            </>
          )}
        </button>
      </div>

      <div className="overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] max-w-full">
        <table className="w-full min-w-[1200px] type-caption border-collapse">
          <thead className="bg-muted/20 text-muted-foreground uppercase type-micro sm:type-micro tracking-wide">
            <tr>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[88px]">Match</th>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[72px]">Date</th>
              <th className="px-2 py-2 min-w-[44px]">Court</th>
              <th className="text-left px-2 py-2 min-w-[80px]">Team</th>
              <th className="text-left px-2 py-2 min-w-[88px] border-r border-border/40">Recorder</th>
              {KEY_TIMING_MILESTONES.map((def) => (
                <th
                  key={def.id}
                  className="px-2 py-2 whitespace-nowrap min-w-[56px] text-center"
                  title={def.fullLabel}
                >
                  <span className="hidden sm:inline">{def.shortLabel}</span>
                  <span className="sm:hidden">
                    {def.shortLabel.replace(" Row", "").replace(" KFS", "")}
                  </span>
                </th>
              ))}
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[64px]">Z2 ID</th>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[88px]" title="Spearheads collected">
                Spearheads
              </th>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[96px]" title="R1 KFS collected (count · block IDs)">
                R1 KFS
              </th>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[96px]" title="R2 KFS collected (count · block IDs)">
                R2 KFS
              </th>
              <th className="text-left px-2 py-2 whitespace-nowrap min-w-[64px]" title="All collected KFS count">
                All KFS
              </th>
              <th className="px-2 py-2 whitespace-nowrap min-w-[40px] text-center" title="Weapons assembled">
                Wpn
              </th>
              <th className="px-2 py-2 whitespace-nowrap min-w-[44px] text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ session, metrics, gear, timings, recorderLabel }) => (
              <tr key={session.id} className="border-t border-border/50 hover:bg-muted/10 bg-card align-top">
                <td className="px-2 py-2 font-mono">
                  {onOpenMatchHistory ? (
                    <button
                      type="button"
                      onClick={() => onOpenMatchHistory(session.matchId)}
                      className="text-primary hover:underline whitespace-nowrap text-left"
                      title={`Open ${session.matchId} in match history`}
                    >
                      {session.matchLabel || session.matchId}
                    </button>
                  ) : (
                    <span className="whitespace-nowrap">{session.matchLabel || session.matchId}</span>
                  )}
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-muted-foreground">
                  {formatSessionDate(session.createdAt)}
                </td>
                <td
                  className={`px-2 py-2 font-bold uppercase text-center ${
                    session.court === "red" ? "text-red-500" : "text-blue-500"
                  }`}
                >
                  {session.court}
                </td>
                <td
                  className="px-2 py-2 max-w-[120px] whitespace-normal"
                  title={session.team ?? session.university}
                >
                  {formatTeamLabel(session.team ?? session.university)}
                </td>
                <td
                  className="px-2 py-2 max-w-[120px] whitespace-normal border-r border-border/30"
                  title={recorderLabel}
                >
                  {recorderLabel}
                </td>
                {timings.map((row) => (
                  <td
                    key={row.definition.id}
                    className="px-2 py-2 font-mono tabular-nums whitespace-nowrap text-center"
                  >
                    {timeCell(mode === "absolute" ? row.absolute : row.stageDelta)}
                  </td>
                ))}
                <td className="px-2 py-2">
                  <ForestLayoutIdLink blocks={session.forestBlocks} />
                </td>
                <td className="px-2 py-2 font-mono type-micro leading-snug whitespace-normal">
                  {gear.spearheads}
                </td>
                <td className="px-2 py-2 font-mono type-micro leading-snug whitespace-normal">
                  {gear.r1Ids}
                </td>
                <td className="px-2 py-2 font-mono type-micro leading-snug whitespace-normal">
                  {gear.r2Ids}
                </td>
                <td className="px-2 py-2 font-mono tabular-nums text-center">{gear.allKfsCount}</td>
                <td className="px-2 py-2 font-mono tabular-nums text-center">{gear.weapons}</td>
                <td className="px-2 py-2 font-extrabold text-primary tabular-nums text-right type-ui whitespace-nowrap">
                  {metrics.kungFuMasterWinner === session.court ? (
                    <span className="type-micro font-bold text-primary/80 mr-1">KFM</span>
                  ) : null}
                  {session.totalPoints}
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-primary/25 bg-primary/5 font-semibold align-top">
              <td className="px-2 py-2 font-mono text-primary">Average</td>
              <td className="px-2 py-2 text-muted-foreground font-mono">n={sessions.length}</td>
              <td className="px-2 py-2" />
              <td className="px-2 py-2" />
              <td className="px-2 py-2 border-r border-border/30" />
              {averages.map((avg) => (
                <td
                  key={avg.id}
                  className="px-2 py-2 font-mono tabular-nums text-primary text-center"
                  title={`${avg.sampleCount} samples`}
                >
                  {timeCell(mode === "absolute" ? avg.averageAbsolute : avg.averageStageDelta)}
                </td>
              ))}
              <td className="px-2 py-2 text-muted-foreground text-center">—</td>
              <td
                className="px-2 py-2 font-mono tabular-nums text-primary text-center"
                title="Spearhead indices taken most often across all sessions"
              >
                {avgGear?.mostTakenSpearheadIds.length
                  ? avgGear.mostTakenSpearheadIds.join(", ")
                  : "—"}
              </td>
              <td className="px-2 py-2 font-mono tabular-nums text-primary text-center">
                {avgGear ? avgGear.r1.toFixed(1) : "—"}
              </td>
              <td className="px-2 py-2 font-mono tabular-nums text-primary text-center">
                {avgGear ? avgGear.r2.toFixed(1) : "—"}
              </td>
              <td className="px-2 py-2 font-mono tabular-nums text-primary text-center">
                {avgGear ? avgGear.all.toFixed(1) : "—"}
              </td>
              <td className="px-2 py-2 font-mono tabular-nums text-primary text-center">
                {avgGear ? avgGear.weapons.toFixed(1) : "—"}
              </td>
              <td className="px-2 py-2 font-mono tabular-nums text-primary text-right">
                {avgScore ?? "—"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
