import React, { useEffect, useRef, useState } from 'react';
import { Coins, MapPin, Play } from 'lucide-react';
import { decideBotToss } from '../engine/matchSimulator';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import {
  Franchise,
  GameModeSpec,
  MatchFixture,
  MatchLineup,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { soundFx } from '../utils/soundFx';
import { TopHudBar } from './GameHudChrome';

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
    soundEngine.playButtonTouch();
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
    soundEngine.playButtonTouch();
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
  const venuePitch = fixture.pitch ?? getPitchById();
  const pitchBadges = getPitchBadges(venuePitch);

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`${fixture.label} · Coin Toss`}
        franchiseShortCode={userTeam.shortCode}
        franchiseAccentHex={userTeam.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-6 sm:px-8 flex items-center justify-center">
        <div className="neu-card-gold w-full max-w-[680px] p-6 sm:p-8 space-y-6">
          <div className="text-center border-b border-white/[0.08] pb-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
              {fixture.label} · {mode.label} ({mode.oversPerInnings} Overs)
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Pre-Match Coin Toss
            </h1>
            <p className="text-sm text-slate-400">
              {homeFranchise.name} vs {awayFranchise.name}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <span className="neu-inset inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold text-[#F5B82E]">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>
                  {venuePitch.name} · {venuePitch.city}
                </span>
              </span>
              {pitchBadges.map((b) => (
                <span
                  key={b.label}
                  className="rounded-md border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-2 py-0.5 text-[10px] font-bold text-[#00E5FF]"
                >
                  {b.label}
                </span>
              ))}
            </div>
          </div>

          {/* Coin Visual */}
          <div className="flex flex-col items-center justify-center py-3 space-y-3">
            <div
              className={`neu-card flex h-24 w-24 items-center justify-center rounded-full border-2 ${
                flipping
                  ? 'animate-spin border-[#00E5FF] text-[#00E5FF]'
                  : coinOutcome
                    ? 'border-[#F5B82E] text-[#F5B82E] shadow-[0_0_24px_rgba(245,184,46,0.28)]'
                    : 'border-white/20 text-[#F5B82E]'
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
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  disabled={flipping}
                  onClick={() => triggerCoinFlip('HEADS')}
                  className="gold-metallic-btn neu-press flex-1 sm:flex-initial min-h-[48px] sm:min-w-[145px] rounded-xl px-5 py-3 text-sm font-extrabold disabled:opacity-50 whitespace-nowrap"
                >
                  {flipping ? 'Flipping...' : 'Call Heads'}
                </button>
                <button
                  type="button"
                  disabled={flipping}
                  onClick={() => triggerCoinFlip('TAILS')}
                  className="neu-card neu-press flex-1 sm:flex-initial min-h-[48px] sm:min-w-[145px] rounded-xl border border-[#00E5FF]/50 px-5 py-3 text-sm font-bold text-[#00E5FF] hover:border-[#00E5FF] disabled:opacity-50 whitespace-nowrap"
                >
                  {flipping ? 'Flipping...' : 'Call Tails'}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Toss Winner Decision */}
          {tossWinner && (
            <div className="neu-inset p-5 sm:p-6 text-center space-y-5">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#00E5FF] mb-1">
                  Toss Result: {coinOutcome}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold gold-metallic-text">
                  {tossWinner.name} Won the Toss!
                </h2>
              </div>

              {!tossWinner.isBot ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-300">
                    Choose whether {tossWinner.name} will bat or bowl first against{' '}
                    {oppTeam.name}:
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => finalizeChoice('BAT')}
                      className="gold-metallic-btn neu-press flex-1 sm:flex-initial min-h-[48px] sm:min-w-[150px] rounded-xl px-5 py-3 text-sm font-extrabold whitespace-nowrap"
                    >
                      Bat First
                    </button>
                    <button
                      type="button"
                      onClick={() => finalizeChoice('BOWL')}
                      className="neu-press flex-1 sm:flex-initial min-h-[48px] sm:min-w-[150px] rounded-xl bg-[#00E5FF] px-5 py-3 text-sm font-extrabold text-[#090D1A] shadow-[0_6px_18px_rgba(0,229,255,0.28)] hover:brightness-105 whitespace-nowrap"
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
                    className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-7 py-3 text-sm font-extrabold"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Start Over 1</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
