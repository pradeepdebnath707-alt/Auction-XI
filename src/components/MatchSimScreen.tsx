import React, { useEffect, useState } from 'react';
import { FastForward, Play, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  computeMatchResult,
  createInitialInnings,
  formatOvers,
  isInningsComplete,
  simulateFullInnings,
  simulateNextBall,
} from '../engine/matchSimulator';
import {
  Franchise,
  InningsState,
  MatchFixture,
  MatchLineup,
} from '../engine/types';
import { soundFx } from '../utils/soundFx';

interface MatchSimScreenProps {
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  muted: boolean;
  onToggleMute: () => void;
  onMatchComplete: (completedFixture: MatchFixture) => void;
}

type SimSpeed = '1X' | '5X' | 'PAUSED';

export const MatchSimScreen: React.FC<MatchSimScreenProps> = ({
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  muted,
  onToggleMute,
  onMatchComplete,
}) => {
  const [inningsNum, setInningsNum] = useState<1 | 2>(1);
  const [innings1, setInnings1] = useState<InningsState>(() =>
    createInitialInnings(homeFranchise, awayFranchise, homeLineup, awayLineup, 20),
  );
  const [innings2, setInnings2] = useState<InningsState | null>(null);
  const [speed, setSpeed] = useState<SimSpeed>('1X');
  const [matchResult, setMatchResult] = useState<{
    winnerId: string | null;
    resultSummary: string;
  } | null>(null);

  const activeInnings = inningsNum === 1 ? innings1 : innings2!;
  const battingTeam = inningsNum === 1 ? homeFranchise : awayFranchise;
  const bowlingTeam = inningsNum === 1 ? awayFranchise : homeFranchise;
  const battingLineup = inningsNum === 1 ? homeLineup : awayLineup;
  const target = inningsNum === 2 ? innings1.runs + 1 : null;

  const advanceOneBall = () => {
    if (matchResult) return;
    if (inningsNum === 1) {
      if (isInningsComplete(innings1, null)) {
        setInnings2(
          createInitialInnings(
            awayFranchise,
            homeFranchise,
            awayLineup,
            homeLineup,
            20,
          ),
        );
        setInningsNum(2);
        return;
      }
      const next = simulateNextBall(
        innings1,
        1,
        homeFranchise,
        awayFranchise,
        homeLineup,
        null,
      );
      const latest = next.events[0];
      if (latest?.isWicket) soundFx.playWicket();
      else if (latest?.isBoundarySix) soundFx.playBoundary(true);
      else if (latest?.isBoundaryFour) soundFx.playBoundary(false);
      setInnings1(next);
    } else if (innings2) {
      if (isInningsComplete(innings2, target)) {
        const res = computeMatchResult(
          homeFranchise,
          awayFranchise,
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
        awayFranchise,
        homeFranchise,
        awayLineup,
        target,
      );
      const latest = next.events[0];
      if (latest?.isWicket) soundFx.playWicket();
      else if (latest?.isBoundarySix) soundFx.playBoundary(true);
      else if (latest?.isBoundaryFour) soundFx.playBoundary(false);
      setInnings2(next);
      if (isInningsComplete(next, target)) {
        const res = computeMatchResult(
          homeFranchise,
          awayFranchise,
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
          homeFranchise,
          awayFranchise,
          homeLineup,
          null,
        );
    const startInn2 =
      innings2 ??
      createInitialInnings(
        awayFranchise,
        homeFranchise,
        awayLineup,
        homeLineup,
        20,
      );
    const finalInn2 = isInningsComplete(startInn2, finalInn1.runs + 1)
      ? startInn2
      : simulateFullInnings(
          startInn2,
          2,
          awayFranchise,
          homeFranchise,
          awayLineup,
          finalInn1.runs + 1,
        );
    setInnings1(finalInn1);
    setInnings2(finalInn2);
    setInningsNum(2);
    const res = computeMatchResult(
      homeFranchise,
      awayFranchise,
      finalInn1,
      finalInn2,
    );
    setMatchResult(res);
    setSpeed('PAUSED');
    soundFx.playChampionFanfare();
  };

  useEffect(() => {
    if (speed === 'PAUSED' || matchResult) return;
    const intervalMs = speed === '5X' ? 140 : 750;
    const id = window.setInterval(advanceOneBall, intervalMs);
    return () => window.clearInterval(id);
  });

  const striker = activeInnings.battingCard[activeInnings.strikerIndex];
  const nonStriker = activeInnings.battingCard[activeInnings.nonStrikerIndex];
  const bowler = activeInnings.bowlingCard[activeInnings.currentBowlerIndex];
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

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-[1220px] space-y-6">
        {/* Broadcast Scoreboard Header */}
        <header className="rounded-xl border border-white/10 bg-[#111830] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
              {fixture.label} · Innings {inningsNum} of 2 ·{' '}
              {homeFranchise.shortCode} vs {awayFranchise.shortCode}
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

          {/* Current Over Ticker */}
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <span className="text-xs font-semibold uppercase text-slate-400 mr-2">
              This Over:
            </span>
            {activeInnings.currentOverBalls.length === 0 ? (
              <span className="text-xs text-slate-500">New over starting</span>
            ) : (
              activeInnings.currentOverBalls.map((sym, idx) => (
                <span
                  key={idx}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md font-mono-num text-xs font-bold ${
                    sym === 'W'
                      ? 'bg-rose-600 text-white'
                      : sym === '6'
                        ? 'bg-[#D4AF37] text-[#0B1021]'
                        : sym === '4'
                          ? 'bg-[#00E5FF] text-[#0B1021]'
                          : 'bg-[#0B1021] text-slate-300 border border-white/10'
                  }`}
                >
                  {sym}
                </span>
              ))
            )}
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

        {/* Active Crease + Commentary + Full Scorecards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Commentary Feed */}
          <section className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111830] p-5">
            <h2 className="text-sm font-bold text-white mb-3">
              Ball-by-Ball Commentary
            </h2>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {activeInnings.events.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Players taking the field. First delivery imminent...
                </p>
              ) : (
                activeInnings.events.map((ev, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                      ev.impactTriggeredText
                        ? 'border-[#D4AF37]/60 bg-[#16203D] text-amber-100'
                        : ev.isWicket
                          ? 'border-rose-500/40 bg-rose-950/30 text-rose-100'
                          : ev.isBoundarySix || ev.isBoundaryFour
                            ? 'border-[#00E5FF]/40 bg-[#0F1E3A] text-cyan-100'
                            : 'border-white/5 bg-[#0B1021] text-slate-300'
                    }`}
                  >
                    <span className="font-mono-num font-bold text-slate-400 mr-2">
                      {ev.overNumber}.{ev.ballInOver}
                    </span>
                    <span>{ev.commentary}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Live Batting & Bowling Cards */}
          <section className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
              <h2 className="text-sm font-bold text-white mb-3">
                {battingTeam.name} Batting
              </h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2">Batter</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">B</th>
                    <th className="py-2 text-right">4s</th>
                    <th className="py-2 text-right">6s</th>
                    <th className="py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {activeInnings.battingCard.map((b, idx) => {
                    const atCrease =
                      !b.out &&
                      (idx === activeInnings.strikerIndex ||
                        idx === activeInnings.nonStrikerIndex);
                    const sr =
                      b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                    return (
                      <tr
                        key={b.playerId}
                        className={`border-b border-white/5 ${
                          atCrease ? 'text-white font-semibold' : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2 pr-3">
                          <div>
                            {b.name}
                            {idx === activeInnings.strikerIndex && !b.out ? '*' : ''}
                            {b.isImpactSubIn ? ' (Impact)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {b.dismissalText}
                          </div>
                        </td>
                        <td className="py-2 text-right font-mono-num font-bold">
                          {b.runs}
                        </td>
                        <td className="py-2 text-right font-mono-num">{b.balls}</td>
                        <td className="py-2 text-right font-mono-num">{b.fours}</td>
                        <td className="py-2 text-right font-mono-num">{b.sixes}</td>
                        <td className="py-2 text-right font-mono-num">{sr}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
              <h2 className="text-sm font-bold text-white mb-3">
                {bowlingTeam.name} Bowling ({bowler?.name} bowling)
              </h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2">Bowler</th>
                    <th className="py-2 text-right">O</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {activeInnings.bowlingCard.map((bw, idx) => {
                    const econ =
                      bw.oversBalls > 0
                        ? ((bw.runsConceded / bw.oversBalls) * 6).toFixed(2)
                        : '0.00';
                    return (
                      <tr
                        key={bw.playerId}
                        className={`border-b border-white/5 ${
                          idx === activeInnings.currentBowlerIndex
                            ? 'text-[#00E5FF] font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2 pr-3">{bw.name}</td>
                        <td className="py-2 text-right font-mono-num">
                          {formatOvers(bw.oversBalls)}
                        </td>
                        <td className="py-2 text-right font-mono-num">
                          {bw.runsConceded}
                        </td>
                        <td className="py-2 text-right font-mono-num font-bold">
                          {bw.wickets}
                        </td>
                        <td className="py-2 text-right font-mono-num">{econ}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {striker && nonStriker && (
                <p className="mt-3 text-xs text-slate-400">
                  At crease: {striker.name} ({striker.runs}*) &amp; {nonStriker.name} (
                  {nonStriker.runs})
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
