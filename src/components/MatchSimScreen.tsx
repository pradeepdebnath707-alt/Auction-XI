import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Award,
  FastForward,
  Flame,
  ListOrdered,
  MapPin,
  Play,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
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
  reorderUnbattedBatter,
  selectNextBowler,
  simulateFullInnings,
  simulateNextBall,
  syncLineupAfterImpactSub,
  validateImpactSubSwap,
} from '../engine/matchSimulator';
import {
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  InningsState,
  ManOfTheMatchAward,
  MatchFixture,
  MatchLineup,
  Player,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { TopHudBar } from './GameHudChrome';

interface MatchSimScreenProps {
  mode: GameModeSpec;
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  userFranchiseId: string;
  difficulty?: DifficultyLevel;
  muted: boolean;
  onToggleMute: () => void;
  onMatchComplete: (completedFixture: MatchFixture) => void;
}

type SimSpeed = '1X' | '5X' | 'PAUSED';

interface BroadcastCallout {
  id: number;
  kind: 'SIX' | 'FOUR' | 'WICKET';
  headline: string;
  subline: string;
}

function ballBadgeStyle(symbol: string): string {
  if (symbol === 'W') {
    return 'border-rose-500 bg-rose-600/30 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.45)]';
  }
  if (symbol === '6') {
    return 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047] shadow-[0_0_14px_rgba(245,184,46,0.45)]';
  }
  if (symbol === '4') {
    return 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.4)]';
  }
  if (symbol === 'WD') {
    return 'border-amber-500/60 bg-amber-500/20 text-amber-300';
  }
  if (symbol === '0') {
    return 'border-white/10 bg-[#090D1A] text-slate-500';
  }
  return 'border-white/20 bg-[#151E37] text-white';
}

export const MatchSimScreen: React.FC<MatchSimScreenProps> = ({
  mode,
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  userFranchiseId,
  difficulty = 'NORMAL',
  onMatchComplete,
}) => {
  const venuePitch = useMemo(
    () => fixture.pitch ?? getPitchById(),
    [fixture.pitch],
  );
  const pitchBadges = useMemo(() => getPitchBadges(venuePitch), [venuePitch]);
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
  const [speed, setSpeed] = useState<SimSpeed>(() =>
    soundEngine.getSettings().simSpeed === 'FAST' ? '5X' : '1X',
  );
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

  const [eventCallout, setEventCallout] = useState<BroadcastCallout | null>(null);
  const [shakeActive, setShakeActive] = useState<boolean>(false);

  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [showOrderModal, setShowOrderModal] = useState<boolean>(false);
  const [subInId, setSubInId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subError, setSubError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventCallout) return;
    const t = window.setTimeout(() => setEventCallout(null), 1300);
    return () => window.clearTimeout(t);
  }, [eventCallout]);

  useEffect(() => {
    if (!shakeActive) return;
    const t = window.setTimeout(() => setShakeActive(false), 300);
    return () => window.clearTimeout(t);
  }, [shakeActive]);

  const triggerShake = () => {
    if (soundEngine.getSettings().screenShakeEnabled) {
      setShakeActive(false);
      window.requestAnimationFrame(() => setShakeActive(true));
    }
  };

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
    soundEngine.playChampionFanfare();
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
    !showOrderModal &&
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
      setSpeed(soundEngine.getSettings().simSpeed === 'FAST' ? '5X' : '1X');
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
    soundEngine.playButtonTouch();
  };

  const handleAutoSelectBowler = () => {
    const idx = pickAutoEligibleBowlerIndex(activeInnings, {
      bowlingFranchise: bowlingTeam,
      difficulty,
      pitch: venuePitch,
    });
    const chosen = activeInnings.bowlingCard[idx];
    if (chosen) {
      handleSelectBowler(chosen.playerId);
    } else {
      setPickedOverKey(currentOverKey);
    }
  };

  const openTacticalSubModal = () => {
    soundEngine.playButtonTouch();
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

    soundEngine.playButtonTouch();
    setShowSubModal(false);
    setSpeed(soundEngine.getSettings().simSpeed === 'FAST' ? '5X' : '1X');
  };

  const playBallSfx = (next: InningsState) => {
    const latest = next.events[0];
    if (!latest) return;
    if (latest.isWicket) {
      soundEngine.playWicket();
      triggerShake();
      setEventCallout({
        id: Date.now(),
        kind: 'WICKET',
        headline: 'WICKET!',
        subline: `${latest.bowlerName} dismisses ${latest.batterName}`,
      });
    } else if (latest.isBoundarySix) {
      soundEngine.playSix();
      triggerShake();
      setEventCallout({
        id: Date.now(),
        kind: 'SIX',
        headline: 'MAXIMUM SIX!',
        subline: `${latest.batterName} launches ${latest.bowlerName} over the ropes`,
      });
    } else if (latest.isBoundaryFour) {
      soundEngine.playFour();
      setEventCallout({
        id: Date.now(),
        kind: 'FOUR',
        headline: 'CRACKING FOUR!',
        subline: `${latest.batterName} finds the boundary`,
      });
    }
  };

  const advanceOneBall = () => {
    if (matchResult || showSubModal || showOrderModal || awaitingBowlerPick) return;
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
        venuePitch,
        difficulty,
        userFranchiseId,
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
        venuePitch,
        difficulty,
        userFranchiseId,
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
        venuePitch,
        difficulty,
        userFranchiseId,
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
        venuePitch,
        difficulty,
        userFranchiseId,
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
    soundEngine.playButtonTouch();
    const finalInn1 = isInningsComplete(innings1, null)
      ? innings1
      : simulateFullInnings(
          innings1,
          1,
          firstBattingTeam,
          secondBattingTeam,
          firstBattingLineup,
          null,
          Math.random,
          venuePitch,
          difficulty,
          userFranchiseId,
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
          Math.random,
          venuePitch,
          difficulty,
          userFranchiseId,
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
            Math.random,
            venuePitch,
            difficulty,
            userFranchiseId,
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
              Math.random,
              venuePitch,
              difficulty,
              userFranchiseId,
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
      showOrderModal ||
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

  // Win momentum estimate (0..100 for batting team momentum)
  const battingMomentumPct = useMemo(() => {
    if (matchResult) {
      if (matchResult.winnerId === battingTeam.id) return 96;
      if (matchResult.winnerId === bowlingTeam.id) return 4;
      return 50;
    }
    if (target !== null && target > 0) {
      const crrNum = Number(crr);
      const rrrNum = Number(rrr);
      const wicketsLeft = Math.max(0, activeInnings.maxWickets - activeInnings.wickets);
      const raw = 50 + (crrNum - rrrNum) * 4 + (wicketsLeft - 5) * 3;
      return Math.max(8, Math.min(92, Math.round(raw)));
    }
    const parRunRate = 8.5;
    const raw =
      50 + (Number(crr) - parRunRate) * 3 - activeInnings.wickets * 3;
    return Math.max(15, Math.min(85, Math.round(raw)));
  }, [matchResult, battingTeam.id, bowlingTeam.id, target, crr, rrr, activeInnings.maxWickets, activeInnings.wickets]);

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

  const notableOvers = activeInnings.overSummaries.filter(
    (o) => o.runs >= 15 || o.wickets >= 2,
  );
  const highlightOvers =
    notableOvers.length > 0
      ? notableOvers.slice(0, 3)
      : activeInnings.overSummaries.slice(0, 1);

  const finalizeAndExit = () => {
    soundEngine.playButtonTouch();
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

  const unbattedEligibleBatters = useMemo(() => {
    if (userSide !== 'BATTING' || matchResult || isInningsBreak) return [];
    return activeInnings.battingCard.filter(
      (b, idx) =>
        idx !== activeInnings.strikerIndex &&
        idx !== activeInnings.nonStrikerIndex &&
        !b.out &&
        !b.subbedOut &&
        b.balls === 0,
    );
  }, [userSide, matchResult, isInningsBreak, activeInnings]);

  const canChangeBattingOrder = unbattedEligibleBatters.length >= 2;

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
    <main
      className={`relative h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100 ${
        shakeActive ? 'animate-stadium-shake' : ''
      }`}
    >
      <TopHudBar
        roomBadge={`${fixture.label} · Inn ${inningsNum}/${isTestMatch ? 4 : 2}`}
        franchiseShortCode={battingTeam.shortCode}
        franchiseAccentHex={battingTeam.accentHex}
        rightActions={
          <div className="flex flex-wrap items-center gap-1.5">
            {canChangeBattingOrder && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setSpeed('PAUSED');
                  setShowOrderModal(true);
                }}
                className="neu-pill neu-press inline-flex items-center gap-1 border-[#00E5FF]/50 px-2.5 py-1 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#090D1A]"
              >
                <ListOrdered className="h-3 w-3" />
                <span>CHANGE BATTING ORDER</span>
              </button>
            )}

            {canTriggerUserSub && (
              <button
                type="button"
                onClick={openTacticalSubModal}
                className="neu-pill neu-press inline-flex items-center gap-1 border-[#F5B82E]/60 px-2.5 py-1 text-[11px] font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
              >
                <ArrowLeftRight className="h-3 w-3" />
                <span>Tactical Impact Sub</span>
              </button>
            )}

            <div className="neu-inset inline-flex items-center gap-0.5 p-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  if (isInningsBreak) {
                    startNextInnings(false);
                  } else {
                    setSpeed('1X');
                  }
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                  speed === '1X'
                    ? 'bg-[#00E5FF] text-[#090D1A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                1x Live
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  if (isInningsBreak) {
                    startNextInnings(false);
                  }
                  setSpeed('5X');
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                  speed === '5X'
                    ? 'bg-[#F5B82E] text-[#090D1A]'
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
              className="neu-pill neu-press inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#F5B82E]/60 disabled:opacity-40"
            >
              <FastForward className="h-3 w-3 text-[#F5B82E]" />
              <span>Instant Result</span>
            </button>
          </div>
        }
      />

      {/* Non-blocking Broadcast Event Callout Banner */}
      {eventCallout && (
        <div
          key={eventCallout.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
        >
          <div
            className={`animate-callout-pop px-6 py-2.5 text-center shadow-2xl ${
              eventCallout.kind === 'SIX'
                ? 'neu-card-gold border-2 border-[#F5B82E]'
                : eventCallout.kind === 'WICKET'
                  ? 'neu-card border-2 border-rose-500 bg-rose-950/90'
                  : 'neu-card-highlight border-2 border-[#00E5FF]'
            }`}
          >
            <div
              className={`font-display text-2xl font-extrabold tracking-widest ${
                eventCallout.kind === 'SIX'
                  ? 'gold-metallic-text'
                  : eventCallout.kind === 'WICKET'
                    ? 'text-rose-400'
                    : 'text-[#00E5FF]'
              }`}
            >
              {eventCallout.headline}
            </div>
            <div className="text-xs font-semibold text-white">
              {eventCallout.subline}
            </div>
          </div>
        </div>
      )}

      {/* Main Scrollable Arena */}
      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-3 py-3 sm:px-6">
        <div className="mx-auto max-w-[1180px] space-y-4">
          {/* Split Team Crest VS Arena Header */}
          <header className="neu-card-highlight p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#00E5FF]">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  {fixture.label} · {isTestMatch ? 'Test Format · ' : ''}
                  {mode.oversPerInnings} Ov · Max {mode.maxOversPerBowler} Ov/Bowler
                  {tossWinnerTeam && fixture.tossDecision
                    ? ` · Toss: ${tossWinnerTeam.shortCode} (${fixture.tossDecision})`
                    : ''}
                </span>
                <span className="neu-inset inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-[#F5B82E] normal-case">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span>
                    {venuePitch.name} ({pitchBadges[0]?.label ?? venuePitch.tagline})
                  </span>
                </span>
              </div>
              {(activeInnings.impactSubUsed || activeInnings.bowlingImpactSubUsed) && (
                <span className="neu-pill inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold text-[#F5B82E]">
                  <Zap className="h-3 w-3" />
                  <span>
                    Impact:{' '}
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
                  </span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 items-center">
              <div className="md:col-span-7 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-extrabold text-white shrink-0 shadow-lg"
                    style={{ backgroundColor: battingTeam.accentHex }}
                  >
                    {battingTeam.shortCode}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Batting Now
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                      {battingTeam.name}
                    </h1>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-num text-4xl sm:text-5xl font-extrabold gold-metallic-text leading-none">
                    {activeInnings.runs}/{activeInnings.wickets}
                  </div>
                  <div className="font-mono-num text-xs sm:text-sm text-slate-300 mt-1">
                    {formatOvers(activeInnings.ballsBowled)} / {activeInnings.maxOvers} ov · CRR {crr}
                  </div>
                </div>
              </div>

              {/* Bowling VS + Momentum Bar */}
              <div className="md:col-span-5 neu-inset p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: battingTeam.accentHex }}
                    >
                      {battingTeam.shortCode}
                    </span>
                    <span className="text-slate-500">VS</span>
                    <span
                      className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: bowlingTeam.accentHex }}
                    >
                      {bowlingTeam.shortCode}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] font-bold text-[#00E5FF]">
                    Momentum {battingMomentumPct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#050811] flex">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${battingMomentumPct}%`,
                      backgroundColor: battingTeam.accentHex,
                    }}
                  />
                  <div
                    className="h-full flex-1 opacity-60"
                    style={{ backgroundColor: bowlingTeam.accentHex }}
                  />
                </div>
              </div>
            </div>

            {/* Live Equation / Target Banner */}
            <div className="neu-inset px-4 py-2.5">
              <div className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-white font-mono-num">
                {equationBannerText}
              </div>
            </div>
          </header>

          {isInningsBreak && (
            <section
              aria-label="Innings Break"
              className="neu-card-highlight border-2 border-[#00E5FF]/60 flex flex-wrap items-center justify-between gap-4 px-5 py-4"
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
                    className="neu-inset neu-press inline-flex min-h-[42px] items-center gap-2 border border-[#F5B82E]/50 px-4 py-2 text-xs font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>Tactical Impact Sub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    startNextInnings(false);
                  }}
                  className="gold-metallic-btn neu-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-extrabold"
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
              className={`rounded-2xl border-2 px-5 py-4 shadow-lg ${
                roastBanner.outcome === 'WIN'
                  ? 'border-[#F5B82E] bg-gradient-to-r from-[#1E1A0F] via-[#151E37] to-[#12192E]'
                  : 'border-rose-500/80 bg-gradient-to-r from-[#2A101B] via-[#151E37] to-[#12192E]'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Flame
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      roastBanner.outcome === 'WIN'
                        ? 'text-[#F5B82E]'
                        : 'text-rose-400'
                    }`}
                  />
                  <div>
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-widest mb-1 ${
                        roastBanner.outcome === 'WIN'
                          ? 'text-[#F5B82E]'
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
                  className="neu-inset neu-press inline-flex h-8 w-8 shrink-0 items-center justify-center text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {matchResult && (
            <div className="neu-card-gold p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#F5B82E]">
                  Final Result
                </div>
                <div className="font-display text-3xl font-extrabold text-white">
                  {matchResult.resultSummary}
                </div>
              </div>
              <button
                type="button"
                onClick={finalizeAndExit}
                className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Save Result &amp; Return to Hub</span>
              </button>
            </div>
          )}

          {matchResult && matchResult.manOfTheMatch && (
            <section
              aria-label="Man of the Match"
              className="neu-card-gold p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F5B82E]">
                  <Award className="h-4 w-4" />
                  <span>MAN OF THE MATCH</span>
                  <span className="neu-pill px-2 py-0.5 text-[10px] font-bold text-[#F5B82E]">
                    +1 POTM Award
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-extrabold text-white"
                    style={{
                      backgroundColor:
                        matchResult.manOfTheMatch.franchiseAccentHex,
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

              <div className="neu-inset px-5 py-3 text-right">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Match Impact Score
                </div>
                <div className="font-mono-num text-3xl font-extrabold gold-metallic-text">
                  {matchResult.manOfTheMatch.impactPoints.toFixed(1)} pts
                </div>
                <div className="text-[11px] text-slate-400">
                  {matchResult.manOfTheMatch.isWinningTeam
                    ? `Includes 1.15x Winning Team Boost (Raw: ${matchResult.manOfTheMatch.rawImpactPoints})`
                    : `Raw Impact: ${matchResult.manOfTheMatch.rawImpactPoints}`}
                </div>
              </div>
            </section>
          )}

          {/* Current Over Ball-by-Ball Strip & Crease Matchup */}
          <section
            aria-label="Current Over Ball-by-Ball Strip"
            className="neu-card p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Current Over Bowler
                    </span>
                    <div className="text-sm sm:text-base font-bold text-white">
                      {stripBowler?.name ?? 'Bowler'}
                      {stripBowler?.playerId === bowlingTeam.captainId ? ' [C]' : ''}
                      <span className="ml-2.5 font-mono-num text-xs sm:text-sm text-[#00E5FF]">
                        {stripBowler
                          ? `${formatOvers(stripBowler.oversBalls)}-${stripBowler.runsConceded}-${stripBowler.wickets}`
                          : '0.0-0-0'}
                      </span>
                    </div>
                  </div>
                  <span className="neu-inset px-2.5 py-1 font-mono-num text-xs font-semibold text-slate-300">
                    Over Runs: {stripOverRuns}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {displayStripSlots.map((slot, idx) => (
                    <span
                      key={`${currentOverKey}-${idx}-${slot.filled ? slot.label : 'empty'}`}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono-num text-sm font-extrabold ${
                        slot.filled
                          ? `animate-ball-pop ${ballBadgeStyle(slot.label)}`
                          : 'border-dashed border-white/15 bg-[#090D1A]/70 text-slate-600'
                      }`}
                    >
                      {slot.filled ? slot.label : '·'}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 gap-2 sm:grid-cols-2 border-t lg:border-t-0 lg:border-l border-white/[0.08] pt-3 lg:pt-0 lg:pl-4">
                {[striker, nonStriker].map((bat, i) => {
                  if (!bat) return null;
                  const isOnStrike = i === 0;
                  const isCapt = bat.playerId === battingTeam.captainId;
                  return (
                    <div
                      key={bat.playerId}
                      className={`px-3.5 py-2.5 ${
                        isOnStrike ? 'neu-card-highlight' : 'neu-inset'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-bold text-white">
                          {bat.name}
                          {isCapt ? ' [C]' : ''}
                          {isOnStrike ? '*' : ''}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-[#00E5FF]">
                          {isOnStrike ? 'Striker' : 'Non-Striker'}
                        </span>
                      </div>
                      <div className="mt-1 font-mono-num text-base font-extrabold text-[#F5B82E]">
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
            className="neu-card p-4 sm:p-5"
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
              <p className="text-xs sm:text-sm text-slate-300">
                Over 1 underway — notable overs (15+ runs or 2+ wickets) will highlight here as the innings progresses.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {highlightOvers.map((ov) => (
                  <div key={ov.overNumber} className="neu-inset p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-white">
                        Over {ov.overNumber} · {ov.bowlerName}
                      </span>
                      <span className="font-mono-num text-xs font-extrabold text-[#F5B82E]">
                        {ov.runs} R · {ov.wickets} W
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ov.balls.map((b, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-mono-num text-[10px] font-bold ${ballBadgeStyle(b)}`}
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

          {/* Full Live Scorecard */}
          <section aria-label="Live Scorecard" className="space-y-4">
            {innings2 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setScorecardTab(1);
                  }}
                  className={`neu-press rounded-xl px-4 py-2 text-xs font-bold ${
                    scorecardTab === 1
                      ? 'bg-[#00E5FF] text-[#090D1A]'
                      : 'neu-card text-slate-300'
                  }`}
                >
                  1st Inn · {firstBattingTeam.shortCode} ({innings1.runs}/{innings1.wickets})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setScorecardTab(2);
                  }}
                  className={`neu-press rounded-xl px-4 py-2 text-xs font-bold ${
                    scorecardTab === 2
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'neu-card text-slate-300'
                  }`}
                >
                  2nd Inn · {secondBattingTeam.shortCode} ({innings2.runs}/{innings2.wickets})
                </button>
                {innings3 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setScorecardTab(3);
                    }}
                    className={`neu-press rounded-xl px-4 py-2 text-xs font-bold ${
                      scorecardTab === 3
                        ? 'bg-[#00E5FF] text-[#090D1A]'
                        : 'neu-card text-slate-300'
                    }`}
                  >
                    3rd Inn · {firstBattingTeam.shortCode} ({innings3.runs}/{innings3.wickets})
                  </button>
                )}
                {innings4 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setScorecardTab(4);
                    }}
                    className={`neu-press rounded-xl px-4 py-2 text-xs font-bold ${
                      scorecardTab === 4
                        ? 'bg-[#F5B82E] text-[#090D1A]'
                        : 'neu-card text-slate-300'
                    }`}
                  >
                    4th Inn · {secondBattingTeam.shortCode} ({innings4.runs}/{innings4.wickets})
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 neu-card p-5 overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold text-white">
                    {displayBattingTeam.name} Batting — Active &amp; Dismissed Batters
                  </h2>
                  {canChangeBattingOrder && scorecardTab === inningsNum && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setSpeed('PAUSED');
                        setShowOrderModal(true);
                      }}
                      className="neu-inset neu-press inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-[#00E5FF] hover:border-[#00E5FF]/50"
                    >
                      <ListOrdered className="h-3 w-3" />
                      <span>CHANGE BATTING ORDER</span>
                    </button>
                  )}
                </div>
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
                          displayInnings.battingCard[
                            displayInnings.nonStrikerIndex
                          ]?.playerId === b.playerId);
                      const isCaptain =
                        b.playerId === displayBattingTeam.captainId;
                      const sr =
                        b.balls > 0
                          ? ((b.runs / b.balls) * 100).toFixed(1)
                          : '0.0';
                      return (
                        <tr
                          key={b.playerId}
                          className={`border-b border-white/5 ${
                            atCrease
                              ? 'text-white font-semibold'
                              : 'text-slate-300'
                          }`}
                        >
                          <td className="py-2 pr-2">
                            {b.name}
                            {isCaptain ? ' [C]' : ''}
                            {isStriker ? '*' : ''}
                            {b.isImpactSubIn ? ' (Impact)' : ''}
                          </td>
                          <td className="py-2 pr-2 text-slate-400">
                            {b.dismissalText}
                          </td>
                          <td className="py-2 text-right font-mono-num font-bold">
                            {b.runs}
                          </td>
                          <td className="py-2 text-right font-mono-num">
                            {b.balls}
                          </td>
                          <td className="py-2 text-right font-mono-num">
                            {b.fours}
                          </td>
                          <td className="py-2 text-right font-mono-num">
                            {b.sixes}
                          </td>
                          <td className="py-2 text-right font-mono-num">
                            {sr}
                          </td>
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

              <div className="lg:col-span-5 neu-card p-5 overflow-x-auto">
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
                        const isCaptain =
                          bw.playerId === displayBowlingTeam.captainId;
                        return (
                          <tr
                            key={bw.playerId}
                            className={`border-b border-white/5 ${
                              isCurrent
                                ? 'text-[#00E5FF] font-semibold'
                                : 'text-slate-300'
                            }`}
                          >
                            <td className="py-2 pr-2">
                              {bw.name}
                              {isCaptain ? ' [C]' : ''}
                            </td>
                            <td className="py-2 text-right font-mono-num">
                              {formatOvers(bw.oversBalls)}
                            </td>
                            <td className="py-2 text-right font-mono-num">
                              {bw.maidens}
                            </td>
                            <td className="py-2 text-right font-mono-num">
                              {bw.runsConceded}
                            </td>
                            <td className="py-2 text-right font-mono-num font-bold">
                              {bw.wickets}
                            </td>
                            <td className="py-2 text-right font-mono-num">
                              {econ}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Interactive Select Next Bowler Sheet */}
      {awaitingBowlerPick && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Next Bowler"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="neu-card-highlight w-full max-w-xl p-6 space-y-4">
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
                    className="neu-inset neu-press inline-flex items-center gap-1.5 border border-[#F5B82E]/50 px-3.5 py-2 text-xs font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Tactical Impact Sub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAutoSelectBowler}
                  className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Auto-Select Bowler</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto neu-scroll pr-1">
              {bowlerEligibility.map(({ bowler, eligible, lockReason }) => (
                <button
                  key={bowler.playerId}
                  type="button"
                  disabled={!eligible}
                  onClick={() => handleSelectBowler(bowler.playerId)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs ${
                    eligible
                      ? 'neu-card neu-press text-white hover:border-[#00E5FF]'
                      : 'neu-inset text-slate-500 opacity-50 cursor-not-allowed'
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="neu-card-gold w-full max-w-lg p-6 space-y-4">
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
                        soundEngine.playButtonTouch();
                        setSubInId(sub.id);
                        setSubError(null);
                      }}
                      className={`px-3.5 py-2.5 text-left text-xs ${
                        subInId === sub.id
                          ? 'neu-card-highlight text-white font-bold'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      {sub.name} · {sub.role} · {sub.nationality}
                      {sub.isOverseas ? ' (Overseas)' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#F5B82E] mb-2">
                  2. Active Player Replaced (Max {mode.maxOverseasPlaying} Overseas)
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto neu-scroll pr-1">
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
                          soundEngine.playButtonTouch();
                          setSubOutId(item.id);
                          setSubError(null);
                        }}
                        className={`px-3.5 py-2 text-left text-xs ${
                          item.disabled
                            ? 'neu-inset text-slate-500 opacity-50 cursor-not-allowed'
                            : subOutId === item.id
                              ? 'neu-card-gold text-white font-bold'
                              : 'neu-inset text-slate-300'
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
                className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200"
              >
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                <span>{subError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowSubModal(false);
                  if (!awaitingBowlerPick) {
                    setSpeed(
                      soundEngine.getSettings().simSpeed === 'FAST'
                        ? '5X'
                        : '1X',
                    );
                  }
                }}
                className="neu-inset neu-press px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubSwap}
                className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold"
              >
                Execute Substitution
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mid-Innings Live Batting Order Editor Modal */}
      {showOrderModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Change Batting Order"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="neu-card-highlight w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
                  Live Tactical Order · {battingTeam.shortCode}
                </div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Change Batting Order
                </h2>
                <p className="text-xs text-slate-400">
                  Reorder unbatted squad batters dynamically. Current crease pair and dismissed batters stay locked.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Batting Order Editor"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowOrderModal(false);
                }}
                className="neu-inset neu-press inline-flex h-8 w-8 items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {unbattedEligibleBatters.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No unbatted batters remaining to reorder in this innings.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto neu-scroll pr-1">
                {unbattedEligibleBatters.map((bat, idx) => (
                  <div
                    key={bat.playerId}
                    className="neu-inset flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        <span className="font-mono-num text-[#F5B82E] mr-2">
                          #{idx + 1}
                        </span>
                        {bat.name}
                        {bat.playerId === battingTeam.captainId ? ' [C]' : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {bat.role}
                        {bat.isOverseas ? ' · Overseas' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${bat.name} up`}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setActiveInningsState(
                            reorderUnbattedBatter(activeInnings, bat.playerId, 'UP'),
                          );
                        }}
                        className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center text-slate-200 hover:text-[#00E5FF] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === unbattedEligibleBatters.length - 1}
                        aria-label={`Move ${bat.name} down`}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setActiveInningsState(
                            reorderUnbattedBatter(activeInnings, bat.playerId, 'DOWN'),
                          );
                        }}
                        className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center text-slate-200 hover:text-[#00E5FF] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowOrderModal(false);
                  if (!awaitingBowlerPick && !isInningsBreak) {
                    setSpeed(
                      soundEngine.getSettings().simSpeed === 'FAST'
                        ? '5X'
                        : '1X',
                    );
                  }
                }}
                className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold"
              >
                Done &amp; Resume
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
