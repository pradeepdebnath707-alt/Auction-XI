import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Crown,
  Flame,
  Gavel,
  Home,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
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
  DYNASTY_MAX_RETENTIONS,
  DYNASTY_MEGA_PURSE_CAP_CR,
  calculateDynastyRetentionSlabCr,
  validateDynastyMegaRetentions,
} from '../engine/careerDynastyEngine';
import {
  calculateRetentionCostCr,
  evaluateUserSellProposal,
  evaluateUserTradeProposal,
  generateTransferBlockCounterOffers,
  getMaxRetentionSlots,
} from '../engine/careerEngine';
import { sanitizeDisplayAbilities } from '../engine/playerLoader';
import {
  AcquiredPlayer,
  CareerState,
  Franchise,
  Player,
  PlayerSeasonPerformance,
  RoomConfig,
  TradeOffer,
  TradeOfferType,
  resolveModeSpec,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { UndoToast } from './BattingOrderDragControls';
import { TopHudBar } from './GameHudChrome';
import {
  RankOvrPill,
  StatsViewMode,
  getPlayerDisplayStatLines,
} from './PlayerRankMeta';
import { getDisplayRoleTag } from './StadiumIcons';

interface OffseasonCareerScreenProps {
  career: CareerState;
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  releasedPlayers: Player[];
  incomingOffers: TradeOffer[];
  seasonPerformances?: Record<string, PlayerSeasonPerformance>;
  onReleasePlayer: (playerId: string) => {
    error: string | null;
    releasedSlot?: AcquiredPlayer | null;
  };
  onUndoReleasePlayer?: (slot: AcquiredPlayer) => void;
  onRespondOffer: (
    offer: TradeOffer,
    accept: boolean,
  ) => { accepted: boolean; error: string | null };
  onProposeTrade: (params: {
    targetFranchiseId: string;
    targetPlayerId: string;
    offerType: TradeOfferType;
    offeredUserPlayerId?: string;
    offeredUserPlayerIds?: string[];
    cashOfferCr: number;
  }) => { accepted: boolean; message: string };
  onProposeSellOffer?: (params: {
    buyerFranchiseId: string;
    sellPlayerId: string;
    offerType: TradeOfferType;
    requestedRivalPlayerIds?: string[];
    cashAskCr: number;
  }) => { accepted: boolean; message: string };
  onStartMiniAuction: () => void;
  onSkipToNextSeason: () => void;
  onConfirmMegaRetentions: (retainedPlayerIds: string[]) => { error: string | null };
  onReturnToSetup: () => void;
  isCareerDynasty?: boolean;
}

type OffseasonTab = 'RELEASES' | 'TRADES';

export const OffseasonCareerScreen: React.FC<OffseasonCareerScreenProps> = ({
  career,
  config,
  franchises,
  userFranchiseId,
  releasedPlayers,
  incomingOffers,
  seasonPerformances,
  onReleasePlayer,
  onUndoReleasePlayer,
  onRespondOffer,
  onProposeTrade,
  onProposeSellOffer,
  onStartMiniAuction,
  onSkipToNextSeason,
  onConfirmMegaRetentions,
  onReturnToSetup,
  isCareerDynasty = false,
}) => {
  const mode = resolveModeSpec(config);
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];
  const rivalFranchises = franchises.filter((f) => f.id !== userFranchiseId);

  const [tab, setTab] = useState<OffseasonTab>('RELEASES');
  const [statsView, setStatsView] = useState<StatsViewMode>('2026');
  const [showDynastyLedger, setShowDynastyLedger] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    tone: 'SUCCESS' | 'ERROR';
    text: string;
  } | null>(null);
  const [hoveredReleaseId, setHoveredReleaseId] = useState<string | null>(null);
  const [swipedReleaseId, setSwipedReleaseId] = useState<string | null>(null);
  const [collapsingReleaseIds, setCollapsingReleaseIds] = useState<Record<string, boolean>>({});
  const [undoReleaseSlot, setUndoReleaseSlot] = useState<AcquiredPlayer | null>(null);
  const releaseTimersRef = useRef<Record<string, number>>({});
  const releasePointerRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    swiped: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      Object.values(releaseTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const commitRelease = (slot: AcquiredPlayer) => {
    if (releaseTimersRef.current[slot.player.id]) {
      window.clearTimeout(releaseTimersRef.current[slot.player.id]);
      delete releaseTimersRef.current[slot.player.id];
    }
    setCollapsingReleaseIds((prev) => {
      const copy = { ...prev };
      delete copy[slot.player.id];
      return copy;
    });
    const res = onReleasePlayer(slot.player.id);
    if (res.error) {
      setFeedback({ tone: 'ERROR', text: res.error });
    } else {
      setFeedback({
        tone: 'SUCCESS',
        text: `Released ${slot.player.name} (+${formatCr(slot.boughtPriceCr)} purse refund).`,
      });
      setUndoReleaseSlot(res.releasedSlot ?? slot);
    }
  };

  const triggerCollapseRelease = (slot: AcquiredPlayer) => {
    if (collapsingReleaseIds[slot.player.id]) return;
    if (!userFranchise || userFranchise.squad.length <= 2) return;
    if (slot.player.id === userFranchise.captainId) {
      setFeedback({
        tone: 'ERROR',
        text: 'Cannot release your locked Season Captain [C].',
      });
      return;
    }
    setSwipedReleaseId(null);
    setCollapsingReleaseIds((prev) => ({ ...prev, [slot.player.id]: true }));
    releaseTimersRef.current[slot.player.id] = window.setTimeout(() => {
      commitRelease(slot);
    }, 280);
  };

  // War Room TRADE OFF (Transfer Block + AI Counter-Offers) state
  const [transferBlockIds, setTransferBlockIds] = useState<string[]>([]);
  const [blockCounterOffers, setBlockCounterOffers] = useState<TradeOffer[]>([]);

  // War Room TRADE GET (Target Rival Star — up to 2 Players + Cash) state
  const [targetTeamId, setTargetTeamId] = useState<string>(
    () => rivalFranchises[0]?.id ?? '',
  );
  const targetTeam =
    rivalFranchises.find((f) => f.id === targetTeamId) ?? rivalFranchises[0];

  const [composerMode, setComposerMode] = useState<'BUY' | 'SELL'>('BUY');
  const [targetPlayerId, setTargetPlayerId] = useState<string>(
    () => targetTeam?.squad[0]?.player.id ?? '',
  );
  const [sellPlayerId, setSellPlayerId] = useState<string>(
    () => userFranchise?.squad[0]?.player.id ?? '',
  );
  const [offerType, setOfferType] = useState<TradeOfferType>('ALL_CASH');
  const [offeredUserPlayerIds, setOfferedUserPlayerIds] = useState<string[]>(() =>
    userFranchise?.squad[0]?.player.id ? [userFranchise.squad[0].player.id] : [],
  );
  const [requestedRivalPlayerIds, setRequestedRivalPlayerIds] = useState<string[]>(() =>
    targetTeam?.squad[0]?.player.id ? [targetTeam.squad[0].player.id] : [],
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
  const pendingIncomingOffers = incomingOffers.filter((o) => o.status === 'PENDING');
  const pendingBlockOffers = blockCounterOffers.filter((o) => o.status === 'PENDING');
  const totalPendingOffersCount =
    pendingIncomingOffers.length + pendingBlockOffers.length;

  const selectedTargetSlot =
    targetTeam?.squad.find((s) => s.player.id === targetPlayerId) ??
    targetTeam?.squad[0];

  const selectedSellSlot =
    userFranchise?.squad.find((s) => s.player.id === sellPlayerId) ??
    userFranchise?.squad[0];

  const validOfferedUserIds = useMemo(() => {
    if (!userFranchise) return [];
    const owned = new Set(userFranchise.squad.map((s) => s.player.id));
    return offeredUserPlayerIds.filter((id) => owned.has(id)).slice(0, 2);
  }, [offeredUserPlayerIds, userFranchise]);

  const validRequestedRivalIds = useMemo(() => {
    if (!targetTeam) return [];
    const owned = new Set(targetTeam.squad.map((s) => s.player.id));
    return requestedRivalPlayerIds.filter((id) => owned.has(id)).slice(0, 2);
  }, [requestedRivalPlayerIds, targetTeam]);

  const tradeEvaluation = useMemo(() => {
    if (!targetTeam) return null;
    if (composerMode === 'SELL') {
      if (!selectedSellSlot) return null;
      return evaluateUserSellProposal({
        franchises,
        userFranchiseId,
        buyerFranchiseId: targetTeam.id,
        sellPlayerId: selectedSellSlot.player.id,
        offerType,
        requestedRivalPlayerIds: validRequestedRivalIds,
        cashAskCr: offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr,
        mode,
        seasonPerformances,
      });
    }
    if (!selectedTargetSlot) return null;
    return evaluateUserTradeProposal({
      franchises,
      userFranchiseId,
      targetFranchiseId: targetTeam.id,
      targetPlayerId: selectedTargetSlot.player.id,
      offerType,
      offeredUserPlayerId: validOfferedUserIds[0],
      offeredUserPlayerIds: validOfferedUserIds,
      cashOfferCr: offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr,
      mode,
      seasonPerformances,
    });
  }, [
    composerMode,
    franchises,
    userFranchiseId,
    targetTeam,
    selectedTargetSlot,
    selectedSellSlot,
    offerType,
    validOfferedUserIds,
    validRequestedRivalIds,
    cashOfferCr,
    mode,
    seasonPerformances,
  ]);

  const fairnessChipClass = (badge?: 'STEAL' | 'FAIR' | 'LOWBALL') => {
    if (badge === 'STEAL') {
      return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200';
    }
    if (badge === 'FAIR') {
      return 'border-[#F5B82E]/50 bg-[#F5B82E]/20 text-[#F5B82E]';
    }
    return 'border-rose-400/50 bg-rose-500/20 text-rose-200';
  };

  /* 1. CAREER COMPLETE GRAND FINALE (AFTER FINAL YEAR) */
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
          roomBadge={`${career.maxYears}-Year Career Complete · Hall of Fame`}
          franchiseShortCode={userFranchise?.shortCode}
          franchiseAccentHex={userFranchise?.accentHex}
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
          <div className="mx-auto max-w-[1120px] space-y-5">
            <section className="neu-card-gold p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F5B82E]">
                  <Crown className="h-4 w-4" />
                  <span>{career.maxYears}-Year Franchise Dynasty Concluded</span>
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
                {career.maxYears}-Year Championship Ledger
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
              <span>Start New {career.maxYears}-Year Career</span>
            </button>
          </div>
        </footer>
      </main>
    );
  }

  /* 2. 3-YEAR MEGA AUCTION RETENTION PORTAL (AFTER YEARS 3, 6, 9, 12, 15) */
  if (career.phase === 'MEGA_RETENTION') {
    const effectiveMaxRetentions = isCareerDynasty ? DYNASTY_MAX_RETENTIONS : maxRetentions;
    const effectivePurseCapCr = isCareerDynasty ? DYNASTY_MEGA_PURSE_CAP_CR : mode.startingPurseCr;
    const dynastyValidation = isCareerDynasty
      ? validateDynastyMegaRetentions(retainedIds, userFranchise?.squad ?? [])
      : null;
    const effectiveRetainedCostCr = dynastyValidation ? dynastyValidation.totalCostCr : retainedCostCr;
    const effectiveProjectedPurseCr = dynastyValidation
      ? dynastyValidation.remainingPurseCr
      : projectedMegaPurseCr;
    const effectiveRetentionValid = dynastyValidation ? dynastyValidation.valid : retentionValid;

    const toggleRetain = (pid: string) => {
      soundEngine.playButtonTouch();
      setFeedback(null);
      setRetainedIds((prev) => {
        if (prev.includes(pid)) {
          return prev.filter((id) => id !== pid);
        }
        if (prev.length >= effectiveMaxRetentions) {
          setFeedback({
            tone: 'ERROR',
            text: `Maximum ${effectiveMaxRetentions} retentions allowed before Mega Auction.`,
          });
          return prev;
        }
        if (isCareerDynasty) {
          const previewNext = validateDynastyMegaRetentions(
            [...prev, pid],
            userFranchise?.squad ?? [],
          );
          if (!previewNext.valid && previewNext.error) {
            setFeedback({ tone: 'ERROR', text: previewNext.error });
          }
        }
        return [...prev, pid];
      });
    };

    const handleLaunchMega = () => {
      soundEngine.playButtonTouch();
      if (isCareerDynasty && dynastyValidation && !dynastyValidation.valid) {
        setFeedback({ tone: 'ERROR', text: dynastyValidation.error ?? 'Over ₹100 Cr cap.' });
        return;
      }
      const res = onConfirmMegaRetentions(retainedIds);
      if (res.error) {
        setFeedback({ tone: 'ERROR', text: res.error });
      }
    };

    return (
      <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
        <TopHudBar
          roomBadge={`Year ${career.currentYear} Complete · Mega Retention`}
          purseRemainingCr={effectiveProjectedPurseCr}
          squadCount={retainedIds.length}
          maxSquadSize={mode.maxSquadSize}
          franchiseShortCode={userFranchise?.shortCode}
          franchiseAccentHex={userFranchise?.accentHex}
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8 safe-area-pb">
          <div className="mx-auto max-w-[1180px] space-y-5">
            <section className="neu-card-gold p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#F5B82E]">
                  <Gavel className="h-4 w-4" />
                  <span>
                    {isCareerDynasty
                      ? `Dynasty Mega Reset · Year ${nextYear} Expansion Auction`
                      : `3-Year Cycle Reset · Year ${nextYear} Mega Auction`}
                  </span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold gold-metallic-text">
                  {isCareerDynasty
                    ? 'Select Core Retentions (₹21 Cr / ₹18 Cr Slabs)'
                    : 'Select Core Retentions (+20% Salary)'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  {isCareerDynasty ? (
                    <>
                      Strict <strong className="text-white">₹{DYNASTY_MEGA_PURSE_CAP_CR} Cr</strong> Mega Auction cap: <strong className="text-[#F5B82E]">Tier 1 = ₹21 Cr</strong>, every additional slot = <strong className="text-[#F5B82E]">₹18 Cr</strong>. Target 16–17 players total.
                    </>
                  ) : (
                    <>
                      Retain up to <strong className="text-white">{maxRetentions}</strong> players from your Year {career.currentYear} roster. Unretained stars return to the fresh Mega Auction pool and franchise purses reset to {formatCr(mode.startingPurseCr)}.
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="neu-inset px-4 py-2.5">
                  <div className="text-slate-400">Retained Slots</div>
                  <div className="font-mono-num text-lg font-extrabold text-[#00E5FF]">
                    {retainedIds.length}/{effectiveMaxRetentions}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-400">Retention Fees (INR)</div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#F5B82E] tabular-nums">
                    {formatCr(effectiveRetainedCostCr)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-400">Official Purse Left</div>
                  <div
                    className={`font-mono-num text-base sm:text-lg font-extrabold tabular-nums ${
                      effectiveRetentionValid ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatCr(effectiveProjectedPurseCr)}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 tabular-nums">
                    Mega Cap: {formatCr(effectivePurseCapCr)}
                  </div>
                </div>
              </div>
            </section>

            {career.expansionLog && career.expansionLog.length > 0 && (
              <div className="rounded-xl border border-purple-400/35 bg-[#1B1033]/85 px-4 py-2.5 text-xs font-semibold text-purple-100 flex items-center justify-between gap-2">
                <span>
                  Expansion Bulletin: {career.expansionLog[career.expansionLog.length - 1]}
                </span>
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#F5B82E] shrink-0">
                  Yr {career.currentYear}/{career.maxYears}
                </span>
              </div>
            )}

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

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Inspect Player Ratings &amp; Records:
              </span>
              <div className="neu-inset inline-flex items-center gap-1 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setStatsView('2026');
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    statsView === '2026'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  2026 Base
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setStatsView('CAREER');
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    statsView === 'CAREER'
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Career Stats
                </button>
              </div>
            </div>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {userFranchise?.squad.map((slot) => {
                const slotIdx = retainedIds.indexOf(slot.player.id);
                const isSelected = slotIdx >= 0;
                const retentionCost = isCareerDynasty
                  ? calculateDynastyRetentionSlabCr(isSelected ? slotIdx : retainedIds.length)
                  : calculateRetentionCostCr(slot.boughtPriceCr);
                const roleTag = getDisplayRoleTag(
                  slot.player.role,
                  slot.player.bowlingStyle,
                );
                const isCapt = slot.player.id === userFranchise.captainId;
                const statLines = getPlayerDisplayStatLines(slot.player, statsView);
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
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                        >
                          {roleTag.label}
                        </span>
                        <RankOvrPill player={slot.player} compact />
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
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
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

                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      {statLines.slice(0, 3).map((st) => (
                        <div key={st.label} className="neu-inset px-2 py-1">
                          <div className="text-slate-400 truncate">{st.label}</div>
                          <div className="font-mono-num font-bold text-slate-100">{st.value}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="text-slate-400">
                        {isCareerDynasty
                          ? isSelected
                            ? `Slab: ${slotIdx === 0 ? 'Tier 1' : 'Tier 2'}`
                            : 'Click to Retain'
                          : `Paid: ${formatCr(slot.boughtPriceCr)}`}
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

        <footer className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-3 sm:px-8 safe-area-pb">
          <div className="mx-auto max-w-[1180px] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400 font-mono-num">
              {isCareerDynasty
                ? `Mega Cap: ₹${DYNASTY_MEGA_PURSE_CAP_CR} Cr · Fees: ${formatCr(effectiveRetainedCostCr)}`
                : `Min Reserve Required for ${minSlotsAfterRetention} slots: ${formatCr(minReserveNeededCr)}`}
            </span>
            <button
              type="button"
              data-start="true"
              disabled={!effectiveRetentionValid}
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="neu-inset inline-flex items-center gap-1 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setStatsView('2026');
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                    statsView === '2026'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  2026 Base
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setStatsView('CAREER');
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                    statsView === 'CAREER'
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Career
                </button>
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
                  <span>War Room ({totalPendingOffersCount})</span>
                </button>
              </div>
            </div>
          </section>

          {career.expansionLog && career.expansionLog.length > 0 && (
            <div className="rounded-xl border border-purple-400/35 bg-[#1B1033]/85 px-4 py-2.5 text-xs font-semibold text-purple-100 flex items-center justify-between gap-2">
              <span>
                League Expansion Bulletin: {career.expansionLog[career.expansionLog.length - 1]}
              </span>
              <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#F5B82E] shrink-0">
                Yr {career.currentYear}/{career.maxYears}
              </span>
            </div>
          )}

          {career.completedCycles.length > 0 && (
            <section className="neu-card px-4 py-3 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowDynastyLedger((prev) => !prev);
                }}
                aria-expanded={showDynastyLedger}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#F5B82E]">
                  <Crown className="h-4 w-4" />
                  <span>
                    {career.maxYears}-Year Dynasty Timeline ({career.completedCycles.length}/{career.maxYears} Seasons Completed)
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-200">
                  <span>{showDynastyLedger ? 'Hide Archive' : 'Inspect Archive'}</span>
                  {showDynastyLedger ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {showDynastyLedger && (
                <div className="max-h-52 overflow-y-auto neu-scroll border-t border-white/10 pt-2">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                        <th className="py-1.5 pr-2">Yr</th>
                        <th className="py-1.5 pr-3">Champion</th>
                        <th className="py-1.5 px-2 text-right">Rank</th>
                        <th className="py-1.5 px-2">MVP</th>
                        <th className="py-1.5 pl-2">Orange / Purple</th>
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
                          <td className="py-1.5 pr-2 font-mono-num font-bold text-[#00E5FF]">
                            Yr {yr.year}
                          </td>
                          <td className="py-1.5 pr-3 font-semibold text-white">
                            {yr.championName}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono-num text-slate-300">
                            #{yr.userFinishRank}
                          </td>
                          <td className="py-1.5 px-2 text-slate-200">
                            {yr.mvpName ?? 'N/A'}
                          </td>
                          <td className="py-1.5 pl-2 text-slate-300">
                            <span className="text-orange-300">{yr.orangeCapName ?? '—'}</span>
                            {' · '}
                            <span className="text-purple-300">{yr.purpleCapName ?? '—'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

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

          {/* TAB 1: SQUAD RELEASES WITH CAROUSEL DEPTH & COLLAPSE-DELETE */}
          {tab === 'RELEASES' && (
            <section
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
              onMouseLeave={() => setHoveredReleaseId(null)}
            >
              {userFranchise?.squad.map((slot) => {
                const roleTag = getDisplayRoleTag(
                  slot.player.role,
                  slot.player.bowlingStyle,
                );
                const isCapt = slot.player.id === userFranchise.captainId;
                const statLines = getPlayerDisplayStatLines(slot.player, statsView);
                const abilities = sanitizeDisplayAbilities(slot.player.abilities, slot.player);
                const isCollapsing = Boolean(collapsingReleaseIds[slot.player.id]);
                const isDepthActive = hoveredReleaseId === slot.player.id;
                const isRecessed = hoveredReleaseId !== null && !isDepthActive;
                const isSwipedOpen = swipedReleaseId === slot.player.id;
                return (
                  <div
                    key={slot.player.id}
                    onMouseEnter={() => setHoveredReleaseId(slot.player.id)}
                    onTransitionEnd={(e) => {
                      if (isCollapsing && e.propertyName === 'max-height') {
                        commitRelease(slot);
                      }
                    }}
                    className={`collapse-delete-item carousel-depth-card relative rounded-2xl overflow-hidden border border-white/[0.06] ${
                      isCollapsing
                        ? 'is-collapsing'
                        : isDepthActive
                          ? 'is-depth-active'
                          : isRecessed
                            ? 'is-recessed'
                            : ''
                    }`}
                  >
                    {/* Slide-out Quick Release Drawer (Revealed on Drag-Left) */}
                    {!isCapt && (
                      <div
                        aria-hidden={!isSwipedOpen}
                        className={`absolute inset-y-0 right-0 flex items-center bg-gradient-to-l from-rose-950/95 via-rose-900/80 to-transparent pl-8 pr-3 z-0 transition-opacity duration-150 ${
                          isSwipedOpen
                            ? 'opacity-100 pointer-events-auto'
                            : 'opacity-0 pointer-events-none'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={userFranchise.squad.length <= 2}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            triggerCollapseRelease(slot);
                          }}
                          className="inline-flex flex-col items-center justify-center gap-1 rounded-xl border border-rose-400/60 bg-rose-600/85 px-3 py-2 text-[10px] font-extrabold text-white shadow-lg hover:bg-rose-500 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>RELEASE</span>
                        </button>
                      </div>
                    )}

                    {/* Foreground Card Surface */}
                    <div
                      onPointerDown={(e) => {
                        if (isCapt) return;
                        if ((e.target as HTMLElement | null)?.closest('button')) return;
                        releasePointerRef.current = {
                          id: slot.player.id,
                          pointerId: e.pointerId,
                          startX: e.clientX,
                          startY: e.clientY,
                          swiped: false,
                        };
                      }}
                      onPointerMove={(e) => {
                        const p = releasePointerRef.current;
                        if (!p || p.pointerId !== e.pointerId || p.id !== slot.player.id) return;
                        const dx = e.clientX - p.startX;
                        const dy = e.clientY - p.startY;
                        if (dx < -28 && Math.abs(dx) > Math.abs(dy)) {
                          p.swiped = true;
                          setSwipedReleaseId(slot.player.id);
                        } else if (dx > 24 && Math.abs(dx) > Math.abs(dy)) {
                          p.swiped = true;
                          setSwipedReleaseId((prev) => (prev === slot.player.id ? null : prev));
                        }
                      }}
                      onPointerUp={() => {
                        releasePointerRef.current = null;
                      }}
                      onPointerCancel={() => {
                        releasePointerRef.current = null;
                      }}
                      style={{
                        transform: isSwipedOpen
                          ? 'translate3d(-96px, 0px, 0px)'
                          : 'translate3d(0px, 0px, 0px)',
                        touchAction: 'pan-y',
                      }}
                      className="spring-reorder-item relative z-10 neu-card p-4 space-y-2.5 h-full"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                          >
                            {roleTag.label}
                          </span>
                          <RankOvrPill player={slot.player} compact />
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
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-mono-num text-sm font-extrabold text-[#F5B82E]">
                            {formatCr(slot.boughtPriceCr)}
                          </span>
                          {!isCapt && (
                            <button
                              type="button"
                              aria-label={`Swipe release drawer for ${slot.player.name}`}
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                setSwipedReleaseId((prev) =>
                                  prev === slot.player.id ? null : slot.player.id,
                                );
                              }}
                              className="inline-flex h-6 w-5 items-center justify-center rounded text-slate-400 hover:text-rose-300"
                              title="Reveal swipe release"
                            >
                              <ChevronLeft
                                className={`h-3.5 w-3.5 transition-transform ${
                                  isSwipedOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="font-display text-xl font-bold text-white truncate">
                        {slot.player.name}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                        {statLines.slice(0, 3).map((st) => (
                          <div key={st.label} className="neu-inset px-2 py-1">
                            <div className="text-slate-400 truncate">{st.label}</div>
                            <div className="font-mono-num font-bold text-slate-100">{st.value}</div>
                          </div>
                        ))}
                      </div>

                      {abilities.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {abilities.slice(0, 2).map((ab) => (
                            <span
                              key={ab}
                              className="rounded border border-purple-400/25 bg-[#1B1033]/80 px-1.5 py-0.5 text-[10px] text-purple-200"
                            >
                              {ab}
                            </span>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={userFranchise.squad.length <= 2 || isCapt}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          triggerCollapseRelease(slot);
                        }}
                        className="neu-inset neu-press w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-300 hover:border-rose-500/60 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>
                          {isCapt
                            ? 'Captain Locked'
                            : `Release (+${formatCr(slot.boughtPriceCr)})`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* TAB 2: WAR ROOM TRADE HUB */}
          {tab === 'TRADES' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* LEFT WING: TRADE OFF (Transfer Block + Counter-Offers + Incoming Offers) */}
              <section className="lg:col-span-6 neu-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#F5B82E] flex items-center gap-2">
                    <Flame className="h-4 w-4" />
                    <span>TRADE OFF · Transfer Block &amp; Incoming Offers</span>
                  </h2>
                  <span className="font-mono-num text-[11px] font-bold text-purple-200">
                    Listed: {transferBlockIds.length}/4
                  </span>
                </div>

                {/* Transfer Block selector */}
                <div className="neu-inset p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-300">
                      Place up to 4 non-captain players on the Transfer Block:
                    </span>
                    <button
                      type="button"
                      disabled={transferBlockIds.length === 0}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        const generated = generateTransferBlockCounterOffers(
                          franchises,
                          userFranchiseId,
                          transferBlockIds,
                          mode,
                          Math.random,
                          seasonPerformances,
                        );
                        setBlockCounterOffers(generated);
                        setFeedback({
                          tone: generated.length > 0 ? 'SUCCESS' : 'ERROR',
                          text:
                            generated.length > 0
                              ? `War Room generated ${generated.length} rival counter-offer(s) for your Transfer Block!`
                              : 'No rival franchises matched your current overseas/purse filters.',
                        });
                      }}
                      className="neu-press inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#8B5CF6] disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Solicit Counter-Offers</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto neu-scroll pr-1">
                    {userFranchise?.squad
                      .filter((s) => s.player.id !== userFranchise.captainId)
                      .map((slot) => {
                        const listed = transferBlockIds.includes(slot.player.id);
                        return (
                          <button
                            key={slot.player.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setTransferBlockIds((prev) => {
                                if (prev.includes(slot.player.id)) {
                                  return prev.filter((id) => id !== slot.player.id);
                                }
                                if (prev.length >= 4) return prev;
                                return [...prev, slot.player.id];
                              });
                            }}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                              listed
                                ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#F5B82E]'
                                : 'border-white/10 bg-[#0A0C18]/70 text-slate-300 hover:border-purple-400/40'
                            }`}
                          >
                            {slot.player.name} ({slot.player.role} · {formatCr(slot.boughtPriceCr)})
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Counter-Offers + Direct Incoming AI Offers */}
                <div className="space-y-3 max-h-[380px] overflow-y-auto neu-scroll pr-1">
                  {[...blockCounterOffers, ...incomingOffers].length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No active trade offers yet — list players on the Transfer Block above or send a custom bid on the right.
                    </p>
                  ) : (
                    [...blockCounterOffers, ...incomingOffers].map((offer) => (
                      <div
                        key={offer.id}
                        data-player-trade-request={offer.isPlayerRequest ? 'true' : undefined}
                        className={`neu-inset p-3.5 space-y-2.5 ${
                          offer.isPlayerRequest
                            ? 'border border-rose-400/65 bg-rose-950/25'
                            : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className="rounded px-2 py-0.5 font-display text-xs font-extrabold text-white"
                            style={{ backgroundColor: offer.fromAccentHex }}
                          >
                            {offer.fromShortCode} · {offer.fromFranchiseName}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {offer.isPlayerRequest && (
                              <span className="rounded border border-rose-400/70 bg-rose-600/35 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-rose-100">
                                TRANSFER REQUEST
                              </span>
                            )}
                            {offer.breakoutTag && (
                              <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-200">
                                {offer.breakoutTag}
                              </span>
                            )}
                            {offer.fairnessBadge && (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${fairnessChipClass(
                                  offer.fairnessBadge,
                                )}`}
                              >
                                {offer.fairnessBadge}
                              </span>
                            )}
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
                              {offer.offerType === 'ALL_CASH'
                                ? 'All-Cash'
                                : offer.offerType === 'PLAYER_SWAP'
                                  ? 'Straight Swap'
                                  : 'Swap + Cash'}
                            </span>
                          </div>
                        </div>

                        <p className={`text-xs ${offer.isPlayerRequest ? 'italic text-rose-100 font-semibold' : 'text-slate-300'}`}>
                          {offer.isPlayerRequest && offer.appealText
                            ? `"${offer.appealText}"`
                            : offer.rationale}
                        </p>

                        <div className="text-xs font-mono-num text-white bg-[#090D1A]/70 rounded-lg p-2.5 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              They Want:{' '}
                              <strong className="text-rose-300">
                                {offer.requestedPlayerName}
                              </strong>{' '}
                              ({offer.requestedPlayerRole})
                            </span>
                            {(offer.performanceScore !== undefined || offer.marketValueCr !== undefined) && (
                              <span className="text-[10px] text-amber-300">
                                {offer.performanceScore !== undefined ? `Perf ${offer.performanceScore.toFixed(0)} · ` : ''}
                                Paid {formatCr(offer.requestedPlayerPriceCr)}
                                {offer.marketValueCr !== undefined ? ` → Est ${formatCr(offer.marketValueCr)}` : ''}
                              </span>
                            )}
                          </div>
                          {offer.offerType !== 'ALL_CASH' && offer.offeredPlayerName && (
                            <div>
                              You Receive:{' '}
                              <strong className="text-emerald-300">
                                {offer.offeredPlayerName}
                              </strong>{' '}
                              ({offer.offeredPlayerRole})
                              {offer.offerType === 'PLAYER_SWAP' ? (
                                <span className="ml-1.5 text-[10px] text-cyan-300">
                                  (₹0 Cash · Straight Swap)
                                </span>
                              ) : (
                                offer.cashAmountCr !== 0 && (
                                  <span className="text-[#F5B82E]">
                                    {' '}
                                    {offer.cashAmountCr > 0
                                      ? `+ ${formatCr(offer.cashAmountCr)} Cash`
                                      : `(Pay ${formatCr(Math.abs(offer.cashAmountCr))})`}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                          {offer.offerType === 'ALL_CASH' && (
                            <div>
                              Cash Offered:{' '}
                              <strong className="text-[#F5B82E]">
                                {formatCr(offer.cashAmountCr)}
                              </strong>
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
                                if (res.accepted) {
                                  setBlockCounterOffers((prev) =>
                                    prev.map((o) =>
                                      o.id === offer.id ? { ...o, status: 'ACCEPTED' } : o,
                                    ),
                                  );
                                }
                                setFeedback({
                                  tone: res.accepted ? 'SUCCESS' : 'ERROR',
                                  text: res.accepted
                                    ? `Trade Completed with ${offer.fromShortCode}!`
                                    : res.error ?? 'Trade failed.',
                                });
                              }}
                              className="gold-metallic-btn neu-press flex-1 rounded-lg py-2 text-xs font-extrabold"
                            >
                              {offer.isPlayerRequest ? 'ACCEPT & TRADE' : 'Accept Deal'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                onRespondOffer(offer, false);
                                setBlockCounterOffers((prev) =>
                                  prev.map((o) =>
                                    o.id === offer.id ? { ...o, status: 'REJECTED' } : o,
                                  ),
                                );
                                if (offer.isPlayerRequest) {
                                  setFeedback({
                                    tone: 'SUCCESS',
                                    text: `Convinced ${offer.requestedPlayerName} to stay for next season!`,
                                  });
                                }
                              }}
                              className="neu-card neu-press flex-1 rounded-lg py-2 text-xs font-bold text-slate-300"
                            >
                              {offer.isPlayerRequest ? 'CONVINCE TO STAY' : 'Decline'}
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
                    ))
                  )}
                </div>
              </section>

              {/* RIGHT WING: TRADE WAR ROOM COMPOSER (BUY / SELL · 3 IPL Deal Structures) */}
              <section className="lg:col-span-6 neu-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#00E5FF] flex items-center gap-2">
                    <Trophy className="h-4 w-4" />
                    <span>IPL Trade Composer · Perf-Driven</span>
                  </h2>
                  <div className="inline-flex rounded-lg border border-white/15 bg-[#090D1A] p-0.5 text-[11px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setComposerMode('BUY');
                      }}
                      className={`rounded-md px-3 py-1 transition ${
                        composerMode === 'BUY'
                          ? 'bg-[#00E5FF] text-[#090D1A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      BUY
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setComposerMode('SELL');
                      }}
                      className={`rounded-md px-3 py-1 transition ${
                        composerMode === 'SELL'
                          ? 'bg-[#F5B82E] text-[#090D1A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      SELL
                    </button>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">
                      1. {composerMode === 'BUY' ? 'Target Franchise' : 'Buyer Franchise'}
                    </label>
                    <select
                      aria-label="Target Franchise"
                      value={targetTeam?.id ?? ''}
                      onChange={(e) => {
                        const nextTeamId = e.target.value;
                        setTargetTeamId(nextTeamId);
                        const nextTeam = rivalFranchises.find((f) => f.id === nextTeamId);
                        setTargetPlayerId(nextTeam?.squad[0]?.player.id ?? '');
                        setRequestedRivalPlayerIds(
                          nextTeam?.squad[0]?.player.id ? [nextTeam.squad[0].player.id] : [],
                        );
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

                  {composerMode === 'BUY' ? (
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">
                        2. Target Rival Player
                      </label>
                      <select
                        aria-label="Target Player"
                        value={selectedTargetSlot?.player.id ?? ''}
                        onChange={(e) => setTargetPlayerId(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 text-white font-semibold"
                      >
                        {targetTeam?.squad.map((s) => {
                          const perf = seasonPerformances?.[s.player.id];
                          return (
                            <option key={s.player.id} value={s.player.id}>
                              {s.player.name} ({s.player.role}) · Paid {formatCr(s.boughtPriceCr)}
                              {perf && perf.matches > 0
                                ? ` · Perf ${perf.seasonScore.toFixed(0)} (Est ${formatCr(perf.marketValueCr)})`
                                : ''}
                            </option>
                          );
                        })}
                      </select>
                      {selectedTargetSlot && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0A0C18]/75 px-3 py-1.5">
                          <RankOvrPill player={selectedTargetSlot.player} showTitle compact />
                          <div className="flex items-center gap-2 font-mono-num text-[11px] font-bold">
                            {seasonPerformances?.[selectedTargetSlot.player.id]?.breakoutTag && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] text-amber-200 border border-amber-400/40">
                                {seasonPerformances[selectedTargetSlot.player.id].breakoutTag}
                              </span>
                            )}
                            <span className="text-[#F5B82E]">
                              Paid {formatCr(selectedTargetSlot.boughtPriceCr)}
                              {seasonPerformances?.[selectedTargetSlot.player.id]?.matches
                                ? ` → Est ${formatCr(seasonPerformances[selectedTargetSlot.player.id].marketValueCr)}`
                                : ''}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">
                        2. Your Player to Sell / Offer
                      </label>
                      <select
                        aria-label="Player to Sell"
                        value={selectedSellSlot?.player.id ?? ''}
                        onChange={(e) => setSellPlayerId(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#090D1A] px-3 py-2 text-white font-semibold"
                      >
                        {userFranchise?.squad.map((s) => {
                          const perf = seasonPerformances?.[s.player.id];
                          return (
                            <option key={s.player.id} value={s.player.id}>
                              {s.player.name} ({s.player.role}) · Paid {formatCr(s.boughtPriceCr)}
                              {perf && perf.matches > 0
                                ? ` · Perf ${perf.seasonScore.toFixed(0)} (Est ${formatCr(perf.marketValueCr)})`
                                : ''}
                            </option>
                          );
                        })}
                      </select>
                      {selectedSellSlot && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0A0C18]/75 px-3 py-1.5">
                          <RankOvrPill player={selectedSellSlot.player} showTitle compact />
                          <span className="font-mono-num text-[11px] font-bold text-[#F5B82E]">
                            Paid {formatCr(selectedSellSlot.boughtPriceCr)}
                            {seasonPerformances?.[selectedSellSlot.player.id]?.matches
                              ? ` → Est ${formatCr(seasonPerformances[selectedSellSlot.player.id].marketValueCr)}`
                              : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3 Explicit IPL Trade Structures */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOfferType('ALL_CASH')}
                      className={`neu-press rounded-lg py-2 px-1 text-[11px] font-extrabold ${
                        offerType === 'ALL_CASH'
                          ? 'bg-[#00E5FF] text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      ₹ ALL-CASH
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferType('PLAYER_SWAP')}
                      className={`neu-press rounded-lg py-2 px-1 text-[11px] font-extrabold ${
                        offerType === 'PLAYER_SWAP'
                          ? 'bg-emerald-400 text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      PLAYER SWAP
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferType('HYBRID_SWAP_CASH')}
                      className={`neu-press rounded-lg py-2 px-1 text-[11px] font-extrabold ${
                        offerType === 'HYBRID_SWAP_CASH'
                          ? 'bg-[#F5B82E] text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      SWAP + CASH
                    </button>
                  </div>

                  {offerType !== 'ALL_CASH' && composerMode === 'BUY' && userFranchise && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-slate-400 font-semibold">
                          3. Select Up to 2 Squad Players to Send
                        </label>
                        <span className="font-mono-num text-[11px] font-bold text-[#00E5FF]">
                          {validOfferedUserIds.length}/2 Selected
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto neu-scroll rounded-xl border border-white/10 bg-[#090D1A]/75 p-2">
                        {userFranchise.squad.map((s) => {
                          const selected = validOfferedUserIds.includes(s.player.id);
                          const perf = seasonPerformances?.[s.player.id];
                          return (
                            <button
                              key={s.player.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                setOfferedUserPlayerIds((prev) => {
                                  if (prev.includes(s.player.id)) {
                                    return prev.filter((id) => id !== s.player.id);
                                  }
                                  if (prev.length >= 2) {
                                    return [prev[1], s.player.id];
                                  }
                                  return [...prev, s.player.id];
                                });
                              }}
                              className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-all ${
                                selected
                                  ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                                  : 'border-white/10 bg-[#120E24]/80 text-slate-300 hover:border-purple-400/40'
                              }`}
                            >
                              {s.player.name} ({s.player.role}
                              {perf && perf.matches > 0
                                ? ` · P${perf.seasonScore.toFixed(0)}`
                                : ` · ${formatCr(s.boughtPriceCr)}`}
                              )
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {offerType !== 'ALL_CASH' && composerMode === 'SELL' && targetTeam && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-slate-400 font-semibold">
                          3. Select Up to 2 Rival Players to Receive
                        </label>
                        <span className="font-mono-num text-[11px] font-bold text-[#F5B82E]">
                          {validRequestedRivalIds.length}/2 Selected
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto neu-scroll rounded-xl border border-white/10 bg-[#090D1A]/75 p-2">
                        {targetTeam.squad.map((s) => {
                          const selected = validRequestedRivalIds.includes(s.player.id);
                          const perf = seasonPerformances?.[s.player.id];
                          return (
                            <button
                              key={s.player.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                setRequestedRivalPlayerIds((prev) => {
                                  if (prev.includes(s.player.id)) {
                                    return prev.filter((id) => id !== s.player.id);
                                  }
                                  if (prev.length >= 2) {
                                    return [prev[1], s.player.id];
                                  }
                                  return [...prev, s.player.id];
                                });
                              }}
                              className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-all ${
                                selected
                                  ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#F5B82E]'
                                  : 'border-white/10 bg-[#120E24]/80 text-slate-300 hover:border-purple-400/40'
                              }`}
                            >
                              {s.player.name} ({s.player.role}
                              {perf && perf.matches > 0
                                ? ` · P${perf.seasonScore.toFixed(0)}`
                                : ` · ${formatCr(s.boughtPriceCr)}`}
                              )
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {offerType === 'PLAYER_SWAP' ? (
                    <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/25 px-3 py-2 text-[11px] font-semibold text-emerald-200">
                      Straight Player Swap: Cash component is locked at <strong className="font-mono-num">₹0.00 Cr</strong>.
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-slate-400 font-semibold">
                          {composerMode === 'BUY'
                            ? offerType === 'ALL_CASH'
                              ? 'Cash Bid You Pay (Cr)'
                              : 'Cash Adjustment (+ve Pay / -ve Receive)'
                            : offerType === 'ALL_CASH'
                              ? 'Cash Asking Price You Receive (Cr)'
                              : 'Cash Balance (+ve Receive / -ve Sweeten)'}
                        </label>
                        <span className="font-mono-num text-[11px] font-bold text-[#F5B82E]">
                          {formatCr(Math.abs(cashOfferCr))}
                          {offerType === 'HYBRID_SWAP_CASH' && cashOfferCr < 0
                            ? composerMode === 'BUY'
                              ? ' Received'
                              : ' Paid'
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          aria-label="Trade Cash Slider Cr"
                          min={offerType === 'ALL_CASH' ? 0.5 : -5}
                          max={Math.max(
                            6,
                            Math.floor(
                              ((composerMode === 'SELL'
                                ? targetTeam?.purseRemainingCr
                                : userFranchise?.purseRemainingCr) ?? 15) * 2,
                            ) / 2,
                          )}
                          step={0.25}
                          value={cashOfferCr}
                          onChange={(e) => setCashOfferCr(Number(e.target.value) || 0)}
                          className="flex-1 accent-[#F5B82E]"
                        />
                        <input
                          type="number"
                          aria-label="Trade Cash Amount Cr"
                          step={0.25}
                          value={cashOfferCr}
                          onChange={(e) => setCashOfferCr(Number(e.target.value) || 0)}
                          className="w-24 rounded-xl border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-white font-bold"
                        />
                      </div>
                    </div>
                  )}

                  {/* Live AI Acceptance Probability Gauge */}
                  {tradeEvaluation && (
                    <div className="neu-inset p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                          AI Acceptance Gauge
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${fairnessChipClass(
                              tradeEvaluation.fairnessBadge,
                            )}`}
                          >
                            {tradeEvaluation.fairnessBadge}
                          </span>
                          <span className="font-mono-num text-sm font-extrabold text-white">
                            {tradeEvaluation.acceptanceProbability}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090D1A] border border-white/10">
                        <div
                          className={`h-full transition-all duration-200 ${
                            tradeEvaluation.acceptanceProbability >= 70
                              ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                              : tradeEvaluation.acceptanceProbability >= 45
                                ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                                : 'bg-gradient-to-r from-rose-600 to-orange-500'
                          }`}
                          style={{ width: `${tradeEvaluation.acceptanceProbability}%` }}
                        />
                      </div>

                      {tradeEvaluation.validationError ? (
                        <p className="text-[11px] font-semibold text-rose-300">
                          {tradeEvaluation.validationError}
                        </p>
                      ) : tradeEvaluation.requiredTopUpCr > 0 ? (
                        <p className="text-[11px] text-amber-300">
                          Hint: Adjust ~{formatCr(tradeEvaluation.requiredTopUpCr)} to enter FAIR/ACCEPT range.
                        </p>
                      ) : (
                        <p className="text-[11px] text-emerald-300">
                          Package meets performance valuation threshold — ready to accept!
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      !targetTeam ||
                      (composerMode === 'BUY' ? !selectedTargetSlot : !selectedSellSlot) ||
                      Boolean(tradeEvaluation?.validationError)
                    }
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      if (!targetTeam) return;
                      if (composerMode === 'SELL') {
                        if (!selectedSellSlot || !onProposeSellOffer) return;
                        const res = onProposeSellOffer({
                          buyerFranchiseId: targetTeam.id,
                          sellPlayerId: selectedSellSlot.player.id,
                          offerType,
                          requestedRivalPlayerIds: validRequestedRivalIds,
                          cashAskCr: offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr,
                        });
                        setFeedback({
                          tone: res.accepted ? 'SUCCESS' : 'ERROR',
                          text: res.message,
                        });
                        return;
                      }
                      if (!selectedTargetSlot) return;
                      const res = onProposeTrade({
                        targetFranchiseId: targetTeam.id,
                        targetPlayerId: selectedTargetSlot.player.id,
                        offerType,
                        offeredUserPlayerId: validOfferedUserIds[0],
                        offeredUserPlayerIds: validOfferedUserIds,
                        cashOfferCr: offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr,
                      });
                      setFeedback({
                        tone: res.accepted ? 'SUCCESS' : 'ERROR',
                        text: res.message,
                      });
                    }}
                    className="gold-metallic-btn neu-press w-full rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-40"
                  >
                    {composerMode === 'BUY' ? 'Send Buy Trade Proposal' : 'Pitch Sell Offer'}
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

      <UndoToast
        message={
          undoReleaseSlot
            ? `Released ${undoReleaseSlot.player.name} (+${formatCr(undoReleaseSlot.boughtPriceCr)})`
            : null
        }
        onUndo={() => {
          if (!undoReleaseSlot || !onUndoReleasePlayer) {
            setUndoReleaseSlot(null);
            return;
          }
          soundEngine.playButtonTouch();
          onUndoReleasePlayer(undoReleaseSlot);
          setFeedback({
            tone: 'SUCCESS',
            text: `Restored ${undoReleaseSlot.player.name} to your squad.`,
          });
          setUndoReleaseSlot(null);
        }}
        onDismiss={() => setUndoReleaseSlot(null)}
      />
    </main>
  );
};
