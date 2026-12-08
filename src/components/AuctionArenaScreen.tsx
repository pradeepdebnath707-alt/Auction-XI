import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Gavel,
  HandCoins,
  Layers,
  Minus,
  Play,
  Plus,
  ShieldAlert,
  Shuffle,
  SkipForward,
  TrendingUp,
  Users,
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
import { soundEngine } from '../utils/soundEngine';
import { BottomNavDock, DockTabId, TopHudBar } from './GameHudChrome';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';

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

type SetPreviewFilter = 'ALL' | 'UPCOMING' | 'SOLD' | 'UNSOLD';

interface LotOutcomeOverlay {
  id: number;
  sold: boolean;
  playerName: string;
  franchiseShortCode?: string;
  franchiseAccentHex?: string;
  priceCr?: number;
}

function renderPublicStatLines(player: Player): Array<{ label: string; value: string }> {
  const s = player.publicStats;
  const matchesLine = { label: 'Matches', value: String(s.matches ?? 0) };
  if (player.role === 'BAT') {
    return [
      matchesLine,
      { label: 'Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(1) },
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
      { label: 'Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(1) },
      { label: 'Catches', value: String(s.catches ?? 0) },
    ];
  }
  return [
    matchesLine,
    { label: 'Runs', value: String(s.runs ?? 0) },
    { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(1) },
    { label: 'Wickets', value: String(s.wickets ?? 0) },
    { label: 'Economy', value: (s.economy ?? 0).toFixed(2) },
  ];
}

export const AuctionArenaScreen: React.FC<AuctionArenaScreenProps> = ({
  config,
  franchises,
  auction,
  userFranchiseId,
  onUpdateState,
  onProceedToCaptainSelect,
}) => {
  const mode = resolveModeSpec(config);
  const currentPlayer = auction.pool[auction.currentIndex] ?? null;
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const [dockTab, setDockTab] = useState<'AUCTION' | 'SQUAD'>('AUCTION');
  const [setFilter, setSetFilter] = useState<SetPreviewFilter>('UPCOMING');
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [showCustomJump, setShowCustomJump] = useState<boolean>(false);
  const [customJumpCr, setCustomJumpCr] = useState<number>(5);
  const [lotBidCount, setLotBidCount] = useState<number>(0);
  const [lotOutcome, setLotOutcome] = useState<LotOutcomeOverlay | null>(null);
  const [shakeActive, setShakeActive] = useState<boolean>(false);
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

  useEffect(() => {
    if (!lotOutcome) return;
    const t = window.setTimeout(() => setLotOutcome(null), 1350);
    return () => window.clearTimeout(t);
  }, [lotOutcome]);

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

  const userSkipped = auction.skippedByFranchiseIds.includes(userFranchise.id);
  const userSkippedSet = auction.skippedSetByFranchiseIds.includes(
    userFranchise.id,
  );

  const announceSale = (nextAuction: AuctionState, prefix = '') => {
    const lastSale = nextAuction.soldLog[0];
    if (!lastSale) return;
    if (lastSale.sold) {
      const buyer = franchises.find((f) => f.id === lastSale.franchiseId);
      soundEngine.playSoldHammer();
      triggerShake();
      setLotOutcome({
        id: Date.now(),
        sold: true,
        playerName: lastSale.player.name,
        franchiseShortCode: buyer?.shortCode,
        franchiseAccentHex: buyer?.accentHex,
        priceCr: lastSale.priceCr,
      });
      if (lastSale.franchiseId === userFranchiseId) {
        setBannerText(
          `${prefix}SIGNED: ${lastSale.player.name} joined your squad (${formatCr(lastSale.priceCr)})`,
        );
      } else {
        setBannerText(
          `${prefix}SOLD: ${lastSale.player.name} signed by ${buyer?.shortCode ?? lastSale.franchiseName} for ${formatCr(lastSale.priceCr)}`,
        );
      }
    } else {
      soundEngine.playUnsold();
      setLotOutcome({
        id: Date.now(),
        sold: false,
        playerName: lastSale.player.name,
      });
      setBannerText(
        `${prefix}UNSOLD: ${lastSale.player.name} moved to Unsold Pool`,
      );
    }
  };

  const handleUserBid = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    if (!userBidValidation.allowed) return;
    const nextCount = lotBidCount + 1;
    setLotBidCount(nextCount);
    soundEngine.playBidRaise(nextCount);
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
    const nextCount = lotBidCount + 1;
    setLotBidCount(nextCount);
    soundEngine.playBidRaise(nextCount);
    setShowCustomJump(false);
    onUpdateState(res.nextAuction, franchises);
  };

  const handleSkipPlayer = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    soundEngine.playButtonTouch();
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
    soundEngine.playSetSkip();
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
      soundEngine.playSoldHammer();
      triggerShake();
      setBannerText(
        `Set Skipped · AI Bots signed ${botsSignedCount} player${botsSignedCount === 1 ? '' : 's'}, ${unsoldCount} moved to Unsold Pool`,
      );
    }
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleSelectDeck = (deckMode: AuctionDeckMode) => {
    soundEngine.playButtonTouch();
    setBannerText(null);
    setSetFilter('UPCOMING');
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
    soundEngine.playScreenSlide();
    setBannerText(null);
    setDockTab('AUCTION');
    lastTimerResolvedLotRef.current = null;
    onUpdateState(beginAuctionSet(auction), franchises);
  };

  const handleSimRemainingAuction = () => {
    soundEngine.playButtonTouch();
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
    soundEngine.playSoldHammer();
    onUpdateState(currAuction, currFranchises);
  };

  useEffect(() => {
    lastTimerResolvedLotRef.current = null;
    setShowCustomJump(false);
    setLotBidCount(0);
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
        setLotBidCount((prev) => {
          const next = prev + 1;
          soundEngine.playBidRaise(next);
          return next;
        });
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
      accent: 'text-[#00E5FF]',
      items: userFranchise.squad.filter((s) => s.player.role === 'BAT'),
    },
    {
      key: 'WK',
      label: 'WK',
      accent: 'text-[#F5B82E]',
      items: userFranchise.squad.filter((s) => s.player.role === 'WK'),
    },
    {
      key: 'ALL',
      label: 'ALL',
      accent: 'text-emerald-300',
      items: userFranchise.squad.filter((s) => s.player.role === 'AR'),
    },
    {
      key: 'BOWL',
      label: 'BOWL',
      accent: 'text-sky-300',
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

  const setSoldLog = useMemo(() => {
    return auction.soldLog.filter((entry) => {
      if (
        auction.activeSet === 'BALANCED_SHUFFLE' ||
        auction.activeSet === 'UNSOLD_RECALL'
      ) {
        return true;
      }
      return entry.player.auctionSet === auction.activeSet;
    });
  }, [auction.soldLog, auction.activeSet]);

  const handleDockSelect = (tab: DockTabId) => {
    if (tab === 'AUCTION' || tab === 'SQUAD') {
      setDockTab(tab);
    }
  };

  const renderPrivateSquadPanel = () => (
    <section
      aria-label="My Franchise Squad"
      className="mx-auto max-w-[1260px] space-y-4"
    >
      <div className="neu-card-highlight p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-1">
            <Users className="h-3.5 w-3.5" />
            <span>Private Franchise Locker</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {userFranchise.name} ({userFranchise.shortCode})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="neu-inset px-3 py-2">
            <span className="text-slate-400 mr-1.5">Purse:</span>
            <strong className="font-mono-num text-[#F5B82E]">
              {formatCr(userFranchise.purseRemainingCr)}
            </strong>
          </div>
          <div className="neu-inset px-3 py-2">
            <span className="text-slate-400 mr-1.5">Overseas:</span>
            <strong className="font-mono-num text-white">
              {userOverseasCount}/{mode.maxOverseasSquad}
            </strong>
          </div>
          <div className="neu-inset px-3 py-2">
            <span className="text-slate-400 mr-1.5">Non-WK:</span>
            <strong
              className={`font-mono-num ${
                userNonWkCount >= requiredBowlers
                  ? 'text-emerald-400'
                  : 'text-slate-200'
              }`}
            >
              {userNonWkCount}/{requiredBowlers} min
            </strong>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold ${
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
          <div key={group.key} className="neu-card p-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 mb-3">
              <span className={`text-xs font-bold uppercase tracking-wider ${group.accent}`}>
                {group.label}
              </span>
              <span className="neu-pill px-2 py-0.5 font-mono-num text-xs font-bold text-slate-300">
                {group.items.length}
              </span>
            </div>
            {group.items.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">None signed yet</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {group.items.map((s) => {
                  const country = getCountryDisplay(s.player.nationality);
                  return (
                    <li
                      key={s.player.id}
                      className="neu-inset flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="truncate text-slate-100 font-semibold">
                        <span className="mr-1.5" aria-hidden="true">
                          {country.flag}
                        </span>
                        {s.player.name}
                      </span>
                      <span className="font-mono-num font-bold text-[#F5B82E] shrink-0">
                        {formatCr(s.boughtPriceCr)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  /* STATE 1: AUCTION COMPLETE */
  if (auction.status === 'COMPLETE' || !currentPlayer) {
    return (
      <main
        className={`h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100 ${
          shakeActive ? 'animate-stadium-shake' : ''
        }`}
      >
        <TopHudBar
          roomBadge={`${mode.label} · Auction Complete`}
          purseRemainingCr={userFranchise.purseRemainingCr}
          squadCount={userFranchise.squad.length}
          maxSquadSize={mode.maxSquadSize}
          franchiseShortCode={userFranchise.shortCode}
          franchiseAccentHex={userFranchise.accentHex}
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
          {dockTab === 'SQUAD' ? (
            renderPrivateSquadPanel()
          ) : (
            <div className="mx-auto max-w-[1180px] space-y-6">
              <div className="neu-card-gold p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F5B82E] mb-1">
                    <Gavel className="h-4 w-4" />
                    <span>Gavel Down · {franchises.length} Squads Finalized</span>
                  </div>
                  <h1 className="font-display text-4xl sm:text-5xl font-extrabold gold-metallic-text">
                    Auction Concluded
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onProceedToCaptainSelect(franchises);
                  }}
                  className="gold-metallic-btn neu-press min-h-[48px] rounded-xl px-7 py-3 text-sm font-extrabold"
                >
                  Appoint Season Captain
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {franchises.map((f) => (
                  <div key={f.id} className="neu-card p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="inline-flex h-6 items-center rounded-md px-2 font-display text-xs font-extrabold text-white"
                          style={{ backgroundColor: f.accentHex }}
                        >
                          {f.shortCode}
                        </span>
                        <span className="truncate font-bold text-white">
                          {f.name}
                        </span>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-[#F5B82E] shrink-0">
                        {formatCr(f.purseRemainingCr)} left
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {f.squad.length} Players · {getOverseasCount(f)} Overseas
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-200 max-h-48 overflow-y-auto neu-scroll pr-1">
                      {f.squad.map((s) => {
                        const roleTag = getDisplayRoleTag(
                          s.player.role,
                          s.player.bowlingStyle,
                        );
                        return (
                          <li
                            key={s.player.id}
                            className="neu-inset flex items-center justify-between gap-2 px-2.5 py-1.5"
                          >
                            <span className="truncate flex items-center gap-1.5">
                              <span
                                className={`rounded border px-1 py-0.2 text-[10px] font-bold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                              >
                                {roleTag.label}
                              </span>
                              <span className="truncate">{s.player.name}</span>
                            </span>
                            <span className="font-mono-num text-[#F5B82E] shrink-0">
                              {formatCr(s.boughtPriceCr)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <BottomNavDock
          activeTab={dockTab}
          onSelectTab={handleDockSelect}
          disabledTabs={['MATCHES', 'STANDINGS', 'AWARDS']}
        />
      </main>
    );
  }

  /* STATE 2: PRE-AUCTION DECK FORMAT CHOICE */
  if (auction.status === 'DECK_SELECT') {
    return (
      <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
        <TopHudBar
          roomBadge={`${mode.label} · Deck Select`}
          purseRemainingCr={userFranchise.purseRemainingCr}
          squadCount={userFranchise.squad.length}
          maxSquadSize={mode.maxSquadSize}
          franchiseShortCode={userFranchise.shortCode}
          franchiseAccentHex={userFranchise.accentHex}
          rightActions={
            <button
              type="button"
              onClick={handleSimRemainingAuction}
              className="neu-pill neu-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5 text-[#F5B82E]" />
              <span>Auto-Complete</span>
            </button>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
          {dockTab === 'SQUAD' ? (
            renderPrivateSquadPanel()
          ) : (
            <div className="mx-auto max-w-[1160px] space-y-5">
              <div className="neu-card px-5 py-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-1">
                  <Layers className="h-4 w-4" />
                  <span>{mode.label} · {config.totalTeams} Teams</span>
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-wide gold-metallic-text">
                  Choose Your Auction Pool
                </h1>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
                <section
                  aria-label="Classic Set-by-Set Sequence"
                  className="lg:col-span-5 neu-card-highlight flex flex-col justify-between p-6 space-y-5"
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
                      Progress sequentially through all 5 official IPL Auction Sets with dedicated Auction Table previews before each round:
                    </p>
                    <div className="neu-inset p-3 text-xs font-semibold text-slate-300">
                      Set 1 Marquee → Set 2 Batters → Set 3 All-Rounders → Set 4 Wicketkeepers → Set 5 Specialist Bowlers
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectDeck('SET_WISE')}
                    className="neu-press min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00E5FF] px-5 py-3 text-sm font-extrabold text-[#090D1A] hover:bg-[#3CEBFF]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Start Classic Set-by-Set Auction</span>
                  </button>
                </section>

                <section
                  aria-label="Balanced Shuffle Deck"
                  className="lg:col-span-7 neu-card-gold flex flex-col justify-between p-6 space-y-5"
                >
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5B82E]">
                        <Shuffle className="h-4 w-4" />
                        <span>
                          Mode-Scaled {balancedSpec.deckSize}-Star Pool ({config.totalTeams} Teams)
                        </span>
                      </div>
                      <h2 className="font-display text-3xl font-bold text-white">
                        Balanced Shuffle Deck
                      </h2>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        Dynamically scaled for {mode.label} ({config.totalTeams} teams) with {balancedSpec.wkCount} Wicketkeepers locked. Customize the non-WK role balance below; unsold lots route exclusively to Unsold Recall.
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
                    className="gold-metallic-btn neu-press min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold"
                  >
                    <Shuffle className="h-4 w-4" />
                    <span>
                      Start Balanced Shuffle Deck ({balancedSpec.deckSize} Players)
                    </span>
                  </button>
                </section>
              </div>
            </div>
          )}
        </div>

        <BottomNavDock
          activeTab={dockTab}
          onSelectTab={handleDockSelect}
          disabledTabs={['MATCHES', 'STANDINGS', 'AWARDS']}
        />
      </main>
    );
  }

  /* STATE 3: SET PREVIEW / AUCTION TABLE */
  if (auction.status === 'SET_PREVIEW') {
    const canConcludeEarly =
      auction.isAcceleratedRound && allSquadsMeetMinimum(franchises, mode);

    const soldLots = setSoldLog.filter((s) => s.sold);
    const unsoldLots = setSoldLog.filter((s) => !s.sold);

    type TableCardEntry =
      | { kind: 'UPCOMING'; player: Player }
      | {
          kind: 'SOLD' | 'UNSOLD';
          player: Player;
          franchiseShortCode?: string;
          franchiseAccentHex?: string;
          priceCr: number;
        };

    const upcomingEntries: TableCardEntry[] = previewPlayers.map((player) => ({
      kind: 'UPCOMING',
      player,
    }));

    const resolvedEntries: TableCardEntry[] = setSoldLog.map((entry) => {
      const buyer = franchises.find((f) => f.id === entry.franchiseId);
      return {
        kind: entry.sold ? 'SOLD' : 'UNSOLD',
        player: entry.player,
        franchiseShortCode: buyer?.shortCode ?? entry.franchiseName,
        franchiseAccentHex: buyer?.accentHex,
        priceCr: entry.priceCr,
      };
    });

    const filteredCards: TableCardEntry[] =
      setFilter === 'UPCOMING'
        ? upcomingEntries
        : setFilter === 'SOLD'
          ? resolvedEntries.filter((e) => e.kind === 'SOLD')
          : setFilter === 'UNSOLD'
            ? resolvedEntries.filter((e) => e.kind === 'UNSOLD')
            : [...upcomingEntries, ...resolvedEntries];

    return (
      <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
        <TopHudBar
          roomBadge={`${mode.label} · ${activeSetInfo.title}`}
          purseRemainingCr={userFranchise.purseRemainingCr}
          squadCount={userFranchise.squad.length}
          maxSquadSize={mode.maxSquadSize}
          franchiseShortCode={userFranchise.shortCode}
          franchiseAccentHex={userFranchise.accentHex}
          rightActions={
            <>
              {canConcludeEarly && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onUpdateState({ ...auction, status: 'COMPLETE' }, franchises);
                  }}
                  className="neu-pill neu-press px-3 py-1.5 text-xs font-bold text-[#00E5FF] border-[#00E5FF]/50"
                >
                  Conclude
                </button>
              )}
              <button
                type="button"
                onClick={handleSimRemainingAuction}
                className="neu-pill neu-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white"
              >
                <FastForward className="h-3.5 w-3.5 text-[#F5B82E]" />
                <span className="hidden sm:inline">Auto-Complete</span>
                <span className="sm:hidden">Auto</span>
              </button>
            </>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-4 sm:px-8">
          {dockTab === 'SQUAD' ? (
            renderPrivateSquadPanel()
          ) : (
            <div className="mx-auto max-w-[1240px] space-y-4">
              {/* Set Banner & Strategy Strip */}
              <div className="neu-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-wide gold-metallic-text">
                      {auction.activeSet === 'BALANCED_SHUFFLE'
                        ? `BALANCED SHUFFLE DECK (${auction.pool.length})`
                        : activeSetInfo.title}
                    </h1>
                    {auction.activeSet === 'BALANCED_SHUFFLE' && auction.balancedDeckSpec && (
                      <p className="font-mono-num text-xs text-slate-300 mt-0.5">
                        {auction.balancedDeckSpec.wkCount} WK · {auction.balancedDeckSpec.batCount} BAT · {auction.balancedDeckSpec.allCount} ALL · {auction.balancedDeckSpec.paceCount} PACE · {auction.balancedDeckSpec.spinCount} SPIN
                      </p>
                    )}
                  </div>

                  {/* Segmented Filter Pills */}
                  <div
                    role="group"
                    aria-label="Filter Auction Table Players"
                    className="neu-inset inline-flex items-center gap-1 p-1"
                  >
                    {(
                      [
                        { id: 'UPCOMING', label: `UPCOMING (${upcomingEntries.length})` },
                        { id: 'SOLD', label: `SOLD (${soldLots.length})` },
                        { id: 'UNSOLD', label: `UNSOLD (${unsoldLots.length})` },
                        { id: 'ALL', label: `ALL (${upcomingEntries.length + resolvedEntries.length})` },
                      ] as const
                    ).map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setSetFilter(pill.id);
                        }}
                        className={`neu-press rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors ${
                          setFilter === pill.id
                            ? 'bg-[#00E5FF] text-[#090D1A]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Strategy Inset Strip */}
                <div className="neu-inset flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span>
                      Franchise:{' '}
                      <strong className="text-white">{userFranchise.name}</strong>
                    </span>
                    <span>
                      Purse:{' '}
                      <strong className="font-mono-num text-[#F5B82E]">
                        {formatCr(userFranchise.purseRemainingCr)}
                      </strong>
                    </span>
                    <span>
                      Squad:{' '}
                      <strong className="font-mono-num text-white">
                        {userFranchise.squad.length}/{mode.maxSquadSize} (Min {mode.minSquadSize})
                      </strong>
                    </span>
                    <span>
                      Overseas:{' '}
                      <strong className="font-mono-num text-[#00E5FF]">
                        {userOverseasCount}/{mode.maxOverseasSquad}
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
              </div>

              {/* Neumorphic Player Cards Grid */}
              <section aria-label="Upcoming Auction Set Players">
                {filteredCards.length === 0 ? (
                  <div className="neu-card p-8 text-center text-sm text-slate-400">
                    No {setFilter.toLowerCase()} players in this set yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                    {filteredCards.map((entry, idx) => {
                      const p = entry.player;
                      const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                      const country = getCountryDisplay(p.nationality);
                      const stats = renderPublicStatLines(p).slice(0, 3);
                      return (
                        <article
                          key={`${entry.kind}-${p.id}-${idx}`}
                          className={`p-4 space-y-3 ${
                            entry.kind === 'SOLD'
                              ? 'neu-card-gold'
                              : entry.kind === 'UPCOMING'
                                ? 'neu-card'
                                : 'neu-card opacity-75'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                              >
                                {roleTag.label}
                              </span>
                              <span className="neu-inset px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                                <span className="mr-1" aria-hidden="true">
                                  {country.flag}
                                </span>
                                {country.code}
                              </span>
                              {entry.kind === 'SOLD' && (
                                <span
                                  className="rounded-md px-2 py-0.5 text-[10px] font-extrabold text-white"
                                  style={{
                                    backgroundColor:
                                      entry.franchiseAccentHex ?? '#16A34A',
                                  }}
                                >
                                  SOLD · {entry.franchiseShortCode}
                                </span>
                              )}
                              {entry.kind === 'UNSOLD' && (
                                <span className="rounded-md border border-rose-500/40 bg-rose-950/50 px-2 py-0.5 text-[10px] font-extrabold text-rose-300">
                                  UNSOLD
                                </span>
                              )}
                            </div>

                            <span className="font-mono-num text-sm font-extrabold text-[#F5B82E] shrink-0">
                              {formatCr(
                                entry.kind === 'SOLD'
                                  ? entry.priceCr
                                  : p.basePriceCr,
                              )}
                            </span>
                          </div>

                          <div>
                            <h3 className="font-display text-xl font-bold text-white leading-tight">
                              {p.name}
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              {p.abilities.slice(0, 2).join(' · ') || p.eras.join(', ')}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {stats.map((st) => (
                              <div key={st.label} className="neu-inset px-2.5 py-1.5 text-center">
                                <div className="text-[10px] text-slate-400">
                                  {st.label}
                                </div>
                                <div className="font-mono-num text-xs font-bold text-white">
                                  {st.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Pinned Thumb-Zone Action Bar */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-2.5 sm:px-8">
          <div className="mx-auto max-w-[1240px] flex items-center justify-end">
            <button
              type="button"
              onClick={handleBeginSetBidding}
              className="gold-metallic-btn neu-press w-full sm:w-auto sm:min-w-[280px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Begin Set Bidding ({previewPlayers.length})</span>
            </button>
          </div>
        </div>

        <BottomNavDock
          activeTab={dockTab}
          onSelectTab={handleDockSelect}
          disabledTabs={['MATCHES', 'STANDINGS', 'AWARDS']}
        />
      </main>
    );
  }

  /* STATE 4: LIVE BIDDING STAGE */
  const statLines = renderPublicStatLines(currentPlayer);
  const roleTag = getDisplayRoleTag(
    currentPlayer.role,
    currentPlayer.bowlingStyle,
  );
  const country = getCountryDisplay(currentPlayer.nationality);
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
    <main
      className={`relative h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100 ${
        shakeActive ? 'animate-stadium-shake' : ''
      }`}
    >
      <TopHudBar
        roomBadge={`${mode.label} · Lot ${auction.currentIndex + 1}/${auction.pool.length}`}
        purseRemainingCr={userFranchise.purseRemainingCr}
        squadCount={userFranchise.squad.length}
        maxSquadSize={mode.maxSquadSize}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
        rightActions={
          <>
            {canConcludeAccelerated && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onUpdateState({ ...auction, status: 'COMPLETE' }, franchises);
                }}
                className="neu-pill neu-press px-3 py-1.5 text-xs font-bold text-[#00E5FF] border-[#00E5FF]/50"
              >
                Conclude Auction
              </button>
            )}
            <button
              type="button"
              onClick={handleSimRemainingAuction}
              className="neu-pill neu-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5 text-[#F5B82E]" />
              <span className="hidden sm:inline">Auto-Complete Auction</span>
              <span className="sm:hidden">Auto</span>
            </button>
          </>
        }
      />

      {/* Non-blocking SOLD / UNSOLD Hammer Overlay */}
      {lotOutcome && (
        <div
          key={lotOutcome.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-4"
        >
          <div
            className={`animate-hammer-stamp px-6 py-3 flex items-center gap-3 shadow-2xl ${
              lotOutcome.sold
                ? 'neu-card-gold border-2 border-[#F5B82E]'
                : 'neu-card border-2 border-rose-500/70'
            }`}
          >
            <Gavel
              className={`h-5 w-5 shrink-0 ${
                lotOutcome.sold ? 'text-[#F5B82E]' : 'text-rose-400'
              }`}
            />
            <div>
              <div
                className={`font-display text-lg font-extrabold tracking-widest ${
                  lotOutcome.sold ? 'gold-metallic-text' : 'text-rose-400'
                }`}
              >
                {lotOutcome.sold ? 'HAMMER DOWN · SOLD!' : 'LOT PASSED · UNSOLD'}
              </div>
              <div className="text-xs font-semibold text-white">
                {lotOutcome.playerName}
                {lotOutcome.sold && lotOutcome.priceCr !== undefined
                  ? ` → ${lotOutcome.franchiseShortCode ?? ''} (${formatCr(lotOutcome.priceCr)})`
                  : ''}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Scrollable Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-3 py-3 sm:px-6">
        {dockTab === 'SQUAD' ? (
          renderPrivateSquadPanel()
        ) : (
          <div className="mx-auto max-w-[1260px] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white">
                {auction.activeSet === 'BALANCED_SHUFFLE'
                  ? `BALANCED SHUFFLE DECK (${auction.pool.length} STARS)`
                  : activeSetInfo.title}
              </h1>
              <span className="neu-pill px-3 py-1 text-xs font-medium text-slate-300">
                {mode.label} · Lot {auction.currentIndex + 1} of {auction.pool.length}
                {auction.unsoldPool.length > 0 && !auction.isAcceleratedRound
                  ? ` · ${auction.unsoldPool.length} Unsold`
                  : ''}
              </span>
            </div>

            {auction.isAcceleratedRound && (
              <div className="neu-card-highlight flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#00E5FF]">
                <Zap className="h-4 w-4 shrink-0" />
                <span>
                  Accelerated Recall Round (6s Bid Timer): Unsold players return at ₹0.20 Cr base price so squads can complete open slots.
                </span>
              </div>
            )}

            {bannerText && (
              <div className="neu-card-gold px-4 py-2 text-xs sm:text-sm font-semibold text-[#F5B82E]">
                {bannerText}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
              {/* Left (7 cols): Hero Player Auction Card */}
              <section className="lg:col-span-7 neu-card-highlight p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                      >
                        {roleTag.label}
                      </span>
                      <span className="neu-inset px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                        <span className="mr-1" aria-hidden="true">
                          {country.flag}
                        </span>
                        {currentPlayer.nationality} ({currentPlayer.isOverseas ? 'Overseas' : 'Domestic'})
                      </span>
                      <span className="neu-inset px-2 py-0.5 text-[11px] text-slate-400">
                        {currentPlayer.eras.join(', ')}
                      </span>
                    </div>
                    <h2 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
                      {currentPlayer.name}
                    </h2>
                  </div>

                  <div className="neu-inset px-3.5 py-2 text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Base Price
                    </div>
                    <div className="font-mono-num text-lg font-extrabold text-[#F5B82E]">
                      {formatCr(currentPlayer.basePriceCr)}
                    </div>
                  </div>
                </div>

                {/* Public Scouting Stats */}
                <div
                  className={`grid gap-2.5 ${
                    statLines.length === 3
                      ? 'grid-cols-3'
                      : statLines.length === 4
                        ? 'grid-cols-2 sm:grid-cols-4'
                        : 'grid-cols-2 sm:grid-cols-5'
                  }`}
                >
                  {statLines.map((stat) => (
                    <div key={stat.label} className="neu-inset px-3 py-2.5">
                      <div className="text-[11px] text-slate-400">{stat.label}</div>
                      <div className="font-mono-num text-xl font-extrabold text-white">
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Authentic IPL Role Abilities */}
                {currentPlayer.abilities && currentPlayer.abilities.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                      Abilities:
                    </span>
                    {currentPlayer.abilities.map((ab) => (
                      <span
                        key={ab}
                        className="neu-pill px-2.5 py-0.5 text-[11px] font-semibold text-[#00E5FF]"
                      >
                        {ab}
                      </span>
                    ))}
                  </div>
                )}

                {/* Live Bid + Circular Countdown Timer */}
                <div className="neu-inset p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      {auction.highestBidderId ? 'Current Highest Bid' : 'Opening Bid'}
                    </div>
                    <div className="font-mono-num text-4xl font-extrabold text-[#00E5FF]">
                      {formatCr(auction.currentBidCr)}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-300">
                      {highestBidder ? (
                        <>
                          <span
                            className="inline-flex h-5 items-center rounded px-1.5 font-display text-[11px] font-extrabold text-white"
                            style={{ backgroundColor: highestBidder.accentHex }}
                          >
                            {highestBidder.shortCode}
                          </span>
                          <span>
                            Held by <strong className="text-white">{highestBidder.name}</strong>
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">No bids placed yet</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Shot Clock
                      </div>
                      <div
                        className={`text-xs font-extrabold ${
                          auction.secondsRemaining <= 3
                            ? 'text-rose-400'
                            : auction.secondsRemaining <= 5
                              ? 'text-[#F5B82E]'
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
                          stroke="#050811"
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
                                ? '#F5B82E'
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
                        className={`absolute font-mono-num text-base font-extrabold ${
                          auction.secondsRemaining <= 3
                            ? 'text-rose-400'
                            : auction.secondsRemaining <= 5
                              ? 'text-[#F5B82E]'
                              : 'text-[#00E5FF]'
                        }`}
                      >
                        {auction.secondsRemaining}s
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress Strip */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#050811]">
                  <div
                    className={`h-full transition-[transform,background-color] duration-300 origin-left ${
                      auction.secondsRemaining <= 3
                        ? 'bg-rose-500'
                        : auction.secondsRemaining <= 5
                          ? 'bg-[#F5B82E]'
                          : 'bg-[#00E5FF]'
                    }`}
                    style={{ transform: `scaleX(${timerPct / 100})` }}
                  />
                </div>
              </section>

              {/* Right (5 cols): Opponent Purses & Slot Caps */}
              <aside className="lg:col-span-5 neu-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                  <h3 className="text-sm font-bold text-white">
                    Franchise Purses &amp; Slot Caps
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Min {mode.minSquadSize} · Max {mode.maxOverseasSquad} OVS · 1 WK
                  </span>
                </div>

                <div className="space-y-2 max-h-[340px] overflow-y-auto neu-scroll pr-1">
                  {franchises.map((f) => {
                    const isUser = f.id === userFranchiseId;
                    const isLeader = f.id === auction.highestBidderId;
                    const ovs = getOverseasCount(f);
                    return (
                      <div
                        key={f.id}
                        className={`px-3.5 py-2.5 transition-all ${
                          isLeader
                            ? 'neu-card-gold border-[#F5B82E]'
                            : isUser
                              ? 'neu-card-highlight'
                              : 'neu-inset'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="inline-flex h-5 items-center rounded px-1.5 font-display text-[11px] font-extrabold text-white shrink-0"
                              style={{ backgroundColor: f.accentHex }}
                            >
                              {f.shortCode}
                            </span>
                            <span className="truncate text-xs sm:text-sm font-bold text-white">
                              {f.name}
                              {isUser ? ' (You)' : ''}
                            </span>
                          </div>
                          <span className="font-mono-num text-xs sm:text-sm font-bold text-[#F5B82E] shrink-0">
                            {formatCr(f.purseRemainingCr)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            Squad {f.squad.length}/{mode.maxSquadSize} · Overseas{' '}
                            {ovs}/{mode.maxOverseasSquad}
                          </span>
                          {isLeader && (
                            <span className="font-extrabold text-[#F5B82E]">
                              Leading Lot
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Thumb-Zone Bidding Console (Shown in AUCTION tab) */}
      {dockTab === 'AUCTION' && (
        <div className="shrink-0 z-20 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-3 py-2.5 sm:px-6">
          <div className="mx-auto max-w-[1260px] space-y-2">
            {/* Expandable Custom Jump Picker */}
            {showCustomJump && (
              <div
                role="region"
                aria-label="Custom Jump Bid Picker"
                className="neu-card p-3 space-y-2.5"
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
                        className="neu-inset neu-press px-2.5 py-1 font-mono-num text-xs font-bold text-slate-200 hover:border-[#F5B82E] hover:text-[#F5B82E] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ₹{amt} Cr
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="neu-inset inline-flex items-center gap-1 p-1">
                    <button
                      type="button"
                      aria-label="Decrease Custom Jump by 0.50 Cr"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setCustomJumpCr((v) =>
                          Math.max(nextBidAmount, roundCr(v - 0.5)),
                        );
                      }}
                      className="neu-press inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#12192E] text-slate-200 hover:text-[#00E5FF]"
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
                      className="w-20 bg-transparent px-2 text-center font-mono-num text-sm font-bold text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase Custom Jump by 0.50 Cr"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setCustomJumpCr((v) =>
                          Math.min(
                            Math.max(nextBidAmount, safeMaxBidCr),
                            roundCr(v + 0.5),
                          ),
                        );
                      }}
                      className="neu-press inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#12192E] text-slate-200 hover:text-[#00E5FF]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!customJumpValidation.allowed}
                    onClick={() => handleJumpBid(customJumpRoundedCr)}
                    className="neu-press min-h-[38px] flex-1 rounded-xl bg-[#00E5FF] px-4 py-2 font-mono-num text-xs font-extrabold text-[#090D1A] hover:bg-[#3CEBFF] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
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

            {/* Quick Jump Strip + Safe Max */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleJumpBid(jump5TargetCr)}
                  disabled={!jump5Validation.allowed}
                  title={
                    jump5Validation.allowed
                      ? `Jump bid to ${formatCr(jump5TargetCr)}`
                      : jump5Validation.reason ?? 'Unavailable'
                  }
                  className="neu-inset neu-press min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#00E5FF] hover:border-[#00E5FF]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <TrendingUp className="h-3 w-3 shrink-0" />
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
                  className="neu-inset neu-press min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#F5B82E] hover:border-[#F5B82E]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <TrendingUp className="h-3 w-3 shrink-0" />
                  <span>+₹10 Cr ({formatCr(jump10TargetCr)})</span>
                </button>

                <button
                  type="button"
                  aria-expanded={showCustomJump}
                  onClick={() => {
                    soundEngine.playButtonTouch();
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
                  className={`neu-press min-h-[34px] inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    showCustomJump
                      ? 'border-[#00E5FF] bg-[#00E5FF] text-[#090D1A]'
                      : 'border-white/15 bg-[#12192E] text-slate-200 hover:border-[#00E5FF]'
                  }`}
                >
                  <span>Custom Jump</span>
                </button>
              </div>

              <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                Safe Max:{' '}
                <strong className="text-[#F5B82E]">
                  {formatCr(safeMaxBidCr)}
                </strong>
                {!userBidValidation.allowed && userBidValidation.reason && (
                  <span className="ml-2 text-amber-300">
                    · Locked: {userBidValidation.reason}
                  </span>
                )}
              </span>
            </div>

            {/* Primary CTA Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={handleUserBid}
                disabled={!userBidValidation.allowed}
                className="gold-metallic-btn neu-press sm:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm sm:text-base font-extrabold disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <HandCoins className="h-4 w-4 shrink-0" />
                <span>
                  {auction.highestBidderId
                    ? `RAISE PADDLE · ${formatCr(nextBidAmount)} (+${incrementAmount.toFixed(2)})`
                    : `RAISE PADDLE · ${formatCr(nextBidAmount)}`}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSkipPlayer}
                  className={`neu-press flex-1 sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap ${
                    userSkipped
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                      : 'border-white/15 bg-[#12192E] text-slate-200 hover:border-[#00E5FF]'
                  }`}
                >
                  <SkipForward className="h-4 w-4 shrink-0" />
                  <span>Skip Player</span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipEntireSet}
                  className={`neu-press flex-1 sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap ${
                    userSkippedSet
                      ? 'border-[#F5B82E] bg-[#F5B82E]/15 text-[#F5B82E]'
                      : 'border-amber-500/40 bg-[#12192E] text-amber-200 hover:border-[#F5B82E]'
                  }`}
                >
                  <FastForward className="h-4 w-4 shrink-0" />
                  <span>Skip Entire Set</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <BottomNavDock
        activeTab={dockTab}
        onSelectTab={handleDockSelect}
        disabledTabs={['MATCHES', 'STANDINGS', 'AWARDS']}
      />
    </main>
  );
};
