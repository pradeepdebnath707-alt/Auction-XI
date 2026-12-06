import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  Gavel,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatCr,
  getBidIncrement,
  getNextBidAmount,
  getOverseasCount,
  resolveCurrentLot,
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
  onProceedToTournament: (finalFranchises: Franchise[]) => void;
}

function renderPublicStatLines(player: Player): Array<{ label: string; value: string }> {
  const s = player.publicStats;
  if (player.role === 'BAT') {
    return [
      { label: 'Career Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(2) },
    ];
  }
  if (player.role === 'BOWL') {
    return [
      { label: 'Wickets', value: String(s.wickets ?? 0) },
      { label: 'Economy', value: (s.economy ?? 0).toFixed(2) },
    ];
  }
  if (player.role === 'WK') {
    return [
      { label: 'Career Runs', value: String(s.runs ?? 0) },
      { label: 'Strike Rate', value: (s.strikeRate ?? 0).toFixed(2) },
      { label: 'Catches', value: String(s.catches ?? 0) },
    ];
  }
  return [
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
  onProceedToTournament,
}) => {
  const mode = GAME_MODES[config.mode];
  const currentPlayer = auction.pool[auction.currentIndex] ?? null;
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const [inspectFranchiseId, setInspectFranchiseId] = useState<string | null>(
    null,
  );
  const [bannerText, setBannerText] = useState<string | null>(null);

  // Per-lot stable Bot valuation caps (computed from publicStats only)
  const botCapsRef = useRef<{ lotIndex: number; caps: Record<string, number> }>({
    lotIndex: -1,
    caps: {},
  });

  if (currentPlayer && botCapsRef.current.lotIndex !== auction.currentIndex) {
    const caps: Record<string, number> = {};
    for (const f of franchises) {
      if (f.isBot) {
        caps[f.id] = evaluatePlayerForBot(f, currentPlayer, mode).maxWillingCr;
      }
    }
    botCapsRef.current = { lotIndex: auction.currentIndex, caps };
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

  const handleUserBid = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    if (!userBidValidation.allowed) return;
    soundFx.playBid();
    onUpdateState(
      {
        ...auction,
        currentBidCr: nextBidAmount,
        highestBidderId: userFranchise.id,
        secondsRemaining: Math.max(auction.secondsRemaining, Math.min(5, mode.bidTimerSeconds)),
      },
      franchises,
    );
  };

  const handleHammerNow = () => {
    if (!currentPlayer || auction.status !== 'BIDDING') return;
    const { nextAuction, nextFranchises } = resolveCurrentLot(
      auction,
      franchises,
      mode,
    );
    const lastSale = nextAuction.soldLog[0];
    if (lastSale?.sold) {
      soundFx.playSoldGavel();
      setBannerText(
        `SOLD: ${lastSale.player.name} to ${lastSale.franchiseName} (${formatCr(lastSale.priceCr)})`,
      );
    } else if (lastSale) {
      soundFx.playUnsold();
      setBannerText(`UNSOLD: ${lastSale.player.name}`);
    }
    onUpdateState(nextAuction, nextFranchises);
  };

  const handleSimRemainingAuction = () => {
    let currAuction = auction;
    let currFranchises = franchises;
    while (currAuction.status !== 'COMPLETE') {
      const player = currAuction.pool[currAuction.currentIndex];
      if (!player) break;
      const caps: Record<string, number> = {};
      for (const f of currFranchises) {
        caps[f.id] = evaluatePlayerForBot(f, player, mode).maxWillingCr;
      }

      // Run simulated bidding war among bots (and auto-bid for user if user needs players)
      let safety = 0;
      while (safety < 24) {
        safety++;
        const nextAmt = getNextBidAmount(
          currAuction.currentBidCr,
          currAuction.highestBidderId,
        );
        // Check all franchises with cap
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
          const urgencyBoost = f.squad.length < mode.minSquadSize ? 1.15 : 0.7;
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

  // Live 1s Countdown Timer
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

  // Bot Bidder AI reaction loop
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
    auction.currentIndex,
    auction.currentBidCr,
    auction.highestBidderId,
  ]);

  // Keyboard shortcuts: B to Bid, Space to Hammer/Pass
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (auction.status !== 'BIDDING') return;
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleUserBid();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleHammerNow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const highestBidder = franchises.find(
    (f) => f.id === auction.highestBidderId,
  );
  const inspectedFranchise = franchises.find(
    (f) => f.id === inspectFranchiseId,
  );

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
                All {franchises.length} squads are finalized. Proceed to the Tournament Schedule &amp; Match Center.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onProceedToTournament(franchises)}
              className="min-h-[48px] rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
            >
              Proceed to Tournament Hub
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
  const timerPct = Math.max(
    0,
    Math.min(100, (auction.secondsRemaining / mode.bidTimerSeconds) * 100),
  );

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-[1260px] space-y-6">
        {/* Top Arena Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h1 className="font-display text-3xl font-bold tracking-wide text-white whitespace-nowrap">
              Auction Arena
            </h1>
            <span className="text-xs font-medium text-slate-400">
              Room #{config.roomId} · {mode.label} · Lot {auction.currentIndex + 1} of{' '}
              {auction.pool.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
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

        {bannerText && (
          <div className="rounded-lg border border-[#D4AF37]/40 bg-[#16203D] px-4 py-2.5 text-sm font-semibold text-[#D4AF37]">
            {bannerText}
          </div>
        )}

        {/* Main 2-Column Podium Grid */}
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

              {/* Public Scouting Stats Only (hiddenEngine is never shown) */}
              <div
                className={`grid gap-4 border-y border-white/10 py-5 ${
                  statLines.length === 2
                    ? 'grid-cols-2'
                    : statLines.length === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-4'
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

              {/* Action Controls */}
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
                  onClick={handleHammerNow}
                  className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0B1021] px-5 py-3 text-sm font-semibold text-slate-200 hover:border-[#00E5FF] hover:text-white whitespace-nowrap shrink-0"
                >
                  <SkipForward className="h-4 w-4 shrink-0" />
                  <span>{auction.highestBidderId ? 'Hammer Now' : 'Pass Lot'}</span>
                </button>
              </div>

              {!userBidValidation.allowed && userBidValidation.reason && (
                <p className="mt-2.5 text-xs font-medium text-amber-300">
                  Bid Locked: {userBidValidation.reason}
                </p>
              )}
            </div>

            {/* Recent Hammer Feed */}
            <div className="rounded-xl border border-white/10 bg-[#111830] p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Recent Hammer Decisions
              </h3>
              {auction.soldLog.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No lots resolved yet. Place a bid or pass to advance the podium.
                </p>
              ) : (
                <ul className="space-y-2 max-h-40 overflow-y-auto text-xs">
                  {auction.soldLog.slice(0, 8).map((entry) => (
                    <li
                      key={entry.player.id}
                      className="flex items-center justify-between border-b border-white/5 pb-1.5"
                    >
                      <span className="font-medium text-slate-200">
                        {entry.player.name} ({entry.player.role})
                      </span>
                      <span
                        className={`font-mono-num font-semibold ${
                          entry.sold ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {entry.sold
                          ? `${entry.franchiseName} · ${formatCr(entry.priceCr)}`
                          : 'UNSOLD'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Right: Franchise Purses & Squads */}
          <aside className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#111830] p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white">
                  Franchise Purses &amp; Caps
                </h3>
                <span className="text-xs text-slate-400">
                  Min {mode.minSquadSize} · Max {mode.maxOverseasSquad} OVS
                </span>
              </div>

              <div className="space-y-2.5">
                {franchises.map((f) => {
                  const isUser = f.id === userFranchiseId;
                  const isLeader = f.id === auction.highestBidderId;
                  const ovs = getOverseasCount(f);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setInspectFranchiseId(
                          inspectFranchiseId === f.id ? null : f.id,
                        )
                      }
                      className={`w-full text-left rounded-lg border px-4 py-3 transition-colors ${
                        isLeader
                          ? 'border-[#D4AF37] bg-[#16203D]'
                          : isUser
                            ? 'border-[#00E5FF]/50 bg-[#0F172E]'
                            : 'border-white/10 bg-[#0B1021] hover:border-white/25'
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
                        <span className="inline-flex items-center gap-1 text-[#00E5FF]">
                          <Users className="h-3 w-3" />
                          <span>{inspectFranchiseId === f.id ? 'Hide' : 'Squad'}</span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {inspectedFranchise && (
              <div className="rounded-xl border border-[#00E5FF]/40 bg-[#111830] p-5">
                <h4 className="text-sm font-bold text-white mb-2">
                  {inspectedFranchise.name} Roster ({inspectedFranchise.squad.length})
                </h4>
                {inspectedFranchise.squad.length === 0 ? (
                  <p className="text-xs text-slate-400">No players signed yet.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                    {inspectedFranchise.squad.map((s) => (
                      <li
                        key={s.player.id}
                        className="flex items-center justify-between border-b border-white/5 pb-1"
                      >
                        <span className="text-slate-200">
                          {s.player.name} · {s.player.role}
                          {s.player.isOverseas ? ' (OVS)' : ''}
                        </span>
                        <span className="font-mono-num text-[#D4AF37]">
                          {formatCr(s.boughtPriceCr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};
