import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  HandCoins,
  Layers,
  Minus,
  Play,
  Plus,
  ShieldAlert,
  Shuffle,
  SkipForward,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  addCr,
  allSquadsMeetMinimum,
  beginAuctionSet,
  formatCr,
  getBidIncrement,
  getNextBidAmount,
  getNonWkCount,
  getOverseasCount,
  getRequiredBowlersCount,
  getSafeMaxBidCr,
  getWicketkeeperCount,
  resolveCurrentLot,
  roundCr,
  selectAuctionDeckMode,
  submitJumpBid,
  toggleHumanSkip,
  toggleSkipEntireSet,
  validateBid,
} from '../engine/auctionEngine';
import { evaluatePlayerForBot, pickBotBidder } from '../engine/botBidderAI';
import {
  computeBalancedDeckSpec,
  getSetPlayersPreview,
} from '../engine/playerLoader';
import {
  AUCTION_SET_META,
  AuctionDeckMode,
  AuctionState,
  BalancedShuffleDeckConfig,
  DEFAULT_SHUFFLE_DECK_CONFIG,
  Franchise,
  Player,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { soundFx } from '../utils/soundFx';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';

interface AuctionArenaScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  auction: AuctionState;
  userFranchiseId: string;
  muted: boolean;
  onToggleMute: () => void;
  onUpdateState: (nextAuction: AuctionState, nextFranchises: Franchise[]) => void;
  onProceedToCaptainSelect: (finalFranchises: Franchise[]) => void;
}

function renderPublicStatLines(player: Player): Array<{ label: string; value: string }> {
  const s = player.publicStats;
  const matchesLine = { label: 'IPL Matches', value: String(s.matches ?? 0) };
  if (player.role === 'BAT') {
    return [
      matchesLine,
      { label: 'Career Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(2) },
    ];
  }
  if (player.role === 'BOWL') {
    return [
      matchesLine,
      { label: 'Wickets', value: String(s.wickets ?? 0) },
      { label: 'Economy', value: (s.economy ?? 0).toFixed(2) },
    ];
  }
  if (player.role === 'WK') {
    return [
      matchesLine,
      { label: 'Career Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(2) },
      { label: 'Catches', value: String(s.catches ?? 0) },
    ];
  }
  return [
    matchesLine,
    { label: 'Career Runs', value: String(s.runs ?? 0) },
    { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(2) },
    { label: 'Wickets', value: String(s.wickets ?? 0) },
    { label: 'Economy', value: (s.economy ?? 0).toFixed(2) },
  ];
}

function formatCompactSetStat(player: Player): string {
  const s = player.publicStats;
  if (player.role === 'BAT') {
    return `${s.runs ?? 0} R · SR ${(s.strikeRate ?? 0).toFixed(1)}`;
  }
  if (player.role === 'BOWL') {
    return `${s.wickets ?? 0} W · Econ ${(s.economy ?? 0).toFixed(2)}`;
  }
  if (player.role === 'WK') {
    return `${s.runs ?? 0} R · SR ${(s.strikeRate ?? 0).toFixed(1)} · ${s.catches ?? 0} Ct`;
  }
  return `${s.runs ?? 0} R · ${s.wickets ?? 0} W`;
}

export const AuctionArenaScreen: React.FC<AuctionArenaScreenProps> = ({
  config,
  franchises,
  auction,
  userFranchiseId,
  muted,
  onToggleMute,
  onUpdateState,
  onProceedToCaptainSelect,
}) => {
  const mode = resolveModeSpec(config);
  const currentPlayer = auction.pool[auction.currentIndex] ?? null;
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const [bannerText, setBannerText] = useState<string | null>(null);
  const [showCustomJump, setShowCustomJump] = useState<boolean>(false);
  const [customJumpCr, setCustomJumpCr] = useState<number>(5);
  const [shuffleDeckConfig, setShuffleDeckConfig] = useState<BalancedShuffleDeckConfig>(
    () => config.shuffleDeckConfig ?? DEFAULT_SHUFFLE_DECK_CONFIG,
  );
  const balancedSpec = useMemo(
    () => computeBalancedDeckSpec(config, shuffleDeckConfig),
    [config, shuffleDeckConfig],
  );

  const botCapsRef = useRef<{ lotIndex: number; roundKey: boolean; caps: Record<string, number> }>({
    lotIndex: -1,
    roundKey: false,
    caps: {},
  });
  const lastTimerResolvedLotRef = useRef<string | null>(null);

  if (
    currentPlayer &&
    (botCapsRef.current.lotIndex !== auction.currentIndex ||
      botCapsRef.current.roundKey !== auction.isAcceleratedRound)
  ) {
    const caps: Record<string, number> = {};
    for (const f of franchises) {
      if (f.isBot) {
        caps[f.id] = evaluatePlayerForBot(f, currentPlayer, mode).maxWillingCr;
      }
    }
    botCapsRef.current = {
      lotIndex: auction.currentIndex,
      roundKey: auction.isAcceleratedRound,
      caps,
    };
  }

  const nextBidAmount = useMemo(
    () =>
      currentPlayer
        ? getNextBidAmount(auction.currentBidCr, auction.highestBidderId)
        : 0,
    [currentPlayer, auction.currentBidCr, auction.highestBidderId],
  );

  const incrementAmount = useMemo(
    () =>
      auction.highestBidderId ? getBidIncrement(auction.currentBidCr) : 0,
    [auction.currentBidCr, auction.highestBidderId],
  );

  const userBidValidation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      nextBidAmount,
      auction.highestBidderId,
      mode,
    );
  }, [currentPlayer, userFranchise, nextBidAmount, auction.highestBidderId, mode]);

  const safeMaxBidCr = useMemo(() => {
    if (!currentPlayer || !userFranchise) return 0;
    return getSafeMaxBidCr(userFranchise, currentPlayer, mode);
  }, [currentPlayer, userFranchise, mode]);

  const jump5TargetCr = useMemo(
    () => addCr(auction.currentBidCr, 5),
    [auction.currentBidCr],
  );
  const jump10TargetCr = useMemo(
    () => addCr(auction.currentBidCr, 10),
    [auction.currentBidCr],
  );

  const jump5Validation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      jump5TargetCr,
      auction.highestBidderId,
      mode,
    );
  }, [currentPlayer, userFranchise, jump5TargetCr, auction.highestBidderId, mode]);

  const jump10Validation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      jump10TargetCr,
      auction.highestBidderId,
      mode,
    );
  }, [currentPlayer, userFranchise, jump10TargetCr, auction.highestBidderId, mode]);

  const customJumpRoundedCr = roundCr(customJumpCr);
  const customJumpValidation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    if (customJumpRoundedCr < nextBidAmount) {
      return {
        allowed: false,
        reason: `Must be at least ${formatCr(nextBidAmount)}`,
      };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      customJumpRoundedCr,
      auction.highestBidderId,
      mode,
    );
  }, [
    currentPlayer,
    userFranchise,
    customJumpRoundedCr,
    nextBidAmount,
    auction.highestBidderId,
    mode,
  ]);

  const humanFranchises = franchises.filter((f) => !f.isBot);
  const userSkipped = auction.skippedByFranchiseIds.includes(userFranchise.id);
  const userSkippedSet = auction.skippedSetByFranchiseIds.includes(
    userFranchise.id,
  );

  const announceSale = (nextAuction: AuctionState, prefix = '') => {
    const lastSale = nextAuction.soldLog[0];
    if (!lastSale) return;
    if (lastSale.sold) {
      soundFx.playSoldConfirm();
      if (lastSale.franchiseId === userFranchiseId) {
        setBannerText(
          `${prefix}SIGNED: ${lastSale.player.name} joined your squad (${formatCr(lastSale.priceCr)})`,
        );
      } else {
        setBannerText(
          `${prefix}SOLD: ${lastSale.player.name} signed for ${formatCr(lastSale.priceCr)}`,
        );
      }
    } else {
      soundFx.playUnsold();
      setBannerText(
        `${prefix}UNSOLD: ${lastSale.player.name} moved to Unsold Pool`,
      );
    }
  };

  const handleUserBid = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    if (!userBidValidation.allowed) return;
    soundFx.playBid();
    setShowCustomJump(false);
    onUpdateState(
      {
        ...auction,
        currentBidCr: nextBidAmount,
        highestBidderId: userFranchise.id,
        skippedByFranchiseIds: [],
        secondsRemaining: Math.max(
          auction.secondsRemaining,
          Math.min(5, mode.bidTimerSeconds),
        ),
      },
      franchises,
    );
  };

  const handleJumpBid = (targetBidCr: number) => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const res = submitJumpBid(
      auction,
      franchises,
      userFranchise.id,
      targetBidCr,
      mode,
    );
    if (!res.allowed) {
      if (res.reason) setBannerText(`Jump Bid Blocked: ${res.reason}`);
      return;
    }
    soundFx.playBid();
    setShowCustomJump(false);
    onUpdateState(res.nextAuction, franchises);
  };

  const handleSkipPlayer = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const { nextAuction, nextFranchises, resolvedBySkip } = toggleHumanSkip(
      auction,
      franchises,
      userFranchise.id,
      mode,
      botCapsRef.current.caps,
    );
    if (resolvedBySkip) {
      announceSale(nextAuction, 'Skip · ');
    }
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleSkipEntireSet = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const {
      nextAuction,
      nextFranchises,
      resolvedBySetSkip,
      botsSignedCount,
      unsoldCount,
    } = toggleSkipEntireSet(
      auction,
      franchises,
      userFranchise.id,
      mode,
      botCapsRef.current.caps,
    );
    if (resolvedBySetSkip) {
      soundFx.playSoldConfirm();
      setBannerText(
        `Set Skipped · AI Bots signed ${botsSignedCount} player${botsSignedCount === 1 ? '' : 's'}, ${unsoldCount} moved to Unsold Pool`,
      );
    }
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleSelectDeck = (deckMode: AuctionDeckMode) => {
    soundFx.playBid();
    setBannerText(null);
    lastTimerResolvedLotRef.current = null;
    onUpdateState(
      selectAuctionDeckMode(
        auction,
        config,
        deckMode,
        Math.random,
        deckMode === 'BALANCED_SHUFFLE' ? shuffleDeckConfig : undefined,
      ),
      franchises,
    );
  };

  const handleTimerExpiredResolution = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const lotKey = `${auction.activeSet}:${auction.isAcceleratedRound ? 'R' : 'M'}:${auction.currentIndex}:${currentPlayer.id}`;
    if (lastTimerResolvedLotRef.current === lotKey) return;
    lastTimerResolvedLotRef.current = lotKey;
    const { nextAuction, nextFranchises } = resolveCurrentLot(
      auction,
      franchises,
      mode,
    );
    announceSale(nextAuction);
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleBeginSetBidding = () => {
    soundFx.playBid();
    setBannerText(null);
    lastTimerResolvedLotRef.current = null;
    onUpdateState(beginAuctionSet(auction), franchises);
  };

  const handleSimRemainingAuction = () => {
    let currAuction =
      auction.status === 'DECK_SELECT'
        ? beginAuctionSet(selectAuctionDeckMode(auction, config, 'SET_WISE'))
        : auction.status === 'SET_PREVIEW'
          ? beginAuctionSet(auction)
          : auction;
    let currFranchises = franchises;
    let safetyLots = 0;
    while (currAuction.status !== 'COMPLETE' && safetyLots < 1500) {
      if (currAuction.status === 'SET_PREVIEW') {
        currAuction = beginAuctionSet(currAuction);
      }
      safetyLots++;
      const player = currAuction.pool[currAuction.currentIndex];
      if (!player) break;
      const caps: Record<string, number> = {};
      for (const f of currFranchises) {
        caps[f.id] = evaluatePlayerForBot(f, player, mode).maxWillingCr;
      }

      let safetyBids = 0;
      while (safetyBids < 24) {
        safetyBids++;
        const nextAmt = getNextBidAmount(
          currAuction.currentBidCr,
          currAuction.highestBidderId,
        );
        const candidates = currFranchises.filter((f) => {
          const v = validateBid(
            f,
            player,
            nextAmt,
            currAuction.highestBidderId,
            mode,
          );
          if (!v.allowed) return false;
          const cap = caps[f.id] ?? player.basePriceCr;
          const urgencyBoost = f.squad.length < mode.minSquadSize ? 1.2 : 0.75;
          return nextAmt <= cap * urgencyBoost;
        });
        if (candidates.length === 0) break;
        const winner = candidates[Math.floor(Math.random() * candidates.length)];
        currAuction = {
          ...currAuction,
          currentBidCr: nextAmt,
          highestBidderId: winner.id,
          skippedByFranchiseIds: [],
        };
      }
      const res = resolveCurrentLot(currAuction, currFranchises, mode);
      currAuction = res.nextAuction;
      currFranchises = res.nextFranchises;
    }
    soundFx.playSoldConfirm();
    onUpdateState(currAuction, currFranchises);
  };

  useEffect(() => {
    lastTimerResolvedLotRef.current = null;
    setShowCustomJump(false);
  }, [auction.activeSet, auction.currentIndex, auction.isAcceleratedRound]);

  useEffect(() => {
    if (auction.status !== 'BIDDING') return;
    const id = window.setInterval(() => {
      if (auction.secondsRemaining <= 1) {
        handleTimerExpiredResolution();
      } else {
        onUpdateState(
          { ...auction, secondsRemaining: auction.secondsRemaining - 1 },
          franchises,
        );
      }
    }, 1000);
    return () => window.clearInterval(id);
  });

  useEffect(() => {
    if (auction.status !== 'BIDDING' || !currentPlayer) return;
    const delayMs = 650 + Math.floor(Math.random() * 550);
    const timer = window.setTimeout(() => {
      const decision = pickBotBidder(
        franchises,
        currentPlayer,
        auction.currentBidCr,
        auction.highestBidderId,
        mode,
        botCapsRef.current.caps,
      );
      if (decision) {
        soundFx.playBid();
        onUpdateState(
          {
            ...auction,
            currentBidCr: decision.bidAmountCr,
            highestBidderId: decision.botId,
            skippedByFranchiseIds: [],
            secondsRemaining: Math.max(
              auction.secondsRemaining,
              Math.min(4, mode.bidTimerSeconds),
            ),
          },
          franchises,
        );
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    auction.status,
    auction.isAcceleratedRound,
    auction.currentIndex,
    auction.currentBidCr,
    auction.highestBidderId,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (auction.status !== 'BIDDING') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleUserBid();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSkipPlayer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const highestBidder = franchises.find(
    (f) => f.id === auction.highestBidderId,
  );
  const userWkCount = getWicketkeeperCount(userFranchise);
  const userOverseasCount = getOverseasCount(userFranchise);
  const userNonWkCount = getNonWkCount(userFranchise);
  const requiredBowlers = getRequiredBowlersCount(mode);

  const groupedUserSquad = [
    {
      key: 'BAT',
      label: 'BAT',
      items: userFranchise.squad.filter((s) => s.player.role === 'BAT'),
    },
    {
      key: 'WK',
      label: 'WK',
      items: userFranchise.squad.filter((s) => s.player.role === 'WK'),
    },
    {
      key: 'ALL',
      label: 'ALL',
      items: userFranchise.squad.filter((s) => s.player.role === 'AR'),
    },
    {
      key: 'BOWL',
      label: 'BOWL',
      items: userFranchise.squad.filter((s) => s.player.role === 'BOWL'),
    },
  ];

  const activeSetInfo = AUCTION_SET_META[auction.activeSet];

  const previewPlayers = useMemo(() => {
    if (auction.status !== 'SET_PREVIEW') return [];
    return getSetPlayersPreview(
      auction.pool,
      auction.activeSet,
      auction.isAcceleratedRound,
    );
  }, [auction.status, auction.pool, auction.activeSet, auction.isAcceleratedRound]);

  if (auction.status === 'COMPLETE' || !currentPlayer) {
    return (
      <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-[1040px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <h1 className="font-display text-4xl font-bold text-[#D4AF37]">
                Auction Concluded
              </h1>
              <p className="text-sm text-slate-400">
                All {franchises.length} squads are finalized. Proceed to appoint your Permanent Season Captain before starting the tournament.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onProceedToCaptainSelect(franchises)}
              className="min-h-[48px] rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
            >
              Appoint Season Captain
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {franchises.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-white/10 bg-[#111830] p-5"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-white">{f.name}</span>
                  <span className="font-mono-num text-xs font-bold text-[#D4AF37]">
                    {formatCr(f.purseRemainingCr)} left
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">
                  {f.squad.length} Players · {getOverseasCount(f)} Overseas
                </p>
                <ul className="space-y-1.5 text-xs text-slate-300 max-h-44 overflow-y-auto">
                  {f.squad.map((s) => (
                    <li
                      key={s.player.id}
                      className="flex items-center justify-between border-b border-white/5 pb-1"
                    >
                      <span>
                        {s.player.name} ({s.player.role})
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {formatCr(s.boughtPriceCr)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  /* Pre-Auction Deck Format Prompt: Classic Set-by-Set vs Mode-Scaled Balanced Shuffle Deck */
  if (auction.status === 'DECK_SELECT') {
    return (
      <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-[1140px] space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-1">
                <Layers className="h-4 w-4" />
                <span>
                  Auction Format Choice · Room #{config.roomId} · {mode.label}
                </span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide text-[#D4AF37]">
                Choose Your Auction Pool
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                Select between the structured Classic Set-by-Set progression or a mode-scaled Balanced Shuffle Deck ({balancedSpec.deckSize} stars for {config.totalTeams} teams).
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSimRemainingAuction}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111830] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#D4AF37]/60 hover:text-white"
              >
                <FastForward className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Auto-Complete Auction</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onToggleMute();
                  e.currentTarget.blur();
                }}
                tabIndex={-1}
                aria-label={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#111830] text-slate-200 hover:border-[#00E5FF]"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#00E5FF]" />
                )}
              </button>
            </div>
          </header>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
            <section
              aria-label="Classic Set-by-Set Sequence"
              className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#00E5FF]/40 bg-[#111830] p-6 space-y-5"
            >
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                  <Layers className="h-4 w-4" />
                  <span>Full Curated Star Pool ({auction.pool.length} Players)</span>
                </div>
                <h2 className="font-display text-3xl font-bold text-white">
                  Classic Set-by-Set Sequence
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Progress sequentially through all 5 official IPL Auction Sets with dedicated Set Preview rosters before each round:
                </p>
                <p className="text-xs font-semibold text-slate-400">
                  Set 1 Marquee → Set 2 Batters → Set 3 All-Rounders → Set 4 Wicketkeepers → Set 5 Specialist Bowlers
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSelectDeck('SET_WISE')}
                className="min-h-[50px] w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#00E5FF] px-5 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#3CEBFF]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Classic Set-by-Set Auction</span>
              </button>
            </section>

            <section
              aria-label="Balanced Shuffle Deck"
              className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#D4AF37]/60 bg-[#16203D] p-6 space-y-5"
            >
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                    <Shuffle className="h-4 w-4" />
                    <span>
                      Mode-Scaled {balancedSpec.deckSize}-Star Pool ({config.totalTeams} Teams)
                    </span>
                  </div>
                  <h2 className="font-display text-3xl font-bold text-white">
                    Balanced Shuffle Deck
                  </h2>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    Dynamically scaled for {mode.label} ({config.totalTeams} teams) with {balancedSpec.wkCount} Wicketkeepers locked. Customize the non-WK role balance below; unsold lots route exclusively to Unsold Recall with no standard sets overflow.
                  </p>
                </div>

                <ShuffleDeckRatioControl
                  config={config}
                  deckConfig={shuffleDeckConfig}
                  onChange={setShuffleDeckConfig}
                  compact
                />
              </div>

              <button
                type="button"
                onClick={() => handleSelectDeck('BALANCED_SHUFFLE')}
                className="min-h-[50px] w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
              >
                <Shuffle className="h-4 w-4" />
                <span>
                  Start Balanced Shuffle Deck ({balancedSpec.deckSize} Players)
                </span>
              </button>
            </section>
          </div>
        </div>
      </main>
    );
  }

  /* Dedicated Upcoming Auction Set Preview Screen */
  if (auction.status === 'SET_PREVIEW') {
    const canConcludeEarly =
      auction.isAcceleratedRound && allSquadsMeetMinimum(franchises, mode);
    return (
      <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-[1220px] space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-1">
                <Layers className="h-4 w-4" />
                <span>
                  Upcoming Auction Set · Room #{config.roomId} · {mode.label}
                </span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide text-[#D4AF37]">
                {auction.activeSet === 'BALANCED_SHUFFLE'
                  ? `BALANCED SHUFFLE DECK (${auction.pool.length} STARS)`
                  : activeSetInfo.title}
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                {auction.activeSet === 'BALANCED_SHUFFLE' && auction.balancedDeckSpec
                  ? `${auction.balancedDeckSpec.wkCount} WK · ${auction.balancedDeckSpec.batCount} BAT · ${auction.balancedDeckSpec.allCount} ALL · ${auction.balancedDeckSpec.paceCount} PACE · ${auction.balancedDeckSpec.spinCount} SPIN — exclusive shuffled deck (no standard sets follow).`
                  : `${activeSetInfo.subtitle} Players arrive in randomized order within this set.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canConcludeEarly && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({ ...auction, status: 'COMPLETE' }, franchises)
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-[#00E5FF] bg-[#0B1021] px-4 py-2.5 text-xs font-bold text-[#00E5FF]"
                >
                  <span>Conclude Auction</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSimRemainingAuction}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111830] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#D4AF37]/60 hover:text-white"
              >
                <FastForward className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Auto-Complete Auction</span>
              </button>

              <button
                type="button"
                onClick={handleBeginSetBidding}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] transition-colors hover:bg-[#E5C454]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Begin Set Bidding ({previewPlayers.length} Players)</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onToggleMute();
                  e.currentTarget.blur();
                }}
                tabIndex={-1}
                aria-label={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#111830] text-slate-200 hover:border-[#00E5FF]"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#00E5FF]" />
                )}
              </button>
            </div>
          </header>

          {/* Strategy Planning Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#00E5FF]/35 bg-[#111830] px-5 py-4 text-xs">
            <div className="flex flex-wrap items-center gap-5">
              <span>
                Your Franchise:{' '}
                <strong className="text-white">{userFranchise.name}</strong>
              </span>
              <span>
                Purse Remaining:{' '}
                <strong className="font-mono-num text-[#D4AF37]">
                  {formatCr(userFranchise.purseRemainingCr)}
                </strong>
              </span>
              <span>
                Squad:{' '}
                <strong className="font-mono-num text-white">
                  {userFranchise.squad.length} / {mode.maxSquadSize} (Min {mode.minSquadSize})
                </strong>
              </span>
              <span>
                Overseas:{' '}
                <strong className="font-mono-num text-[#00E5FF]">
                  {userOverseasCount} / {mode.maxOverseasSquad}
                </strong>
              </span>
              <span
                className={
                  userWkCount >= 1
                    ? 'font-bold text-emerald-400'
                    : 'font-bold text-amber-300'
                }
              >
                {userWkCount >= 1
                  ? `WK Filled (${userWkCount})`
                  : '1 WK Mandatory (0/1)'}
              </span>
            </div>

            <span className="font-mono-num font-bold text-[#00E5FF]">
              {previewPlayers.length} Curated Players in Set
            </span>
          </div>

          {/* Full Upcoming Set Roster Table */}
          <section
            aria-label="Upcoming Auction Set Players"
            className="rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto"
          >
            <div className="max-h-[540px] overflow-y-auto pr-1">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#111830] border-b border-white/15 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-3">Player</th>
                    <th className="py-2.5 pr-3">Role</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3 text-right">Base Price</th>
                    <th className="py-2.5 px-3 text-right">IPL Mat</th>
                    <th className="py-2.5 px-3">Career Stats</th>
                    <th className="py-2.5 pl-3">Role Abilities</th>
                  </tr>
                </thead>
                <tbody>
                  {previewPlayers.map((p, idx) => (
                    <tr
                      key={p.id}
                      className="border-b border-white/5 text-slate-200 hover:bg-[#16203D]/60"
                    >
                      <td className="py-2.5 pr-3 font-mono-num text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-white">
                        {p.name}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded bg-[#0B1021] border border-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#00E5FF]">
                          {p.role === 'AR'
                            ? 'ALL'
                            : p.role === 'BOWL' && p.bowlingStyle
                              ? `BOWL · ${p.bowlingStyle}`
                              : p.role}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {p.isOverseas ? `Overseas (${p.nationality})` : 'India (IND)'}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-[#D4AF37]">
                        {formatCr(p.basePriceCr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {p.publicStats.matches ?? 0}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-slate-300">
                        {formatCompactSetStat(p)}
                      </td>
                      <td className="py-2.5 pl-3 text-slate-400">
                        {p.abilities.slice(0, 2).join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const statLines = renderPublicStatLines(currentPlayer);
  const maxTimer = auction.isAcceleratedRound
    ? mode.acceleratedTimerSeconds
    : mode.bidTimerSeconds;
  const timerPct = Math.max(
    0,
    Math.min(100, (auction.secondsRemaining / maxTimer) * 100),
  );
  const canConcludeAccelerated =
    auction.isAcceleratedRound && allSquadsMeetMinimum(franchises, mode);

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-[1260px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h1 className="font-display text-3xl font-bold tracking-wide text-white whitespace-nowrap">
              {auction.activeSet === 'BALANCED_SHUFFLE'
                ? `BALANCED SHUFFLE DECK (${auction.pool.length} STARS)`
                : activeSetInfo.title}
            </h1>
            <span className="text-xs font-medium text-slate-400">
              Room #{config.roomId} · {mode.label} · Lot {auction.currentIndex + 1} of{' '}
              {auction.pool.length}
              {auction.unsoldPool.length > 0 && !auction.isAcceleratedRound
                ? ` · ${auction.unsoldPool.length} Unsold`
                : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canConcludeAccelerated && (
              <button
                type="button"
                onClick={() =>
                  onUpdateState({ ...auction, status: 'COMPLETE' }, franchises)
                }
                className="inline-flex items-center gap-2 rounded-lg bg-[#00E5FF] px-3.5 py-2 text-xs font-bold text-[#0B1021]"
              >
                <span>Conclude Auction</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSimRemainingAuction}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111830] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-[#D4AF37]/60 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Auto-Complete Auction</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                onToggleMute();
                e.currentTarget.blur();
              }}
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#111830] text-slate-200 hover:border-[#00E5FF]"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#00E5FF]" />
              )}
            </button>
          </div>
        </div>

        {auction.isAcceleratedRound && (
          <div className="flex items-center gap-2 rounded-lg border border-[#00E5FF]/40 bg-[#16203D] px-4 py-2.5 text-xs font-semibold text-[#00E5FF]">
            <Zap className="h-4 w-4 shrink-0" />
            <span>
              Accelerated Recall Round (6s Bid Timer): Unsold players return at ₹0.20 Cr base price so squads can complete open slots.
            </span>
          </div>
        )}

        {bannerText && (
          <div className="rounded-lg border border-[#D4AF37]/40 bg-[#16203D] px-4 py-2.5 text-sm font-semibold text-[#D4AF37]">
            {bannerText}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Current Player Scouting Card + Instant-Resolution Bidding Controls */}
          <section className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
                    {currentPlayer.role}
                    {currentPlayer.bowlingStyle ? ` (${currentPlayer.bowlingStyle})` : ''} ·{' '}
                    {currentPlayer.nationality} ·{' '}
                    {currentPlayer.isOverseas ? 'Overseas' : 'Domestic'} · Eras:{' '}
                    {currentPlayer.eras.join(', ')}
                  </p>
                  <h2 className="font-display text-5xl font-extrabold tracking-tight text-white">
                    {currentPlayer.name}
                  </h2>
                </div>

                <div className="text-right">
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    Base Price
                  </div>
                  <div className="font-mono-num text-xl font-bold text-[#D4AF37]">
                    {formatCr(currentPlayer.basePriceCr)}
                  </div>
                </div>
              </div>

              {/* Public Scouting Stats Only */}
              <div
                className={`grid gap-4 border-y border-white/10 py-5 ${
                  statLines.length === 3
                    ? 'grid-cols-3'
                    : statLines.length === 4
                      ? 'grid-cols-2 sm:grid-cols-4'
                      : 'grid-cols-2 sm:grid-cols-5'
                }`}
              >
                {statLines.map((stat) => (
                  <div key={stat.label}>
                    <div className="text-xs text-slate-400">{stat.label}</div>
                    <div className="font-mono-num text-2xl font-bold text-white">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Authentic IPL Role Abilities */}
              {currentPlayer.abilities && currentPlayer.abilities.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                    Role Abilities:
                  </span>
                  {currentPlayer.abilities.map((ab) => (
                    <span
                      key={ab}
                      className="rounded border border-[#00E5FF]/30 bg-[#0B1021] px-2.5 py-1 text-xs font-medium text-[#00E5FF]"
                    >
                      {ab}
                    </span>
                  ))}
                </div>
              )}

              {/* Live Bid & Instant Resolution Timer */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    {auction.highestBidderId ? 'Current Highest Bid' : 'Opening Bid'}
                  </div>
                  <div className="font-mono-num text-4xl font-bold text-[#00E5FF]">
                    {formatCr(auction.currentBidCr)}
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-300">
                    {highestBidder ? (
                      <span>
                        Held by{' '}
                        <strong className="text-white">{highestBidder.name}</strong>
                      </span>
                    ) : (
                      <span>No bids placed yet</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs uppercase tracking-wider text-slate-400">
                      Bid Timer
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        auction.secondsRemaining <= 3
                          ? 'text-rose-400'
                          : auction.secondsRemaining <= 5
                            ? 'text-[#D4AF37]'
                            : 'text-[#00E5FF]'
                      }`}
                    >
                      {auction.secondsRemaining <= 3
                        ? 'Going Once...'
                        : auction.secondsRemaining <= 5
                          ? 'Closing Soon'
                          : 'Bidding Open'}
                    </div>
                  </div>
                  <div
                    className="relative inline-flex h-14 w-14 items-center justify-center shrink-0"
                    aria-label={`Bid Timer ${auction.secondsRemaining}s`}
                  >
                    <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56">
                      <circle
                        cx="28"
                        cy="28"
                        r="23"
                        fill="none"
                        stroke="#0B1021"
                        strokeWidth="4.5"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r="23"
                        fill="none"
                        stroke={
                          auction.secondsRemaining <= 3
                            ? '#F43F5E'
                            : auction.secondsRemaining <= 5
                              ? '#D4AF37'
                              : '#00E5FF'
                        }
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 23}
                        strokeDashoffset={
                          2 * Math.PI * 23 * (1 - timerPct / 100)
                        }
                        className="transition-[stroke-dashoffset,stroke] duration-300"
                      />
                    </svg>
                    <span
                      className={`absolute font-mono-num text-lg font-extrabold ${
                        auction.secondsRemaining <= 3
                          ? 'text-rose-400'
                          : auction.secondsRemaining <= 5
                            ? 'text-[#D4AF37]'
                            : 'text-[#00E5FF]'
                      }`}
                    >
                      {auction.secondsRemaining}s
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B1021]">
                <div
                  className={`h-full transition-[transform,background-color] duration-300 origin-left ${
                    auction.secondsRemaining <= 3
                      ? 'bg-rose-500'
                      : auction.secondsRemaining <= 5
                        ? 'bg-[#D4AF37]'
                        : 'bg-[#00E5FF]'
                  }`}
                  style={{ transform: `scaleX(${timerPct / 100})` }}
                />
              </div>

              {/* Instant Jump-Bid Strip (+5 Cr, +10 Cr, Custom Jump & Safe Max) */}
              <div className="mt-5 rounded-xl border border-white/10 bg-[#0B1021] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleJumpBid(jump5TargetCr)}
                      disabled={!jump5Validation.allowed}
                      title={
                        jump5Validation.allowed
                          ? `Jump bid to ${formatCr(jump5TargetCr)}`
                          : jump5Validation.reason ?? 'Unavailable'
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/50 bg-[#111830] px-3 py-1.5 font-mono-num text-xs font-bold text-[#00E5FF] transition-colors hover:bg-[#00E5FF] hover:text-[#0B1021] disabled:cursor-not-allowed disabled:border-white/10 disabled:text-slate-500 disabled:hover:bg-[#111830]"
                    >
                      <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                      <span>+₹5 Cr ({formatCr(jump5TargetCr)})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleJumpBid(jump10TargetCr)}
                      disabled={!jump10Validation.allowed}
                      title={
                        jump10Validation.allowed
                          ? `Jump bid to ${formatCr(jump10TargetCr)}`
                          : jump10Validation.reason ?? 'Unavailable'
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#111830] px-3 py-1.5 font-mono-num text-xs font-bold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0B1021] disabled:cursor-not-allowed disabled:border-white/10 disabled:text-slate-500 disabled:hover:bg-[#111830]"
                    >
                      <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                      <span>+₹10 Cr ({formatCr(jump10TargetCr)})</span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={showCustomJump}
                      onClick={() => {
                        setShowCustomJump((prev) => {
                          const nextOpen = !prev;
                          if (nextOpen) {
                            const suggested = Math.min(
                              safeMaxBidCr > 0 ? safeMaxBidCr : nextBidAmount,
                              Math.max(nextBidAmount, addCr(auction.currentBidCr, 2)),
                            );
                            setCustomJumpCr(roundCr(suggested));
                          }
                          return nextOpen;
                        });
                      }}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                        showCustomJump
                          ? 'border-[#00E5FF] bg-[#00E5FF] text-[#0B1021]'
                          : 'border-white/20 bg-[#111830] text-slate-200 hover:border-[#00E5FF]'
                      }`}
                    >
                      <span>Custom Jump</span>
                    </button>
                  </div>

                  <span className="font-mono-num text-xs font-semibold text-slate-300">
                    Safe Max:{' '}
                    <strong className="text-[#D4AF37]">
                      {formatCr(safeMaxBidCr)}
                    </strong>
                  </span>
                </div>

                {showCustomJump && (
                  <div
                    role="region"
                    aria-label="Custom Jump Bid Picker"
                    className="space-y-3 border-t border-white/10 pt-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                        Landmarks:
                      </span>
                      {[5, 8, 12, 15, 20].map((amt) => {
                        const allowed =
                          amt >= nextBidAmount &&
                          validateBid(
                            userFranchise,
                            currentPlayer,
                            amt,
                            auction.highestBidderId,
                            mode,
                          ).allowed;
                        return (
                          <button
                            key={amt}
                            type="button"
                            disabled={!allowed}
                            onClick={() => {
                              setCustomJumpCr(amt);
                              handleJumpBid(amt);
                            }}
                            className="rounded border border-white/15 bg-[#111830] px-2.5 py-1 font-mono-num text-xs font-bold text-slate-200 hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            ₹{amt} Cr
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#111830] p-1">
                        <button
                          type="button"
                          aria-label="Decrease Custom Jump by 0.50 Cr"
                          onClick={() =>
                            setCustomJumpCr((v) =>
                              Math.max(nextBidAmount, roundCr(v - 0.5)),
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-[#0B1021] text-slate-200 hover:text-[#00E5FF]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          aria-label="Custom Jump Amount in Crores"
                          step={0.5}
                          min={nextBidAmount}
                          max={Math.max(nextBidAmount, safeMaxBidCr)}
                          value={customJumpCr}
                          onChange={(e) =>
                            setCustomJumpCr(Number(e.target.value) || 0)
                          }
                          className="w-24 bg-transparent px-2 text-center font-mono-num text-sm font-bold text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Increase Custom Jump by 0.50 Cr"
                          onClick={() =>
                            setCustomJumpCr((v) =>
                              Math.min(
                                Math.max(nextBidAmount, safeMaxBidCr),
                                roundCr(v + 0.5),
                              ),
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-[#0B1021] text-slate-200 hover:text-[#00E5FF]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={!customJumpValidation.allowed}
                        onClick={() => handleJumpBid(customJumpRoundedCr)}
                        className="min-h-[40px] flex-1 rounded-lg bg-[#00E5FF] px-4 py-2 font-mono-num text-xs font-bold text-[#0B1021] hover:bg-[#3CEBFF] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                      >
                        Jump to {formatCr(customJumpRoundedCr)}
                      </button>
                    </div>

                    {!customJumpValidation.allowed && customJumpValidation.reason && (
                      <p className="text-[11px] font-medium text-amber-300">
                        {customJumpValidation.reason}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleUserBid}
                  disabled={!userBidValidation.allowed}
                  className="sm:flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm sm:text-base font-bold text-[#0B1021] transition-colors hover:bg-[#E5C454] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap"
                >
                  <HandCoins className="h-4 w-4 shrink-0" />
                  <span>
                    {auction.highestBidderId
                      ? `Raise Bid · ${formatCr(nextBidAmount)} (+${incrementAmount.toFixed(2)})`
                      : `Open Bid · ${formatCr(nextBidAmount)}`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipPlayer}
                  className={`min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    userSkipped
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                      : 'border-white/15 bg-[#0B1021] text-slate-200 hover:border-[#00E5FF] hover:text-white'
                  }`}
                >
                  <SkipForward className="h-4 w-4 shrink-0" />
                  <span>
                    {humanFranchises.length > 1
                      ? `Skip (${auction.skippedByFranchiseIds.length}/${humanFranchises.length})`
                      : 'Skip Player'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipEntireSet}
                  className={`min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    userSkippedSet
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                      : 'border-amber-500/40 bg-[#0B1021] text-amber-200 hover:border-[#D4AF37] hover:text-white'
                  }`}
                >
                  <FastForward className="h-4 w-4 shrink-0" />
                  <span>
                    {humanFranchises.length > 1
                      ? `Skip Set Vote: ${auction.skippedSetByFranchiseIds.length}/${humanFranchises.length} Humans Ready`
                      : 'Skip Entire Set'}
                  </span>
                </button>
              </div>

              {!userBidValidation.allowed && userBidValidation.reason && (
                <p className="mt-2.5 text-xs font-medium text-amber-300">
                  Bid Locked: {userBidValidation.reason}
                </p>
              )}
            </div>
          </section>

          {/* Right: Franchise Purses & Slot Caps */}
          <aside className="lg:col-span-5">
            <div className="rounded-xl border border-white/10 bg-[#111830] p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white">
                  Franchise Purses &amp; Slot Caps
                </h3>
                <span className="text-xs text-slate-400">
                  Min {mode.minSquadSize} · Max {mode.maxOverseasSquad} OVS · 1 WK Req
                </span>
              </div>

              <div className="space-y-2.5">
                {franchises.map((f) => {
                  const isUser = f.id === userFranchiseId;
                  const isLeader = f.id === auction.highestBidderId;
                  const ovs = getOverseasCount(f);
                  return (
                    <div
                      key={f.id}
                      className={`w-full rounded-lg border px-4 py-3 transition-colors ${
                        isLeader
                          ? 'border-[#D4AF37] bg-[#16203D]'
                          : isUser
                            ? 'border-[#00E5FF]/50 bg-[#0F172E]'
                            : 'border-white/10 bg-[#0B1021]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="inline-block h-3 w-3 rounded-sm shrink-0"
                            style={{ backgroundColor: f.accentHex }}
                          />
                          <span className="truncate text-sm font-bold text-white">
                            {f.name}
                            {isUser ? ' (You)' : ''}
                          </span>
                        </div>
                        <span className="font-mono-num text-sm font-bold text-[#D4AF37] shrink-0">
                          {formatCr(f.purseRemainingCr)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                        <span>
                          Squad {f.squad.length}/{mode.maxSquadSize} · Overseas{' '}
                          {ovs}/{mode.maxOverseasSquad}
                        </span>
                        {isLeader && (
                          <span className="font-semibold text-[#D4AF37]">
                            Leading Lot
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>

        {/* Bottom Panel: Private My Franchise Squad */}
        <section
          aria-label="My Franchise Squad"
          className="rounded-xl border border-[#00E5FF]/35 bg-[#111830] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">
                My Franchise Squad — {userFranchise.name}
              </h2>
              <p className="text-xs text-slate-400">
                Private roster view (opponent acquisitions hidden during live bidding).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-400 mr-1.5">Purse Left:</span>
                <strong className="font-mono-num text-[#D4AF37]">
                  {formatCr(userFranchise.purseRemainingCr)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 mr-1.5">Overseas:</span>
                <strong className="font-mono-num text-white">
                  {userOverseasCount} / {mode.maxOverseasSquad}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 mr-1.5">Non-WK Bowlers:</span>
                <strong
                  className={`font-mono-num ${
                    userNonWkCount >= requiredBowlers
                      ? 'text-emerald-400'
                      : 'text-slate-200'
                  }`}
                >
                  {userNonWkCount} / {requiredBowlers} min
                </strong>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-bold ${
                  userWkCount >= 1
                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                }`}
              >
                {userWkCount >= 1 ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                <span>
                  {userWkCount >= 1
                    ? `1 WK Filled (${userWkCount})`
                    : '1 WK Mandatory (0/1)'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {groupedUserSquad.map((group) => (
              <div
                key={group.key}
                className="rounded-lg border border-white/10 bg-[#0B1021] p-3.5"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                    {group.label}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-slate-400">
                    {group.items.length}
                  </span>
                </div>
                {group.items.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">None signed yet</p>
                ) : (
                  <ul className="space-y-1.5 max-h-32 overflow-y-auto pr-1 text-xs">
                    {group.items.map((s) => (
                      <li
                        key={s.player.id}
                        className="flex items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-b-0"
                      >
                        <span className="truncate text-slate-200">
                          {s.player.name}
                          {s.player.isOverseas ? ' (OVS)' : ''}
                        </span>
                        <span className="font-mono-num text-[#D4AF37] shrink-0">
                          {formatCr(s.boughtPriceCr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
