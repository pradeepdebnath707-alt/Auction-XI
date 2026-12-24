import React, { useEffect, useRef, useState } from 'react';
import { Coins, MapPin, Play } from 'lucide-react';
import stadiumTitleBg from '../assets/images/stadium_title_bg_1796498721671.jpg';
import { decideBotToss } from '../engine/matchSimulator';
import {
  franchiseHasMicrosoftKing,
  resolveTossWinProbability,
} from '../engine/memePlayers';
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
      const caller = userInMatch ? userTeam : homeFranchise;
      const other = caller.id === homeFranchise.id ? awayFranchise : homeFranchise;
      const callerWinProb = resolveTossWinProbability(caller, other);
      const callerWins = Math.random() < callerWinProb;
      const outcome: CoinSide = callerWins
        ? call
        : call === 'HEADS'
          ? 'TAILS'
          : 'HEADS';
      setCoinOutcome(outcome);
      setFlipping(false);

      const winner = callerWins ? caller : other;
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
    <main className="relative h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <img
        src={stadiumTitleBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />

      <TopHudBar
        roomBadge={`${fixture.label} · Coin Toss`}
        franchiseShortCode={userTeam.shortCode}
        franchiseAccentHex={userTeam.accentHex}
      />

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-3 sm:px-8 flex items-center justify-center">
        <div className="neu-card-gold w-full max-w-[920px] p-4 sm:p-6 [@media(max-height:480px)]:p-3.5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Left: Matchup + Venue Summary */}
          <div className="md:col-span-5 space-y-2.5 border-b md:border-b-0 md:border-r border-white/10 pb-3 md:pb-0 md:pr-5 text-center md:text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
              {fixture.label} · {mode.label} ({mode.oversPerInnings} Ov)
            </p>
            <div className="flex items-center justify-center md:justify-start gap-2">
              <span
                className="rounded-lg px-2.5 py-1 font-display text-sm font-extrabold text-white"
                style={{ backgroundColor: homeFranchise.accentHex }}
              >
                {homeFranchise.shortCode}
              </span>
              <span className="text-xs font-extrabold text-[#F5B82E]">VS</span>
              <span
                className="rounded-lg px-2.5 py-1 font-display text-sm font-extrabold text-white"
                style={{ backgroundColor: awayFranchise.accentHex }}
              >
                {awayFranchise.shortCode}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              Pre-Match Coin Toss
            </h1>
            <p className="text-xs text-slate-300">
              {homeFranchise.name} vs {awayFranchise.name}
            </p>
            {(franchiseHasMicrosoftKing(homeFranchise) ||
              franchiseHasMicrosoftKing(awayFranchise)) && (
              <div
                data-microsoft-king-toss-perk="true"
                className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/70 bg-purple-500/20 px-3 py-0.5 text-[10.5px] font-extrabold text-[#FDE047]"
              >
                <span>
                  👑 Microsoft King: +12% Toss Luck (
                  {franchiseHasMicrosoftKing(homeFranchise)
                    ? homeFranchise.shortCode
                    : awayFranchise.shortCode}
                  )
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5">
              <span className="neu-inset inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold text-[#F5B82E]">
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

          {/* Right: Coin & Toss Action */}
          <div className="md:col-span-7 flex flex-col items-center justify-center space-y-3">
            <div className="flex flex-col items-center space-y-1">
              <div
                className={`neu-card flex h-20 w-20 [@media(max-height:480px)]:h-14 [@media(max-height:480px)]:w-14 items-center justify-center rounded-full border-2 ${
                  flipping
                    ? 'animate-spin border-[#00E5FF] text-[#00E5FF]'
                    : coinOutcome
                      ? 'border-[#F5B82E] text-[#F5B82E] shadow-[0_0_24px_rgba(245,184,46,0.28)]'
                      : 'border-white/20 text-[#F5B82E]'
                }`}
              >
                {coinOutcome ? (
                  <span className="font-display text-lg font-extrabold tracking-wider">
                    {coinOutcome}
                  </span>
                ) : (
                  <Coins className="h-9 w-9 [@media(max-height:480px)]:h-6 [@media(max-height:480px)]:w-6" />
                )}
              </div>
              {userCall && (
                <p className="text-[11px] text-slate-400">
                  Call made: <strong className="text-white">{userCall}</strong>
                </p>
              )}
            </div>

            {!tossWinner ? (
              <div className="space-y-2.5 text-center w-full">
                <p className="text-xs sm:text-sm text-slate-300">
                  {userInMatch
                    ? `${userTeam.name} captain, call the coin before Over 1:`
                    : `${homeFranchise.name} calls the toss against ${awayFranchise.name}:`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={flipping}
                    onClick={() => triggerCoinFlip('HEADS')}
                    className="gold-metallic-btn neu-press min-h-[44px] min-w-[145px] rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:opacity-50 whitespace-nowrap"
                  >
                    {flipping ? 'Flipping...' : 'Call Heads'}
                  </button>
                  <button
                    type="button"
                    disabled={flipping}
                    onClick={() => triggerCoinFlip('TAILS')}
                    className="rcpl-sapphire-btn neu-press min-h-[44px] min-w-[145px] rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:opacity-50 whitespace-nowrap"
                  >
                    {flipping ? 'Flipping...' : 'Call Tails'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="neu-inset p-4 w-full text-center space-y-3">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#00E5FF] mb-0.5">
                    Toss Result: {coinOutcome}
                  </div>
                  <h2 className="font-display text-2xl font-bold gold-metallic-text">
                    {tossWinner.name} Won the Toss!
                  </h2>
                </div>

                {!tossWinner.isBot ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-300">
                      Choose whether {tossWinner.name} will bat or bowl first against{' '}
                      {oppTeam.name}:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => finalizeChoice('BAT')}
                        className="gold-metallic-btn neu-press min-h-[44px] min-w-[145px] rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap"
                      >
                        Bat First
                      </button>
                      <button
                        type="button"
                        onClick={() => finalizeChoice('BOWL')}
                        className="rcpl-sapphire-btn neu-press min-h-[44px] min-w-[145px] rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap"
                      >
                        Bowl First
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-200">
                      {tossWinner.name} elected to{' '}
                      <strong className="text-[#00E5FF]">
                        {botDecision === 'BOWL' ? 'Bowl First' : 'Bat First'}
                      </strong>{' '}
                      based on pitch &amp; squad balance.
                    </p>
                    <button
                      type="button"
                      onClick={() => finalizeChoice(botDecision ?? 'BAT')}
                      className="gold-metallic-btn neu-press inline-flex min-h-[44px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold"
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
      </div>
    </main>
  );
};
