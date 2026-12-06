import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Gavel,
  ShieldAlert,
  SkipForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  allSquadsMeetMinimum,
  formatCr,
  getBidIncrement,
  getNextBidAmount,
  getNonWkCount,
  getOverseasCount,
  getRequiredBowlersCount,
  getWicketkeeperCount,
  resolveCurrentLot,
  toggleHumanSkip,
  validateBid,
} from '../engine/auctionEngine';
import { evaluatePlayerForBot, pickBotBidder } from '../engine/botBidderAI';
import {
  AuctionState,
  Franchise,
  GAME_MODES,
  Player,
  RoomConfig,
} from '../engine/types';
import { soundFx } from '../utils/soundFx';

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
  const mode = GAME_MODES[config.mode];
  const currentPlayer = auction.pool[auction.currentIndex] ?? null;
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const [bannerText, setBannerText] = useState<string | null>(null);

  const botCapsRef = useRef<{ lotIndex: number; roundKey: boolean; caps: Record<string, number> }>({
    lotIndex: -1,
    roundKey: false,
    caps: {},
  });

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

  const humanFranchises = franchises.filter((f) => !f.isBot);
  const userSkipped = auction.skippedByFranchiseIds.includes(userFranchise.id);

  const announceSale = (nextAuction: AuctionState, prefix = '') => {
    const lastSale = nextAuction.soldLog[0];
    if (!lastSale) return;
    if (lastSale.sold) {
      soundFx.playSoldGavel();
      if (lastSale.franchiseId === userFranchiseId) {
        setBannerText(
          `${prefix}SIGNED: ${lastSale.player.name} joined your squad (${formatCr(lastSale.priceCr)})`,
        );
      } else {
        setBannerText(
          `${prefix}SOLD: ${lastSale.player.name} hammered (${formatCr(lastSale.priceCr)})`,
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
    onUpdateState(
      {
        ...auction,
        currentBidCr: nextBidAmount,
        highestBidderId: userFranchise.id,
        skippedByFranchiseIds: auction.skippedByFranchiseIds.filter(
          (id) => id !== userFranchise.id,
        ),
        secondsRemaining: Math.max(
          auction.secondsRemaining,
          Math.min(5, mode.bidTimerSeconds),
        ),
      },
      franchises,
    );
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
      announceSale(nextAuction, 'Consensus Skip · ');
    }
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleHammerNow = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const { nextAuction, nextFranchises } = resolveCurrentLot(
      auction,
      franchises,
      mode,
    );
    announceSale(nextAuction);
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleSimRemainingAuction = () => {
    let currAuction = auction;
    let currFranchises = franchises;
    let safetyLots = 0;
    while (currAuction.status !== 'COMPLETE' && safetyLots < 250) {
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
        };
      }
      const res = resolveCurrentLot(currAuction, currFranchises, mode);
      currAuction = res.nextAuction;
      currFranchises = res.nextFranchises;
    }
    soundFx.playSoldGavel();
    onUpdateState(currAuction, currFranchises);
  };

  useEffect(() => {
    if (auction.status !== 'BIDDING') return;
    const id = window.setInterval(() => {
      if (auction.secondsRemaining <= 1) {
        handleHammerNow();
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
              {auction.isAcceleratedRound
                ? 'Unsold Accelerated Round'
                : 'Auction Arena'}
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
              Accelerated Recall Round (6s Timer): Unsold players return at ₹0.20 Cr base price so squads can complete open slots.
            </span>
          </div>
        )}

        {bannerText && (
          <div className="rounded-lg border border-[#D4AF37]/40 bg-[#16203D] px-4 py-2.5 text-sm font-semibold text-[#D4AF37]">
            {bannerText}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Current Player Scouting Card + Bidding Controls */}
          <section className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
                    {currentPlayer.role} · {currentPlayer.nationality} ·{' '}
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

              {/* Live Bid & Timer */}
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

                <div className="text-right min-w-[120px]">
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    Gavel Timer
                  </div>
                  <div
                    className={`font-mono-num text-3xl font-bold ${
                      auction.secondsRemaining <= 3
                        ? 'text-rose-400'
                        : 'text-[#D4AF37]'
                    }`}
                  >
                    {auction.secondsRemaining}s
                  </div>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B1021]">
                <div
                  className="h-full bg-[#D4AF37] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${timerPct / 100})` }}
                />
              </div>

              <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleUserBid}
                  disabled={!userBidValidation.allowed}
                  className="sm:flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm sm:text-base font-bold text-[#0B1021] transition-colors hover:bg-[#E5C454] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 whitespace-nowrap"
                >
                  <Gavel className="h-4 w-4 shrink-0" />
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

                {auction.highestBidderId && (
                  <button
                    type="button"
                    onClick={handleHammerNow}
                    className="min-h-[52px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1021] px-4 py-3 text-xs font-semibold text-slate-300 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0"
                  >
                    Hammer Now
                  </button>
                )}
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
