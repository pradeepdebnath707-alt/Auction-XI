import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  FastForward,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  applyInteractiveBattingImpactSub,
  applyInteractiveBowlingImpactSub,
  computeMatchResult,
  createInitialInnings,
  formatOvers,
  getBowlerEligibility,
  isInningsComplete,
  pickAutoEligibleBowlerIndex,
  selectNextBowler,
  simulateFullInnings,
  simulateNextBall,
  validateImpactSubSwap,
} from '../engine/matchSimulator';
import {
  Franchise,
  GameModeSpec,
  InningsState,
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
  // Respect Toss order if recorded on fixture
  const firstBattingTeam =
    fixture.firstInningsTeamId === awayFranchise.id
      ? awayFranchise
      : homeFranchise;
  const secondBattingTeam =
    firstBattingTeam.id === homeFranchise.id ? awayFranchise : homeFranchise;
  const firstBattingLineup =
    firstBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup;
  const secondBattingLineup =
    secondBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup;

  const [inningsNum, setInningsNum] = useState<1 | 2>(1);
  const [scorecardTab, setScorecardTab] = useState<1 | 2>(1);
  const [innings1, setInnings1] = useState<InningsState>(() =>
    createInitialInnings(
      firstBattingTeam,
      secondBattingTeam,
      firstBattingLineup,
      secondBattingLineup,
      mode,
    ),
  );
  const [innings2, setInnings2] = useState<InningsState | null>(null);
  const [speed, setSpeed] = useState<SimSpeed>('1X');
  const [pickedOverKey, setPickedOverKey] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<{
    winnerId: string | null;
    resultSummary: string;
  } | null>(null);

  // Interactive Tactical Impact Sub Modal State
  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [subInId, setSubInId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subError, setSubError] = useState<string | null>(null);

  const activeInnings = inningsNum === 1 ? innings1 : innings2!;
  const battingTeam = inningsNum === 1 ? firstBattingTeam : secondBattingTeam;
  const bowlingTeam = inningsNum === 1 ? secondBattingTeam : firstBattingTeam;
  const battingLineup =
    inningsNum === 1 ? firstBattingLineup : secondBattingLineup;
  const bowlingLineup =
    inningsNum === 1 ? secondBattingLineup : firstBattingLineup;
  const target = inningsNum === 2 ? innings1.runs + 1 : null;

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

  const currentOverKey = `${inningsNum}_${Math.floor(activeInnings.ballsBowled / 6)}`;
  const awaitingBowlerPick =
    !matchResult &&
    !showSubModal &&
    userSide === 'BOWLING' &&
    activeInnings.ballsBowled % 6 === 0 &&
    !isInningsComplete(activeInnings, target) &&
    pickedOverKey !== currentOverKey;

  const handleSelectBowler = (bowlerId: string) => {
    const updated = selectNextBowler(activeInnings, bowlerId);
    if (inningsNum === 1) {
      setInnings1(updated);
    } else {
      setInnings2(updated);
    }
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
    setSpeed('PAUSED');
    setSubError(null);
    const defaultIn = userLineup.primaryImpactId ?? userSubs[0]?.id ?? '';
    setSubInId(defaultIn);

    if (userSide === 'BATTING') {
      const candidateOut = activeInnings.battingCard.find(
        (b, idx) =>
          idx !== activeInnings.strikerIndex &&
          idx !== activeInnings.nonStrikerIndex &&
          !b.out,
      );
      setSubOutId(candidateOut?.playerId ?? '');
    } else {
      const candidateOut = activeInnings.bowlingCard.find(
        (b) =>
          !b.isDesignatedWk &&
          !b.subbedOut &&
          b.oversBalls < mode.maxOversPerBowler * 6,
      );
      setSubOutId(
        candidateOut?.playerId ?? activeInnings.bowlingCard[0]?.playerId ?? '',
      );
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
    );
    if (!validation.allowed) {
      setSubError(validation.reason ?? 'Invalid substitution.');
      return;
    }

    const updatedInnings =
      userSide === 'BATTING'
        ? applyInteractiveBattingImpactSub(activeInnings, incoming, subOutId)
        : applyInteractiveBowlingImpactSub(activeInnings, incoming, subOutId);

    if (inningsNum === 1) {
      setInnings1(updatedInnings);
    } else {
      setInnings2(updatedInnings);
    }
    soundFx.playBid();
    setShowSubModal(false);
    setSpeed('1X');
  };

  const advanceOneBall = () => {
    if (matchResult || showSubModal || awaitingBowlerPick) return;
    if (inningsNum === 1) {
      if (isInningsComplete(innings1, null)) {
        const nextInn2 = createInitialInnings(
          secondBattingTeam,
          firstBattingTeam,
          secondBattingLineup,
          firstBattingLineup,
          mode,
        );
        setInnings2(nextInn2);
        setInningsNum(2);
        setScorecardTab(2);
        setPickedOverKey(null);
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
      const latest = next.events[0];
      if (latest?.isWicket) soundFx.playWicket();
      else if (latest?.isBoundarySix) soundFx.playBoundary(true);
      else if (latest?.isBoundaryFour) soundFx.playBoundary(false);
      setInnings1(next);
    } else if (innings2) {
      if (isInningsComplete(innings2, target)) {
        const res = computeMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          innings2,
        );
        setMatchResult(res);
        setSpeed('PAUSED');
        soundFx.playChampionFanfare();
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
      const latest = next.events[0];
      if (latest?.isWicket) soundFx.playWicket();
      else if (latest?.isBoundarySix) soundFx.playBoundary(true);
      else if (latest?.isBoundaryFour) soundFx.playBoundary(false);
      setInnings2(next);
      if (isInningsComplete(next, target)) {
        const res = computeMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          next,
        );
        setMatchResult(res);
        setSpeed('PAUSED');
        soundFx.playChampionFanfare();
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
    const startInn2 =
      innings2 ??
      createInitialInnings(
        secondBattingTeam,
        firstBattingTeam,
        secondBattingLineup,
        firstBattingLineup,
        mode,
      );
    const finalInn2 = isInningsComplete(startInn2, finalInn1.runs + 1)
      ? startInn2
      : simulateFullInnings(
          startInn2,
          2,
          secondBattingTeam,
          firstBattingTeam,
          secondBattingLineup,
          finalInn1.runs + 1,
        );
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
    setMatchResult(res);
    setSpeed('PAUSED');
    soundFx.playChampionFanfare();
  };

  useEffect(() => {
    if (speed === 'PAUSED' || matchResult || showSubModal || awaitingBowlerPick) {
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

  const finalizeAndExit = () => {
    if (!matchResult || !innings2) return;
    onMatchComplete({
      ...fixture,
      completed: true,
      winnerId: matchResult.winnerId,
      resultSummary: matchResult.resultSummary,
      innings1,
      innings2,
    });
  };

  const canTriggerUserSub =
    !matchResult &&
    userSide !== null &&
    userSubs.length > 0 &&
    !(userSide === 'BATTING' && activeInnings.impactSubUsed);

  // Build concise 3-4 line narrative summary of most recent over (or active over)
  const buildOverSummaryLines = (): { heading: string; lines: string[] } => {
    const latestOver = activeInnings.overSummaries[0] ?? null;
    const equationLine = matchResult
      ? `Result: ${matchResult.resultSummary}.`
      : inningsNum === 2 && target !== null
        ? `Equation: ${battingTeam.shortCode} need ${Math.max(0, target - activeInnings.runs)} runs off ${Math.max(0, activeInnings.maxOvers * 6 - activeInnings.ballsBowled)} balls.`
        : `Projected Score: ${
            activeInnings.ballsBowled > 0
              ? Math.round(
                  (activeInnings.runs / activeInnings.ballsBowled) *
                    activeInnings.maxOvers *
                    6,
                )
              : 0
          } at ${crr} RPO.`;

    if (
      latestOver &&
      (activeInnings.ballsBowled % 6 === 0 || matchResult !== null)
    ) {
      const wicketText =
        latestOver.wicketDescriptions.length > 0
          ? `Wicket(s): ${latestOver.wicketDescriptions.join(', ')}.`
          : `No wickets lost in the over; ${striker?.name ?? 'batters'} (${striker?.runs ?? 0}*) & ${nonStriker?.name ?? ''} (${nonStriker?.runs ?? 0}) hold the crease.`;
      return {
        heading: `Over ${latestOver.overNumber} Summary · Bowled by ${latestOver.bowlerName}`,
        lines: [
          `${latestOver.runs} run${latestOver.runs === 1 ? '' : 's'} & ${latestOver.wickets} wicket${latestOver.wickets === 1 ? '' : 's'} in Over ${latestOver.overNumber} (${battingTeam.shortCode} ${activeInnings.runs}/${activeInnings.wickets}).`,
          `Boundaries struck: ${latestOver.sixes} six${latestOver.sixes === 1 ? '' : 'es'} and ${latestOver.fours} four${latestOver.fours === 1 ? '' : 's'}.`,
          wicketText,
          equationLine,
        ],
      };
    }

    if (activeInnings.ballsBowled > 0) {
      const currOverNum = Math.floor(activeInnings.ballsBowled / 6) + 1;
      const wicketLine =
        activeInnings.currentOverWicketTexts.length > 0
          ? `Wicket in over: ${activeInnings.currentOverWicketTexts.join(', ')}.`
          : `At the crease: ${striker?.name ?? ''} ${striker?.runs ?? 0}* (${striker?.balls ?? 0}) & ${nonStriker?.name ?? ''} ${nonStriker?.runs ?? 0} (${nonStriker?.balls ?? 0}).`;
      return {
        heading: `Over ${currOverNum} In Progress · ${currentBowler?.name ?? 'Bowler'}`,
        lines: [
          `${activeInnings.currentOverRuns} runs & ${activeInnings.currentOverWickets} wickets so far in Over ${currOverNum} (${formatOvers(activeInnings.ballsBowled)}/${activeInnings.maxOvers} ov).`,
          `Boundaries in over: ${activeInnings.currentOverSixes} sixes, ${activeInnings.currentOverFours} fours.`,
          wicketLine,
          equationLine,
        ],
      };
    }

    return {
      heading: `Innings ${inningsNum} Ready · ${battingTeam.name} Batting`,
      lines: [
        `${battingTeam.name} open against ${bowlingTeam.name} in a ${mode.oversPerInnings}-over contest (max ${mode.maxOversPerBowler} overs per bowler).`,
        `Opening pair: ${striker?.name ?? 'Opener 1'} & ${nonStriker?.name ?? 'Opener 2'}.`,
        userSide === 'BOWLING'
          ? `Select your opening bowler to begin Over 1.`
          : `${currentBowler?.name ?? 'Opening bowler'} has the new ball for Over 1.`,
      ],
    };
  };

  const overSummaryBox = buildOverSummaryLines();
  const displayInnings =
    scorecardTab === 2 && innings2 ? innings2 : innings1;
  const displayBattingTeam =
    scorecardTab === 2 && innings2 ? secondBattingTeam : firstBattingTeam;
  const displayBowlingTeam =
    scorecardTab === 2 && innings2 ? firstBattingTeam : secondBattingTeam;

  const activeAndDismissedBatters = displayInnings.battingCard.filter(
    (b, idx) =>
      b.balls > 0 ||
      b.out ||
      b.isImpactSubIn ||
      (scorecardTab === inningsNum &&
        (idx === displayInnings.strikerIndex ||
          idx === displayInnings.nonStrikerIndex)),
  );
  const yetToBat = displayInnings.battingCard.filter(
    (b) => !activeAndDismissedBatters.some((shown) => shown.playerId === b.playerId),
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
      <div className="mx-auto max-w-[1160px] space-y-6">
        {/* Broadcast Scoreboard Header */}
        <header className="rounded-xl border border-white/10 bg-[#111830] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
              {fixture.label} · Innings {inningsNum} of 2 ·{' '}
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
                  onClick={() => setSpeed('1X')}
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
                  onClick={() => setSpeed('5X')}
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

            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div>
                <div className="text-xs text-slate-400">Run Rate</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {crr}
                </div>
              </div>
              {target !== null && (
                <div>
                  <div className="text-xs text-slate-400">
                    {matchResult ? '1st Innings' : 'Target'}
                  </div>
                  <div className="font-mono-num text-lg font-bold text-[#00E5FF]">
                    {matchResult
                      ? `${innings1.runs}/${innings1.wickets} (${formatOvers(innings1.ballsBowled)})`
                      : `${target} (Need ${Math.max(0, target - activeInnings.runs)})`}
                  </div>
                </div>
              )}
              {activeInnings.impactSubUsed && (
                <div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37]">
                    <Zap className="h-3.5 w-3.5" />
                    <span>Impact Sub Active</span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {activeInnings.impactSubInName} in
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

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

        {/* Top Highlight Box: 3-4 Line Narrative Over Summary (No Ball-by-Ball Logs) */}
        <section
          aria-label="Latest Over Summary"
          className="rounded-xl border border-[#00E5FF]/35 bg-[#111830] p-5"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-2.5">
            {overSummaryBox.heading}
          </h2>
          <div className="space-y-1 text-sm text-slate-200 leading-relaxed">
            {overSummaryBox.lines.slice(0, 4).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </section>

        {/* Bottom Live Scorecard (Full-Width Directly Beneath Summary) */}
        <section
          aria-label="Live Scorecard"
          className="space-y-5"
        >
          {innings2 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScorecardTab(1)}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  scorecardTab === 1
                    ? 'bg-[#00E5FF] text-[#0B1021]'
                    : 'border border-white/10 bg-[#111830] text-slate-300'
                }`}
              >
                1st Innings · {firstBattingTeam.shortCode} ({innings1.runs}/{innings1.wickets})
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
                2nd Innings · {secondBattingTeam.shortCode} ({innings2.runs}/{innings2.wickets})
              </button>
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
                Yet to bat: {yetToBat.map((b) => b.name).join(', ')}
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
                    return (
                      <tr
                        key={bw.playerId}
                        className={`border-b border-white/5 ${
                          isCurrent ? 'text-[#00E5FF] font-semibold' : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2.5 pr-3">{bw.name}</td>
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

      {/* Interactive Select Next Bowler Sheet (When Human Team is Bowling) */}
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
              <button
                type="button"
                onClick={handleAutoSelectBowler}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0B1021] hover:bg-[#E5C454]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Auto-Select Bowler</span>
              </button>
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
                    <div className="text-sm font-bold">{bowler.name}</div>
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
                            : lockReason === 'Max 3 Ov'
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
                Choose which Named Substitute enters and which Starting Player exits. Active overseas cap ({mode.maxOverseasPlaying}) and bowler quota ({mode.maxOversPerBowler} ov) are enforced.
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
                  2. Starting Player Replaced
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-44 overflow-y-auto">
                  {(userSide === 'BATTING'
                    ? activeInnings.battingCard.map((b) => ({
                        id: b.playerId,
                        label: `${b.name} (${b.role}${b.isOverseas ? ', OVS' : ''}) — ${b.out ? 'Out' : `${b.runs} runs`}`,
                      }))
                    : activeInnings.bowlingCard
                        .filter((bw) => !bw.isDesignatedWk && !bw.subbedOut)
                        .map((bw) => ({
                          id: bw.playerId,
                          label: `${bw.name} (${bw.isOverseas ? 'OVS, ' : ''}${formatOvers(bw.oversBalls)} ov, ${bw.wickets} wkts)`,
                        }))
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSubOutId(item.id);
                        setSubError(null);
                      }}
                      className={`rounded-lg border px-3.5 py-2 text-left text-xs ${
                        subOutId === item.id
                          ? 'border-[#D4AF37] bg-[#16203D] text-white font-bold'
                          : 'border-white/10 bg-[#0B1021] text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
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
                  setSpeed('1X');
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
