/**
 * Live match dashboard — Zone 1 (Martial Club), Zone 2 (Meihua Forest),
 * Zone 3 (Tic-Tac-Toe Arena), timer, scoring, and field notes.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { useMatchSession } from "@/features/match-session/useMatchSession";
import type { ArenaTeam, CourtSide, MatchSession, ScrollType } from "@/features/match/types";
import { ARENA_CELLS, getArenaCellRenderOrder, MATCH_DURATION_SECONDS } from "@/features/game-rules/gameConstants";
import { findTeam, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { MatchScoreboard } from "@/features/dashboard/components/MatchScoreboard";
import { MatchTimerPanel } from "@/features/dashboard/components/MatchTimerPanel";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoginPage } from "@/pages/landing/LoginPage";
import {
  describeArenaKfsEntry,
  describeArenaPlace,
  describeArenaPoke,
  describeOpponentArenaPoke,
  describeVictimArenaPoke,
  describeForestCollect,
  describeKfmWin,
  describePrepComplete,
  describeViolation,
  describeSpearheadPickup,
  describeStaffPickup,
  describeWeaponAssembly,
  isArenaKfsEntryEvent,
  isOpponentArenaPokeEvent,
  isWeaponAssemblyEvent,
} from "@/features/match/events/matchEvents";
import {
  cycleForestScrollType,
  getForestBlockColor,
  getForestBlockHeight,
  getKfsBadgeClass,
  getKfsIndicatorStyle,
} from "@/features/game-rules/meihuaForest";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { EventLogPanel } from "@/components/match/EventLog";
import { Panel } from "@/components/layout/Panel";
import { NotesPanel } from "@/components/layout/NotesPanel";
import { Badge } from "@/components/ui/badge";
import { normalizeMatchIdInput } from "@/features/match/ids";
import { getCourtSession, appearsInMatchHistory, isPairedMatch, isMatchClockActiveForMatch } from "@/features/match/storage";
import { getRecorderProfile, isRecorderVerified } from "@/lib/recorderProfile";
import { getPersistedSessionRestoreId } from "@/lib/activeSessionStorage";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import { computeSliceRemaining, endMatchClock, isWithinMatchGameTime, resetMatchTimerState } from "@/features/match-timer/matchTimerState";

function getMatchElapsedSeconds(timer = resetMatchTimerState("red")): number {
  if (timer.isPrepPhase) return 0;
  return MATCH_DURATION_SECONDS - computeSliceRemaining(timer.shared);
}

export default function DashboardPage() {
  const {
    activeSession,
    controlledSession,
    controlledCourt,
    viewCourt,
    canControl,
    sessions,
    siblingSession,
    isPaired,
    createMatch,
    joinMatch,
    switchCourt,
    loadSession,
    addEvent,
    addEvents,
    applyWritablePatch,
    updateNotes,
    updateMetadata,
    updateForestBlock,
    resetSessionData,
    finishMatch,
    updateMatchTimer,
    updateRecorderName,
    syncStatus,
    syncHint,
    isCloudEnabled,
  } = useMatchSession();
  const [, setLocation] = useLocation();
  const [location] = useLocation();
  const [noteInput, setNoteInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [courtSwitching, setCourtSwitching] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState("");
  const basePath = import.meta.env.BASE_URL || "/";
  const { revision: rosterRevision } = useTeamRobotNames();
  const prevPathRef = useRef<string | null>(null);

  const matchTimerState = activeSession?.matchTimer;
  const isPrepPhase = matchTimerState?.isPrepPhase ?? true;
  const court = viewCourt ?? activeSession?.court ?? "red";

  useEffect(() => {
    if (controlledSession) setNoteInput(controlledSession.notes);
  }, [controlledSession?.id, controlledSession?.notes]);

  useEffect(() => {
    const path = location.replace(/\/$/, "") || "/";
    const returnedToDashboard =
      path === "/" && prevPathRef.current !== null && prevPathRef.current !== "/";
    prevPathRef.current = path;

    if (!returnedToDashboard) return;

    const restoreId = getPersistedSessionRestoreId();
    if (!restoreId) return;

    const session = sessions.find((entry) => entry.id === restoreId);
    if (!session || activeSession?.id === restoreId) return;

    loadSession(session.id, { claimControlled: false });
  }, [location, sessions, activeSession?.id, loadSession]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (controlledSession && noteInput !== controlledSession.notes) {
        updateNotes(noteInput);
      }
    }, 500);
    return () => clearTimeout(handle);
  }, [noteInput, controlledSession, updateNotes]);

  const logEvent = useCallback(
    (type: string, description: string, points: number) => {
      const timer = activeSession?.matchTimer;
      const elapsed = timer ? getMatchElapsedSeconds(timer) : 0;
      addEvent({ matchTime: isPrepPhase ? 0 : elapsed, type, description, points });
    },
    [addEvent, activeSession?.matchTimer, isPrepPhase],
  );

  const currentMatchTime = useCallback(() => {
    const timer = activeSession?.matchTimer;
    const elapsed = timer ? getMatchElapsedSeconds(timer) : 0;
    return isPrepPhase ? 0 : elapsed;
  }, [activeSession?.matchTimer, isPrepPhase]);

  const handleClearCurrentSessionData = () => {
    if (!window.confirm("Are you sure you want to clear all scoring grids, logs, and reset the timer for this session?")) {
      return;
    }

    if (activeSession) {
      resetSessionData();
      setNoteInput("");
    }
  };

  // ── Derived match state ───────────────────────────────────────────────────
  const matchFinished = activeSession?.matchFinished ?? false;
  const redSession = activeSession
    ? getCourtSession(sessions, activeSession.matchId, "red")
    : undefined;
  const blueSession = activeSession
    ? getCourtSession(sessions, activeSession.matchId, "blue")
    : undefined;
  const hasMyTeam = sessionHasTeam(controlledSession ?? undefined);
  // Scoring gates: team selected, past prep, on owned court, match not finished.
  const canLogEvents = !isPrepPhase && canControl && hasMyTeam && !matchFinished;
  const timerSynced = isPaired;
  const matchClockActive = activeSession
    ? isMatchClockActiveForMatch(sessions, activeSession.matchId)
    : false;
  const lockCourtView = matchClockActive && !isPaired;
  const controlCourt = controlledCourt ?? court;
  const canLogViolation =
    canControl &&
    hasMyTeam &&
    !matchFinished &&
    (matchTimerState ? isWithinMatchGameTime(matchTimerState, controlCourt) : false);
  const zone1Editable = canLogEvents && canControl && court === controlCourt;
  const opponentSession = court === "red" ? blueSession : redSession;
  const staffStates = (zone1Editable ? controlledSession : activeSession)?.staffStates ?? Array(4).fill(false);
  const spearheadStates =
    (zone1Editable ? controlledSession : activeSession)?.spearheadStates ?? Array(6).fill(false);
  const opponentSpearheads = opponentSession?.spearheadStates ?? Array(6).fill(false);

  const forestBlocks =
    activeSession?.forestBlocks ??
    Array.from({ length: 12 }, (_, index) => ({
      kfsType: null as ScrollType,
      collected: false,
      height: getForestBlockHeight(index + 1),
    }));

  const arenaGrid = activeSession?.tttGrid ?? (Array(9).fill(null) as ArenaTeam[]);
  const kfmWinner = detectKungFuMasterWin(arenaGrid);
  const r1ArenaPlacedCount = arenaGrid.filter((team, index) => team === court && ARENA_CELLS[index].row === 1).length;
  const r2ArenaPlacedCount = arenaGrid.filter((team, index) => team === court && ARENA_CELLS[index].row !== 1).length;

  const scoringSession = controlledSession ?? activeSession;
  const weaponsAssembled =
    scoringSession?.events.filter((event) => isWeaponAssemblyEvent(event.type)).length ?? 0;

  const activeStaffCount = staffStates.filter(Boolean).length;
  const activeSpearheadCount = spearheadStates.filter(Boolean).length;
  const spearheadCarryLimit = Math.min(4, activeStaffCount);
  const availableWeaponPairs = Math.min(activeStaffCount, activeSpearheadCount) - weaponsAssembled;
  const canAssembleWeapon = canLogEvents && availableWeaponPairs > 0;

  const r1ScrollCount = forestBlocks.filter((block) => block.kfsType === "r1").length;
  const r2ScrollCount = forestBlocks.filter((block) => block.kfsType === "r2").length;
  const fakeScrollCount = forestBlocks.filter((block) => block.kfsType === "fake").length;
  const r1CollectedCount = forestBlocks.filter((block) => block.kfsType === "r1" && block.collected).length;
  const r2CollectedCount = forestBlocks.filter((block) => block.kfsType === "r2" && block.collected).length;
  const totalCollectedKfs = r1CollectedCount + r2CollectedCount;
  const kfsArenaEntryCount =
    scoringSession?.events.filter((event) => isArenaKfsEntryEvent(event.type)).length ?? 0;
  const opponentPokeCount =
    scoringSession?.events.filter((event) => isOpponentArenaPokeEvent(event.type)).length ?? 0;
  const canOpponentPoke =
    zone1Editable && weaponsAssembled > opponentPokeCount && staffStates.some(Boolean);

  const setupComplete = r1ScrollCount === 3 && r2ScrollCount === 4 && fakeScrollCount === 1;
  const hasAssembledWeapon = weaponsAssembled > 0;
  const canLogArenaEntry = canLogEvents && kfsArenaEntryCount < totalCollectedKfs;

  useEffect(() => {
    // Safety net: if any state path produces a KFM board, always stop the match clock.
    if (kfmWinner && !matchFinished) {
      finishMatch();
    }
  }, [kfmWinner, matchFinished, finishMatch]);

  // ── Zone action handlers ──────────────────────────────────────────────────
  const handleStaffPickup = (index: number) => {
    if (!zone1Editable) return;
    const nextState = !staffStates[index];
    const states = [...staffStates];
    states[index] = nextState;
    const event = describeStaffPickup(index, nextState);
    applyWritablePatch(
      { staffStates: states },
      [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
    );
  };

  const handleSpearheadPickup = (index: number) => {
    if (!zone1Editable) return;
    const nextState = !spearheadStates[index];
    if (nextState && opponentSpearheads[index]) return;
    if (nextState && (activeSpearheadCount >= 4 || activeSpearheadCount >= activeStaffCount)) {
      return;
    }
    const states = [...spearheadStates];
    states[index] = nextState;
    const event = describeSpearheadPickup(index, nextState);
    applyWritablePatch(
      { spearheadStates: states },
      [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
    );
  };

  const handleWeaponAssembly = () => {
    if (!canAssembleWeapon) return;
    const event = describeWeaponAssembly(weaponsAssembled + 1);
    logEvent(event.type, event.text, event.points);
  };

  const handleForestBlock = (blockIndex: number) => {
    if (!canControl) return;
    if (isPrepPhase) {
      if (!hasMyTeam) return;
      const nextScroll = cycleForestScrollType(
        forestBlocks[blockIndex].kfsType,
        blockIndex,
        r1ScrollCount,
        r2ScrollCount,
        fakeScrollCount,
      );
      updateForestBlock(blockIndex, { kfsType: nextScroll, collected: false });
    } else if (canLogEvents) {
      const block = forestBlocks[blockIndex];
      if (!block.kfsType || block.collected || !hasAssembledWeapon) return;

      const blocks = [...forestBlocks];
      blocks[blockIndex] = { ...block, collected: true };
      const event = describeForestCollect(blockIndex, block.kfsType);
      applyWritablePatch(
        { forestBlocks: blocks },
        [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
      );
    }
  };

  const handleArenaCell = (cellIndex: number) => {
    if (!canLogEvents) return;

    const cell = ARENA_CELLS[cellIndex];
    const currentOccupant = arenaGrid[cellIndex];
    const matchTime = currentMatchTime();

    if (currentOccupant === null) {
      const isR1Row = cell.row === 1;
      if (isR1Row && r1ArenaPlacedCount >= r1CollectedCount) return;
      if (!isR1Row && r2ArenaPlacedCount >= r2CollectedCount) return;

      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = court || "red";
      const placeEvent = describeArenaPlace(court || "red", cell.label, cell.points);

      const winner = detectKungFuMasterWin(newGrid);
      if (winner) {
        const kfmEvent = describeKfmWin(winner);
        const timer = activeSession?.matchTimer;
        applyWritablePatch(
          {
            tttGrid: newGrid,
            matchFinished: true,
            matchTimer: timer ? endMatchClock(timer) : undefined,
          },
          [
            { matchTime, type: placeEvent.type, description: placeEvent.text, points: placeEvent.points },
            { matchTime, type: kfmEvent.type, description: kfmEvent.text, points: kfmEvent.points },
          ],
        );
      } else {
        applyWritablePatch(
          { tttGrid: newGrid },
          [{ matchTime, type: placeEvent.type, description: placeEvent.text, points: placeEvent.points }],
        );
      }
    } else if (currentOccupant === court) {
      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = null;
      const pokeEvent = describeArenaPoke(cell.label, cell.points);
      applyWritablePatch(
        { tttGrid: newGrid },
        [{ matchTime, type: pokeEvent.type, description: pokeEvent.text, points: pokeEvent.points }],
      );
    } else if (currentOccupant !== null && currentOccupant !== court) {
      if (!canOpponentPoke) return;

      const staffIndex = staffStates.findIndex(Boolean);
      if (staffIndex < 0) return;

      const victimCourt = currentOccupant;
      const victimSession = victimCourt === "red" ? redSession : blueSession;
      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = null;
      const newStaff = [...staffStates];
      newStaff[staffIndex] = false;
      const pokeEvent = describeOpponentArenaPoke(court, victimCourt, cell.label, cell.points);
      const victimEvent = describeVictimArenaPoke(court, victimCourt, cell.label, cell.points);

      applyWritablePatch(
        { tttGrid: newGrid, staffStates: newStaff },
        [{ matchTime, type: pokeEvent.type, description: pokeEvent.text, points: pokeEvent.points }],
        victimSession
          ? {
              siblingLogEvents: [
                { matchTime, type: victimEvent.type, description: victimEvent.text, points: victimEvent.points },
              ],
            }
          : undefined,
      );
    }
  };

  const handleArenaKfsEntry = () => {
    if (!canLogArenaEntry) return;
    const event = describeArenaKfsEntry(kfsArenaEntryCount + 1);
    logEvent(event.type, event.text, event.points);
  };

  const handleCourtSwitch = async (side: CourtSide) => {
    if (court === side || courtSwitching) return;
    setCourtSwitching(true);
    setJoinError("");
    try {
      const result = await switchCourt(side);
      if (result && !result.ok && result.reason) {
        setJoinError(result.reason);
      }
    } finally {
      setCourtSwitching(false);
    }
  };

  const handleJoinMatch = async (rawMatchId: string, joinCourt: CourtSide) => {
    const matchId = normalizeMatchIdInput(rawMatchId || activeSession?.matchId || "");
    if (!matchId) {
      setJoinError("Enter a valid match ID.");
      return;
    }
    if (
      matchId === activeSession?.matchId &&
      joinCourt === activeSession.court &&
      controlledSession?.court === joinCourt
    ) {
      setJoinError("");
      return;
    }

    setJoinError("");
    setJoinBusy(true);
    const recorder = activeSession?.recorder ?? getRecorderProfile()?.name;
    const result = await joinMatch(matchId, joinCourt, recorder);
    setJoinBusy(false);
    if (!result.ok) {
      setJoinError(result.reason ?? "Could not join match.");
    }
  };

  const myRoster = useMemo(
    () =>
      controlledSession && sessionHasTeam(controlledSession)
        ? findTeam(controlledSession.team ?? controlledSession.university)
        : undefined,
    [controlledSession, rosterRevision],
  );
  const robot1Label = myRoster?.robot1 ?? "R1";
  const robot2Label = myRoster?.robot2 ?? "R2";
  const historySessions = useMemo(() => sessions.filter(appearsInMatchHistory), [sessions]);
  const historyCourtsByMatch = useMemo(() => {
    const map = new Map<string, { red?: MatchSession; blue?: MatchSession }>();
    for (const session of historySessions) {
      const entry = map.get(session.matchId) ?? {};
      if (session.court === "red") entry.red = session;
      else entry.blue = session;
      map.set(session.matchId, entry);
    }
    return map;
  }, [historySessions]);
  const recorderVerified = isRecorderVerified();

  if (!recorderVerified) {
    return (
      <LoginPage
        basePath={basePath}
        syncStatus={syncStatus}
        syncHint={syncHint}
        isCloudEnabled={isCloudEnabled}
        onComplete={async ({ recorder, court, matchId }) => {
          if (matchId) {
            const result = await joinMatch(matchId, court, recorder);
            if (!result.ok) throw new Error(result.reason ?? "Could not join match.");
          } else {
            const result = await createMatch(court, recorder);
            if (!result.ok) throw new Error(result.reason ?? "Could not start match.");
          }
        }}
      />
    );
  }

  if (!activeSession) {
    return (
      <div className="min-h-screen glass-surface flex flex-col items-center justify-center gap-3 p-6 text-center">
        <img
          src={`${basePath}hku-robocon-logo-01.png`}
          alt="HKU Robocon"
          className="h-12 w-auto opacity-80"
        />
        <p className="text-sm font-medium text-muted-foreground">
          {syncStatus === "connecting" ? "Connecting to cloud…" : "Loading your match…"}
        </p>
        {syncHint && (
          <p className="text-[11px] text-destructive max-w-sm whitespace-pre-line">{syncHint}</p>
        )}
      </div>
    );
  }

  const zone1HeaderClass =
    court === "blue"
      ? "bg-gradient-to-r from-[rgb(165,221,242)] to-[rgb(235,247,252)] text-blue-950"
      : "bg-gradient-to-r from-[rgb(254,205,202)] to-[rgb(255,243,242)] text-red-950";

  const zone2HeaderClass =
    court === "blue"
      ? "bg-gradient-to-r from-[rgb(151,207,222)] to-[rgb(230,244,247)] text-blue-950"
      : "bg-gradient-to-r from-[rgb(243,180,171)] to-[rgb(253,237,235)] text-red-950";

  const zone3HeaderClass =
    court === "blue"
      ? "bg-gradient-to-r from-[rgb(152,223,227)] to-[rgb(232,251,252)] text-blue-950"
      : "bg-gradient-to-r from-[rgb(255,199,180)] to-[rgb(255,242,237)] text-red-950";

  const staffIndices = court === "blue" ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const spearheadIndices = [0, 1, 2, 3, 4, 5];
  const sideLabelClass =
    "text-[8px] tracking-widest font-bold font-mono text-muted-foreground/40 uppercase select-none";

  return (
    <div className="min-h-screen lg:h-screen glass-surface text-foreground flex flex-col overflow-x-hidden">
      <DashboardHeader
        basePath={basePath}
        activeSession={activeSession}
        viewCourt={court}
        controlledCourt={controlledCourt ?? court}
        syncStatus={syncStatus}
        syncHint={syncHint}
        courtSwitching={courtSwitching}
        lockCourtView={lockCourtView}
        joinBusy={joinBusy}
        joinError={joinError}
        onCourtSwitch={(side) => void handleCourtSwitch(side)}
        onJoinMatch={handleJoinMatch}
        onNewMatch={() =>
          void createMatch(court, activeSession.recorder ?? getRecorderProfile()?.name)
        }
        onOpenSummary={() => setLocation("/summary")}
        onReset={handleClearCurrentSessionData}
        onRecorderChange={updateRecorderName}
      />

      <main className="flex-1 p-2 flex flex-col gap-2 overflow-y-auto lg:grid lg:grid-cols-12 lg:overflow-hidden lg:p-1.5 lg:gap-1.5">
        {/* Left column — scoreboard + timer (full width, stacked) */}
        <div className="col-span-12 lg:col-span-3 flex flex-col gap-1.5 w-full lg:min-h-0 lg:overflow-y-auto">
          <Panel title="Match Scoreboard" className="w-full shrink-0" bodyClassName="p-2 space-y-0">
            <MatchScoreboard
              activeSession={activeSession}
              controlledSession={controlledSession ?? activeSession}
              redSession={redSession}
              blueSession={blueSession}
              viewCourt={court}
              controlledCourt={controlledCourt ?? court}
              isPaired={isPaired}
              timerSynced={timerSynced}
              onSwitchCourt={(side) => void handleCourtSwitch(side)}
              onTeamChange={updateMetadata}
            />
          </Panel>

          <MatchTimerPanel
            className="w-full shrink-0"
            activeSession={activeSession}
            controlCourt={controlledCourt ?? court}
            timerSynced={timerSynced}
            hasMyTeam={hasMyTeam}
            setupComplete={setupComplete}
            matchFinished={matchFinished}
            canLogViolation={canLogViolation}
            onTimerChange={updateMatchTimer}
            onEnterMatchPhase={() => {
              const event = describePrepComplete();
              addEvent({
                matchTime: 0,
                type: event.type,
                description: event.text,
                points: event.points,
              });
            }}
            onViolation={() => {
              if (!canLogViolation) return;
              const event = describeViolation();
              logEvent(event.type, event.text, event.points);
            }}
          />
        </div>

        {/* Center column — game zones */}
        <div className="col-span-12 lg:col-span-6 flex flex-col justify-start gap-2 lg:gap-1.5 lg:min-h-0">
          {/* Zone 1 — Martial Club */}
          <div className="border border-border rounded-lg bg-card overflow-hidden shadow-sm flex-shrink-0 relative">
            <div className={`px-3 py-1.5 border-b border-border/40 flex items-center justify-between ${zone1HeaderClass}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider font-sans">
                Zone 1 — Martial Club
              </span>
              <span className="text-[9px] font-mono border border-current/20 bg-background/40 backdrop-blur-md px-1.5 py-0.5 rounded font-bold">
                {weaponsAssembled}× Weapon
              </span>
            </div>

            <div className="p-3 flex flex-col gap-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div style={{ color: "rgb(155, 95, 0)" }} className="text-[8px] font-mono uppercase tracking-widest font-bold">
                    Staff Rack
                  </div>
                  <div
                    style={{ borderColor: "rgba(155, 95, 0, 0.4)" }}
                    className="flex h-12 items-center justify-center border rounded-lg p-1 bg-muted/20 gap-2"
                  >
                    <span className={sideLabelClass}>{court === "blue" ? "OUT" : "IN"}</span>
                    <div className="flex gap-1">
                      {staffIndices.map((index) => (
                        <button
                          key={index}
                          onClick={() => handleStaffPickup(index)}
                          disabled={!zone1Editable}
                          className={`w-7 h-7 rounded-full border flex flex-col items-center justify-center text-[9px] font-bold transition-all
                            ${staffStates[index]
                              ? court === "blue"
                                ? "bg-[rgb(50,0,255)] border-[rgb(50,0,255)] text-white shadow-md scale-105"
                                : "bg-red-600 border-red-700 text-white shadow-md scale-105"
                              : !zone1Editable
                                ? "border-border/40 text-muted-foreground/40 bg-muted/30 cursor-default"
                                : "border-border/80 text-muted-foreground bg-background hover:border-slate-400 hover:text-foreground"
                            }`}
                        >
                          <span>S{index + 1}</span>
                        </button>
                      ))}
                    </div>
                    <span className={sideLabelClass}>{court === "blue" ? "IN" : "OUT"}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div style={{ color: "rgb(155, 95, 0)" }} className="text-[8px] font-mono uppercase tracking-widest font-bold">
                    Spearhead Rack
                  </div>
                  <div
                    style={{ borderColor: "rgba(155, 95, 0, 0.4)" }}
                    className="flex h-12 items-center justify-center border rounded-lg p-1 bg-muted/20 gap-2"
                  >
                    <span className={sideLabelClass}>OUT</span>
                    <div className="flex gap-0.5 flex-wrap justify-center">
                      {spearheadIndices.map((index) => {
                        const ownPicked = spearheadStates[index];
                        const takenByOpponent = opponentSpearheads[index] && !ownPicked;
                        const canPickThis =
                          zone1Editable &&
                          (ownPicked ||
                            (!takenByOpponent &&
                              activeSpearheadCount < 4 &&
                              activeSpearheadCount < activeStaffCount));

                        let spearClass =
                          "border-border/80 text-muted-foreground bg-background hover:border-slate-400 hover:text-foreground";
                        if (ownPicked) {
                          spearClass =
                            court === "blue"
                              ? "bg-[rgb(50,0,255)] border-[rgb(50,0,255)] text-white shadow-md scale-105"
                              : "bg-slate-500 border-slate-600 text-white shadow-md scale-105";
                        } else if (takenByOpponent) {
                          spearClass =
                            court === "blue"
                              ? "bg-red-500/15 border-red-500/35 text-red-600/70 opacity-60 cursor-not-allowed"
                              : "bg-blue-500/15 border-blue-500/35 text-blue-600/70 opacity-60 cursor-not-allowed";
                        } else if (!zone1Editable) {
                          spearClass = "border-border/40 text-muted-foreground/40 bg-muted/30 cursor-default";
                        }

                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => handleSpearheadPickup(index)}
                            disabled={!canPickThis}
                            className={`w-6 h-6 rounded-full border flex items-center justify-center text-[8px] font-bold transition-all ${spearClass}`}
                          >
                            <span>SP{index + 1}</span>
                          </button>
                        );
                      })}
                    </div>
                    <span className={sideLabelClass}>IN</span>
                  </div>
                </div>
              </div>

              <div className={`transition-all duration-300 overflow-hidden ${canAssembleWeapon ? "h-9 mt-1 opacity-100" : "h-7 opacity-50"}`}>
                <button
                  onClick={handleWeaponAssembly}
                  disabled={!canAssembleWeapon}
                  className={`w-full h-full rounded-md border font-bold uppercase tracking-widest transition-all text-center flex items-center justify-center
                    ${canAssembleWeapon
                      ? "bg-primary text-primary-foreground border-transparent hover:brightness-105 text-[10px] py-1.5 shadow-md scale-[1.002]"
                      : "bg-muted text-muted-foreground/40 border-border/40 text-[8px] py-1 cursor-not-allowed"
                    }`}
                >
                  ⚔ Assemble Weapon (+10) {canAssembleWeapon && `(${availableWeaponPairs} Ready)`}
                </button>
              </div>
            </div>
          </div>

          {/* Zone 2 — Meihua Forest */}
          <div className="border border-border rounded-lg bg-card overflow-hidden flex flex-col shadow-sm flex-1 lg:min-h-0 relative">
            <div className={`shrink-0 flex items-center justify-between px-3 py-1.5 border-b border-border/40 flex-wrap gap-1 ${zone2HeaderClass}`}>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider font-sans">
                  Zone 2 — Meihua Forest
                </span>
                {isPrepPhase && (
                  <Badge variant="outline" className="text-[8px] font-mono border-amber-500/40 text-amber-600 bg-amber-500/5 px-1 py-0 h-3.5 uppercase animate-pulse">
                    Map Setup Mode Active
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-mono font-bold flex-wrap justify-end">
                <span className={getKfsBadgeClass(court, "r1")}>
                  {robot1Label} {r1CollectedCount}/{r1ScrollCount}
                </span>
                <span className={getKfsBadgeClass(court, "r2")}>
                  {robot2Label} {r2CollectedCount}/{r2ScrollCount}
                </span>
                <span className={getKfsBadgeClass(court, "fake")}>
                  Fake {fakeScrollCount}/1
                </span>
              </div>
            </div>

            <div className="p-2 sm:p-3 flex-1 flex flex-col min-h-0">
              <div className="flex-1 flex flex-row items-stretch justify-between gap-1 min-h-0 max-lg:min-h-[200px]">
                <div className="w-1.5 sm:w-2 shrink-0 flex items-center justify-center opacity-40 select-none">
                  <span
                    className={`${sideLabelClass} text-[5px] sm:text-[6px] [writing-mode:vertical-lr] rotate-180`}
                  >
                    {court === "blue" ? "IN" : "OUT"}
                  </span>
                </div>

                <div className="flex-1 border border-dashed border-border/50 rounded-xl p-1 sm:p-1.5 bg-muted/10 flex flex-col gap-1 sm:gap-1.5 min-h-0 min-w-0">
                  <div className="shrink-0 text-center py-0.5 bg-muted/40 border border-dashed border-border/30 rounded text-[8px] font-bold tracking-wide font-mono text-muted-foreground/40 select-none">
                    ▲ R2 EXIT ZONE ▲
                  </div>

                  <div className="flex-1 grid gap-1 sm:gap-1.5 grid-cols-3 grid-rows-4 min-h-0 max-lg:min-h-[180px]">
                      {[3, 2, 1, 0].flatMap((row) => {
                        const columns = court === "blue" ? [2, 1, 0] : [0, 1, 2];
                        return columns.map((col) => {
                          const blockIndex = row * 3 + col;
                        const block = forestBlocks[blockIndex];
                        if (!block) return null;
                        const blockNumber = blockIndex + 1;

                          const isClickable = isPrepPhase
                            ? canControl && hasMyTeam
                            : canLogEvents && !!block.kfsType && !block.collected && hasAssembledWeapon;

                          return (
                            <button
                              key={`${row}-${col}`}
                              onClick={() => handleForestBlock(blockIndex)}
                              disabled={!isClickable}
                              style={{ backgroundColor: getForestBlockColor(blockNumber) }}
                              className={`group relative h-full min-h-0 max-lg:min-h-[2.75rem] w-full rounded-lg border border-white/10 flex flex-col items-center justify-center text-[10px] font-bold transition-all shadow-sm overflow-hidden
                              ${block.collected ? "opacity-25 brightness-50 border-dashed" : "opacity-100"}
                              ${isClickable ? "active:scale-95 cursor-pointer hover:brightness-110 hover:shadow-md" : "cursor-default"}`}
                            >
                              <span className="relative z-10 leading-none text-sm font-black text-white drop-shadow-md select-none">
                                {blockNumber}
                              </span>
                              {block.kfsType && (
                                <span
                                  className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-1 rounded-full shadow-md transition-transform group-hover:scale-110"
                                  style={getKfsIndicatorStyle(block.kfsType, court)}
                                />
                              )}
                            </button>
                          );
                        });
                      })}
                    </div>

                  <div className="shrink-0 text-center py-0.5 bg-muted/40 border border-dashed border-border/30 rounded text-[8px] font-bold tracking-wide font-mono text-muted-foreground/40 select-none">
                    ▼ R2 ENTRANCE ZONE ▼
                  </div>
                </div>

                <div className="w-1.5 sm:w-2 shrink-0 flex items-center justify-center opacity-40 select-none">
                  <span
                    className={`${sideLabelClass} text-[5px] sm:text-[6px] [writing-mode:vertical-lr] rotate-180`}
                  >
                    {court === "blue" ? "OUT" : "IN"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Zone 3 — Tic-Tac-Toe Arena */}
          <div className="border border-border rounded-lg bg-card overflow-hidden shadow-sm flex flex-col flex-1 lg:min-h-0 relative">
            <div className={`shrink-0 flex items-center justify-between px-3 py-1.5 border-b border-border/70 ${zone3HeaderClass}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider font-sans">
                Zone 3 — Tic-Tac-Toe Arena
              </span>
              <div className="text-[9px] font-bold px-2 py-0.5 border border-current/20 bg-background/40 backdrop-blur-md rounded font-mono">
                {(court || "red").toUpperCase()} COURT
              </div>
            </div>

            <div className="px-2 sm:px-3 pt-2 sm:pt-3 pb-1">
              <button
                type="button"
                onClick={handleArenaKfsEntry}
                disabled={!canLogArenaEntry}
                className={`w-full h-8 rounded-md border font-bold uppercase tracking-widest transition-all text-center flex items-center justify-between px-2.5 ${
                  canLogArenaEntry
                    ? court === "blue"
                      ? "bg-[rgb(50,0,255)] text-white border-transparent hover:brightness-105 text-[10px] py-1.5 shadow-md scale-[1.002]"
                      : "bg-[rgb(223,34,34)] text-white border-transparent hover:brightness-105 text-[10px] py-1.5 shadow-md scale-[1.002]"
                    : "bg-muted text-muted-foreground/40 border-border/40 text-[8px] py-1 cursor-not-allowed"
                }`}
              >
                <span>KFS Enter Arena (+10)</span>
                <span className="tabular-nums text-[9px]">
                  {kfsArenaEntryCount}/{totalCollectedKfs}
                </span>
              </button>
            </div>

            <div className="p-2 sm:p-3 pt-1 sm:pt-2 flex-1 flex flex-row justify-center items-stretch min-h-[200px] sm:min-h-[220px] lg:min-h-0 gap-1">
              <div className="w-1.5 sm:w-2 shrink-0 flex items-center justify-center opacity-40 select-none">
                <span className={`${sideLabelClass} text-[5px] sm:text-[6px] [writing-mode:vertical-lr] rotate-180`}>
                  IN
                </span>
              </div>

              <div className="flex-1 grid grid-cols-3 grid-rows-3 gap-1 sm:gap-1.5 w-full min-h-[180px] sm:min-h-[200px] lg:min-h-0">
                {getArenaCellRenderOrder(court).map((index) => {
                    const cell = ARENA_CELLS[index];
                    const occupant = arenaGrid[index];
                    const isOwnCell = occupant === court;
                    const isOpponentCell = occupant !== null && occupant !== court;
                    const isR1Row = cell.row === 1;
                    const canPlaceFromZone2 =
                      isR1Row ? r1ArenaPlacedCount < r1CollectedCount : r2ArenaPlacedCount < r2CollectedCount;
                    const canClickCell =
                      zone1Editable &&
                      (isOwnCell ||
                        (occupant === null && canPlaceFromZone2) ||
                        (isOpponentCell && canOpponentPoke));

                    let cellBg = "bg-background hover:bg-muted/30";
                    let cellBorder = "border-border/60";
                    let cellText = "text-foreground";

                    if (isOwnCell) {
                      cellBg =
                        court === "blue"
                          ? "bg-[rgb(50,0,255)] hover:brightness-105"
                          : "bg-[rgb(223,34,34)] hover:brightness-105";
                      cellBorder = "border-white/10";
                      cellText = "text-white";
                    } else if (isOpponentCell) {
                      cellBg = court === "blue" ? "bg-red-950/50" : "bg-blue-950/50";
                      cellBorder =
                        court === "blue" ? "border-red-400/50 border-dashed" : "border-blue-400/50 border-dashed";
                      cellText = court === "blue" ? "text-red-200" : "text-blue-200";
                    }

                    return (
                      <button
                        key={cell.label}
                        onClick={() => handleArenaCell(index)}
                        disabled={!canClickCell}
                        className={`relative h-full min-h-[2.75rem] sm:min-h-[2.25rem] w-full rounded-lg border flex flex-col items-center justify-center transition-all active:scale-95 text-xs font-black shadow-xs ${cellBg} ${cellBorder} ${cellText}`}
                      >
                        <span>{cell.label}</span>
                        <span className={`text-[8px] font-mono font-medium ${occupant ? "text-white/70" : "text-primary/60"}`}>
                          +{cell.points}p
                        </span>
                        {isOwnCell && (
                          <span className="absolute top-1 right-1.5 text-[8px] text-white/90">✓</span>
                        )}
                        {isOpponentCell && canOpponentPoke && (
                          <span className="absolute top-1 right-1.5 text-[8px] text-white/80">⚔</span>
                        )}
                      </button>
                    );
                })}
              </div>

              <div className="w-1.5 sm:w-2 shrink-0 flex items-center justify-center opacity-40 select-none">
                <span className={`${sideLabelClass} text-[5px] sm:text-[6px] [writing-mode:vertical-lr] rotate-180`}>
                  OUT
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="col-span-12 lg:col-span-3 flex flex-col gap-2 lg:gap-1.5 lg:min-h-0">
          <NotesPanel
            title="Field Notes"
            value={noteInput}
            onChange={setNoteInput}
            placeholder="Strategic notes for this match…"
          />

          <EventLogPanel
            events={controlledSession?.events ?? activeSession.events}
            panelClassName="h-48 sm:h-64 lg:flex-1 lg:h-auto"
            emptyMessage="Score zones to build the live event log"
          />

          <button
            type="button"
            className="w-full text-[10px] text-muted-foreground border border-border/70 rounded-lg py-2 font-mono tracking-wide uppercase hover:text-foreground hover:bg-muted/30 transition-colors shrink-0"
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            {historyOpen ? "Hide history" : "Session history"} ({historySessions.length})
          </button>

          {historyOpen && (
            <div className="rounded-xl border border-border/70 bg-muted/20 p-2">
              <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-semibold mb-1.5 px-0.5">
                Saved sessions
              </p>
              <div className="overflow-x-auto pb-1">
                <div className="flex gap-2 w-max min-w-full">
                  {historySessions.map((session) => {
                    const courts = historyCourtsByMatch.get(session.matchId);
                    return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => loadSession(session.id)}
                      className={`w-[200px] p-2 rounded-lg border text-left text-[10px] transition-colors shrink-0 ${
                        activeSession.id === session.id
                          ? "border-primary bg-primary/5"
                          : "border-border/60 bg-card hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-semibold text-primary truncate">
                          {session.matchId}
                        </span>
                        <span
                          className={`text-[8px] font-bold uppercase shrink-0 ${
                            session.court === "red" ? "text-red-500" : "text-blue-500"
                          }`}
                        >
                          {session.court}
                        </span>
                      </div>
                      <div className="flex gap-1 mt-1">
                        <span
                          className={`text-[7px] font-bold px-1 py-px rounded border ${
                            courts?.red
                              ? "bg-red-500/10 text-red-600 border-red-500/25"
                              : "border-dashed border-red-500/30 text-red-500/70"
                          }`}
                        >
                          R {courts?.red ? courts.red.totalPoints : "OPEN"}
                        </span>
                        <span
                          className={`text-[7px] font-bold px-1 py-px rounded border ${
                            courts?.blue
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/25"
                              : "border-dashed border-blue-500/30 text-blue-500/70"
                          }`}
                        >
                          B {courts?.blue ? courts.blue.totalPoints : "OPEN"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5 text-muted-foreground">
                        <span className="truncate">{session.recorder ?? "—"}</span>
                        <span className="font-bold text-primary tabular-nums shrink-0">
                          {session.totalPoints}pt
                        </span>
                      </div>
                    </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}