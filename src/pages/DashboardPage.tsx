/**
 * Live match dashboard — Zone 1 (Martial Club), Zone 2 (Meihua Forest),
 * Zone 3 (Tic-Tac-Toe Arena), timer, scoring, and field notes.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { useMatchSession } from "@/features/match-session/useMatchSession";
import type { ArenaTeam, CourtSide, MatchSession, ScrollType } from "@/features/match/types";
import { ARENA_CELLS, canPickupSpearheadAtSlot, COURT_BLUE_RGB, COURT_RED_RGB, DEFAULT_COURT, getArenaCellRenderOrder, getArenaSideLabels, getStaffRackRenderOrder, MATCH_DURATION_SECONDS, SPEARHEAD_RACK_SIZE } from "@/features/game-rules/gameConstants";
import { getAssembledGearLocks, canReturnSpearheadSlot, canReturnStaffSlot, pickGearForAssembly, pickStaffForOpponentPoke } from "@/features/game-rules/zone1Gear";
import { findTeam, sessionHasTeam } from "@/features/game-rules/teamRoster";
import { MatchScoreboard } from "@/features/dashboard/components/MatchScoreboard";
import { MatchTimerPanel } from "@/features/dashboard/components/MatchTimerPanel";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { LoginPage } from "@/pages/LoginPage";
import {
  describeArenaKfsEntry,
  describeArenaPlace,
  describeArenaPoke,
  describeOpponentArenaPoke,
  describeVictimArenaPoke,
  describeForestCollect,
  describeForestReturn,
  describeKfmWin,
  describePrepComplete,
  describeViolation,
  describeSpearheadPickup,
  describeStaffPickup,
  describeWeaponAssembly,
  isQuickZone1Event,
  isArenaKfsEntryEvent,
  isAttackerOpponentArenaPokeEvent,
  isWeaponAssemblyEvent,
} from "@/features/match/events/matchEvents";
import { ForestBlockLabels } from "@/features/forest/components/ForestBlockLabels";
import { ForestMapWithR2Zones } from "@/features/forest/components/ForestMapWithR2Zones";
import {
  cycleForestScrollType,
  getForestBlockColor,
  getForestBlockHeight,
  getKfsBadgeClass,
  getForestBlockRenderOrder,
  getForestSideLabels,
} from "@/features/game-rules/meihuaForest";
import { canReturnForestBlock } from "@/features/game-rules/zone2Forest";
import {
  ZONE2_SETUP_MODE_BADGE,
} from "@/features/game-rules/zone2PlacementCopy";
import { detectKungFuMasterWin } from "@/features/match-analytics/arenaWinDetection";
import { EventLogPanel } from "@/components/match/EventLog";
import { Panel } from "@/components/layout/Panel";
import { NotesPanel } from "@/components/layout/NotesPanel";
import { LoadingState } from "@/components/layout/LoadingState";
import { Badge } from "@/components/ui/badge";
import { buildRecorderRowId, normalizeMatchIdInput } from "@/features/match/ids";
import {
  getCourtSession,
  getLateJoinBlockReason,
  isEngagedCourtSession,
  isTouchedSession,
  isMatchClockActiveForMatch,
  mergeArenaGrids,
} from "@/features/match/storage";
import { formatRecorderDisplay } from "@/features/match/recorders";
import { getRecorderProfile, isRecorderVerified } from "@/lib/recorderProfile";
import { getPersistedSessionRestoreId } from "@/lib/activeSessionStorage";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import type { MatchTimerState } from "@/features/match-timer/matchTimerState";
import { computeSliceRemaining, endMatchClock, isWithinMatchGameTime, resetMatchTimerState, resolveMatchTimerHost } from "@/features/match-timer/matchTimerState";
import { UI } from "@/lib/uiCopy";

function getMatchElapsedSeconds(timer = resetMatchTimerState(DEFAULT_COURT)): number {
  if (timer.isPrepPhase) return 0;
  return MATCH_DURATION_SECONDS - computeSliceRemaining(timer.shared);
}

/** Shared gate: live 3-min match window (not prep, GO countdown, or before clock start). */
function isLiveMatchScoringOpen(timer: MatchTimerState | undefined, court: CourtSide): boolean {
  return timer ? isWithinMatchGameTime(timer, court) : false;
}

export default function DashboardPage() {
  const {
    activeSession,
    controlledSession,
    controlledCourt,
    viewCourt,
    canControl,
    sessions,
    isPaired,
    createMatch,
    joinMatch,
    switchCourt,
    loadSession,
    addEvent,
    applyWritablePatch,
    updateNotes,
    updateMetadata,
    updateLoggingMode,
    updateForestBlock,
    resetSessionData,
    finishMatch,
    updateMatchTimer,
    updateRecorderName,
    syncStatus,
    syncHint,
    isCloudEnabled,
    sessionBootstrapComplete,
  } = useMatchSession();
  const [, setLocation] = useLocation();
  const [location] = useLocation();
  const [noteInput, setNoteInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [courtSwitching, setCourtSwitching] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [zone1QuickMode, setZone1QuickMode] = useState(false);
  const basePath = import.meta.env.BASE_URL || "/";
  const { revision: rosterRevision } = useTeamRobotNames();
  const prevPathRef = useRef<string | null>(null);

  const timerSessionBase = controlledSession ?? activeSession;

  const matchTimerState = useMemo(() => {
    if (!timerSessionBase) return undefined;
    const red = getCourtSession(sessions, timerSessionBase.matchId, "red");
    const blue = getCourtSession(sessions, timerSessionBase.matchId, "blue");
    return resolveMatchTimerHost(red, blue, timerSessionBase.matchTimer);
  }, [timerSessionBase, sessions]);

  const timerDisplaySession = useMemo(() => {
    if (!timerSessionBase || !matchTimerState) return timerSessionBase;
    return { ...timerSessionBase, matchTimer: matchTimerState };
  }, [timerSessionBase, matchTimerState]);

  const isPrepPhase = matchTimerState?.isPrepPhase ?? true;
  const court = viewCourt ?? activeSession?.court ?? DEFAULT_COURT;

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
      const timer = matchTimerState;
      const elapsed = timer ? getMatchElapsedSeconds(timer) : 0;
      addEvent({ matchTime: isPrepPhase ? 0 : elapsed, type, description, points });
    },
    [addEvent, matchTimerState, isPrepPhase],
  );

  const currentMatchTime = useCallback(() => {
    const timer = matchTimerState;
    const elapsed = timer ? getMatchElapsedSeconds(timer) : 0;
    return isPrepPhase ? 0 : elapsed;
  }, [matchTimerState, isPrepPhase]);

  const handleClearCurrentSessionData = () => {
    if (!window.confirm(UI.resetConfirm)) {
      return;
    }

    if (activeSession) {
      resetSessionData();
      setNoteInput("");
    }
  };

  // ── Derived match state ───────────────────────────────────────────────────
  const matchFinished = activeSession?.matchFinished ?? false;
  const redSessionRaw = activeSession
    ? getCourtSession(sessions, activeSession.matchId, "red")
    : undefined;
  const blueSessionRaw = activeSession
    ? getCourtSession(sessions, activeSession.matchId, "blue")
    : undefined;
  const ownedSessionId = controlledSession?.id ?? activeSession?.id;
  const redSession = isEngagedCourtSession(redSessionRaw, ownedSessionId) ? redSessionRaw : undefined;
  const blueSession = isEngagedCourtSession(blueSessionRaw, ownedSessionId) ? blueSessionRaw : undefined;
  const hasMyTeam = sessionHasTeam(controlledSession ?? undefined);
  const controlCourt = controlledCourt ?? court;
  const onControlledCourtView = Boolean(canControl && court === controlCourt);
  const liveMatchScoring = matchTimerState
    ? isLiveMatchScoringOpen(matchTimerState, controlCourt)
    : false;
  // Scoring gates: team selected, past prep, 3-min clock running, on owned court view, match not finished.
  const canLogEvents =
    !isPrepPhase && canControl && hasMyTeam && !matchFinished && liveMatchScoring;
  const canLogEventsOnCourt = canLogEvents && onControlledCourtView;
  const canScoreZones = canLogEventsOnCourt;
  const timerSynced = isPaired;
  const matchClockActive = activeSession
    ? isMatchClockActiveForMatch(sessions, activeSession.matchId)
    : false;
  const lockCourtView = matchClockActive && !isPaired;
  const canLogViolation =
    canControl &&
    hasMyTeam &&
    !matchFinished &&
    liveMatchScoring;
  const zone1Editable = canScoreZones;
  const opponentCourtSession = controlCourt === "red" ? blueSessionRaw : redSessionRaw;
  const staffStates = controlledSession?.staffStates ?? Array(4).fill(false);
  const spearheadStates = controlledSession?.spearheadStates ?? Array(SPEARHEAD_RACK_SIZE).fill(false);
  const opponentSpearheads = opponentCourtSession?.spearheadStates ?? Array(SPEARHEAD_RACK_SIZE).fill(false);

  const defaultForestBlocks = Array.from({ length: 12 }, (_, index) => ({
    kfsType: null as ScrollType,
    collected: false,
    height: getForestBlockHeight(index + 1),
  }));
  const forestBlocks = activeSession?.forestBlocks ?? defaultForestBlocks;
  const scoringForestBlocks = controlledSession?.forestBlocks ?? forestBlocks;

  // Zone 3 is shared — union both court rows so a lagging row still shows the other's placements.
  const arenaGrid = mergeArenaGrids(
    activeSession?.tttGrid,
    opponentCourtSession?.tttGrid,
    true,
  );
  const kfmWinner = detectKungFuMasterWin(arenaGrid);
  const r1ArenaPlacedCount = arenaGrid.filter((team, index) => team === controlCourt && ARENA_CELLS[index].row === 1).length;
  const r2ArenaPlacedCount = arenaGrid.filter((team, index) => team === controlCourt && ARENA_CELLS[index].row !== 1).length;

  const scoringSession = controlledSession ?? activeSession;
  const weaponsAssembled =
    scoringSession?.events.filter((event) => isWeaponAssemblyEvent(event.type)).length ?? 0;

  const { lockedStaff, lockedSpearheads } = useMemo(
    () => getAssembledGearLocks(scoringSession?.events ?? []),
    [scoringSession?.events],
  );

  const activeStaffCount = staffStates.filter(Boolean).length;
  const activeSpearheadCount = spearheadStates.filter(Boolean).length;
  const availableWeaponPairs = Math.min(activeStaffCount, activeSpearheadCount) - weaponsAssembled;
  const canAssembleWeapon = canLogEventsOnCourt && availableWeaponPairs > 0;

  const r1ScrollCount = forestBlocks.filter((block) => block.kfsType === "r1").length;
  const r2ScrollCount = forestBlocks.filter((block) => block.kfsType === "r2").length;
  const fakeScrollCount = forestBlocks.filter((block) => block.kfsType === "fake").length;
  const r1CollectedCount = forestBlocks.filter((block) => block.kfsType === "r1" && block.collected).length;
  const r2CollectedCount = forestBlocks.filter((block) => block.kfsType === "r2" && block.collected).length;
  const scoringR1Collected = scoringForestBlocks.filter((block) => block.kfsType === "r1" && block.collected).length;
  const scoringR2Collected = scoringForestBlocks.filter((block) => block.kfsType === "r2" && block.collected).length;
  const totalCollectedKfs = scoringR1Collected + scoringR2Collected;
  const kfsArenaEntryCount =
    scoringSession?.events.filter((event) => isArenaKfsEntryEvent(event.type)).length ?? 0;
  const opponentPokeCount =
    scoringSession?.events.filter((event) => isAttackerOpponentArenaPokeEvent(event.type, controlCourt))
      .length ?? 0;
  // Two different teams on the match: each assembled weapon enables one opponent-KFS poke.
  const canOpponentPoke =
    canScoreZones && isPaired && weaponsAssembled > opponentPokeCount;

  const hasAssembledWeapon = weaponsAssembled > 0;
  const canLogArenaEntry = canLogEventsOnCourt && kfsArenaEntryCount < totalCollectedKfs;
  const zone2PrepEditable = onControlledCourtView && hasMyTeam && isPrepPhase;
  const zone1ModeLocked = zone1QuickMode && (!isPrepPhase || matchFinished);

  useEffect(() => {
    const session = controlledSession ?? activeSession;
    if (!session) return;
    const hasQuickZone1 = (session.events ?? []).some((event) => isQuickZone1Event(event.type));
    if (hasQuickZone1) {
      setZone1QuickMode(true);
      return;
    }
    // New/clean sessions default back to detailed.
    if ((session.events?.length ?? 0) === 0) {
      setZone1QuickMode(false);
    }
  }, [controlledSession?.id, controlledSession?.events, activeSession?.id, activeSession?.events]);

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
    if (!nextState && !canReturnStaffSlot(index, scoringSession?.events ?? [], staffStates)) return;
    const states = [...staffStates];
    states[index] = nextState;
    const event = describeStaffPickup(index, nextState);
    applyWritablePatch(
      { staffStates: states },
      [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
    );
  };

  const handleQuickStaffPickup = () => {
    if (!zone1Editable) return;
    const index = staffStates.findIndex((picked) => !picked);
    if (index < 0) return;
    const states = [...staffStates];
    states[index] = true;
    const event = describeStaffPickup(index, true, true);
    applyWritablePatch(
      { staffStates: states },
      [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
    );
  };

  const handleSpearheadPickup = (index: number) => {
    if (!zone1Editable) return;
    const nextState = !spearheadStates[index];
    if (!nextState && !canReturnSpearheadSlot(index, scoringSession?.events ?? [], spearheadStates)) {
      return;
    }
    if (nextState && !canPickupSpearheadAtSlot(index, spearheadStates, weaponsAssembled, opponentSpearheads)) {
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

  const handleQuickSpearheadPickup = () => {
    if (!zone1Editable) return;
    const index = spearheadStates.findIndex(
      (picked, slot) =>
        !picked &&
        canPickupSpearheadAtSlot(
          slot,
          spearheadStates,
          weaponsAssembled,
          opponentSpearheads,
        ),
    );
    if (index < 0) return;
    const states = [...spearheadStates];
    states[index] = true;
    const event = describeSpearheadPickup(index, true, true);
    applyWritablePatch(
      { spearheadStates: states },
      [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
    );
  };

  const handleWeaponAssembly = () => {
    if (!canAssembleWeapon) return;
    const pair = pickGearForAssembly(staffStates, spearheadStates, lockedStaff, lockedSpearheads);
    if (!pair) return;
    const event = describeWeaponAssembly(pair.staffIndex, pair.spearheadIndex, weaponsAssembled + 1);
    logEvent(event.type, event.text, event.points);
  };

  const handleForestBlock = (blockIndex: number) => {
    if (!onControlledCourtView) return;
    if (isPrepPhase) {
      if (!hasMyTeam) return;
      const prepBlocks = controlledSession?.forestBlocks ?? forestBlocks;
      const prepR1 = prepBlocks.filter((block) => block.kfsType === "r1").length;
      const prepR2 = prepBlocks.filter((block) => block.kfsType === "r2").length;
      const prepFake = prepBlocks.filter((block) => block.kfsType === "fake").length;
      const nextScroll = cycleForestScrollType(
        prepBlocks[blockIndex].kfsType,
        blockIndex,
        prepR1,
        prepR2,
        prepFake,
      );
      updateForestBlock(blockIndex, { kfsType: nextScroll, collected: false });
    } else {
      if (!canLogEventsOnCourt) return;
      const block = scoringForestBlocks[blockIndex];
      if (!block.kfsType) return;

      if (block.collected) {
        if (
          !canReturnForestBlock(
            blockIndex,
            scoringForestBlocks,
            r1ArenaPlacedCount,
            r2ArenaPlacedCount,
            kfsArenaEntryCount,
          )
        ) {
          return;
        }
        const blocks = [...scoringForestBlocks];
        blocks[blockIndex] = { ...block, collected: false };
        const event = describeForestReturn(blockIndex, block.kfsType);
        applyWritablePatch(
          { forestBlocks: blocks },
          [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
        );
        return;
      }

      if (!hasAssembledWeapon) return;
      const blocks = [...scoringForestBlocks];
      blocks[blockIndex] = { ...block, collected: true };
      const event = describeForestCollect(blockIndex, block.kfsType);
      applyWritablePatch(
        { forestBlocks: blocks },
        [{ matchTime: currentMatchTime(), type: event.type, description: event.text, points: event.points }],
      );
    }
  };

  const handleArenaCell = (cellIndex: number) => {
    if (!canScoreZones) return;

    const cell = ARENA_CELLS[cellIndex];
    const currentOccupant = arenaGrid[cellIndex];
    const matchTime = currentMatchTime();

    if (currentOccupant === null) {
      const isR1Row = cell.row === 1;
      if (isR1Row && r1ArenaPlacedCount >= scoringR1Collected) return;
      if (!isR1Row && r2ArenaPlacedCount >= scoringR2Collected) return;

      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = controlCourt;
      const placeEvent = describeArenaPlace(controlCourt, cell.label, cell.points);

      const winner = detectKungFuMasterWin(newGrid);
      if (winner) {
        const kfmEvent = describeKfmWin(winner);
        applyWritablePatch(
          {
            tttGrid: newGrid,
            matchFinished: true,
            matchTimer: matchTimerState ? endMatchClock(matchTimerState) : undefined,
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
    } else if (currentOccupant === controlCourt) {
      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = null;
      const pokeEvent = describeArenaPoke(cell.label, cell.points);
      applyWritablePatch(
        { tttGrid: newGrid },
        [{ matchTime, type: pokeEvent.type, description: pokeEvent.text, points: pokeEvent.points }],
      );
    } else if (currentOccupant !== null && currentOccupant !== controlCourt) {
      if (!canOpponentPoke) return;

      // Prefer clearing an unlocked staff when one is free; still allow the poke if all
      // held staff are assembly-locked (weapon quota already gates how many pokes you get).
      const staffIndex = pickStaffForOpponentPoke(staffStates, lockedStaff);
      const victimCourt = currentOccupant;
      const victimSession = victimCourt === "red" ? redSessionRaw : blueSessionRaw;
      const newGrid = [...arenaGrid] as ArenaTeam[];
      newGrid[cellIndex] = null;
      const newStaff = [...staffStates];
      if (staffIndex >= 0) newStaff[staffIndex] = false;
      const pokeEvent = describeOpponentArenaPoke(controlCourt, victimCourt, cell.label, cell.points);
      const victimEvent = describeVictimArenaPoke(controlCourt, victimCourt, cell.label, cell.points);

      applyWritablePatch(
        { tttGrid: newGrid, ...(staffIndex >= 0 ? { staffStates: newStaff } : {}) },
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
      setJoinError(UI.enterMatchId);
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

    const targetSessionId = buildRecorderRowId(matchId, joinCourt);
    const blockReason = getLateJoinBlockReason(
      sessions,
      matchId,
      getCourtSession(sessions, matchId, joinCourt),
      getCourtSession(sessions, matchId, joinCourt === "red" ? "blue" : "red"),
      {
        targetSessionId,
        controlledSessionId: controlledSession?.id,
      },
    );
    if (blockReason) {
      setJoinError(blockReason);
      return;
    }

    setJoinError("");
    setJoinBusy(true);
    const recorder = getRecorderProfile()?.name ?? activeSession?.recorders[0];
    const result = await joinMatch(matchId, joinCourt, recorder);
    setJoinBusy(false);
    if (!result.ok) {
      setJoinError(result.reason ?? UI.couldNotJoin);
    } else {
      setJoinError("");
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
  const historySessions = useMemo(() => sessions.filter(isTouchedSession), [sessions]);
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
  const showLogin =
    !recorderVerified || (!activeSession && sessionBootstrapComplete);

  if (showLogin) {
    return (
      <LoginPage
        basePath={basePath}
        syncStatus={syncStatus}
        syncHint={syncHint}
        isCloudEnabled={isCloudEnabled}
        skipAccessCode={recorderVerified}
        onComplete={async ({ recorder, court, matchId, mode }) => {
          if (matchId) {
            const result = await joinMatch(matchId, court, recorder);
            if (!result.ok) throw new Error(result.reason ?? UI.couldNotJoin);
          } else {
            const result = await createMatch(court, recorder, undefined, mode);
            if (!result.ok) throw new Error(result.reason ?? UI.couldNotStart);
          }
        }}
      />
    );
  }

  if (!activeSession) {
    return (
      <LoadingState
        showLogo
        basePath={basePath}
        message={syncStatus === "connecting" ? UI.connecting : UI.loading}
        hint={syncHint}
      />
    );
  }

  const zonePanelClass = "zone-panel";
  const zoneHeaderBarClass = "zone-panel-header";
  const zoneBodyClass = "zone-panel-body";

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

  const staffIndices = getStaffRackRenderOrder(court);
  const spearheadIndices = [0, 1, 2, 3, 4, 5];
  const forestSideLabels = getForestSideLabels(court);
  const arenaSideLabels = getArenaSideLabels(court);
  const forestRenderOrder = getForestBlockRenderOrder(court);
  const sideLabelClass =
    "type-mono-micro font-bold text-muted-foreground/45 uppercase select-none";
  const verticalSideLabelClass = `${sideLabelClass} [writing-mode:vertical-lr] rotate-180`;

  return (
    <div className="app-frame glass-surface">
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
          void createMatch(court, getRecorderProfile()?.name ?? activeSession.recorders[0])
        }
        onOpenSummary={() => setLocation("/summary")}
        onReset={handleClearCurrentSessionData}
        onRecorderChange={updateRecorderName}
      />

      <main className="app-frame-main">
        {/* Left column — scoreboard + timer */}
        <div className="app-frame-col">
          <Panel title={UI.scoreboard} className="w-full shrink-0" bodyClassName="p-2 space-y-0">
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
              onLoggingModeChange={updateLoggingMode}
            />
          </Panel>

          <MatchTimerPanel
            className="w-full shrink-0"
            activeSession={timerDisplaySession ?? activeSession}
            controlCourt={controlledCourt ?? court}
            timerSynced={timerSynced}
            hasMyTeam={hasMyTeam}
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
        <div className="app-frame-zones">
          {/* Zone 1 — Martial Club */}
          <div className={`${zonePanelClass} shrink-0`}>
            <div className={`${zoneHeaderBarClass} ${zone1HeaderClass}`}>
              <span className="type-heading text-current">
                Zone 1 — Martial Club
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (zone1ModeLocked) return;
                    setZone1QuickMode((value) => !value);
                  }}
                  disabled={zone1ModeLocked}
                  title={zone1ModeLocked ? "Mode locked after match start" : undefined}
                  className="type-mono-micro border border-current/20 bg-background/40 backdrop-blur-md px-1.5 py-0.5 rounded-md font-bold hover:bg-background/60 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {zone1QuickMode ? "Detailed" : "Quick"}
                </button>
                <span className="type-mono-caption border border-current/20 bg-background/40 backdrop-blur-md px-1.5 py-0.5 rounded-md font-bold">
                  {weaponsAssembled}× Weapon
                </span>
              </div>
            </div>

            <div className={zoneBodyClass}>
              <div className="grid grid-cols-2 max-md:grid-cols-1 gap-1.5">
                <div className="space-y-0.5">
                  <div className={sideLabelClass} style={{ color: "rgb(155, 95, 0)" }}>
                    Staff Rack
                  </div>
                  <div
                    style={{ borderColor: "rgba(155, 95, 0, 0.35)" }}
                    className="flex h-11 items-center justify-center border border-border/70 rounded-md px-1.5 bg-muted/15 gap-1.5"
                  >
                    {!zone1QuickMode && (
                      <span className={sideLabelClass}>{court === "blue" ? "OUT" : "IN"}</span>
                    )}
                    {zone1QuickMode ? (
                      <button
                        type="button"
                        onClick={handleQuickStaffPickup}
                        disabled={!zone1Editable || staffStates.every(Boolean)}
                        className={`h-8 min-w-[8.5rem] rounded-md border font-bold uppercase tracking-wide transition-all type-caption ${
                          zone1Editable && !staffStates.every(Boolean)
                            ? "bg-red-600/95 text-white border-red-700 hover:brightness-105 shadow-sm"
                            : "bg-muted text-muted-foreground/40 border-border/40 cursor-not-allowed"
                        }`}
                      >
                        + Staff Taken
                      </button>
                    ) : (
                      <div className="flex flex-nowrap gap-1">
                        {staffIndices.map((index) => {
                          const staffPicked = staffStates[index];
                          const staffLocked = staffPicked && lockedStaff.has(index);
                          return (
                          <button
                            key={index}
                            onClick={() => handleStaffPickup(index)}
                            disabled={!zone1Editable || staffLocked}
                            className={`w-7 h-7 shrink-0 rounded-full border flex flex-col items-center justify-center type-caption font-bold transition-all
                              ${staffPicked
                                ? staffLocked
                                  ? "bg-red-600/80 border-red-700/80 text-white shadow-md cursor-not-allowed"
                                  : "bg-red-600 border-red-700 text-white shadow-md scale-105"
                                : !zone1Editable
                                  ? "border-border/40 text-muted-foreground/40 bg-muted/30 cursor-not-allowed"
                                  : "border-border/80 text-muted-foreground bg-background hover:border-slate-400 hover:text-foreground"
                              }`}
                          >
                            <span>S{index + 1}</span>
                          </button>
                          );
                        })}
                      </div>
                    )}
                    {!zone1QuickMode && (
                      <span className={sideLabelClass}>{court === "blue" ? "IN" : "OUT"}</span>
                    )}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className={sideLabelClass} style={{ color: "rgb(155, 95, 0)" }}>
                    Spearhead Rack
                  </div>
                  <div
                    style={{ borderColor: "rgba(155, 95, 0, 0.35)" }}
                    className="flex h-11 items-center justify-center border border-border/70 rounded-md px-1.5 bg-muted/15 gap-1.5"
                  >
                    {!zone1QuickMode && <span className={sideLabelClass}>OUT</span>}
                    {zone1QuickMode ? (
                      <button
                        type="button"
                        onClick={handleQuickSpearheadPickup}
                        disabled={
                          !zone1Editable ||
                          !spearheadStates.some(
                            (picked, index) =>
                              !picked &&
                              canPickupSpearheadAtSlot(
                                index,
                                spearheadStates,
                                weaponsAssembled,
                                opponentSpearheads,
                              ),
                          )
                        }
                        className={`h-8 min-w-[8.5rem] rounded-md border font-bold uppercase tracking-wide transition-all type-caption ${
                          zone1Editable &&
                          spearheadStates.some(
                            (picked, index) =>
                              !picked &&
                              canPickupSpearheadAtSlot(
                                index,
                                spearheadStates,
                                weaponsAssembled,
                                opponentSpearheads,
                              ),
                          )
                            ? "bg-slate-600/95 text-white border-slate-700 hover:brightness-105 shadow-sm"
                            : "bg-muted text-muted-foreground/40 border-border/40 cursor-not-allowed"
                        }`}
                      >
                        + Spearhead Taken
                      </button>
                    ) : (
                      <div className="flex flex-nowrap gap-0.5 justify-center">
                        {spearheadIndices.map((index) => {
                          const ownPicked = spearheadStates[index];
                          const spearLocked = ownPicked && lockedSpearheads.has(index);
                          const takenByOpponent = opponentSpearheads[index] && !ownPicked;
                          const canPickThis =
                            zone1Editable &&
                            !spearLocked &&
                            (ownPicked ||
                              canPickupSpearheadAtSlot(
                                index,
                                spearheadStates,
                                weaponsAssembled,
                                opponentSpearheads,
                              ));

                          let spearClass =
                            "border-border/80 text-muted-foreground bg-background hover:border-slate-400 hover:text-foreground";
                          if (ownPicked) {
                            spearClass = spearLocked
                              ? "bg-slate-500/80 border-slate-600/80 text-white shadow-md cursor-not-allowed"
                              : "bg-slate-500 border-slate-600 text-white shadow-md scale-105";
                          } else if (takenByOpponent) {
                            spearClass =
                              "bg-zinc-600/90 border-zinc-700 text-zinc-200 opacity-80 cursor-not-allowed shadow-inner brightness-75";
                          } else if (!zone1Editable) {
                            spearClass = "border-border/40 text-muted-foreground/40 bg-muted/30 cursor-not-allowed";
                          }

                          return (
                            <button
                              key={index}
                              type="button"
                              title={
                                takenByOpponent
                                  ? `SP${index + 1} taken by ${court === "red" ? "blue" : "red"} court`
                                  : `Spearhead SP${index + 1}`
                              }
                              onClick={() => handleSpearheadPickup(index)}
                              disabled={!canPickThis}
                              className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center type-micro font-bold transition-all ${spearClass}`}
                            >
                              <span>SP{index + 1}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!zone1QuickMode && <span className={sideLabelClass}>IN</span>}
                  </div>
                </div>
              </div>

              <div className={`transition-all duration-300 overflow-hidden ${canAssembleWeapon ? "h-9 mt-1 opacity-100" : "h-7 opacity-50"}`}>
                <button
                  onClick={handleWeaponAssembly}
                  disabled={!canAssembleWeapon}
                  className={`w-full h-full rounded-md border font-bold uppercase tracking-widest transition-all text-center flex items-center justify-center
                    ${canAssembleWeapon
                      ? "bg-primary text-primary-foreground border-transparent hover:brightness-105 type-caption py-1.5 shadow-md scale-[1.002]"
                      : "bg-muted text-muted-foreground/40 border-border/40 type-micro py-1 cursor-not-allowed"
                    }`}
                >
                  ⚔ Assemble Weapon (+10) {canAssembleWeapon && `(${availableWeaponPairs} Ready)`}
                </button>
              </div>
            </div>
          </div>

          {/* Zone 2 — Meihua Forest */}
          <div className={`${zonePanelClass} app-frame-fill flex flex-col min-h-0`}>
            <div className={`${zoneHeaderBarClass} flex-wrap gap-1 shrink-0 ${zone2HeaderClass}`}>
              <div className="flex items-center gap-1.5">
                <span className="type-heading text-current">
                  Zone 2 — Meihua Forest
                </span>
                {isPrepPhase && (
                  <Badge variant="outline" className="type-mono-micro border-amber-500/40 text-amber-600 bg-amber-500/5 px-1.5 py-0 h-4 uppercase animate-pulse">
                    {ZONE2_SETUP_MODE_BADGE}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1 type-mono-caption font-bold flex-wrap justify-end">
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

            <div className={`${zoneBodyClass} flex-1 flex flex-col min-h-0`}>
              <div className="flex-1 flex flex-row items-stretch gap-0.5 min-h-0">
                <div className="w-3.5 sm:w-4 shrink-0 flex items-center justify-center select-none">
                  <span className={verticalSideLabelClass}>{forestSideLabels.left}</span>
                </div>

                <div className="flex-1 flex flex-col min-h-0 min-w-0">
                  <ForestMapWithR2Zones className="flex-1 w-full min-h-0">
                    <div className="flex-1 grid gap-0.5 grid-cols-3 grid-rows-4 min-h-0">
                      {forestRenderOrder.map((blockIndex) => {
                        const block = forestBlocks[blockIndex];
                        if (!block) return null;
                        const blockNumber = blockIndex + 1;
                        const scoringBlock = scoringForestBlocks[blockIndex] ?? block;
                        const canCollectForest =
                          canLogEventsOnCourt &&
                          !!scoringBlock.kfsType &&
                          !scoringBlock.collected &&
                          hasAssembledWeapon;
                        const canReturnForest =
                          canLogEventsOnCourt &&
                          canReturnForestBlock(
                            blockIndex,
                            scoringForestBlocks,
                            r1ArenaPlacedCount,
                            r2ArenaPlacedCount,
                            kfsArenaEntryCount,
                          );
                        const isClickable = isPrepPhase
                          ? zone2PrepEditable
                          : canCollectForest || canReturnForest;

                          return (
                            <button
                              key={blockIndex}
                              onClick={() => handleForestBlock(blockIndex)}
                              disabled={!isClickable}
                              style={{ backgroundColor: getForestBlockColor(blockNumber) }}
                              className={`group relative h-full min-h-0 w-full rounded-md border border-white/10 flex flex-col items-center justify-center overflow-hidden transition-all shadow-sm
                              ${scoringBlock.collected
                                ? canReturnForest
                                  ? "opacity-50 brightness-75 border-dashed"
                                  : "opacity-25 brightness-50 border-dashed"
                                : "opacity-100"}
                              ${isClickable ? "active:scale-95 cursor-pointer hover:brightness-110 hover:shadow-md" : "cursor-not-allowed opacity-90"}`}
                            >
                              <ForestBlockLabels
                                blockNumber={blockNumber}
                                kfsType={block.kfsType}
                                court={court}
                                size="dashboard"
                                collected={block.collected}
                              />
                            </button>
                          );
                      })}
                    </div>
                  </ForestMapWithR2Zones>
                </div>

                <div className="w-3.5 sm:w-4 shrink-0 flex items-center justify-center select-none">
                  <span className={verticalSideLabelClass}>{forestSideLabels.right}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Zone 3 — Tic-Tac-Toe Arena */}
          <div className={`${zonePanelClass} app-frame-fill flex flex-col min-h-0`}>
            <div className={`${zoneHeaderBarClass} shrink-0 ${zone3HeaderClass}`}>
              <span className="type-heading text-current">
                Zone 3 — Tic-Tac-Toe Arena
              </span>
              <div className="type-mono-caption font-bold px-1.5 py-0.5 border border-current/20 bg-background/40 backdrop-blur-md rounded-md">
                {(court || DEFAULT_COURT).toUpperCase()} COURT
              </div>
            </div>

            <div className={`${zoneBodyClass} flex-1 flex flex-col min-h-0`}>
              <button
                type="button"
                onClick={handleArenaKfsEntry}
                disabled={!canLogArenaEntry}
                className={`w-full h-6 shrink-0 rounded-md border font-bold uppercase tracking-widest transition-all text-center flex items-center justify-between px-2 ${
                  canLogArenaEntry
                    ? court === "blue"
                      ? "bg-[rgb(50,0,255)] text-white border-transparent hover:brightness-105 type-micro shadow-md"
                      : "bg-[rgb(223,34,34)] text-white border-transparent hover:brightness-105 type-micro shadow-md"
                    : "bg-muted text-muted-foreground/40 border-border/40 type-micro cursor-not-allowed"
                }`}
              >
                <span>KFS Enter Arena (+10)</span>
                <span className="tabular-nums type-mono-caption">
                  {kfsArenaEntryCount}/{totalCollectedKfs}
                </span>
              </button>

              <div className="flex-1 flex flex-row items-stretch gap-0.5 min-h-0">
              <div className="w-3.5 sm:w-4 shrink-0 flex items-center justify-center select-none">
                <span className={verticalSideLabelClass}>{arenaSideLabels.left}</span>
              </div>

              <div className="flex-1 grid grid-cols-3 grid-rows-3 gap-0.5 w-full min-h-0">
                {getArenaCellRenderOrder(court).map((index) => {
                    const cell = ARENA_CELLS[index];
                    const occupant = arenaGrid[index];
                    const isOwnCell = occupant === controlCourt;
                    const isOpponentCell = occupant !== null && occupant !== controlCourt;
                    const isR1Row = cell.row === 1;
                    const canPlaceFromZone2 =
                      isR1Row ? r1ArenaPlacedCount < scoringR1Collected : r2ArenaPlacedCount < scoringR2Collected;
                    const canClickCell =
                      canScoreZones &&
                      (isOwnCell ||
                        (occupant === null && canPlaceFromZone2) ||
                        (isOpponentCell && canOpponentPoke));

                    let cellBg = "bg-background hover:bg-muted/30";
                    let cellBorder = "border-border/60";
                    let cellText = "text-foreground";
                    let cellStyle: { backgroundColor: string } | undefined;

                    if (occupant === "blue") {
                      cellStyle = { backgroundColor: COURT_BLUE_RGB };
                      cellBg = "hover:brightness-105";
                      cellBorder = isOpponentCell ? "border-white/25 border-dashed" : "border-white/10";
                      cellText = "text-white";
                    } else if (occupant === "red") {
                      cellStyle = { backgroundColor: COURT_RED_RGB };
                      cellBg = "hover:brightness-105";
                      cellBorder = isOpponentCell ? "border-white/25 border-dashed" : "border-white/10";
                      cellText = "text-white";
                    }

                    return (
                      <button
                        key={cell.label}
                        type="button"
                        onClick={() => handleArenaCell(index)}
                        disabled={!canClickCell}
                        title={
                          isOpponentCell && canOpponentPoke
                            ? `Poke ${occupant?.toUpperCase()} KFS at ${cell.label}`
                            : isOpponentCell
                              ? "Opponent KFS — assemble a weapon to poke"
                              : undefined
                        }
                        style={cellStyle}
                        className={`relative h-full min-h-0 w-full rounded-md border flex flex-col items-center justify-center transition-all type-caption font-bold shadow-xs ${cellBg} ${cellBorder} ${cellText} ${
                          canClickCell ? "active:scale-95 cursor-pointer" : "cursor-not-allowed opacity-90"
                        }`}
                      >
                        <span>{cell.label}</span>
                        <span className={`type-mono-micro font-medium leading-none ${occupant ? "text-white/70" : "text-primary/60"}`}>
                          +{cell.points}p
                        </span>
                        {isOwnCell && (
                          <span className="absolute top-0.5 right-1 type-micro text-white/90">✓</span>
                        )}
                        {isOpponentCell && canOpponentPoke && (
                          <span className="absolute top-0.5 right-1 type-micro text-white/80">⚔</span>
                        )}
                      </button>
                    );
                })}
              </div>

              <div className="w-3.5 sm:w-4 shrink-0 flex items-center justify-center select-none">
                <span className={verticalSideLabelClass}>{arenaSideLabels.right}</span>
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="app-frame-col">
          <NotesPanel
            title={UI.notesTitle}
            value={noteInput}
            onChange={setNoteInput}
            placeholder={UI.notesPlaceholder}
          />

          <EventLogPanel
            events={controlledSession?.events ?? activeSession.events}
            panelClassName="app-frame-fill min-h-48"
            emptyMessage={UI.noEvents}
          />

          <button
            type="button"
            className="w-full type-mono-caption text-muted-foreground border border-border/70 rounded-lg py-2 uppercase hover:text-foreground hover:bg-muted/30 transition-colors shrink-0"
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            {historyOpen ? UI.hideHistory : UI.sessionHistory} ({historySessions.length})
          </button>

          {historyOpen && (
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2">
              <p className="type-caption text-muted-foreground uppercase font-semibold mb-1.5 px-0.5">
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
                      className={`w-[200px] p-2 rounded-lg border border-border/70 text-left type-caption transition-colors shrink-0 ${
                        activeSession.id === session.id
                          ? "border-primary bg-primary/5"
                          : "bg-card hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="type-mono-caption font-semibold text-primary truncate">
                          {session.matchId}
                        </span>
                        <span
                          className={`type-micro font-bold uppercase shrink-0 ${
                            session.court === "red" ? "text-red-500" : "text-blue-500"
                          }`}
                        >
                          {session.court}
                        </span>
                      </div>
                      <div className="flex gap-1 mt-1">
                        <span
                          className={`type-micro font-bold px-1 py-px rounded border ${
                            courts?.red && sessionHasTeam(courts.red)
                              ? "bg-red-500/10 text-red-600 border-red-500/25"
                              : "border-dashed border-red-500/30 text-red-500/70"
                          }`}
                        >
                          R{" "}
                          {courts?.red && sessionHasTeam(courts.red)
                            ? courts.red.totalPoints
                            : "OPEN"}
                        </span>
                        <span
                          className={`type-micro font-bold px-1 py-px rounded border ${
                            courts?.blue && sessionHasTeam(courts.blue)
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/25"
                              : "border-dashed border-blue-500/30 text-blue-500/70"
                          }`}
                        >
                          B{" "}
                          {courts?.blue && sessionHasTeam(courts.blue)
                            ? courts.blue.totalPoints
                            : "OPEN"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5 text-muted-foreground">
                        <span className="truncate">{formatRecorderDisplay(session)}</span>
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