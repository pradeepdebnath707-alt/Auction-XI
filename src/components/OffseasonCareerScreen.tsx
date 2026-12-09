import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Check,
  CheckCircle2,
  Crown,
  Gavel,
  Home,
  Lock,
  Play,
  ShieldAlert,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  addCr,
  allSquadsMeetMinimum,
  formatCr,
  getOverseasCount,
  getWicketkeeperCount,
  roundCr,
  subCr,
} from '../engine/auctionEngine';
import {
  calculateRetentionCostCr,
  getMaxRetentionSlots,
} from '../engine/careerEngine';
import {
  CareerState,
  Franchise,
  Player,
  RoomConfig,
  TradeOffer,
  resolveModeSpec,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { TopHudBar } from './GameHudChrome';
import { getDisplayRoleTag } from './StadiumIcons';

interface OffseasonCareerScreenProps {
  career: CareerState;
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  releasedPlayers: Player[];
  incomingOffers: TradeOffer[];
  onReleasePlayer: (playerId: string) => { error: string | null };
  onRespondOffer: (
    offer: TradeOffer,
    accept: boolean,
  ) => { accepted: boolean; error: string | null };
  onProposeTrade: (params: {
    targetFranchiseId: string;
    targetPlayerId: string;
    offerType: 'ALL_CASH' | 'PLAYER_SWAP';
    offeredUserPlayerId?: string;
    cashOfferCr: number;
  }) => { accepted: boolean; message: string };
  onStartMiniAuction: () => void;
  onSkipToNextSeason: () => void;
  onConfirmMegaRetentions: (retainedPlayerIds: string[]) => { error: string | null };
  onReturnToSetup: () => void;
}

type OffseasonTab = 'RELEASES' | 'TRADES';

export const OffseasonCareerScreen: React.FC<OffseasonCareerScreenProps> = ({
  career,
  config,
  franchises,
  userFranchiseId,
  releasedPlayers,
  incomingOffers,
  onReleasePlayer,
  onRespondOffer,
  onProposeTrade,
  onStartMiniAuction,
  onSkipToNextSeason,
  onConfirmMegaRetentions,
  onReturnToSetup,
}) => {
  const mode = resolveModeSpec(config);
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];
  const rivalFranchises = franchises.filter((f) => f.id !== userFranchiseId);

  const [tab, setTab] = useState<OffseasonTab>('RELEASES');
  const [feedback, setFeedback] = useState<{
    tone: 'SUCCESS' | 'ERROR';
    text: string;
  } | null>(null);

  // User Trade Proposal state
  const [targetTeamId, setTargetTeamId] = useState<string>(
    () => rivalFranchises[0]?.id ?? '',
  );
  const targetTeam =
    rivalFranchises.find((f) => f.id === targetTeamId) ?? rivalFranchises[0];

  const [targetPlayerId, setTargetPlayerId] = useState<string>(
    () => targetTeam?.squad[0]?.player.id ?? '',
  );
  const [offerType, setOfferType] = useState<'ALL_CASH' | 'PLAYER_SWAP'>('ALL_CASH');
  const [offeredUserPlayerId, setOfferedUserPlayerId] = useState<string>(
    () => userFranchise?.squad[0]?.player.id ?? '',
  );
  const [cashOfferCr, setCashOfferCr] = useState<number>(2.0);

  // Mega Auction Retention state
  const maxRetentions = getMaxRetentionSlots(mode);
  const [retainedIds, setRetainedIds] = useState<string[]>(() => {
    if (!userFranchise) return [];
    const cap = userFranchise.captainId;
    return cap && userFranchise.squad.some((s) => s.player.id === cap)
      ? [cap]
      : [];
  });

  const retainedCostCr = useMemo(() => {
    if (!userFranchise) return 0;
    return retainedIds.reduce((sum, id) => {
      const slot = userFranchise.squad.find((s) => s.player.id === id);
      return slot ? addCr(sum, calculateRetentionCostCr(slot.boughtPriceCr)) : sum;
    }, 0);
  }, [retainedIds, userFranchise]);

  const projectedMegaPurseCr = subCr(mode.startingPurseCr, retainedCostCr);
  const minSlotsAfterRetention = Math.max(
    0,
    mode.minSquadSize - retainedIds.length,
  );
  const minReserveNeededCr = roundCr(minSlotsAfterRetention * 0.2);
  const retentionValid = projectedMegaPurseCr >= minReserveNeededCr;

  const nextYear = career.currentYear + 1;
  const userWkCount = userFranchise ? getWicketkeeperCount(userFranchise) : 0;
  const userOvsCount = userFranchise ? getOverseasCount(userFranchise) : 0;
  const squadsReadyToSkip = allSquadsMeetMinimum(franchises, mode);
  const pendingOffers = incomingOffers.filter((o) => o.status === 'PENDING');

  const selectedTargetSlot =
    targetTeam?.squad.find((s) => s.player.id === targetPlayerId) ??
    targetTeam?.squad[0];
  const selectedUserSwapSlot =
    userFranchise?.squad.find((s) => s.player.id === offeredUserPlayerId) ??
    userFranchise?.squad[0];

  /* 1. CAREER COMPLETE GRAND FINALE (AFTER YEAR 16) */
  if (career.phase === 'CAREER_COMPLETE') {
    const userTitles = career.completedCycles.filter(
      (c) => c.championId === userFranchiseId,
    ).length;
    const bestFinish = career.completedCycles.reduce(
      (best, c) => Math.min(best, c.userFinishRank),
      franchises.length || 4,
    );

    return (
      <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
        <TopHudBar
          roomBadge={`16-Year Career Complete · Hall of Fame`}
          franchiseShortCode={userFranchise?.shortCode}
          franchiseAccentHex={userFranchise?.accentHex}
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
          <div className="mx-auto max-w-[1120px] space-y-5">
            <section className="neu-card-gold p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F5B82E]">
                  <Crown className="h-4 w-4" />
                  <span>16-Year Franchise Dynasty Concluded</span>
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-extrabold gold-metallic-text">
                  {userFranchise?.name ?? 'Your Franchise'} Legacy
                </h1>
                <p className="text-sm text-slate-300">
                  Completed all {career.maxYears} seasons across Mega Auctions, Mini-Auctions, Trades, and Title Defenses.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="neu-inset px-5 py-3 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Championships
                  </div>
                  <div className="font-mono-num text-3xl font-extrabold gold-metallic-text">
                    {userTitles}
                  </div>
                </div>
                <div className="neu-inset px-5 py-3 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Best Finish
                  </div>
                  <div className="font-mono-num text-3xl font-extrabold text-[#00E5FF]">
                    #{bestFinish}
                  </div>
                </div>
                <div className="neu-inset px-5 py-3 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Seasons Played
                  </div>
                  <div className="font-mono-num text-3xl font-extrabold text-white">
                    {career.completedCycles.length}/{career.maxYears}
                  </div>
                </div>
              </div>
            </section>

            <section className="neu-card p-5 overflow-x-auto">
              <h2 className="text-sm font-bold text-[#F5B82E] mb-3">
                16-Year Championship Ledger
              </h2>
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Year</th>
                    <th className="py-2 pr-3">Champion</th>
                    <th className="py-2 px-2 text-right">Your Rank</th>
                    <th className="py-2 px-3">Tournament MVP</th>
                    <th className="py-2 px-3">Orange Cap</th>
                    <th className="py-2 pl-3">Purple Cap</th>
                  </tr>
                </thead>
                <tbody>
                  {career.completedCycles.map((yr) => (
                    <tr
                      key={yr.year}
                      className={`border-b border-white/5 ${
                        yr.championId === userFranchiseId ? 'bg-[#F5B82E]/10' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono-num font-bold text-[#00E5FF]">
                        Yr {yr.year}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-white">
                        {yr.championName}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                        #{yr.userFinishRank}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {yr.mvpName
                          ? `${yr.mvpName} (${yr.mvpPoints.toFixed(0)}/1000)`
                          : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-orange-300">
                        {yr.orangeCapName ?? 'N/A'}
                      </td>
                      <td className="py-2.5 pl-3 text-purple-300">
                        {yr.purpleCapName ?? 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </div>

        <footer className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-3 sm:px-8">
          <div className="mx-auto max-w-[1120px] flex items-center justify-center">
            <button
              type="button"
              data-start="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onReturnToSetup();
              }}
              className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-8 py-2.5 text-sm font-extrabold"
            >
              <Home className="h-4 w-4" />
              <span>Start New 16-Year Career</span>
            </button>
          </div>
        </footer>
      </main>
    );
  }

  /* 2. 3-YEAR MEGA AUCTION RETENTION PORTAL (AFTER YEARS 3, 6, 9, 12, 15) */
  if (career.phase === 'MEGA_RETENTION') {
    const toggleRetain = (pid: string) => {
      soundEngine.playButtonTouch();
      setFeedback(null);
      setRetainedIds((prev) => {
        if (prev.includes(pid)) {
          return prev.filter((id) => id !== pid);
        }
        if (prev.length >= maxRetentions) {
          setFeedback({
            tone: 'ERROR',
            text: `Maximum ${maxRetentions} retentions allowed before Mega Auction.`,
          });
          return prev;
        }
        return [...prev, pid];
      });
    };

    const handleLaunchMega = () => {
      soundEngine.playButtonTouch();
      const res = onConfirmMegaRetentions(retainedIds);
      if (res.error) {
        setFeedback({ tone: 'ERROR', text: res.error });
      }
    };

    return (
      <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
        <TopHudBar
          roomBadge={`Year ${career.currentYear} Complete · Mega Retention`}
          purseRemainingCr={projectedMegaPurseCr}
          squadCount={retainedIds.length}
          maxSquadSize={mode.maxSquadSize}
          franchiseShortCode={userFranchise?.shortCode}
          franchiseAccentHex={userFranchise?.accentHex}
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
          <div className="mx-auto max-w-[1180px] space-y-5">
            <section className="neu-card-gold p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F5B82E]">
                  <Gavel className="h-4 w-4" />
                  <span>3-Year Cycle Reset · Year {nextYear} Mega Auction</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold gold-metallic-text">
                  Select Core Retentions (+20% Salary)
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Retain up to <strong className="text-white">{maxRetentions}</strong> players from your Year {career.currentYear} roster. Unretained stars return to the fresh Mega Auction pool and franchise purses reset to {formatCr(mode.startingPurseCr)}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="neu-inset px-4 py-2.5">
                  <div className="text-slate-400">Retained Slots</div>
                  <div className="font-mono-num text-lg font-extrabold text-[#00E5FF]">
                    {retainedIds.length}/{maxRetentions}
                  </div>
                </div>
                <div className="neu-inset px-4 py-2.5">
                  <div className="text-slate-400">Retention Cost</div>
                  <div className="font-mono-num text-lg font-extrabold text-[#F5B82E]">
                    {formatCr(retainedCostCr)}
                  </div>
                </div>
                <div className="neu-inset px-4 py-2.5">
                  <div className="text-slate-400">Mega Purse Left</div>
                  <div
                    className={`font-mono-num text-lg font-extrabold ${
                      retentionValid ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatCr(projectedMegaPurseCr)}
                  </div>
                </div>
              </div>
            </section>

            {feedback && (
              <div
                role="alert"
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                  feedback.tone === 'ERROR'
                    ? 'border-rose-500/45 bg-rose-950/45 text-rose-200'
                    : 'border-emerald-500/45 bg-emerald-950/45 text-emerald-200'
                }`}
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {userFranchise?.squad.map((slot) => {
                const isSelected = retainedIds.includes(slot.player.id);
                const retentionCost = calculateRetentionCostCr(slot.boughtPriceCr);
                const roleTag = getDisplayRoleTag(
                  slot.player.role,
                  slot.player.bowlingStyle,
                );
                const isCapt = slot.player.id === userFranchise.captainId;
                return (
                  <button
                    key={slot.player.id}
                    type="button"
                    onClick={() => toggleRetain(slot.player.id)}
                    className={`neu-press text-left p-4 space-y-2.5 transition-all ${
                      isSelected ? 'neu-card-gold border-[#F5B82E]' : 'neu-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                        >
                          {roleTag.label}
                        </span>
                        {slot.player.isOverseas && (
                          <span className="neu-inset px-1.5 py-0.5 text-[10px] font-bold text-[#00E5FF]">
                            OVS
                          </span>
                        )}
                        {isCapt && (
                          <span className="neu-pill px-1.5 py-0.5 text-[10px] font-bold text-[#F5B82E]">
                            C
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-[#F5B82E] bg-[#F5B82E] text-[#090D1A]'
                            : 'border-white/20 text-slate-500'
                        }`}
                      >
                        {isSelected ? <Check className="h-3.5 w-3.5" /> : <Lock className="h-3 w-3" />}
                      </span>
                    </div>

                    <div className="font-display text-xl font-bold text-white truncate">
                      {slot.player.name}
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="text-slate-400">
                        Paid: {formatCr(slot.boughtPriceCr)}
                      </span>
                      <span className="font-extrabold text-[#F5B82E]">
                        Retain: {formatCr(retentionCost)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>
          </div>
        </div>

        <footer className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-3 sm:px-8">
          <div className="mx-auto max-w-[1180px] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400 font-mono-num">
              Min Reserve Required for {minSlotsAfterRetention} slots: {formatCr(minReserveNeededCr)}
            </span>
            <button
              type="button"
              data-start="true"
              disabled={!retentionValid}
              onClick={handleLaunchMega}
              className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold disabled:opacity-40"
            >
              <Gavel className="h-4 w-4" />
              <span>Launch Year {nextYear} Mega Auction</span>
            </button>
          </div>
        </footer>
      </main>
    );
  }

  /* 3. REGULAR OFF-SEASON HUB (RELEASES + TRADES + MINI-AUCTION) */
  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`Year ${career.currentYear} Off-Season · Year ${nextYear} Prep`}
        purseRemainingCr={userFranchise?.purseRemainingCr}
        squadCount={userFranchise?.squad.length}
        maxSquadSize={mode.maxSquadSize}
        franchiseShortCode={userFranchise?.shortCode}
        franchiseAccentHex={userFranchise?.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1200px] space-y-5">
          {/* Header Banner & Sub-Tabs */}
          <section className="neu-card-highlight p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#00E5FF]">
                <ArrowLeftRight className="h-4 w-4" />
                <span>Off-Season Trade &amp; Retention Window</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold gold-metallic-text">
                Year {career.currentYear} → Year {nextYear} Roster Control
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-slate-300 pt-1">
                <span>
                  Squad:{' '}
                  <strong className="text-white">
                    {userFranchise?.squad.length ?? 0}/{mode.maxSquadSize}
                  </strong>{' '}
                  (Min {mode.minSquadSize})
                </span>
                <span>
                  Overseas:{' '}
                  <strong className="text-[#00E5FF]">
                    {userOvsCount}/{mode.maxOverseasSquad}
                  </strong>
                </span>
                <span className={userWkCount >= 1 ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                  {userWkCount >= 1 ? `WK: ${userWkCount} (OK)` : 'Need 1 WK!'}
                </span>
                <span>
                  Mini-Auction Pool: <strong className="text-[#F5B82E]">{releasedPlayers.length} Released Stars</strong>
                </span>
              </div>
            </div>

            <div className="neu-inset inline-flex items-center gap-1 p-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setTab('RELEASES');
                }}
                className={`neu-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold ${
                  tab === 'RELEASES'
                    ? 'bg-[#00E5FF] text-[#090D1A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Squad Releases</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setTab('TRADES');
                }}
                className={`neu-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold ${
                  tab === 'TRADES'
                    ? 'bg-[#F5B82E] text-[#090D1A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Trade Window ({pendingOffers.length})</span>
              </button>
            </div>
          </section>

          {feedback && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                feedback.tone === 'ERROR'
                  ? 'border-rose-500/45 bg-rose-950/45 text-rose-200'
                  : 'border-emerald-500/45 bg-emerald-950/45 text-emerald-200'
              }`}
            >
              {feedback.tone === 'ERROR' ? (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* TAB 1: SQUAD RELEASES */}
          {tab === 'RELEASES' && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {userFranchise?.squad.map((slot) => {
                const roleTag = getDisplayRoleTag(
                  slot.player.role,
                  slot.player.bowlingStyle,
                );
                const isCapt = slot.player.id === userFranchise.captainId;
                return (
                  <div key={slot.player.id} className="neu-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                        >
                          {roleTag.label}
                        </span>
                        {slot.player.isOverseas && (
                          <span className="neu-inset px-1.5 py-0.5 text-[10px] font-bold text-[#00E5FF]">
                            OVS
                          </span>
                        )}
                        {isCapt && (
                          <span className="neu-pill px-1.5 py-0.5 text-[10px] font-bold text-[#F5B82E]">
                            C
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num text-sm font-extrabold text-[#F5B82E]">
                        {formatCr(slot.boughtPriceCr)}
                      </span>
                    </div>

                    <div className="font-display text-xl font-bold text-white truncate">
                      {slot.player.name}
                    </div>

                    <button
                      type="button"
                      disabled={userFranchise.squad.length <= 2}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        const res = onReleasePlayer(slot.player.id);
                        if (res.error) {
                          setFeedback({ tone: 'ERROR', text: res.error });
                        } else {
                          setFeedback({
                            tone: 'SUCCESS',
                            text: `Released ${slot.player.name} (+${formatCr(slot.boughtPriceCr)} purse refund).`,
                          });
                        }
                      }}
                      className="neu-inset neu-press w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-300 hover:border-rose-500/60 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Release (+{formatCr(slot.boughtPriceCr)})</span>
                    </button>
                  </div>
                );
              })}
            </section>
          )}

          {/* TAB 2: TRADE WINDOW */}
          {tab === 'TRADES' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Incoming AI Offers */}
              <section className="lg:col-span-6 neu-card p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#F5B82E] flex items-center gap-2">
                  <Award className="h-4 w-4" />
                  <span>Incoming Franchise Offers ({pendingOffers.length})</span>
                </h2>
                {incomingOffers.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No incoming offers this window — propose a custom trade on the right.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto neu-scroll pr-1">
                    {incomingOffers.map((offer) => (
                      <div key={offer.id} className="neu-inset p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded px-2 py-0.5 font-display text-xs font-extrabold text-white"
                            style={{ backgroundColor: offer.fromAccentHex }}
                          >
                            {offer.fromShortCode} · {offer.fromFranchiseName}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
                            {offer.offerType === 'ALL_CASH' ? 'All-Cash Deal' : 'Player Swap'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300">{offer.rationale}</p>

                        <div className="text-xs font-mono-num text-white bg-[#090D1A]/70 rounded-lg p-2.5 space-y-1">
                          <div>
                            They Want: <strong className="text-rose-300">{offer.requestedPlayerName}</strong> ({offer.requestedPlayerRole})
                          </div>
                          {offer.offerType === 'PLAYER_SWAP' && offer.offeredPlayerName && (
                            <div>
                              You Receive: <strong className="text-emerald-300">{offer.offeredPlayerName}</strong> ({offer.offeredPlayerRole})
                              {offer.cashAmountCr !== 0 && (
                                <span className="text-[#F5B82E]">
                                  {' '}
                                  {offer.cashAmountCr > 0
                                    ? `+ ${formatCr(offer.cashAmountCr)} Cash`
                                    : `(Pay ${formatCr(Math.abs(offer.cashAmountCr))})`}
                                </span>
                              )}
                            </div>
                          )}
                          {offer.offerType === 'ALL_CASH' && (
                            <div>
                              Cash Offered: <strong className="text-[#F5B82E]">{formatCr(offer.cashAmountCr)}</strong>
                            </div>
                          )}
                        </div>

                        {offer.status === 'PENDING' ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                const res = onRespondOffer(offer, true);
                                setFeedback({
                                  tone: res.accepted ? 'SUCCESS' : 'ERROR',
                                  text: res.accepted
                                    ? `Trade Completed with ${offer.fromShortCode}!`
                                    : res.error ?? 'Trade failed.',
                                });
                              }}
                              className="gold-metallic-btn neu-press flex-1 rounded-lg py-2 text-xs font-extrabold"
                            >
                              Accept Deal
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                onRespondOffer(offer, false);
                              }}
                              className="neu-card neu-press flex-1 rounded-lg py-2 text-xs font-bold text-slate-300"
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <div
                            className={`text-xs font-bold ${
                              offer.status === 'ACCEPTED'
                                ? 'text-emerald-400'
                                : 'text-slate-500'
                            }`}
                          >
                            Status: {offer.status}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Propose Trade */}
              <section className="lg:col-span-6 neu-card p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#00E5FF] flex items-center gap-2">
                  <Trophy className="h-4 w-4" />
                  <span>Propose Custom Trade</span>
                </h2>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">
                      1. Target Franchise
                    </label>
                    <select
                      aria-label="Target Franchise"
                      value={targetTeam?.id ?? ''}
                      onChange={(e) => {
                        const nextTeamId = e.target.value;
                        setTargetTeamId(nextTeamId);
                        const nextTeam = rivalFranchises.find((f) => f.id === nextTeamId);
                        setTargetPlayerId(nextTeam?.squad[0]?.player.id ?? '');
                      }}
                      className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 text-white font-semibold"
                    >
                      {rivalFranchises.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.shortCode}) · Purse {formatCr(f.purseRemainingCr)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">
                      2. Target Player
                    </label>
                    <select
                      aria-label="Target Player"
                      value={selectedTargetSlot?.player.id ?? ''}
                      onChange={(e) => setTargetPlayerId(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 text-white font-semibold"
                    >
                      {targetTeam?.squad.map((s) => (
                        <option key={s.player.id} value={s.player.id}>
                          {s.player.name} ({s.player.role}) · Paid {formatCr(s.boughtPriceCr)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOfferType('ALL_CASH')}
                      className={`neu-press rounded-lg py-2 font-bold ${
                        offerType === 'ALL_CASH'
                          ? 'bg-[#00E5FF] text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      All-Cash Bid
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferType('PLAYER_SWAP')}
                      className={`neu-press rounded-lg py-2 font-bold ${
                        offerType === 'PLAYER_SWAP'
                          ? 'bg-[#F5B82E] text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      Player Swap + Cash
                    </button>
                  </div>

                  {offerType === 'PLAYER_SWAP' && userFranchise && (
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">
                        3. Your Player Offered in Swap
                      </label>
                      <select
                        aria-label="Your Swap Player"
                        value={selectedUserSwapSlot?.player.id ?? ''}
                        onChange={(e) => setOfferedUserPlayerId(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 text-white font-semibold"
                      >
                        {userFranchise.squad.map((s) => (
                          <option key={s.player.id} value={s.player.id}>
                            {s.player.name} ({s.player.role}) · {formatCr(s.boughtPriceCr)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">
                      {offerType === 'ALL_CASH'
                        ? 'Cash Offer (Cr)'
                        : 'Cash Top-Up You Pay (+ve Cr) / Receive (-ve Cr)'}
                    </label>
                    <input
                      type="number"
                      aria-label="Trade Cash Amount Cr"
                      step={0.25}
                      value={cashOfferCr}
                      onChange={(e) => setCashOfferCr(Number(e.target.value) || 0)}
                      className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 font-mono-num text-white font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!targetTeam || !selectedTargetSlot}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      if (!targetTeam || !selectedTargetSlot) return;
                      const res = onProposeTrade({
                        targetFranchiseId: targetTeam.id,
                        targetPlayerId: selectedTargetSlot.player.id,
                        offerType,
                        offeredUserPlayerId: selectedUserSwapSlot?.player.id,
                        cashOfferCr,
                      });
                      setFeedback({
                        tone: res.accepted ? 'SUCCESS' : 'ERROR',
                        text: res.message,
                      });
                    }}
                    className="gold-metallic-btn neu-press w-full rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-40"
                  >
                    Send Trade Proposal
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Pinned Footer Actions */}
      <footer className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-[1200px] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Purse: <strong className="font-mono-num text-[#F5B82E]">{formatCr(userFranchise?.purseRemainingCr ?? 0)}</strong>
            {!squadsReadyToSkip && (
              <span className="ml-2 text-amber-300">
                · Mini-Auction required to fill open squad/WK gaps
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {squadsReadyToSkip && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onSkipToNextSeason();
                }}
                className="neu-card neu-press inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#00E5FF]/50 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#00E5FF]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Skip Mini-Auction &amp; Start Year {nextYear}</span>
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onStartMiniAuction();
              }}
              className="gold-metallic-btn neu-press inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-xs sm:text-sm font-extrabold"
            >
              <Gavel className="h-4 w-4" />
              <span>Enter Year {nextYear} Mini-Auction</span>
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
};
