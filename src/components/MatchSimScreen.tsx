import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  FastForward,
  Flame,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { pickRandomRoastQuote } from '../engine/roastQuotes';
import {
  applyInteractiveBattingImpactSub,
  applyInteractiveBowlingImpactSub,
  computeMatchManOfTheMatch,
  computeMatchResult,
  computeTestMatchLiveStatus,
  computeTestMatchResult,
  createInitialInnings,
  formatOvers,
  getBowlerEligibility,
  isInningsComplete,
  isTestInnings3EndsMatch,
  pickAutoEligibleBowlerIndex,
  selectNextBowler,
  simulateFullInnings,
  simulateNextBall,
  syncLineupAfterImpactSub,
  validateImpactSubSwap,
} from '../engine/matchSimulator';
import {
  Franchise,
  GameModeSpec,
  InningsState,
  ManOfTheMatchAward,
  MatchFixture,
  MatchLineup,
  Player,
} from '../engine/types';
import { soundFx } from '../utils/soundFx';

interface MatchSimScreenProps {
  mode: GameModeSpec;
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  userFranchiseId: string;
  muted: boolean;
  onToggleMute: () => void;
  onMatchComplete: (completedFixture: MatchFixture) => void;
}

type SimSpeed = '1X' | '5X' | 'PAUSED';

function ballBadgeStyle(symbol: string): string {
  if (symbol === 'W') {
    return 'border-rose-500 bg-rose-600/25 text-rose-300';
  }
  if (symbol === '6') {
    return 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]';
  }
  if (symbol === '4') {
    return 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]';
  }
  if (symbol === 'WD') {
    return 'border-amber-500/60 bg-amber-500/20 text-amber-300';
  }
  if (symbol === '0') {
    return 'border-white/15 bg-[#0B1021] text-slate-400';
  }
  return 'border-white/25 bg-[#16203D] text-white';
}

export const MatchSimScreen: React.FC<MatchSimScreenProps> = ({
  mode,
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  userFranchiseId,
  muted,
  onToggleMute,
  onMatchComplete,
}) => {
  const firstBattingTeam =
    fixture.firstInningsTeamId === awayFranchise.id
      ? awayFranchise
      : homeFranchise;
  const secondBattingTeam =
    firstBattingTeam.id === homeFranchise.id ? awayFranchise : homeFranchise;

  const [lineupMap, setLineupMap] = useState<Record<string, MatchLineup>>(() => ({
    [homeFranchise.id]: homeLineup,
    [awayFranchise.id]: awayLineup,
  }));

  const firstBattingLineup = lineupMap[firstBattingTeam.id] ?? homeLineup;
  const secondBattingLineup = lineupMap[secondBattingTeam.id] ?? awayLineup;

  const isTestMatch = Boolean(mode.isTestFormat || fixture.isTestMatch);
  const [inningsNum, setInningsNum] = useState<1 | 2 | 3 | 4>(1);
  const [scorecardTab, setScorecardTab] = useState<1 | 2 | 3 | 4>(1);
  const [innings1, setInnings1] = useState<InningsState>(() =>
    createInitialInnings(
      firstBattingTeam,
      secondBattingTeam,
      firstBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup,
      secondBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup,
      mode,
    ),
  );
  const [innings2, setInnings2] = useState<InningsState | null>(null);
  const [innings3, setInnings3] = useState<InningsState | null>(null);
  const [innings4, setInnings4] = useState<InningsState | null>(null);
  const [speed, setSpeed] = useState<SimSpeed>('1X');
  const [pickedOverKey, setPickedOverKey] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<{
    winnerId: string | null;
    isDraw?: boolean;
    resultSummary: string;
    manOfTheMatch: ManOfTheMatchAward | null;
  } | null>(null);
  const [roastBanner, setRoastBanner] = useState<{
    outcome: 'WIN' | 'LOSS';
    quote: string;
    dismissed: boolean;
  } | null>(null);

  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [subInId, setSubInId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subError, setSubError] = useState<string | null>(null);

  const impactUsedFranchiseIds = useMemo(() => {
    const used = new Set<string>();
    for (const inn of [innings1, innings2, innings3, innings4]) {
      if (!inn) continue;
      if (inn.impactSubUsed) used.add(inn.battingFranchiseId);
      if (inn.bowlingImpactSubUsed) used.add(inn.bowlingFranchiseId);
    }
    return Array.from(used);
  }, [innings1, innings2, innings3, innings4]);

  const triggerMatchResult = (
    res: {
      winnerId: string | null;
      isDraw?: boolean;
      resultSummary: string;
    },
    finalInn1: InningsState,
    finalInn2: InningsState,
    finalInn3: InningsState | null = null,
    finalInn4: InningsState | null = null,
  ) => {
    const manOfTheMatch = computeMatchManOfTheMatch(
      firstBattingTeam,
      secondBattingTeam,
      finalInn1,
      finalInn2,
      res.winnerId,
      finalInn3,
      finalInn4,
    );
    setMatchResult({
      ...res,
      manOfTheMatch,
    });
    const outcome: 'WIN' | 'LOSS' =
      res.winnerId === userFranchiseId || res.isDraw ? 'WIN' : 'LOSS';
    setRoastBanner({
      outcome,
      quote: res.isDraw
        ? 'Honours even in a classic red-ball grind — 1 point apiece on the table.'
        : pickRandomRoastQuote(outcome),
      dismissed: false,
    });
    setSpeed('PAUSED');
    soundFx.playChampionFanfare();
  };

  const activeInnings =
    inningsNum === 1
      ? innings1
      : inningsNum === 2
        ? innings2!
        : inningsNum === 3
          ? innings3!
          : innings4!;
  const isFirstTeamBatting = inningsNum === 1 || inningsNum === 3;
  const battingTeam = isFirstTeamBatting ? firstBattingTeam : secondBattingTeam;
  const bowlingTeam = isFirstTeamBatting ? secondBattingTeam : firstBattingTeam;
  const battingLineup = isFirstTeamBatting
    ? firstBattingLineup
    : secondBattingLineup;
  const bowlingLineup = isFirstTeamBatting
    ? secondBattingLineup
    : firstBattingLineup;
  const target = isTestMatch
    ? inningsNum === 4 && innings2 && innings3
      ? innings1.runs + innings3.runs - innings2.runs + 1
      : null
    : inningsNum === 2
      ? innings1.runs + 1
      : null;

  const userSide: 'BATTING' | 'BOWLING' | null =
    battingTeam.id === userFranchiseId
      ? 'BATTING'
      : bowlingTeam.id === userFranchiseId
        ? 'BOWLING'
        : null;

  const userTeam = userSide === 'BATTING' ? battingTeam : bowlingTeam;
  const userLineup = userSide === 'BATTING' ? battingLineup : bowlingLineup;
  const userSubs: Player[] = userLineup.namedSubIds
    .map((id) => userTeam.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  const isBreakAfter1 =
    !matchResult &&
    inningsNum === 1 &&
    isInningsComplete(innings1, null) &&
    !innings2;
  const isBreakAfter2 =
    !matchResult &&
    isTestMatch &&
    inningsNum === 2 &&
    Boolean(innings2) &&
    isInningsComplete(innings2!, null) &&
    !innings3;
  const isBreakAfter3 =
    !matchResult &&
    isTestMatch &&
    inningsNum === 3 &&
    Boolean(innings2) &&
    Boolean(innings3) &&
    isInningsComplete(innings3!, null) &&
    !isTestInnings3EndsMatch(innings1, innings2!, innings3!) &&
    !innings4;
  const isInningsBreak = isBreakAfter1 || isBreakAfter2 || isBreakAfter3;

  const currentOverKey = `${inningsNum}_${Math.floor(activeInnings.ballsBowled / 6)}`;
  const awaitingBowlerPick =
    !matchResult &&
    !showSubModal &&
    !isInningsBreak &&
    userSide === 'BOWLING' &&
    activeInnings.ballsBowled % 6 === 0 &&
    !isInningsComplete(activeInnings, target) &&
    pickedOverKey !== currentOverKey;

  const startNextInnings = (pauseForSub = false) => {
    const prevInn = activeInnings;
    const syncedSecond = syncLineupAfterImpactSub(
      secondBattingLineup,
      prevInn,
      secondBattingTeam,
    );
    const syncedFirst = syncLineupAfterImpactSub(
      firstBattingLineup,
      prevInn,
      firstBattingTeam,
    );
    setLineupMap((prev) => ({
      ...prev,
      [secondBattingTeam.id]: syncedSecond,
      [firstBattingTeam.id]: syncedFirst,
    }));

    const nextNum: 2 | 3 | 4 = isBreakAfter1 ? 2 : isBreakAfter2 ? 3 : 4;
    const nextBatFirst = nextNum === 3;
    const nextBatTeam = nextBatFirst ? firstBattingTeam : secondBattingTeam;
    const nextBowlTeam = nextBatFirst ? secondBattingTeam : firstBattingTeam;
    const nextBatLineup = nextBatFirst ? syncedFirst : syncedSecond;
    const nextBowlLineup = nextBatFirst ? syncedSecond : syncedFirst;

    const nextInn = createInitialInnings(
      nextBatTeam,
      nextBowlTeam,
      nextBatLineup,
      nextBowlLineup,
      mode,
    );

    if (nextNum === 2) setInnings2(nextInn);
    else if (nextNum === 3) setInnings3(nextInn);
    else setInnings4(nextInn);

    setInningsNum(nextNum);
    setScorecardTab(nextNum);
    setPickedOverKey(null);

    if (pauseForSub && !impactUsedFranchiseIds.includes(userFranchiseId)) {
      setSpeed('PAUSED');
      const nextSide: 'BATTING' | 'BOWLING' | null =
        nextBatTeam.id === userFranchiseId
          ? 'BATTING'
          : nextBowlTeam.id === userFranchiseId
            ? 'BOWLING'
            : null;
      if (nextSide) {
        const nextTeam = nextSide === 'BATTING' ? nextBatTeam : nextBowlTeam;
        const nextTeamLineup = nextSide === 'BATTING' ? nextBatLineup : nextBowlLineup;
        const nextSubs = nextTeamLineup.namedSubIds
          .map((id) => nextTeam.squad.find((s) => s.player.id === id)?.player)
          .filter((p): p is Player => Boolean(p));
        const defaultIn = nextTeamLineup.primaryImpactId ?? nextSubs[0]?.id ?? '';
        const defaultSubObj = nextSubs.find((p) => p.id === defaultIn);
        setSubInId(defaultIn);
        setSubError(null);
        if (nextSide === 'BATTING') {
          const candidateOut = nextInn.battingCard.find(
            (b, idx) =>
              idx !== nextInn.strikerIndex &&
              idx !== nextInn.nonStrikerIndex &&
              !b.subbedOut &&
              b.playerId !== nextTeam.captainId &&
              (b.playerId !== nextTeamLineup.designatedWkId ||
                defaultSubObj?.role === 'WK'),
          );
          setSubOutId(candidateOut?.playerId ?? '');
        } else {
          const candidateOut = nextInn.bowlingCard.find(
            (b) =>
              !b.subbedOut &&
              b.playerId !== nextTeam.captainId &&
              (!(b.isDesignatedWk || b.playerId === nextInn.designatedWkId) ||
                defaultSubObj?.role === 'WK'),
          );
          setSubOutId(candidateOut?.playerId ?? '');
        }
        setShowSubModal(true);
      }
    } else {
      setSpeed('1X');
    }
  };

  const setActiveInningsState = (updated: InningsState) => {
    if (inningsNum === 1) setInnings1(updated);
    else if (inningsNum === 2) setInnings2(updated);
    else if (inningsNum === 3) setInnings3(updated);
    else setInnings4(updated);
  };

  const handleSelectBowler = (bowlerId: string) => {
    const updated = selectNextBowler(activeInnings, bowlerId);
    setActiveInningsState(updated);
    setPickedOverKey(currentOverKey);
    soundFx.playBid();
  };

  const handleAutoSelectBowler = () => {
    const idx = pickAutoEligibleBowlerIndex(activeInnings);
    const chosen = activeInnings.bowlingCard[idx];
    if (chosen) {
      handleSelectBowler(chosen.playerId);
    } else {
      setPickedOverKey(currentOverKey);
    }
  };

  const openTacticalSubModal = () => {
    if (isInningsBreak) {
      startNextInnings(true);
      return;
    }
    setSpeed('PAUSED');
    setSubError(null);
    const defaultIn = userLineup.primaryImpactId ?? userSubs[0]?.id ?? '';
    const defaultSubObj = userSubs.find((p) => p.id === defaultIn);
    setSubInId(defaultIn);

    const effectiveWkId =
      (userSide === 'BOWLING' ? activeInnings.designatedWkId : null) ??
      userLineup.designatedWkId;

    if (userSide === 'BATTING') {
      const candidateOut = activeInnings.battingCard.find(
        (b, idx) =>
          !b.subbedOut &&
          !(
            !b.out &&
            (idx === activeInnings.strikerIndex ||
              idx === activeInnings.nonStrikerIndex)
          ) &&
          b.playerId !== userTeam.captainId &&
          (b.playerId !== effectiveWkId || defaultSubObj?.role === 'WK'),
      );
      setSubOutId(candidateOut?.playerId ?? '');
    } else {
      const candidateOut = activeInnings.bowlingCard.find(
        (b) =>
          !b.subbedOut &&
          b.playerId !== userTeam.captainId &&
          (!(b.isDesignatedWk || b.playerId === effectiveWkId) ||
            defaultSubObj?.role === 'WK'),
      );
      setSubOutId(candidateOut?.playerId ?? '');
    }
    setShowSubModal(true);
  };

  const handleConfirmSubSwap = () => {
    if (!userSide) return;
    const incoming = userSubs.find((p) => p.id === subInId);
    if (!incoming || !subOutId) {
      setSubError('Choose both an incoming substitute and an outgoing player.');
      return;
    }

    const validation = validateImpactSubSwap(
      activeInnings,
      userSide,
      incoming,
      subOutId,
      userLineup,
      userTeam,
      mode,
      impactUsedFranchiseIds,
    );
    if (!validation.allowed) {
      setSubError(validation.reason ?? 'Invalid substitution.');
      return;
    }

    const updatedInnings =
      userSide === 'BATTING'
        ? applyInteractiveBattingImpactSub(activeInnings, incoming, subOutId)
        : applyInteractiveBowlingImpactSub(activeInnings, incoming, subOutId);

    setActiveInningsState(updatedInnings);

    setLineupMap((prev) => {
      const curr = prev[userTeam.id] ?? userLineup;
      return {
        ...prev,
        [userTeam.id]: {
          ...curr,
          playingIds: curr.playingIds.some((id) => id === subOutId)
            ? curr.playingIds.map((id) => (id === subOutId ? incoming.id : id))
            : [...curr.playingIds, incoming.id],
          designatedWkId:
            curr.designatedWkId === subOutId && incoming.role === 'WK'
              ? incoming.id
              : curr.designatedWkId,
          namedSubIds: curr.namedSubIds.filter((id) => id !== incoming.id),
        },
      };
    });

    soundFx.playBid();
    setShowSubModal(false);
    setSpeed('1X');
  };

  const playBallSfx = (next: InningsState) => {
    const latest = next.events[0];
    if (latest?.isWicket) soundFx.playWicket();
    else if (latest?.isBoundarySix) soundFx.playBoundary(true);
    else if (latest?.isBoundaryFour) soundFx.playBoundary(false);
  };

  const advanceOneBall = () => {
    if (matchResult || showSubModal || awaitingBowlerPick) return;
    if (inningsNum === 1) {
      if (isInningsComplete(innings1, null)) {
        setSpeed('PAUSED');
        return;
      }
      const next = simulateNextBall(
        innings1,
        1,
        firstBattingTeam,
        secondBattingTeam,
        firstBattingLineup,
        null,
        Math.random,
        true,
      );
      playBallSfx(next);
      setInnings1(next);
      if (isInningsComplete(next, null)) {
        setSpeed('PAUSED');
      }
    } else if (inningsNum === 2 && innings2) {
      if (isInningsComplete(innings2, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
        } else {
          const res = computeMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
          );
          triggerMatchResult(res, innings1, innings2);
        }
        return;
      }
      const next = simulateNextBall(
        innings2,
        2,
        secondBattingTeam,
        firstBattingTeam,
        secondBattingLineup,
        target,
        Math.random,
        true,
      );
      playBallSfx(next);
      setInnings2(next);
      if (isInningsComplete(next, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
        } else {
          const res = computeMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            next,
          );
          triggerMatchResult(res, innings1, next);
        }
      }
    } else if (inningsNum === 3 && innings2 && innings3) {
      if (isInningsComplete(innings3, null)) {
        if (isTestInnings3EndsMatch(innings1, innings2, innings3)) {
          const res = computeTestMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
            innings3,
            null,
            fixture.stage !== 'LEAGUE',
          );
          triggerMatchResult(res, innings1, innings2, innings3, null);
        } else {
          setSpeed('PAUSED');
        }
        return;
      }
      const next = simulateNextBall(
        innings3,
        3,
        firstBattingTeam,
        secondBattingTeam,
        firstBattingLineup,
        null,
        Math.random,
        true,
      );
      playBallSfx(next);
      setInnings3(next);
      if (isInningsComplete(next, null)) {
        if (isTestInnings3EndsMatch(innings1, innings2, next)) {
          const res = computeTestMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
            next,
            null,
            fixture.stage !== 'LEAGUE',
          );
          triggerMatchResult(res, innings1, innings2, next, null);
        } else {
          setSpeed('PAUSED');
        }
      }
    } else if (inningsNum === 4 && innings2 && innings3 && innings4) {
      if (isInningsComplete(innings4, target)) {
        const res = computeTestMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          innings2,
          innings3,
          innings4,
          fixture.stage !== 'LEAGUE',
        );
        triggerMatchResult(res, innings1, innings2, innings3, innings4);
        return;
      }
      const next = simulateNextBall(
        innings4,
        4,
        secondBattingTeam,
        firstBattingTeam,
        secondBattingLineup,
        target,
        Math.random,
        true,
      );
      playBallSfx(next);
      setInnings4(next);
      if (isInningsComplete(next, target)) {
        const res = computeTestMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          innings2,
          innings3,
          next,
          fixture.stage !== 'LEAGUE',
        );
        triggerMatchResult(res, innings1, innings2, innings3, next);
      }
    }
  };

  const handleInstantResult = () => {
    const finalInn1 = isInningsComplete(innings1, null)
      ? innings1
      : simulateFullInnings(
          innings1,
          1,
          firstBattingTeam,
          secondBattingTeam,
          firstBattingLineup,
          null,
        );
    const syncedSecond = syncLineupAfterImpactSub(
      secondBattingLineup,
      finalInn1,
      secondBattingTeam,
    );
    const syncedFirst = syncLineupAfterImpactSub(
      firstBattingLineup,
      finalInn1,
      firstBattingTeam,
    );
    const startInn2 =
      innings2 ??
      createInitialInnings(
        secondBattingTeam,
        firstBattingTeam,
        syncedSecond,
        syncedFirst,
        mode,
      );
    const inn2Target = isTestMatch ? null : finalInn1.runs + 1;
    const finalInn2 = isInningsComplete(startInn2, inn2Target)
      ? startInn2
      : simulateFullInnings(
          startInn2,
          2,
          secondBattingTeam,
          firstBattingTeam,
          syncedSecond,
          inn2Target,
        );

    if (isTestMatch) {
      const startInn3 =
        innings3 ??
        createInitialInnings(
          firstBattingTeam,
          secondBattingTeam,
          syncedFirst,
          syncedSecond,
          mode,
        );
      const finalInn3 = isInningsComplete(startInn3, null)
        ? startInn3
        : simulateFullInnings(
            startInn3,
            3,
            firstBattingTeam,
            secondBattingTeam,
            syncedFirst,
            null,
          );

      let finalInn4: InningsState | null = null;
      if (!isTestInnings3EndsMatch(finalInn1, finalInn2, finalInn3)) {
        const target4 = finalInn1.runs + finalInn3.runs - finalInn2.runs + 1;
        const startInn4 =
          innings4 ??
          createInitialInnings(
            secondBattingTeam,
            firstBattingTeam,
            syncedSecond,
            syncedFirst,
            mode,
          );
        finalInn4 = isInningsComplete(startInn4, target4)
          ? startInn4
          : simulateFullInnings(
              startInn4,
              4,
              secondBattingTeam,
              firstBattingTeam,
              syncedSecond,
              target4,
            );
      }

      setInnings1(finalInn1);
      setInnings2(finalInn2);
      setInnings3(finalInn3);
      setInnings4(finalInn4);
      const finalTab: 3 | 4 = finalInn4 ? 4 : 3;
      setInningsNum(finalTab);
      setScorecardTab(finalTab);

      const res = computeTestMatchResult(
        firstBattingTeam,
        secondBattingTeam,
        finalInn1,
        finalInn2,
        finalInn3,
        finalInn4,
        fixture.stage !== 'LEAGUE',
      );
      triggerMatchResult(res, finalInn1, finalInn2, finalInn3, finalInn4);
      return;
    }

    setInnings1(finalInn1);
    setInnings2(finalInn2);
    setInningsNum(2);
    setScorecardTab(2);
    const res = computeMatchResult(
      firstBattingTeam,
      secondBattingTeam,
      finalInn1,
      finalInn2,
    );
    triggerMatchResult(res, finalInn1, finalInn2);
  };

  useEffect(() => {
    if (
      speed === 'PAUSED' ||
      matchResult ||
      showSubModal ||
      awaitingBowlerPick ||
      isInningsBreak
    ) {
      return;
    }
    const intervalMs = speed === '5X' ? 140 : 750;
    const id = window.setInterval(advanceOneBall, intervalMs);
    return () => window.clearInterval(id);
  });

  const striker = activeInnings.battingCard[activeInnings.strikerIndex];
  const nonStriker = activeInnings.battingCard[activeInnings.nonStrikerIndex];
  const currentBowler =
    activeInnings.bowlingCard[activeInnings.currentBowlerIndex];
  const crr =
    activeInnings.ballsBowled > 0
      ? ((activeInnings.runs / activeInnings.ballsBowled) * 6).toFixed(2)
      : '0.00';

  const runsNeeded =
    target !== null ? Math.max(0, target - activeInnings.runs) : 0;
  const ballsLeft = Math.max(
    0,
    activeInnings.maxOvers * 6 - activeInnings.ballsBowled,
  );
  const rrr =
    target !== null && ballsLeft > 0
      ? ((runsNeeded / ballsLeft) * 6).toFixed(2)
      : '0.00';

  const testStatus = isTestMatch
    ? computeTestMatchLiveStatus(
        firstBattingTeam,
        secondBattingTeam,
        innings1,
        innings2,
        innings3,
        innings4,
      )
    : null;

  const equationBannerText = matchResult
    ? matchResult.resultSummary.toUpperCase()
    : isTestMatch && testStatus
      ? inningsNum === 4 && target !== null
        ? `4TH INNINGS CHASE · TARGET: ${target} • ${secondBattingTeam.shortCode} NEED ${runsNeeded} RUNS (${ballsLeft} BALLS LEFT)`
        : `TEST FORMAT (${inningsNum}/4) · ${testStatus.statusText.toUpperCase()} · ${firstBattingTeam.shortCode} ${testStatus.firstTeamRuns} vs ${secondBattingTeam.shortCode} ${testStatus.secondTeamRuns}`
      : inningsNum === 2 && target !== null
        ? `TARGET: ${target} • NEED ${runsNeeded} RUNS IN ${ballsLeft} BALLS (RRR: ${rrr})`
        : `1ST INNINGS • ${activeInnings.runs}/${activeInnings.wickets} (${formatOvers(activeInnings.ballsBowled)} OV) • CRR: ${crr}`;

  // Current Over Strip: show balls of the active over (or final completed over if match ended on exact .0)
  const endedOnExactOverBoundary =
    Boolean(matchResult) &&
    activeInnings.currentOverBalls.length === 0 &&
    activeInnings.overSummaries.length > 0;
  const activeOverBalls = endedOnExactOverBoundary
    ? activeInnings.overSummaries[0].balls
    : activeInnings.currentOverBalls;
  const stripBowler = endedOnExactOverBoundary
    ? activeInnings.bowlingCard.find(
        (bw) => bw.playerId === activeInnings.overSummaries[0].bowlerId,
      ) ?? currentBowler
    : currentBowler;
  const stripOverRuns = endedOnExactOverBoundary
    ? activeInnings.overSummaries[0].runs
    : activeInnings.currentOverRuns;
  const legalCountInCurrentOver = activeOverBalls.filter((b) => b !== 'WD').length;
  const remainingDots = Math.max(0, 6 - legalCountInCurrentOver);
  const displayStripSlots: Array<{ label: string; filled: boolean }> = [
    ...activeOverBalls.map((b) => ({ label: b, filled: true })),
    ...Array.from({ length: remainingDots }, () => ({ label: '', filled: false })),
  ];

  // Notable Over Highlights: 15+ runs or 2+ wickets in an over (fallback to latest over)
  const notableOvers = activeInnings.overSummaries.filter(
    (o) => o.runs >= 15 || o.wickets >= 2,
  );
  const highlightOvers =
    notableOvers.length > 0
      ? notableOvers.slice(0, 3)
      : activeInnings.overSummaries.slice(0, 1);

  const finalizeAndExit = () => {
    if (!matchResult || !innings2) return;
    onMatchComplete({
      ...fixture,
      isTestMatch,
      completed: true,
      isDraw: Boolean(matchResult.isDraw),
      winnerId: matchResult.winnerId,
      resultSummary: matchResult.resultSummary,
      manOfTheMatch: matchResult.manOfTheMatch,
      innings1,
      innings2,
      innings3,
      innings4,
    });
  };

  const userTeamUsedImpact = impactUsedFranchiseIds.includes(userFranchiseId);
  const canTriggerUserSub =
    !matchResult &&
    userSide !== null &&
    userSubs.length > 0 &&
    !userTeamUsedImpact;

  const displayInnings =
    scorecardTab === 4 && innings4
      ? innings4
      : scorecardTab === 3 && innings3
        ? innings3
        : scorecardTab === 2 && innings2
          ? innings2
          : innings1;
  const displayFirstBatting = scorecardTab === 1 || scorecardTab === 3;
  const displayBattingTeam = displayFirstBatting
    ? firstBattingTeam
    : secondBattingTeam;
  const displayBowlingTeam = displayFirstBatting
    ? secondBattingTeam
    : firstBattingTeam;

  const activeAndDismissedBatters = displayInnings.battingCard.filter(
    (b, idx) =>
      b.balls > 0 ||
      b.out ||
      b.isImpactSubIn ||
      (scorecardTab === inningsNum &&
        !b.subbedOut &&
        (idx === displayInnings.strikerIndex ||
          idx === displayInnings.nonStrikerIndex)),
  );
  const yetToBat = displayInnings.battingCard.filter(
    (b) =>
      !b.subbedOut &&
      !activeAndDismissedBatters.some((shown) => shown.playerId === b.playerId),
  );
  const bowlersUsed = displayInnings.bowlingCard.filter(
    (bw, idx) =>
      bw.oversBalls > 0 ||
      (scorecardTab === inningsNum &&
        idx === displayInnings.currentBowlerIndex &&
        !bw.isDesignatedWk),
  );

  const bowlerEligibility = getBowlerEligibility(activeInnings);
  const tossWinnerTeam =
    fixture.tossWinnerId === homeFranchise.id
      ? homeFranchise
      : fixture.tossWinnerId === awayFranchise.id
        ? awayFranchise
        : null;

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-[1160px] space-y-5">
        {/* Broadcast Scoreboard Header */}
        <header className="rounded-xl border border-white/10 bg-[#111830] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
              {fixture.label} · {isTestMatch ? 'Test Format · ' : ''}Innings {inningsNum} of {isTestMatch ? 4 : 2} ·{' '}
              {firstBattingTeam.shortCode} vs {secondBattingTeam.shortCode} ({mode.oversPerInnings} Ov · Max {mode.maxOversPerBowler} Ov/Bowler)
              {tossWinnerTeam && fixture.tossDecision
                ? ` · Toss: ${tossWinnerTeam.shortCode} elected ${fixture.tossDecision}`
                : ''}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canTriggerUserSub && (
                <button
                  type="button"
                  onClick={openTacticalSubModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#16203D] px-3.5 py-2 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B1021]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Tactical Impact Sub</span>
                </button>
              )}

              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B1021] p-1">
                <button
                  type="button"
                  onClick={() => {
                    if (isInningsBreak) {
                      startNextInnings(false);
                    } else {
                      setSpeed('1X');
                    }
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                    speed === '1X'
                      ? 'bg-[#00E5FF] text-[#0B1021]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  1x Live
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isInningsBreak) {
                      startNextInnings(false);
                    }
                    setSpeed('5X');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                    speed === '5X'
                      ? 'bg-[#D4AF37] text-[#0B1021]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  5x Fast
                </button>
              </div>

              <button
                type="button"
                onClick={handleInstantResult}
                disabled={Boolean(matchResult)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B1021] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#D4AF37] disabled:opacity-40"
              >
                <FastForward className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Instant Result</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onToggleMute();
                  e.currentTarget.blur();
                }}
                tabIndex={-1}
                aria-label={muted ? 'Unmute [M]' : 'Mute [M]'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0B1021] text-slate-200"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#00E5FF]" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">
                {battingTeam.name}
              </h1>
              <div className="flex items-baseline gap-4 mt-1">
                <span className="font-mono-num text-5xl font-bold text-[#D4AF37]">
                  {activeInnings.runs}/{activeInnings.wickets}
                </span>
                <span className="font-mono-num text-xl text-slate-300">
                  ({formatOvers(activeInnings.ballsBowled)} / {activeInnings.maxOvers} ov)
                </span>
              </div>
            </div>

            {(activeInnings.impactSubUsed || activeInnings.bowlingImpactSubUsed) && (
              <div className="text-right">
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37]">
                  <Zap className="h-3.5 w-3.5" />
                  <span>Impact Sub Active</span>
                </div>
                <div className="text-xs text-slate-300">
                  {[
                    activeInnings.impactSubInName
                      ? `${activeInnings.impactSubInName} (Bat)`
                      : null,
                    activeInnings.bowlingImpactSubInName
                      ? `${activeInnings.bowlingImpactSubInName} (Bowl)`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Live Chase / Equation Banner */}
        <section
          aria-label="Live Chase Equation"
          className={`rounded-xl border px-6 py-4 ${
            inningsNum === 2 && !matchResult
              ? 'border-[#D4AF37]/60 bg-[#16203D]'
              : 'border-[#00E5FF]/40 bg-[#111830]'
          }`}
        >
          <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white font-mono-num">
            {equationBannerText}
          </div>
        </section>

        {isInningsBreak && (
          <section
            aria-label="Innings Break"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#00E5FF]/60 bg-[#16203D] px-6 py-4"
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                Innings Break · {isBreakAfter1 ? '1st' : isBreakAfter2 ? '2nd' : '3rd'} Innings Complete
              </div>
              <div className="font-display text-2xl font-bold text-white">
                {isBreakAfter1 && !isTestMatch
                  ? `${secondBattingTeam.name} require ${innings1.runs + 1} runs in ${mode.oversPerInnings} overs`
                  : isBreakAfter1 && isTestMatch
                    ? `${secondBattingTeam.name} 1st Innings up next (${firstBattingTeam.shortCode} ${innings1.runs}/${innings1.wickets})`
                    : isBreakAfter2 && testStatus
                      ? `${firstBattingTeam.name} 2nd Innings · ${testStatus.statusText}`
                      : testStatus && testStatus.fourthInningsTarget !== null
                        ? `${secondBattingTeam.name} require ${testStatus.fourthInningsTarget} runs in 4th Innings`
                        : `${secondBattingTeam.name} 2nd Innings up next`}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {canTriggerUserSub && (
                <button
                  type="button"
                  onClick={() => startNextInnings(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D4AF37] bg-[#0B1021] px-4 py-2 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B1021]"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>Tactical Impact Sub</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startNextInnings(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  Start {isBreakAfter1 ? '2nd' : isBreakAfter2 ? '3rd' : '4th'} Innings
                </span>
              </button>
            </div>
          </section>
        )}

        {matchResult && roastBanner && !roastBanner.dismissed && (
          <section
            role="status"
            aria-label="Post-Match Roast Banner"
            className={`relative rounded-xl border-2 px-5 py-4 shadow-lg ${
              roastBanner.outcome === 'WIN'
                ? 'border-[#D4AF37] bg-gradient-to-r from-[#1E1A0F] via-[#16203D] to-[#111830]'
                : 'border-rose-500/80 bg-gradient-to-r from-[#2A101B] via-[#16203D] to-[#111830]'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Flame
                  className={`h-5 w-5 shrink-0 mt-0.5 ${
                    roastBanner.outcome === 'WIN' ? 'text-[#D4AF37]' : 'text-rose-400'
                  }`}
                />
                <div>
                  <div
                    className={`text-[11px] font-extrabold uppercase tracking-widest mb-1 ${
                      roastBanner.outcome === 'WIN'
                        ? 'text-[#D4AF37]'
                        : 'text-rose-400'
                    }`}
                  >
                    {roastBanner.outcome === 'WIN'
                      ? 'Post-Match Reality Check · Savage Victory Disclaimer'
                      : 'Post-Match Reality Check · Brutal Defeat Verdict'}
                  </div>
                  <p className="text-sm sm:text-base font-semibold text-white leading-snug">
                    &ldquo;{roastBanner.quote}&rdquo;
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setRoastBanner((prev) =>
                    prev ? { ...prev, dismissed: true } : prev,
                  )
                }
                aria-label="Dismiss roast banner"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#0B1021]/80 text-slate-300 hover:border-white/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {matchResult && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D4AF37] bg-[#16203D] p-5">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#D4AF37]">
                Final Result
              </div>
              <div className="font-display text-3xl font-bold text-white">
                {matchResult.resultSummary}
              </div>
            </div>
            <button
              type="button"
              onClick={finalizeAndExit}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Save Result &amp; Return to Hub</span>
            </button>
          </div>
        )}

        {matchResult && matchResult.manOfTheMatch && (
          <section
            aria-label="Man of the Match"
            className="rounded-xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#241D0E] via-[#16203D] to-[#111830] p-5 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#D4AF37]">
                  <Award className="h-4 w-4" />
                  <span>MAN OF THE MATCH</span>
                  <span className="rounded bg-[#D4AF37]/20 px-2 py-0.5 text-[10px] font-bold text-[#D4AF37]">
                    +1 POTM Award
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="inline-flex items-center rounded-md border border-white/15 px-2.5 py-0.5 text-xs font-extrabold text-white"
                    style={{
                      backgroundColor: `${matchResult.manOfTheMatch.franchiseAccentHex}33`,
                      borderColor: matchResult.manOfTheMatch.franchiseAccentHex,
                    }}
                  >
                    {matchResult.manOfTheMatch.franchiseShortCode}
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {matchResult.manOfTheMatch.playerName}
                  </h2>
                </div>
                <p className="font-mono-num text-sm font-semibold text-[#00E5FF]">
                  {matchResult.manOfTheMatch.primaryFigures}
                </p>
              </div>

              <div className="rounded-xl border border-[#D4AF37]/60 bg-[#0B1021]/90 px-5 py-3 text-right">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Match Impact Score
                </div>
                <div className="font-mono-num text-3xl font-extrabold text-[#D4AF37]">
                  {matchResult.manOfTheMatch.impactPoints.toFixed(1)} pts
                </div>
                <div className="text-[11px] text-slate-400">
                  {matchResult.manOfTheMatch.isWinningTeam
                    ? `Includes 1.15x Winning Team Boost (Raw: ${matchResult.manOfTheMatch.rawImpactPoints})`
                    : `Raw Impact: ${matchResult.manOfTheMatch.rawImpactPoints}`}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Current Over Ball-by-Ball Strip & Bowler/Batter Matchup */}
        <section
          aria-label="Current Over Ball-by-Ball Strip"
          className="rounded-xl border border-white/10 bg-[#111830] p-5"
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-center">
            {/* Active Bowler + 6 Ball Badges */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Current Over Bowler
                  </span>
                  <div className="text-base font-bold text-white">
                    {stripBowler?.name ?? 'Bowler'}
                    {stripBowler?.playerId === bowlingTeam.captainId ? ' [C]' : ''}
                    <span className="ml-3 font-mono-num text-sm text-[#00E5FF]">
                      {stripBowler
                        ? `${formatOvers(stripBowler.oversBalls)}-${stripBowler.runsConceded}-${stripBowler.wickets}`
                        : '0.0-0-0'}
                    </span>
                  </div>
                </div>

                <span className="font-mono-num text-xs font-semibold text-slate-400">
                  Over Runs: {stripOverRuns}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {displayStripSlots.map((slot, idx) => (
                  <span
                    key={`${currentOverKey}-${idx}-${slot.filled ? slot.label : 'empty'}`}
                    className={`inline-flex h-10 min-w-[2.5rem] items-center justify-center rounded-lg border px-2 font-mono-num text-sm font-extrabold ${
                      slot.filled
                        ? `animate-ball-pop ${ballBadgeStyle(slot.label)}`
                        : 'border-dashed border-white/15 bg-[#0B1021]/60 text-slate-600'
                    }`}
                  >
                    {slot.filled ? slot.label : '·'}
                  </span>
                ))}
              </div>
            </div>

            {/* Active Batters at the Crease */}
            <div className="lg:col-span-5 grid grid-cols-1 gap-2 sm:grid-cols-2 border-t lg:border-t-0 lg:border-l border-white/10 pt-4 lg:pt-0 lg:pl-5">
              {[striker, nonStriker].map((bat, i) => {
                if (!bat) return null;
                const isOnStrike = i === 0;
                const isCapt = bat.playerId === battingTeam.captainId;
                return (
                  <div
                    key={bat.playerId}
                    className={`rounded-lg border px-3.5 py-2.5 ${
                      isOnStrike
                        ? 'border-[#D4AF37]/60 bg-[#16203D]'
                        : 'border-white/10 bg-[#0B1021]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-white">
                        {bat.name}
                        {isCapt ? ' [C]' : ''}
                        {isOnStrike ? '*' : ''}
                      </span>
                      <span className="text-[10px] uppercase text-[#00E5FF]">
                        {isOnStrike ? 'Striker' : 'Non-Striker'}
                      </span>
                    </div>
                    <div className="mt-1 font-mono-num text-base font-bold text-[#D4AF37]">
                      {bat.runs}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        ({bat.balls})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Notable Over Highlights */}
        <section
          aria-label="Notable Over Highlights"
          className="rounded-xl border border-[#00E5FF]/35 bg-[#111830] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
              {notableOvers.length > 0
                ? 'Notable Over Highlights (15+ Runs or 2+ Wickets)'
                : 'Latest Completed Over Highlight'}
            </h2>
            <span className="text-xs text-slate-400">
              {activeInnings.overSummaries.length} completed over
              {activeInnings.overSummaries.length === 1 ? '' : 's'}
            </span>
          </div>

          {highlightOvers.length === 0 ? (
            <p className="text-sm text-slate-300">
              Over 1 underway — notable overs (15+ runs or 2+ wickets) will highlight here as the innings progresses.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {highlightOvers.map((ov) => (
                <div
                  key={ov.overNumber}
                  className="rounded-lg border border-white/10 bg-[#0B1021] p-3.5"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-white">
                      Over {ov.overNumber} · {ov.bowlerName}
                    </span>
                    <span className="font-mono-num text-xs font-extrabold text-[#D4AF37]">
                      {ov.runs} R · {ov.wickets} W
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ov.balls.map((b, idx) => (
                      <span
                        key={idx}
                        className={`inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded border px-1 font-mono-num text-[11px] font-bold ${ballBadgeStyle(b)}`}
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                  {ov.wicketDescriptions.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-rose-300">
                      Wickets: {ov.wicketDescriptions.join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Full Live Scorecard Directly Beneath */}
        <section aria-label="Live Scorecard" className="space-y-5">
          {innings2 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setScorecardTab(1)}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  scorecardTab === 1
                    ? 'bg-[#00E5FF] text-[#0B1021]'
                    : 'border border-white/10 bg-[#111830] text-slate-300'
                }`}
              >
                1st Inn · {firstBattingTeam.shortCode} ({innings1.runs}/{innings1.wickets})
              </button>
              <button
                type="button"
                onClick={() => setScorecardTab(2)}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  scorecardTab === 2
                    ? 'bg-[#D4AF37] text-[#0B1021]'
                    : 'border border-white/10 bg-[#111830] text-slate-300'
                }`}
              >
                2nd Inn · {secondBattingTeam.shortCode} ({innings2.runs}/{innings2.wickets})
              </button>
              {innings3 && (
                <button
                  type="button"
                  onClick={() => setScorecardTab(3)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold ${
                    scorecardTab === 3
                      ? 'bg-[#00E5FF] text-[#0B1021]'
                      : 'border border-white/10 bg-[#111830] text-slate-300'
                  }`}
                >
                  3rd Inn · {firstBattingTeam.shortCode} ({innings3.runs}/{innings3.wickets})
                </button>
              )}
              {innings4 && (
                <button
                  type="button"
                  onClick={() => setScorecardTab(4)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold ${
                    scorecardTab === 4
                      ? 'bg-[#D4AF37] text-[#0B1021]'
                      : 'border border-white/10 bg-[#111830] text-slate-300'
                  }`}
                >
                  4th Inn · {secondBattingTeam.shortCode} ({innings4.runs}/{innings4.wickets})
                </button>
              )}
            </div>
          )}

          {/* Active & Dismissed Batters */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
            <h2 className="text-sm font-bold text-white mb-3">
              {displayBattingTeam.name} Batting — Active &amp; Dismissed Batters
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2">Batter</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">R</th>
                  <th className="py-2 text-right">B</th>
                  <th className="py-2 text-right">4s</th>
                  <th className="py-2 text-right">6s</th>
                  <th className="py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody>
                {activeAndDismissedBatters.map((b) => {
                  const isStriker =
                    scorecardTab === inningsNum &&
                    displayInnings.battingCard[displayInnings.strikerIndex]
                      ?.playerId === b.playerId &&
                    !b.out;
                  const atCrease =
                    scorecardTab === inningsNum &&
                    !b.out &&
                    (isStriker ||
                      displayInnings.battingCard[displayInnings.nonStrikerIndex]
                        ?.playerId === b.playerId);
                  const isCaptain = b.playerId === displayBattingTeam.captainId;
                  const sr =
                    b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                  return (
                    <tr
                      key={b.playerId}
                      className={`border-b border-white/5 ${
                        atCrease ? 'text-white font-semibold' : 'text-slate-300'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        {b.name}
                        {isCaptain ? ' [C]' : ''}
                        {isStriker ? '*' : ''}
                        {b.isImpactSubIn ? ' (Impact)' : ''}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">
                        {b.dismissalText}
                      </td>
                      <td className="py-2.5 text-right font-mono-num font-bold">
                        {b.runs}
                      </td>
                      <td className="py-2.5 text-right font-mono-num">{b.balls}</td>
                      <td className="py-2.5 text-right font-mono-num">{b.fours}</td>
                      <td className="py-2.5 text-right font-mono-num">{b.sixes}</td>
                      <td className="py-2.5 text-right font-mono-num">{sr}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {yetToBat.length > 0 && (
              <p className="mt-3 text-xs text-slate-400">
                Yet to bat:{' '}
                {yetToBat
                  .map((b) =>
                    b.playerId === displayBattingTeam.captainId
                      ? `${b.name} [C]`
                      : b.name,
                  )
                  .join(', ')}
              </p>
            )}
          </div>

          {/* Bowlers Used */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
            <h2 className="text-sm font-bold text-white mb-3">
              {displayBowlingTeam.name} Bowling — Bowlers Used
            </h2>
            {bowlersUsed.length === 0 ? (
              <p className="text-xs text-slate-400">No overs bowled yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2">Bowler</th>
                    <th className="py-2 text-right">O</th>
                    <th className="py-2 text-right">M</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">ECON</th>
                  </tr>
                </thead>
                <tbody>
                  {bowlersUsed.map((bw) => {
                    const econ =
                      bw.oversBalls > 0
                        ? ((bw.runsConceded / bw.oversBalls) * 6).toFixed(2)
                        : '0.00';
                    const isCurrent =
                      scorecardTab === inningsNum &&
                      bw.playerId === currentBowler?.playerId;
                    const isCaptain = bw.playerId === displayBowlingTeam.captainId;
                    return (
                      <tr
                        key={bw.playerId}
                        className={`border-b border-white/5 ${
                          isCurrent ? 'text-[#00E5FF] font-semibold' : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2.5 pr-3">
                          {bw.name}
                          {isCaptain ? ' [C]' : ''}
                        </td>
                        <td className="py-2.5 text-right font-mono-num">
                          {formatOvers(bw.oversBalls)}
                        </td>
                        <td className="py-2.5 text-right font-mono-num">
                          {bw.maidens}
                        </td>
                        <td className="py-2.5 text-right font-mono-num">
                          {bw.runsConceded}
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-bold">
                          {bw.wickets}
                        </td>
                        <td className="py-2.5 text-right font-mono-num">{econ}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* Interactive Select Next Bowler Sheet */}
      {awaitingBowlerPick && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Next Bowler"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#00E5FF]/50 bg-[#111830] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
                  Over {Math.floor(activeInnings.ballsBowled / 6) + 1} of{' '}
                  {activeInnings.maxOvers} · Max {activeInnings.maxOversPerBowler} Ov/Bowler
                </p>
                <h2 className="font-display text-2xl font-bold text-white">
                  Select Next Bowler
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canTriggerUserSub && (
                  <button
                    type="button"
                    onClick={openTacticalSubModal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0B1021] px-3.5 py-2 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B1021]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Tactical Impact Sub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAutoSelectBowler}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0B1021] hover:bg-[#E5C454]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Auto-Select Bowler</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {bowlerEligibility.map(({ bowler, eligible, lockReason }) => (
                <button
                  key={bowler.playerId}
                  type="button"
                  disabled={!eligible}
                  onClick={() => handleSelectBowler(bowler.playerId)}
                  className={`w-full flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-xs transition-colors ${
                    eligible
                      ? 'border-white/15 bg-[#0B1021] text-white hover:border-[#00E5FF] hover:bg-[#16203D]'
                      : 'border-white/5 bg-[#0B1021]/50 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold">
                      {bowler.name}
                      {bowler.playerId === bowlingTeam.captainId ? ' [C]' : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {bowler.role}
                      {bowler.isOverseas ? ' · Overseas' : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-xs font-semibold text-slate-300">
                      {formatOvers(bowler.oversBalls)} - {bowler.runsConceded} -{' '}
                      {bowler.wickets}
                    </span>
                    {lockReason && (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          lockReason === 'WK - Cannot Bowl'
                            ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                            : lockReason.startsWith('Max ')
                              ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                              : 'border-slate-600 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lockReason}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Tactical Impact Sub Modal */}
      {showSubModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Interactive Impact Substitution"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/50 bg-[#111830] p-6 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Tactical Impact Substitution ({userSide})
              </h2>
              <p className="text-xs text-slate-400">
                1 Impact Sub per team per match. Season Captain [C] is locked; Designated WK requires a WK sub. Used bowlers ({mode.maxOversPerBowler} ov done) &amp; dismissed batters are eligible.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-2">
                  1. Substitute Entering Match
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {userSubs.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setSubInId(sub.id);
                        setSubError(null);
                      }}
                      className={`rounded-lg border px-3.5 py-2.5 text-left text-xs ${
                        subInId === sub.id
                          ? 'border-[#00E5FF] bg-[#16203D] text-white font-bold'
                          : 'border-white/10 bg-[#0B1021] text-slate-300'
                      }`}
                    >
                      {sub.name} · {sub.role} · {sub.nationality}
                      {sub.isOverseas ? ' (Overseas)' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-2">
                  2. Active Player Replaced (Max {mode.maxOverseasPlaying} Overseas)
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto">
                  {(() => {
                    const selectedIncoming = userSubs.find((p) => p.id === subInId);
                    const effectiveWkId =
                      (userSide === 'BOWLING' ? activeInnings.designatedWkId : null) ??
                      userLineup.designatedWkId;

                    const items =
                      userSide === 'BATTING'
                        ? activeInnings.battingCard
                            .filter((b) => !b.subbedOut)
                            .map((b) => {
                              const idx = activeInnings.battingCard.findIndex(
                                (row) => row.playerId === b.playerId && !row.subbedOut,
                              );
                              const isCapt = b.playerId === userTeam.captainId;
                              const isAtCrease =
                                !b.out &&
                                (idx === activeInnings.strikerIndex ||
                                  idx === activeInnings.nonStrikerIndex);
                              const isWkLocked =
                                b.playerId === effectiveWkId &&
                                selectedIncoming?.role !== 'WK';
                              const disabled = isCapt || isAtCrease || isWkLocked;
                              const tag = isCapt
                                ? ' [C - Locked]'
                                : isAtCrease
                                  ? ' [At Crease - Locked]'
                                  : isWkLocked
                                    ? ' [WK - Needs WK Sub]'
                                    : b.playerId === effectiveWkId
                                      ? ' [WK · Eligible]'
                                      : b.out
                                        ? ` [Out (${b.runs} R) · Eligible]`
                                        : ' · Eligible';
                              return {
                                id: b.playerId,
                                disabled,
                                label: `${b.name} (${b.role}${b.isOverseas ? ', OVS' : ''})${tag}`,
                              };
                            })
                        : activeInnings.bowlingCard
                            .filter((bw) => !bw.subbedOut)
                            .map((bw) => {
                              const isCapt = bw.playerId === userTeam.captainId;
                              const isWk =
                                bw.isDesignatedWk || bw.playerId === effectiveWkId;
                              const isWkLocked =
                                isWk && selectedIncoming?.role !== 'WK';
                              const quotaDone =
                                bw.oversBalls >= mode.maxOversPerBowler * 6;
                              const disabled = isCapt || isWkLocked;
                              const tag = isCapt
                                ? ' [C - Locked]'
                                : isWkLocked
                                  ? ' [WK - Needs WK Sub]'
                                  : isWk
                                    ? ' [WK · Eligible]'
                                    : quotaDone
                                      ? ' [Overs Done · Eligible]'
                                      : ' · Eligible';
                              return {
                                id: bw.playerId,
                                disabled,
                                label: `${bw.name} (${bw.isOverseas ? 'OVS, ' : ''}${formatOvers(bw.oversBalls)} ov, ${bw.wickets} wkts)${tag}`,
                              };
                            });

                    return items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          setSubOutId(item.id);
                          setSubError(null);
                        }}
                        className={`rounded-lg border px-3.5 py-2 text-left text-xs ${
                          item.disabled
                            ? 'border-white/5 bg-[#0B1021]/40 text-slate-500 cursor-not-allowed'
                            : subOutId === item.id
                              ? 'border-[#D4AF37] bg-[#16203D] text-white font-bold'
                              : 'border-white/10 bg-[#0B1021] text-slate-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    ));
                  })()}
                </div>
              </div>
            </div>

            {subError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200"
              >
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                <span>{subError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowSubModal(false);
                  if (!awaitingBowlerPick) setSpeed('1X');
                }}
                className="rounded-lg border border-white/15 bg-[#0B1021] px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubSwap}
                className="rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#0B1021]"
              >
                Execute Substitution
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
