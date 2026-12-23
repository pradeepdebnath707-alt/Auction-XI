import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Gavel,
  HandCoins,
  Layers,
  Play,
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
  getNextBidAmount,
  getOverseasCount,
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
import {
  computeUnifiedPlayerAttributes,
  getOfficialAbilityTag,
} from '../engine/ballResolutionEngine';
import {
  evaluatePlayerForBot,
  isRankSLegend,
  pickBotBidder,
} from '../engine/botBidderAI';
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
import {
  RankOvrPill,
  StatsViewMode,
  getPlayerDisplayStatLines,
} from './PlayerRankMeta';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';

interface AuctionArenaScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  auction: AuctionState;
  userFranchiseId: string;
  muted: boolean;
  onToggleMute: () => void;
  auctionTitleBadge?: string;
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
  isRankS?: boolean;
}

export const AuctionArenaScreen: React.FC<AuctionArenaScreenProps> = ({
  config,
  franchises,
  auction,
  userFranchiseId,
  auctionTitleBadge,
  onUpdateState,
  onProceedToCaptainSelect,
}) => {
  const mode = resolveModeSpec(config);
  const currentPlayer = auction.pool[auction.currentIndex] ?? null;
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const [dockTab, setDockTab] = useState<'AUCTION' | 'SQUAD'>('AUCTION');
  const [broadcastTab, setBroadcastTab] = useState<'CURRENT' | 'LIST' | 'SQUADS'>('CURRENT');
  const [listCountryFilter, setListCountryFilter] = useState<'ALL' | 'INDIA' | 'OVERSEAS'>('ALL');
  const [setFilter, setSetFilter] = useState<SetPreviewFilter>('UPCOMING');
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [lotBidCount, setLotBidCount] = useState<number>(0);
  const [lotOutcome, setLotOutcome] = useState<LotOutcomeOverlay | null>(null);
  const [shakeActive, setShakeActive] = useState<boolean>(false);
  const [statsView, setStatsView] = useState<StatsViewMode>('2026');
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
    const remainingQueue = auction.pool.slice(auction.currentIndex + 1);
    for (const f of franchises) {
      if (f.isBot) {
        caps[f.id] = evaluatePlayerForBot(f, currentPlayer, mode, undefined, {
          difficulty: config.difficulty,
          remainingQueue,
        }).maxWillingCr;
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

  const raisePaddleTargetCr = useMemo(
    () =>
      currentPlayer
        ? auction.highestBidderId
          ? addCr(auction.currentBidCr, 0.25)
          : roundCr(currentPlayer.basePriceCr)
        : 0,
    [currentPlayer, auction.currentBidCr, auction.highestBidderId],
  );

  const userBidValidation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      raisePaddleTargetCr,
      auction.highestBidderId,
      mode,
      config.difficulty,
    );
  }, [
    currentPlayer,
    userFranchise,
    raisePaddleTargetCr,
    auction.highestBidderId,
    mode,
    config.difficulty,
  ]);

  const safeMaxBidCr = useMemo(() => {
    if (!currentPlayer || !userFranchise) return 0;
    return getSafeMaxBidCr(userFranchise, currentPlayer, mode, config.difficulty);
  }, [currentPlayer, userFranchise, mode, config.difficulty]);

  const jump100TargetCr = useMemo(
    () => addCr(auction.currentBidCr, 1.0),
    [auction.currentBidCr],
  );

  const jump100Validation = useMemo(() => {
    if (!currentPlayer || !userFranchise) {
      return { allowed: false, reason: 'Auction complete' };
    }
    return validateBid(
      userFranchise,
      currentPlayer,
      jump100TargetCr,
      auction.highestBidderId,
      mode,
      config.difficulty,
    );
  }, [
    currentPlayer,
    userFranchise,
    jump100TargetCr,
    auction.highestBidderId,
    mode,
    config.difficulty,
  ]);

  const userSkipped = auction.skippedByFranchiseIds.includes(userFranchise.id);
  const userSkippedSet = auction.skippedSetByFranchiseIds.includes(
    userFranchise.id,
  );

  const announceSale = (nextAuction: AuctionState, prefix = '') => {
    const lastSale = nextAuction.soldLog[0];
    if (!lastSale) return;
    const soldRankS = isRankSLegend(lastSale.player);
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
        isRankS: soldRankS,
      });
      if (lastSale.franchiseId === userFranchiseId) {
        setBannerText(
          `${soldRankS ? '★ ICON SIGNED: ' : `${prefix}SIGNED: `}${lastSale.player.name} → ${userFranchise.shortCode} (${formatCr(lastSale.priceCr)})`,
        );
      } else {
        setBannerText(
          `${soldRankS ? '★ ICON SOLD: ' : `${prefix}SOLD: `}${lastSale.player.name} → ${buyer?.shortCode ?? lastSale.franchiseName} (${formatCr(lastSale.priceCr)})`,
        );
      }
    } else {
      soundEngine.playUnsold();
      setLotOutcome({
        id: Date.now(),
        sold: false,
        playerName: lastSale.player.name,
        isRankS: soldRankS,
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
    onUpdateState(
      {
        ...auction,
        currentBidCr: raisePaddleTargetCr,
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
      config.difficulty,
    );
    if (!res.allowed) {
      if (res.reason) setBannerText(`Jump Bid Blocked: ${res.reason}`);
      return;
    }
    const nextCount = lotBidCount + 1;
    setLotBidCount(nextCount);
    soundEngine.playBidRaise(nextCount);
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
      config.difficulty,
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
      config.difficulty,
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
      const remainingQueue = currAuction.pool.slice(currAuction.currentIndex + 1);
      for (const f of currFranchises) {
        caps[f.id] = evaluatePlayerForBot(f, player, mode, undefined, {
          difficulty: config.difficulty,
          remainingQueue,
        }).maxWillingCr;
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
            config.difficulty,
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
    const rankS = isRankSLegend(currentPlayer);
    const delayMs = rankS
      ? 320 + Math.floor(Math.random() * 240)
      : 650 + Math.floor(Math.random() * 550);
    const timer = window.setTimeout(() => {
      const decision = pickBotBidder(
        franchises,
        currentPlayer,
        auction.currentBidCr,
        auction.highestBidderId,
        mode,
        botCapsRef.current.caps,
        Math.random,
        {
          difficulty: config.difficulty,
          remainingQueue: auction.pool.slice(auction.currentIndex + 1),
        },
      );
      if (decision) {
        setLotBidCount((prev) => {
          const next = prev + 1;
          soundEngine.playBidRaise(next);
          return next;
        });
        if (decision.isFrenzyJump) {
          const jumpingTeam = franchises.find((f) => f.id === decision.botId);
          setBannerText(
            `★ FRENZY BID: ${jumpingTeam?.shortCode ?? 'AI'} leaps to ${formatCr(decision.bidAmountCr)}!`,
          );
        }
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
            <span className="text-slate-400 mr-1.5">India:</span>
            <strong className="font-mono-num text-emerald-300">
              {userFranchise.squad.length - userOverseasCount}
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
          roomBadge={
            auctionTitleBadge
              ? `${auctionTitleBadge} · ${activeSetInfo.title}`
              : `${mode.label} · ${activeSetInfo.title}`
          }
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
                      return (
                        <article
                          key={`${entry.kind}-${p.id}-${idx}`}
                          className={`p-4 space-y-2.5 ${
                            entry.kind === 'SOLD'
                              ? 'neu-card-gold'
                              : entry.kind === 'UPCOMING'
                                ? 'neu-card'
                                : 'neu-card opacity-75'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                              >
                                {roleTag.label}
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

                          <div className="space-y-1">
                            <RankOvrPill player={p} compact />
                            <h3 className="font-display text-xl font-bold text-white leading-tight truncate">
                              {p.name}
                            </h3>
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

  /* STATE 4: 3-COLUMN 16:9 BROADCAST AUCTION ROOM (ZERO OVERLAP, STRICT 100DVH) */
  const statLines = getPlayerDisplayStatLines(currentPlayer, statsView);
  const officialAbilityTag = getOfficialAbilityTag(currentPlayer);
  const isRankS = isRankSLegend(currentPlayer);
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

  const attrs = computeUnifiedPlayerAttributes(currentPlayer);
  const userBatCount = userFranchise.squad.filter((s) => s.player.role === 'BAT').length;
  const userAllCount = userFranchise.squad.filter((s) => s.player.role === 'AR').length;
  const userPaceCount = userFranchise.squad.filter(
    (s) => s.player.role === 'BOWL' && s.player.bowlingStyle !== 'SPIN',
  ).length;
  const userSpinCount = userFranchise.squad.filter(
    (s) => s.player.role === 'BOWL' && s.player.bowlingStyle === 'SPIN',
  ).length;
  const userIndianCount = userFranchise.squad.length - userOverseasCount;
  const pursePct = Math.max(
    0,
    Math.min(100, (userFranchise.purseRemainingCr / Math.max(1, mode.startingPurseCr)) * 100),
  );

  const upcomingLotQueue = auction.pool.slice(auction.currentIndex);
  const upcomingIndiaCount = upcomingLotQueue.filter((p) => !p.isOverseas).length;
  const upcomingOvsCount = upcomingLotQueue.length - upcomingIndiaCount;
  const filteredUpcomingLots =
    listCountryFilter === 'INDIA'
      ? upcomingLotQueue.filter((p) => !p.isOverseas)
      : listCountryFilter === 'OVERSEAS'
        ? upcomingLotQueue.filter((p) => p.isOverseas)
        : upcomingLotQueue;

  const attributeBars = [
    { label: 'CONSISTENCY', val: attrs.consistency, color: 'bg-[#00E5FF]' },
    { label: 'STRIKE TEMPO', val: attrs.strikeTempo, color: 'bg-[#F5B82E]' },
    { label: 'BOUNDARY HIT', val: attrs.boundaryHit, color: 'bg-rose-400' },
  ];

  const playerInitials = currentPlayer.name
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <main
      className={`relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100 ${
        shakeActive ? 'animate-stadium-shake' : ''
      }`}
    >
      {/* ROW 1 (40px): SLIM BROADCAST HEADER */}
      <TopHudBar
        compact
        roomBadge={
          auctionTitleBadge
            ? `${auctionTitleBadge} · Lot ${auction.currentIndex + 1}/${auction.pool.length}`
            : `${mode.label} · Lot ${auction.currentIndex + 1}/${auction.pool.length}`
        }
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
                className="neu-pill neu-press h-7 px-2.5 text-[11px] font-bold text-[#00E5FF] border-[#00E5FF]/50 whitespace-nowrap"
              >
                Conclude
              </button>
            )}
            <button
              type="button"
              onClick={handleSimRemainingAuction}
              className="neu-pill neu-press h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white whitespace-nowrap"
            >
              <FastForward className="h-3 w-3 text-[#F5B82E]" />
              <span className="hidden sm:inline">Auto-Complete</span>
              <span className="sm:hidden">Auto</span>
            </button>
          </>
        }
      />

      {/* Non-blocking SOLD / UNSOLD Hammer Overlay (+ Dramatic S-Rank Golden Gavel Flash) */}
      {lotOutcome && (
        <div
          key={lotOutcome.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-14 z-40 flex justify-center px-4"
        >
          <div
            className={`px-6 py-3 flex items-center gap-3 shadow-2xl ${
              lotOutcome.sold && lotOutcome.isRankS
                ? 's-rank-golden-card s-rank-gavel-flash rounded-2xl'
                : lotOutcome.sold
                  ? 'animate-hammer-stamp neu-card-gold border-2 border-[#F5B82E]'
                  : 'animate-hammer-stamp neu-card border-2 border-rose-500/70'
            }`}
          >
            <Gavel
              className={`h-5 w-5 shrink-0 ${
                lotOutcome.sold ? 'text-[#FFD700]' : 'text-rose-400'
              }`}
            />
            <div>
              <div
                className={`font-display text-lg font-extrabold tracking-widest ${
                  lotOutcome.sold ? 'gold-metallic-text' : 'text-rose-400'
                }`}
              >
                {lotOutcome.sold
                  ? lotOutcome.isRankS
                    ? '★ MARQUEE ICON SOLD! ★'
                    : 'HAMMER DOWN · SOLD!'
                  : 'LOT PASSED · UNSOLD'}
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

      {/* ROW 2 (32px): COMPACT DECK LABEL + SUB-TABS */}
      <div className="shrink-0 h-[32px] border-b border-blue-400/15 bg-[#080B18]/92 px-3 flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono-num text-[11px] font-bold tracking-wide text-blue-100 truncate">
            {auction.activeSet === 'BALANCED_SHUFFLE'
              ? 'BALANCED DECK'
              : activeSetInfo.title.toUpperCase()}{' '}
            <span className="text-slate-400">•</span>{' '}
            <span className="text-[#FDE047]">
              Lot {auction.currentIndex + 1}/{auction.pool.length}
            </span>
          </span>
          {auction.isAcceleratedRound && (
            <span className="hidden md:inline-flex items-center gap-1 rounded bg-[#00E5FF]/15 border border-[#00E5FF]/40 px-1.5 py-0.5 text-[9px] font-extrabold text-[#00E5FF] whitespace-nowrap">
              <Zap className="h-2.5 w-2.5" /> RECALL 6s
            </span>
          )}
          <button
            type="button"
            onClick={handleSkipEntireSet}
            title="Skip remaining lots in this set"
            className={`neu-press rounded-md border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${
              userSkippedSet
                ? 'border-[#F5B82E] bg-[#F5B82E]/15 text-[#F5B82E]'
                : 'border-amber-500/35 bg-[#0F172A]/85 text-amber-200 hover:border-[#F5B82E]'
            }`}
          >
            Skip Set
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Broadcast Auction Views"
          className="flex items-center gap-1.5 shrink-0 flex-nowrap"
        >
          {(
            [
              { id: 'LIST', label: 'AUCTION LIST' },
              { id: 'CURRENT', label: 'CURRENT PLAYER' },
              { id: 'SQUADS', label: 'SQUADS' },
            ] as const
          ).map((tab) => {
            const active = dockTab === 'AUCTION' && broadcastTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setDockTab('AUCTION');
                  setBroadcastTab(tab.id);
                }}
                className={`w-fit rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#F5B82E] text-[#070812]'
                    : 'border border-blue-400/25 bg-[#0F172A]/85 text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN STAGE: STRICT 3-COLUMN HORIZONTAL GRID (calc(100dvh - 118px)) */}
      <div className="flex-1 min-h-0 overflow-hidden px-3 py-1">
        {dockTab === 'SQUAD' || broadcastTab === 'SQUADS' ? (
          <div className="h-full min-h-0 overflow-y-auto neu-scroll">
            {renderPrivateSquadPanel()}
          </div>
        ) : broadcastTab === 'LIST' ? (
          <section className="h-full min-h-0 overflow-y-auto neu-scroll mx-auto max-w-[1260px] space-y-2.5 py-1">
            <div className="neu-card p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-extrabold text-white">
                  Upcoming Auction Lots
                </h2>
                <div
                  role="group"
                  aria-label="Filter auction lots by nationality"
                  className="inline-flex items-center gap-1 rounded-full border border-blue-400/25 bg-[#070B18] p-0.5"
                >
                  {(
                    [
                      { id: 'ALL', label: `ALL (${upcomingLotQueue.length})` },
                      { id: 'INDIA', label: `INDIA (${upcomingIndiaCount})` },
                      { id: 'OVERSEAS', label: `OVERSEAS (${upcomingOvsCount})` },
                    ] as const
                  ).map((pill) => {
                    const active = listCountryFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setListCountryFilter(pill.id);
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap transition ${
                          active
                            ? pill.id === 'INDIA'
                              ? 'bg-emerald-400 text-[#070812]'
                              : pill.id === 'OVERSEAS'
                                ? 'bg-amber-400 text-[#070812]'
                                : 'bg-[#00E5FF] text-[#070812]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBroadcastTab('CURRENT')}
                className="rcpl-sapphire-btn rounded-lg px-3 py-1 text-xs font-extrabold"
              >
                Return to Live Lot
              </button>
            </div>
            {filteredUpcomingLots.length === 0 ? (
              <div className="neu-card p-6 text-center text-xs font-semibold text-slate-300">
                No remaining {listCountryFilter === 'INDIA' ? 'Indian' : 'Overseas'} players in the current auction queue.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredUpcomingLots.map((p) => {
                  const pTag = getOfficialAbilityTag(p);
                  const rTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                  const cInfo = getCountryDisplay(p.nationality);
                  const isLive = p.id === currentPlayer.id;
                  const itemRankS = isRankSLegend(p);
                  return (
                    <div
                      key={p.id}
                      className={`p-2.5 flex items-center justify-between gap-2 rounded-xl ${
                        itemRankS
                          ? 's-rank-golden-card'
                          : isLive
                            ? 'neu-card-gold'
                            : 'neu-card'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`rounded border px-1.5 font-mono-num text-[9px] font-extrabold ${
                              p.isOverseas
                                ? 'border-amber-400/50 bg-amber-950/60 text-amber-200'
                                : 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                            }`}
                          >
                            {cInfo.code}
                          </span>
                          <span className={`font-extrabold ${rTag.textClass}`}>{rTag.label}</span>
                          {isLive && (
                            <span className="rounded bg-[#F5B82E] px-1.5 font-extrabold text-[#070812]">
                              ON BID
                            </span>
                          )}
                          {p.isRookie && (
                            <span className="rounded bg-slate-700/80 border border-slate-500/40 px-1.5 font-bold text-slate-200">
                              UNCAPPED
                            </span>
                          )}
                          {pTag && (
                            <span className="rounded bg-[#1D4ED8]/35 border border-blue-400/40 px-1.5 font-bold text-blue-100">
                              {pTag.title}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-white truncate">{p.name}</div>
                      </div>
                      <span className="font-mono-num text-xs font-extrabold text-[#F5B82E] shrink-0">
                        {formatCr(p.basePriceCr)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <div
            data-testid="auction-3col-grid"
            className="grid grid-cols-[22%_minmax(0,1fr)_26%] gap-[10px] h-[calc(100dvh-118px)] min-h-0 items-stretch"
          >
            {/* COLUMN 1 (22%): MINI TEAMS WALLET & LIVE BID TABLE */}
            <aside
              aria-label="Teams Wallet and Bidding Status"
              className="neu-card p-1.5 lg:p-3 flex flex-col min-h-0 h-full overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-blue-400/15 pb-1 mb-1 lg:mb-1.5 shrink-0">
                <h2 className="font-display text-[11px] lg:text-sm font-extrabold uppercase tracking-wider text-white truncate">
                  Teams Wallet
                </h2>
                <span className="text-[9px] lg:text-[10px] font-mono-num text-slate-400 shrink-0">
                  {franchises.length} Clubs
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto neu-scroll pr-0.5 space-y-1">
                <div className="grid grid-cols-12 gap-1 px-1.5 text-[8.5px] lg:text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                  <span className="col-span-4 whitespace-nowrap">Team</span>
                  <span className="col-span-4 text-right whitespace-nowrap">Purse</span>
                  <span className="col-span-4 text-right whitespace-nowrap">Bid</span>
                </div>
                {franchises.map((f) => {
                  const isUser = f.id === userFranchiseId;
                  const isLeader = f.id === auction.highestBidderId;
                  const passedLot = auction.skippedByFranchiseIds.includes(f.id);
                  const squadFull = f.squad.length >= mode.maxSquadSize;
                  const statusLabel = isLeader
                    ? formatCr(auction.currentBidCr).replace(' Cr', 'C')
                    : squadFull
                      ? 'FULL'
                      : passedLot
                        ? 'PASS'
                        : 'BIDDING';
                  return (
                    <div
                      key={f.id}
                      data-team-leader={isLeader ? 'true' : 'false'}
                      className={`grid grid-cols-12 items-center gap-1 rounded-lg px-1.5 py-1 lg:py-1.5 text-[10px] lg:text-[11px] ${
                        isLeader
                          ? 'border border-[#F5B82E] bg-gradient-to-r from-[#3B2608]/90 via-[#2C1D12]/90 to-[#064E3B]/55 shadow-[0_0_12px_rgba(245,184,46,0.22)]'
                          : isUser
                            ? 'border border-[#00E5FF]/55 bg-[#0F295C]/65'
                            : 'border border-white/10 bg-[#060916]/85'
                      }`}
                    >
                      <div className="col-span-4 flex items-center gap-1 min-w-0">
                        <span
                          className="inline-flex h-4 px-1 items-center rounded font-display text-[9px] lg:text-[10px] font-extrabold text-white shrink-0"
                          style={{ backgroundColor: f.accentHex }}
                        >
                          {f.shortCode}
                        </span>
                        {isUser && (
                          <span className="text-[8px] font-extrabold text-[#00E5FF] truncate">
                            YOU
                          </span>
                        )}
                      </div>
                      <span className="col-span-4 text-right font-mono-num font-bold text-[#F5B82E] truncate">
                        {formatCr(f.purseRemainingCr).replace(' Cr', 'C')}
                      </span>
                      <span
                        className={`col-span-4 text-right font-mono-num text-[9px] lg:text-[10px] font-extrabold uppercase truncate ${
                          isLeader
                            ? 'text-emerald-300'
                            : squadFull || passedLot
                              ? 'text-slate-500'
                              : 'text-sky-300'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* COLUMN 2 (52%): PLAYER SPOTLIGHT & DOWNSTAIRS BIDDING DOCK */}
            <section
              aria-label="Current Player on Bid"
              data-rank-s={isRankS ? 'true' : 'false'}
              className={`relative overflow-hidden rounded-2xl p-1.5 lg:p-5 flex flex-col justify-between min-h-0 h-full ${
                isRankS ? 's-rank-golden-card' : 'neu-card-highlight'
              }`}
            >
              {isRankS && (
                <div aria-hidden="true" className="s-rank-golden-rays" />
              )}

              <div className="relative z-10 flex flex-col justify-between h-full min-h-0 gap-1 lg:gap-4">
                {/* 1. TOP PLAYER IDENTITY STRIP */}
                <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
                  <div className="flex items-center gap-2 lg:gap-3.5 min-w-0 flex-1">
                    <div
                      className={`flex h-8 w-8 lg:h-16 lg:w-16 shrink-0 items-center justify-center rounded-xl border shadow-inner ${
                        isRankS
                          ? 'border-[#FFD700] bg-gradient-to-br from-[#F59E0B]/35 to-[#070812]'
                          : 'border-[#F5B82E]/50 bg-gradient-to-br from-[#1D4ED8]/50 to-[#070812]'
                      }`}
                      aria-hidden="true"
                    >
                      <span className="font-display text-xs lg:text-2xl font-extrabold text-white">
                        {playerInitials}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5 lg:space-y-1.5">
                      <div className="flex flex-nowrap items-center gap-1 lg:gap-1.5 min-w-0 overflow-hidden">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[8.5px] lg:text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                        >
                          {roleTag.label}
                        </span>
                        <span className="neu-inset px-1.5 py-0.5 text-[8.5px] lg:text-[10px] font-semibold text-slate-200 whitespace-nowrap shrink-0">
                          {country.code} ({currentPlayer.isOverseas ? 'OVS' : 'DOM'})
                        </span>
                        <RankOvrPill player={currentPlayer} compact />
                        {isRankS && (
                          <span className="s-rank-marquee-badge rounded px-1.5 py-0.5 text-[8.5px] lg:text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0">
                            <span className="hidden lg:inline">★ S-RANK MARQUEE ICON ★</span>
                            <span className="lg:hidden">★ S-RANK</span>
                          </span>
                        )}
                      </div>

                      <h1 className="font-display text-base lg:text-4xl font-extrabold tracking-tight text-white leading-none truncate">
                        {currentPlayer.name}
                      </h1>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 lg:gap-2.5 shrink-0">
                    <div className="rounded-lg border border-[#F5B82E]/55 bg-[#2C1D12]/85 px-1.5 py-0.5 lg:px-3 lg:py-1.5 text-right">
                      <div className="text-[7.5px] lg:text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                        BASE PRICE
                      </div>
                      <div className="font-mono-num text-[11px] lg:text-base font-extrabold text-[#FDE047] whitespace-nowrap">
                        {formatCr(currentPlayer.basePriceCr)}
                      </div>
                    </div>

                    <div
                      className="relative inline-flex h-8 w-8 lg:h-12 lg:w-12 items-center justify-center shrink-0"
                      aria-label={`Bid Timer ${auction.secondsRemaining}s`}
                    >
                      <svg className="h-8 w-8 lg:h-12 lg:w-12 -rotate-90" viewBox="0 0 56 56">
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
                        className={`absolute font-mono-num text-[10px] lg:text-sm font-extrabold ${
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

                {/* 2. MIDDLE CAREER SUMMARY + 3 STAT BARS + EXCLUSIVE ABILITY TAG */}
                <div className="flex flex-col justify-center flex-1 gap-1 lg:gap-3.5 min-h-0">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#060916]/80 px-2 py-0.5 lg:px-3.5 lg:py-2 min-w-0">
                    <div
                      role="group"
                      aria-label="Toggle 2026 Base vs Career Stats"
                      className="inline-flex items-center gap-0.5 rounded-md bg-black/50 p-0.5 text-[8.5px] lg:text-[11px] shrink-0"
                    >
                      {(['2026', 'CAREER'] as const).map((view) => (
                        <button
                          key={view}
                          type="button"
                          aria-pressed={statsView === view}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            setStatsView(view);
                          }}
                          className={`rounded px-1.5 py-0.5 lg:px-2.5 lg:py-1 font-bold whitespace-nowrap ${
                            statsView === view
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {view === '2026' ? '2026 Base' : 'Career'}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 lg:gap-4 overflow-x-auto no-scrollbar text-[9.5px] lg:text-sm">
                      {statLines.map((stat) => (
                        <div
                          key={stat.label}
                          className="flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <span className="text-slate-400 text-[8.5px] lg:text-[11px] uppercase">
                            {stat.label}
                          </span>
                          <strong className="font-mono-num text-white font-extrabold">
                            {stat.value}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3 Unified Attribute Progress Bars */}
                  <div className="grid grid-cols-3 gap-1 lg:gap-3">
                    {attributeBars.map((bar) => (
                      <div
                        key={bar.label}
                        className="neu-inset px-1.5 py-1 lg:px-3.5 lg:py-3 space-y-0.5 lg:space-y-2 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-1 text-[8.5px] lg:text-xs">
                          <span className="text-slate-300 font-bold tracking-wider truncate">
                            {bar.label}
                          </span>
                          <span className="font-mono-num font-extrabold text-white shrink-0">
                            {bar.val}
                          </span>
                        </div>
                        <div className="h-1 lg:h-2 w-full overflow-hidden rounded-full bg-black/65">
                          <div
                            className={`h-full rounded-full ${bar.color}`}
                            style={{ width: `${Math.max(8, Math.min(100, bar.val))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Exclusive Official Ability Tag (Unrestricted — display badge only) */}
                  {officialAbilityTag && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F5B82E]/45 bg-[#2C1D12]/65 px-2 py-0.5 lg:px-3.5 lg:py-2 text-[9.5px] lg:text-xs">
                      <span className="font-extrabold text-[#FDE047] truncate">
                        ★ ABILITY: {officialAbilityTag.title}
                      </span>
                      <span className="font-mono-num text-[8.5px] lg:text-[10px] text-emerald-300 whitespace-nowrap shrink-0">
                        NO CAP
                      </span>
                    </div>
                  )}
                </div>

                {/* 3. DOWNSTAIRS BIDDING & PURCHASE ARENA */}
                <div className="neu-inset p-1.5 lg:p-3.5 space-y-1 lg:space-y-2.5 shrink-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-[7.5px] lg:text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {auction.highestBidderId ? 'Current Highest Bid' : 'Opening Bid'}
                        </div>
                        <div className="flex items-baseline gap-1.5 lg:gap-2 min-w-0">
                          <span className="font-mono-num text-lg lg:text-3xl font-extrabold text-[#00E5FF] leading-none whitespace-nowrap">
                            {formatCr(auction.currentBidCr)}
                          </span>
                          {highestBidder ? (
                            <span className="inline-flex items-center gap-1 text-[9.5px] lg:text-xs font-bold text-white min-w-0">
                              <span
                                className="rounded px-1.5 py-0.5 font-display text-[8.5px] lg:text-[10px] font-extrabold text-white shrink-0"
                                style={{ backgroundColor: highestBidder.accentHex }}
                              >
                                {highestBidder.shortCode}
                              </span>
                              <span className="truncate hidden lg:inline">{highestBidder.name}</span>
                            </span>
                          ) : (
                            <span className="text-[9.5px] lg:text-xs text-slate-400 truncate">
                              Awaiting paddle
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono-num text-[9.5px] lg:text-xs shrink-0 min-w-0">
                      <div className="text-slate-300 whitespace-nowrap">
                        Safe Max:{' '}
                        <strong className="text-[#F5B82E]">{formatCr(safeMaxBidCr)}</strong>
                      </div>
                      {!userBidValidation.allowed && userBidValidation.reason ? (
                        <div className="text-[8.5px] lg:text-[10px] font-bold text-amber-300 truncate max-w-[160px] lg:max-w-[240px]">
                          {userBidValidation.reason}
                        </div>
                      ) : bannerText ? (
                        <div className="text-[8.5px] lg:text-[10px] font-semibold text-[#FDE047] truncate max-w-[180px] lg:max-w-[260px]">
                          {bannerText}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Thin Timer Bar */}
                  <div className="h-1 lg:h-1.5 w-full overflow-hidden rounded-full bg-[#050811]">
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

                  {/* Compact Non-Wrapping Action Row */}
                  <div
                    data-testid="auction-action-row"
                    className="flex flex-nowrap items-center justify-between gap-1 lg:gap-2"
                  >
                    <button
                      type="button"
                      onClick={handleSkipPlayer}
                      className={`neu-press w-fit px-2.5 lg:px-[18px] py-1 lg:py-2 inline-flex items-center gap-1 lg:gap-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-xs font-extrabold whitespace-nowrap shrink-0 ${
                        userSkipped
                          ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                          : 'border-white/15 bg-[#0F172A] text-slate-200 hover:border-[#00E5FF]'
                      }`}
                    >
                      <SkipForward className="h-3 w-3 lg:h-3.5 lg:w-3.5 shrink-0" />
                      <span>PASS / SKIP</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleUserBid}
                      disabled={!userBidValidation.allowed}
                      className="gold-metallic-btn neu-press w-fit px-2.5 lg:px-[18px] py-1 lg:py-2 inline-flex items-center justify-center gap-1 lg:gap-1.5 rounded-lg lg:rounded-xl text-[10px] lg:text-xs font-extrabold disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <HandCoins className="h-3 w-3 lg:h-3.5 lg:w-3.5 shrink-0" />
                      <span className="lg:hidden">
                        {auction.highestBidderId
                          ? `BID +0.25 (${formatCr(raisePaddleTargetCr).replace(' Cr', 'C')})`
                          : `BID ${formatCr(raisePaddleTargetCr).replace(' Cr', 'C')}`}
                      </span>
                      <span className="hidden lg:inline">
                        {auction.highestBidderId
                          ? `BID +₹0.25 Cr (${formatCr(raisePaddleTargetCr)})`
                          : `BID ${formatCr(raisePaddleTargetCr)}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleJumpBid(jump100TargetCr)}
                      disabled={!jump100Validation.allowed}
                      title={jump100Validation.reason ?? `Jump to ${formatCr(jump100TargetCr)}`}
                      className="rcpl-crimson-btn neu-press w-fit px-2.5 lg:px-[18px] py-1 lg:py-2 inline-flex items-center gap-1 rounded-lg lg:rounded-xl font-mono-num text-[10px] lg:text-xs font-extrabold disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <TrendingUp className="h-3 w-3 lg:h-3.5 lg:w-3.5 shrink-0" />
                      <span className="lg:hidden">JUMP +₹1C</span>
                      <span className="hidden lg:inline">JUMP +₹1.00 Cr</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* COLUMN 3 (26%): COMPACT FRANCHISE TRACKER */}
            <aside
              aria-label="Your Franchise Purse and Quota Tracker"
              className="neu-card p-2 lg:p-3 flex flex-col justify-between gap-1.5 lg:gap-2 min-h-0 h-full overflow-hidden"
            >
              <div className="space-y-1.5 lg:space-y-2 min-h-0">
                <div className="flex items-center justify-between border-b border-blue-400/15 pb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white shrink-0"
                      style={{ backgroundColor: userFranchise.accentHex }}
                    >
                      {userFranchise.shortCode}
                    </span>
                    <h2 className="font-display text-xs lg:text-sm font-extrabold uppercase tracking-wider text-white truncate">
                      Franchise Tracker
                    </h2>
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-[#00E5FF] shrink-0">
                    {userFranchise.squad.length}/{mode.maxSquadSize}
                  </span>
                </div>

                {/* Purse Left Bar */}
                <div className="neu-inset p-1.5 lg:p-2 space-y-1">
                  <div className="flex items-center justify-between text-[10px] lg:text-[11px]">
                    <span className="text-slate-400 font-semibold">Purse Left</span>
                    <strong className="font-mono-num text-xs lg:text-sm text-[#FDE047]">
                      {formatCr(userFranchise.purseRemainingCr)}
                    </strong>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#F5B82E]"
                      style={{ width: `${pursePct}%` }}
                    />
                  </div>
                </div>

                {/* Mandatory Rules + Unrestricted Role Counts */}
                <div className="grid grid-cols-2 gap-1 lg:gap-1.5 text-[10px] lg:text-[11px]">
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">OVS</span>
                    <strong className="font-mono-num text-[#00E5FF]">
                      {userOverseasCount}/{mode.maxOverseasSquad}
                    </strong>
                  </div>
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">WK</span>
                    <strong
                      className={`font-mono-num ${
                        userWkCount >= 1 ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {userWkCount}/1+
                    </strong>
                  </div>
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">BAT</span>
                    <strong className="font-mono-num text-white">{userBatCount}</strong>
                  </div>
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">AR</span>
                    <strong className="font-mono-num text-white">{userAllCount}</strong>
                  </div>
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">PACE</span>
                    <strong className="font-mono-num text-white">{userPaceCount}</strong>
                  </div>
                  <div className="neu-inset px-2 py-1 flex items-center justify-between">
                    <span className="text-slate-400">SPIN</span>
                    <strong className="font-mono-num text-white">{userSpinCount}</strong>
                  </div>
                </div>

                {/* Simplified IPL Rules Badge */}
                <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-2 py-1 lg:px-2.5 lg:py-1.5 flex items-center justify-between text-[9.5px] lg:text-[10.5px] text-emerald-200">
                  <span className="font-extrabold uppercase tracking-wider truncate">
                    IPL Rules
                  </span>
                  <strong className="font-mono-num whitespace-nowrap">
                    WK≥1 · OVS≤{mode.maxOverseasSquad}
                  </strong>
                </div>
              </div>

              <div className="space-y-1 shrink-0">
                <div className="text-[9px] lg:text-[10px] text-slate-400 flex items-center justify-between px-0.5">
                  <span>Domestic IND</span>
                  <strong className="font-mono-num text-emerald-300">
                    {userIndianCount}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setDockTab('SQUAD');
                  }}
                  className="rcpl-sapphire-btn neu-press w-full py-1.5 lg:py-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] lg:text-xs font-extrabold whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>YOUR SQUAD ({userFranchise.squad.length}/{mode.maxSquadSize})</span>
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* BOTTOM NAV BAR (38px) */}
      <BottomNavDock
        compact
        activeTab={dockTab}
        onSelectTab={handleDockSelect}
        disabledTabs={['MATCHES', 'STANDINGS', 'AWARDS']}
      />
    </main>
  );
};
