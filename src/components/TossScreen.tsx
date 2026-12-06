import React, { useEffect, useRef, useState } from 'react';
import { Coins, Play } from 'lucide-react';
import { decideBotToss } from '../engine/matchSimulator';
import {
  Franchise,
  GameModeSpec,
  MatchFixture,
  MatchLineup,
} from '../engine/types';
import { soundFx } from '../utils/soundFx';

export interface TossResultPayload {
  tossWinnerId: string;
  tossDecision: 'BAT' | 'BOWL';
  firstInningsTeamId: string;
  secondInningsTeamId: string;
}

interface TossScreenProps {
  mode: GameModeSpec;
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  userFranchiseId: string;
  onTossComplete: (result: TossResultPayload) => void;
}

type CoinSide = 'HEADS' | 'TAILS';

export const TossScreen: React.FC<TossScreenProps> = ({
  mode,
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  userFranchiseId,
  onTossComplete,
}) => {
  const userInMatch =
    homeFranchise.id === userFranchiseId || awayFranchise.id === userFranchiseId;
  const userTeam =
    homeFranchise.id === userFranchiseId ? homeFranchise : awayFranchise;
  const oppTeam =
    userTeam.id === homeFranchise.id ? awayFranchise : homeFranchise;

  const [userCall, setUserCall] = useState<CoinSide | null>(null);
  const [flipping, setFlipping] = useState<boolean>(false);
  const [coinOutcome, setCoinOutcome] = useState<CoinSide | null>(null);
  const [tossWinnerId, setTossWinnerId] = useState<string | null>(null);
  const [botDecision, setBotDecision] = useState<'BAT' | 'BOWL' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerCoinFlip = (call: CoinSide) => {
    if (flipping || tossWinnerId) return;
    setUserCall(call);
    setFlipping(true);
    soundFx.playBid();

    timerRef.current = window.setTimeout(() => {
      const outcome: CoinSide = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
      setCoinOutcome(outcome);
      setFlipping(false);

      const caller = userInMatch ? userTeam : homeFranchise;
      const other = caller.id === homeFranchise.id ? awayFranchise : homeFranchise;
      const winner = outcome === call ? caller : other;
      setTossWinnerId(winner.id);

      if (winner.isBot) {
        const winnerLineup =
          winner.id === homeFranchise.id ? homeLineup : awayLineup;
        const loser =
          winner.id === homeFranchise.id ? awayFranchise : homeFranchise;
        setBotDecision(decideBotToss(winner, loser, winnerLineup));
      }
      soundFx.playSoldConfirm();
    }, 350);
  };

  const finalizeChoice = (decision: 'BAT' | 'BOWL') => {
    if (!tossWinnerId) return;
    const loserId =
      tossWinnerId === homeFranchise.id ? awayFranchise.id : homeFranchise.id;
    const firstInningsTeamId = decision === 'BAT' ? tossWinnerId : loserId;
    const secondInningsTeamId = decision === 'BAT' ? loserId : tossWinnerId;
    onTossComplete({
      tossWinnerId,
      tossDecision: decision,
      firstInningsTeamId,
      secondInningsTeamId,
    });
  };

  const tossWinner =
    tossWinnerId === homeFranchise.id
      ? homeFranchise
      : tossWinnerId === awayFranchise.id
        ? awayFranchise
        : null;

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-10 sm:px-10 flex items-center justify-center">
      <div className="w-full max-w-[680px] rounded-2xl border border-[#D4AF37]/40 bg-[#111830] p-8 space-y-6">
        <div className="text-center border-b border-white/10 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
            {fixture.label} · {mode.label} ({mode.oversPerInnings} Overs)
          </p>
          <h1 className="font-display text-4xl font-bold text-white">
            Pre-Match Coin Toss
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {homeFranchise.name} vs {awayFranchise.name}
          </p>
        </div>

        {/* Coin Visual */}
        <div className="flex flex-col items-center justify-center py-4 space-y-3">
          <div
            className={`flex h-24 w-24 items-center justify-center rounded-full border-2 ${
              flipping
                ? 'animate-spin border-[#00E5FF] bg-[#16203D] text-[#00E5FF]'
                : coinOutcome
                  ? 'border-[#D4AF37] bg-[#16203D] text-[#D4AF37]'
                  : 'border-white/20 bg-[#0B1021] text-[#D4AF37]'
            }`}
          >
            {coinOutcome ? (
              <span className="font-display text-xl font-extrabold tracking-wider">
                {coinOutcome}
              </span>
            ) : (
              <Coins className="h-10 w-10" />
            )}
          </div>
          {userCall && (
            <p className="text-xs text-slate-400">
              Call made: <strong className="text-white">{userCall}</strong>
            </p>
          )}
        </div>

        {/* Step 1: Call Coin */}
        {!tossWinner && (
          <div className="space-y-3 text-center">
            <p className="text-sm text-slate-300">
              {userInMatch
                ? `${userTeam.name} captain, call the coin before Over 1:`
                : `${homeFranchise.name} calls the toss against ${awayFranchise.name}:`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                disabled={flipping}
                onClick={() => triggerCoinFlip('HEADS')}
                className="min-h-[48px] min-w-[140px] rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454] disabled:opacity-50"
              >
                {flipping ? 'Flipping...' : 'Call Heads'}
              </button>
              <button
                type="button"
                disabled={flipping}
                onClick={() => triggerCoinFlip('TAILS')}
                className="min-h-[48px] min-w-[140px] rounded-lg border border-[#00E5FF] bg-[#0B1021] px-6 py-3 text-sm font-bold text-[#00E5FF] hover:bg-[#00E5FF]/10 disabled:opacity-50"
              >
                {flipping ? 'Flipping...' : 'Call Tails'}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Toss Winner Decision */}
        {tossWinner && (
          <div className="rounded-xl border border-white/10 bg-[#0B1021] p-6 text-center space-y-5">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#00E5FF] mb-1">
                Toss Result: {coinOutcome}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#D4AF37]">
                {tossWinner.name} Won the Toss!
              </h2>
            </div>

            {!tossWinner.isBot ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-300">
                  Choose whether {tossWinner.name} will bat or bowl first against{' '}
                  {oppTeam.name}:
                </p>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => finalizeChoice('BAT')}
                    className="min-h-[48px] min-w-[150px] rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
                  >
                    Bat First
                  </button>
                  <button
                    type="button"
                    onClick={() => finalizeChoice('BOWL')}
                    className="min-h-[48px] min-w-[150px] rounded-lg bg-[#00E5FF] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#33EBFF]"
                  >
                    Bowl First
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-200">
                  {tossWinner.name} elected to{' '}
                  <strong className="text-[#00E5FF]">
                    {botDecision === 'BOWL' ? 'Bowl First' : 'Bat First'}
                  </strong>{' '}
                  based on their squad balance.
                </p>
                <div className="text-xs text-slate-400">
                  Batting 1st:{' '}
                  <strong className="text-white">
                    {botDecision === 'BAT'
                      ? tossWinner.name
                      : tossWinner.id === homeFranchise.id
                        ? awayFranchise.name
                        : homeFranchise.name}
                  </strong>{' '}
                  · Bowling 1st:{' '}
                  <strong className="text-white">
                    {botDecision === 'BOWL'
                      ? tossWinner.name
                      : tossWinner.id === homeFranchise.id
                        ? awayFranchise.name
                        : homeFranchise.name}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => finalizeChoice(botDecision ?? 'BAT')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Over 1</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
