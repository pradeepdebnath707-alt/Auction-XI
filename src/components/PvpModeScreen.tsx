import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Check,
  Coins,
  FastForward,
  Gavel,
  ListOrdered,
  MoreVertical,
  Pause,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Trophy,
  Users,
  Home,
  X,
} from 'lucide-react';
import {
  DEFAULT_PVP_HOST_CONFIG,
  PVP_MAX_YEARS,
  PVP_MEGA_MAX_RETENTIONS,
  PVP_RETENTION_SLABS_CR,
  PvpBallLog,
  PvpSeasonState,
  PvpSimSpeed,
  PvpTeamDraft,
  advanceFromPvpSeasonSummary,
  autoFillTeamLineup,
  canTeamBidOnActiveLot,
  clearPvpState,
  completePvpFixture,
  computePvpAwards,
  computePvpStandings,
  confirmMegaRetentions,
  createDefaultTeamDrafts,
  createInitialPvpState,
  executePvpTrade,
  formatBallsToOvers,
  getAvailablePvpFranchises,
  getLockedPvpPurseCr,
  getRecallBasePriceCr,
  isIndianPlayer,
  loadPvpState,
  lockTeamLineup,
  passPvpLot,
  placePvpBid,
  resolvePvpToss,
  savePvpState,
  settlePvpLot,
  simulateFullPvpFixture,
  simulatePvpBall,
  startPvpAuctionFromLobby,
  startPvpFixture,
} from '../engine/pvpEngine';
import { soundEngine } from '../utils/soundEngine';
import { ClassicPitchTextView } from './ClassicPitchTextView';

interface PvpModeScreenProps {
  onBackToHome: () => void;
}

type PvpHubTab = 'FIXTURES' | 'STANDINGS' | 'AWARDS' | 'SQUADS';

function getReadableTeamColor(primaryHex: string, secondaryHex?: string): string {
  const pickReadable = (hex?: string): string | null => {
    if (!hex || !/^#?[0-9a-fA-F]{6}$/.test(hex)) return null;
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance >= 0.42 ? `#${clean}` : null;
  };
  return pickReadable(primaryHex) ?? pickReadable(secondaryHex) ?? '#F5B041';
}

function stageLabel(stage: string, idx?: number): string {
  if (stage === 'SEMI_1') return 'Semi-Final 1';
  if (stage === 'SEMI_2') return 'Semi-Final 2';
  if (stage === 'FINAL') return 'Grand Final';
  return typeof idx === 'number' ? `Match ${idx + 1}` : 'Group Match';
}

export const PvpModeScreen: React.FC<PvpModeScreenProps> = ({ onBackToHome }) => {
  const franchises = useMemo(() => getAvailablePvpFranchises(), []);
  const [pvpState, setPvpState] = useState<PvpSeasonState>(() => {
    const existing = loadPvpState();
    return existing ?? createInitialPvpState(DEFAULT_PVP_HOST_CONFIG);
  });

  // Lobby drafts synced to host playerCount
  const [lobbyConfig, setLobbyConfig] = useState(pvpState.hostConfig);
  const [drafts, setDrafts] = useState<PvpTeamDraft[]>(() =>
    pvpState.teams.length === pvpState.hostConfig.playerCount
      ? pvpState.teams.map((t) => ({
          franchiseId: t.franchiseId,
          customName: t.customName,
          tagline: t.tagline === 'Ready to Bid' ? '' : t.tagline,
        }))
      : createDefaultTeamDrafts(pvpState.hostConfig.playerCount),
  );

  // Clean three-dot menu & toast
  const [menuOpen, setMenuOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Tournament Hub state
  const [hubTab, setHubTab] = useState<PvpHubTab>('FIXTURES');
  const [squadTeamFilterId, setSquadTeamFilterId] = useState<string>('ALL');

  // Auction bid timer & Unsold List drawer
  const [timerSec, setTimerSec] = useState<number>(pvpState.hostConfig.bidTimerSec);
  const [unsoldListOpen, setUnsoldListOpen] = useState(false);

  // Lineup editor state
  const currentSetupTeam = pvpState.teams[pvpState.setupTeamIndex] ?? pvpState.teams[0];
  const [selectedXI, setSelectedXI] = useState<string[]>([]);

  // Live text-match playback state (pure text-only, NO 3D, NO manual hit buttons)
  const [livePaused, setLivePaused] = useState<boolean>(false);
  const [liveMatch, setLiveMatch] = useState<{
    fixtureId: string;
    innings: 1 | 2;
    s1: number;
    w1: number;
    b1: number;
    s2: number;
    w2: number;
    b2: number;
    logs: PvpBallLog[];
  } | null>(null);
  const liveTimerRef = useRef<number | null>(null);

  // Toss state
  const [tossWinnerId, setTossWinnerId] = useState<string | null>(null);

  // Trade drawer state
  const [tradeFromId, setTradeFromId] = useState<string>(pvpState.teams[0]?.id ?? '');
  const [tradeToId, setTradeToId] = useState<string>(pvpState.teams[1]?.id ?? '');
  const [tradeGiveId, setTradeGiveId] = useState<string>('');
  const [tradeReceiveId, setTradeReceiveId] = useState<string>('');
  const [tradeCashCr, setTradeCashCr] = useState<number>(0);
  const [tradeNotice, setTradeNotice] = useState<string | null>(null);

  // Year 3 Mega Auction retentions
  const [retentionDraft, setRetentionDraft] = useState<Record<string, string[]>>(
    pvpState.megaRetentions,
  );

  // Persist strictly to isolated PVP storage namespace
  useEffect(() => {
    savePvpState(pvpState);
  }, [pvpState]);

  // Auto-hide save toast
  useEffect(() => {
    if (!saveToast) return;
    const id = window.setTimeout(() => setSaveToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [saveToast]);

  // Reset selected XI whenever sequential team advances
  useEffect(() => {
    if (pvpState.phase !== 'LINEUP_SETUP' || !currentSetupTeam) return;
    const auto = autoFillTeamLineup(currentSetupTeam, pvpState.hostConfig.oversPerInnings);
    setSelectedXI(auto.playingXIIds);
  }, [pvpState.phase, pvpState.setupTeamIndex, currentSetupTeam?.id, pvpState.hostConfig.oversPerInnings]);

  // Sync retention draft when entering Year 3 Mega Retention
  useEffect(() => {
    if (pvpState.phase === 'MEGA_RETENTION') {
      setRetentionDraft(pvpState.megaRetentions);
    }
  }, [pvpState.phase, pvpState.megaRetentions]);

  // Auction countdown timer
  useEffect(() => {
    if (pvpState.phase !== 'AUCTION' || pvpState.auction.status !== 'ACTIVE') return;
    setTimerSec(pvpState.hostConfig.bidTimerSec);
  }, [pvpState.phase, pvpState.auction.deckIndex, pvpState.auction.highestBidderTeamId, pvpState.hostConfig.bidTimerSec, pvpState.auction.status]);

  useEffect(() => {
    if (pvpState.phase !== 'AUCTION' || pvpState.auction.status !== 'ACTIVE') return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setPvpState((s) => settlePvpLot(s));
          return pvpState.hostConfig.bidTimerSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pvpState.phase, pvpState.auction.status, pvpState.auction.deckIndex, pvpState.hostConfig.bidTimerSec]);

  // Active fixture lookup
  const activeFixture = useMemo(
    () =>
      pvpState.fixtures.find((f) => f.id === pvpState.activeFixtureId) ??
      pvpState.fixtures.find((f) => f.year === pvpState.year && f.status !== 'COMPLETED') ??
      null,
    [pvpState.fixtures, pvpState.activeFixtureId, pvpState.year],
  );

  // Clean up text-sim timer on unmount
  useEffect(() => {
    return () => {
      if (liveTimerRef.current !== null) window.clearInterval(liveTimerRef.current);
    };
  }, []);

  // Initialize live match buffer when entering MATCHES
  useEffect(() => {
    if (pvpState.phase !== 'MATCHES' || !activeFixture || activeFixture.status === 'COMPLETED') {
      setLiveMatch(null);
      return;
    }
    if (!liveMatch || liveMatch.fixtureId !== activeFixture.id) {
      setLiveMatch({
        fixtureId: activeFixture.id,
        innings: 1,
        s1: 0,
        w1: 0,
        b1: 0,
        s2: 0,
        w2: 0,
        b2: 0,
        logs: [],
      });
      setLivePaused(false);
    }
  }, [pvpState.phase, activeFixture?.id]);

  // Pure text ball-by-ball simulation interval (0.50x slow default = 1400ms, 1x normal = 650ms)
  useEffect(() => {
    if (liveTimerRef.current !== null) {
      window.clearInterval(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (
      pvpState.phase !== 'MATCHES' ||
      !activeFixture ||
      !liveMatch ||
      livePaused ||
      pvpState.simSpeed === 'INSTANT'
    ) {
      return;
    }

    const delayMs = pvpState.simSpeed === '1X' ? 650 : 1400;
    const maxBalls = pvpState.hostConfig.oversPerInnings * 6;
    const home = pvpState.teams.find((t) => t.id === activeFixture.homeTeamId);
    const away = pvpState.teams.find((t) => t.id === activeFixture.awayTeamId);
    if (!home || !away) return;

    const inn1BatId = activeFixture.innings1TeamId ?? home.id;
    const inn2BatId = activeFixture.innings2TeamId ?? (inn1BatId === home.id ? away.id : home.id);
    const inn1Bat = pvpState.teams.find((t) => t.id === inn1BatId)!;
    const inn2Bat = pvpState.teams.find((t) => t.id === inn2BatId)!;

    liveTimerRef.current = window.setInterval(() => {
      setLiveMatch((cur) => {
        if (!cur || cur.fixtureId !== activeFixture.id) return cur;
        if (cur.innings === 1) {
          if (cur.b1 >= maxBalls || cur.w1 >= 10) {
            return { ...cur, innings: 2 };
          }
          const ball = simulatePvpBall(inn1Bat, inn2Bat, 1, cur.b1, cur.w1);
          return {
            ...cur,
            s1: cur.s1 + ball.runs,
            w1: cur.w1 + (ball.isWicket ? 1 : 0),
            b1: cur.b1 + 1,
            logs: [ball, ...cur.logs].slice(0, 180),
          };
        }
        // Innings 2
        const chaseDone = cur.s2 > cur.s1 || cur.b2 >= maxBalls || cur.w2 >= 10;
        if (chaseDone) {
          if (liveTimerRef.current !== null) {
            window.clearInterval(liveTimerRef.current);
            liveTimerRef.current = null;
          }
          const winnerId = cur.s2 > cur.s1 ? inn2Bat.id : inn1Bat.id;
          const summary =
            cur.s2 > cur.s1
              ? `${inn2Bat.customName} won by ${Math.max(1, 10 - cur.w2)} wkts`
              : cur.s1 > cur.s2
                ? `${inn1Bat.customName} won by ${cur.s1 - cur.s2} runs`
                : `Tie! ${inn1Bat.customName} won Super Over`;
          setPvpState((prev) =>
            completePvpFixture(prev, {
              ...activeFixture,
              innings1TeamId: inn1Bat.id,
              innings2TeamId: inn2Bat.id,
              innings1Score: cur.s1,
              innings1Wickets: cur.w1,
              innings1Balls: cur.b1,
              innings2Score: cur.s2,
              innings2Wickets: cur.w2,
              innings2Balls: cur.b2,
              winnerTeamId: winnerId,
              resultSummary: summary,
              status: 'COMPLETED',
              ballLog: [...cur.logs].reverse(),
            }),
          );
          return cur;
        }
        const ball = simulatePvpBall(inn2Bat, inn1Bat, 2, cur.b2, cur.w2);
        return {
          ...cur,
          s2: cur.s2 + ball.runs,
          w2: cur.w2 + (ball.isWicket ? 1 : 0),
          b2: cur.b2 + 1,
          logs: [ball, ...cur.logs].slice(0, 180),
        };
      });
    }, delayMs);

    return () => {
      if (liveTimerRef.current !== null) {
        window.clearInterval(liveTimerRef.current);
        liveTimerRef.current = null;
      }
    };
  }, [pvpState.phase, pvpState.simSpeed, activeFixture?.id, liveMatch?.fixtureId, livePaused]);

  const standings = useMemo(
    () => computePvpStandings(pvpState.teams, pvpState.fixtures, pvpState.year),
    [pvpState.teams, pvpState.fixtures, pvpState.year],
  );

  const awards = useMemo(() => computePvpAwards(pvpState), [pvpState]);

  const yearFixtures = useMemo(
    () => pvpState.fixtures.filter((f) => f.year === pvpState.year),
    [pvpState.fixtures, pvpState.year],
  );

  const handlePlayerCountChange = (count: 2 | 3 | 4) => {
    soundEngine.playButtonTouch();
    const lockedPurse = getLockedPvpPurseCr(count);
    setLobbyConfig((prev) => ({ ...prev, playerCount: count, purseCapCr: lockedPurse }));
    setDrafts((prev) => {
      const next = [...prev];
      while (next.length < count) {
        const usedIds = new Set(next.map((d) => d.franchiseId));
        const pick =
          franchises.find((f) => !usedIds.has(f.id)) ??
          franchises[next.length % franchises.length];
        next.push({
          franchiseId: pick.id,
          customName: `Player ${next.length + 1} XI`,
          tagline: '',
        });
      }
      return next.slice(0, count);
    });
  };

  const handleResetPvp = () => {
    soundEngine.playButtonTouch();
    setMenuOpen(false);
    clearPvpState();
    const fresh = createInitialPvpState({ ...DEFAULT_PVP_HOST_CONFIG });
    setPvpState(fresh);
    setLobbyConfig(fresh.hostConfig);
    setDrafts(createDefaultTeamDrafts(fresh.hostConfig.playerCount));
    setLiveMatch(null);
    setTossWinnerId(null);
    setHubTab('FIXTURES');
  };

  const handleSaveNow = () => {
    soundEngine.playButtonTouch();
    savePvpState(pvpState);
    setMenuOpen(false);
    setSaveToast('PVP session saved locally.');
  };

  const handleInstantSimFixture = () => {
    if (!activeFixture) return;
    soundEngine.playSoldHammer();
    setPvpState((prev) => simulateFullPvpFixture(prev, activeFixture.id));
    setLiveMatch(null);
  };

  const handleSetSimSpeed = (speed: PvpSimSpeed) => {
    soundEngine.playButtonTouch();
    if (speed === 'INSTANT') {
      handleInstantSimFixture();
      return;
    }
    setLivePaused(false);
    setPvpState((prev) => ({ ...prev, simSpeed: speed }));
  };

  const getTeamById = (id: string) => pvpState.teams.find((t) => t.id === id);

  return (
    <main
      aria-label="PVP 2–4 Player Local Mode"
      data-pvp-screen="true"
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0B0B0D] text-[#F8F6F0] safe-area-pt"
    >
      {/* Floating Three-Dot Menu Button ONLY during AUCTION phase (reclaims full vertical height) */}
      {pvpState.phase === 'AUCTION' ? (
        <div className="fixed top-2 right-2 z-40">
          <button
            type="button"
            data-pvp-menu-btn="true"
            aria-label="PVP Menu"
            onClick={() => {
              soundEngine.playButtonTouch();
              setMenuOpen((o) => !o);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-[#141418]/92 text-slate-200 backdrop-blur-sm shadow-lg hover:text-white"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-40 cursor-default bg-transparent"
              />
              <div
                data-pvp-menu-popover="true"
                className="absolute right-0 top-9 z-50 w-52 rounded-xl border border-[#2B2B33] bg-[#141418] p-1.5 shadow-2xl space-y-1"
              >
                <button
                  type="button"
                  onClick={handleSaveNow}
                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-slate-100 hover:bg-white/10"
                >
                  <Save className="h-4 w-4 text-[#10B981]" />
                  <span>Save Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setMenuOpen(false);
                    onBackToHome();
                  }}
                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-slate-100 hover:bg-white/10"
                >
                  <Home className="h-4 w-4 text-[#F5B041]" />
                  <span>Return to Main Menu</span>
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={handleResetPvp}
                  className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-rose-300 hover:bg-rose-500/15"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Reset Local Session</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Clean Compact Header with Three-Dot Menu (⋮) for non-Auction phases */
        <header className="relative z-30 shrink-0 flex items-center justify-between gap-2 border-b border-[#2B2B33] bg-[#141418] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onBackToHome();
              }}
              aria-label="Back to Home"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2B2B33] bg-[#0B0B0D] text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wide text-white truncate">
                {`PVP Local · Year ${pvpState.year}/${PVP_MAX_YEARS}`}
              </h1>
              <p className="font-mono-num text-[10px] text-[#38BDF8] truncate tabular-nums">
                {pvpState.hostConfig.playerCount} Players · Offline Pass-and-Play
              </p>
            </div>
          </div>

          {/* Clean Three-Dot Menu Icon */}
          <div className="relative shrink-0">
            <button
              type="button"
              data-pvp-menu-btn="true"
              aria-label="PVP Menu"
              onClick={() => {
                soundEngine.playButtonTouch();
                setMenuOpen((o) => !o);
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#2B2B33] bg-[#0B0B0D] text-slate-200 hover:text-white"
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-40 cursor-default bg-transparent"
                />
                <div
                  data-pvp-menu-popover="true"
                  className="absolute right-0 top-12 z-50 w-52 rounded-xl border border-[#2B2B33] bg-[#141418] p-1.5 shadow-2xl space-y-1"
                >
                  <button
                    type="button"
                    onClick={handleSaveNow}
                    className="flex w-full min-h-[42px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-slate-100 hover:bg-white/10"
                  >
                    <Save className="h-4 w-4 text-[#10B981]" />
                    <span>Save Game</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setMenuOpen(false);
                      onBackToHome();
                    }}
                    className="flex w-full min-h-[42px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-slate-100 hover:bg-white/10"
                  >
                    <Home className="h-4 w-4 text-[#F5B041]" />
                    <span>Return to Main Menu</span>
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  <button
                    type="button"
                    onClick={handleResetPvp}
                    className="flex w-full min-h-[42px] items-center gap-2.5 rounded-lg px-3 text-left text-xs font-bold text-rose-300 hover:bg-rose-500/15"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Reset Local Session</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
      )}

      {saveToast && (
        <div
          className={
            pvpState.phase === 'AUCTION'
              ? 'pointer-events-none fixed left-2 top-2 z-50 rounded-lg border border-[#10B981]/50 bg-[#0d1f19]/95 px-2.5 py-1 text-[11px] font-bold text-[#6EE7B7] shadow-lg'
              : 'shrink-0 bg-[#10B981]/15 border-b border-[#10B981]/40 px-3 py-1.5 text-center text-xs font-bold text-[#6EE7B7]'
          }
        >
          {saveToast}
        </div>
      )}

      {/* PHASE 1: LOBBY (Opens directly with "How many players?" 2 | 3 | 4) */}
      {pvpState.phase === 'LOBBY' && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll px-3 py-3 space-y-3">
            <section className="mx-auto max-w-3xl rounded-2xl border border-[#38BDF8]/35 bg-[#141418] p-3.5 space-y-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#38BDF8]" />
                  <h2 className="font-display text-lg font-extrabold text-white">
                    How many players?
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      data-pvp-player-count={cnt}
                      onClick={() => handlePlayerCountChange(cnt)}
                      className={`min-h-[48px] rounded-xl border font-display text-base font-extrabold ${
                        lobbyConfig.playerCount === cnt
                          ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                          : 'border-[#2B2B33] bg-[#0B0B0D] text-slate-300'
                      }`}
                    >
                      {cnt} Players
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1 border-t border-white/10">
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Overs</span>
                  <div className="flex gap-1">
                    {([5, 10, 20] as const).map((ov) => (
                      <button
                        key={ov}
                        type="button"
                        onClick={() => setLobbyConfig((p) => ({ ...p, oversPerInnings: ov }))}
                        className={`flex-1 min-h-[44px] rounded-lg border font-mono-num font-extrabold ${
                          lobbyConfig.oversPerInnings === ov
                            ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#BAE6FD]'
                            : 'border-[#2B2B33] bg-[#0B0B0D] text-slate-300'
                        }`}
                      >
                        {ov}
                      </button>
                    ))}
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Matches / Team
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={lobbyConfig.groupMatchesPerTeam}
                    onChange={(e) =>
                      setLobbyConfig((p) => ({
                        ...p,
                        groupMatchesPerTeam: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 font-mono-num font-bold text-white"
                  />
                </label>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Starting Purse (Locked)
                  </span>
                  <div
                    data-pvp-locked-purse="true"
                    className="flex min-h-[44px] flex-col justify-center rounded-lg border border-[#F5B041]/40 bg-[#F5B041]/10 px-3 font-mono-num"
                  >
                    <span className="text-sm font-extrabold text-[#F5B041]">
                      ₹{getLockedPvpPurseCr(lobbyConfig.playerCount)} Cr
                    </span>
                    <span className="text-[9px] font-semibold text-slate-300 leading-tight">
                      2P ₹25 · 3P ₹50 · 4P ₹70
                    </span>
                  </div>
                </div>

                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Squad Size
                  </span>
                  <input
                    type="number"
                    min={11}
                    max={18}
                    value={lobbyConfig.squadSize}
                    onChange={(e) =>
                      setLobbyConfig((p) => ({
                        ...p,
                        squadSize: Math.max(11, Math.min(18, Number(e.target.value) || 12)),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 font-mono-num font-bold text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Bid Timer (sec)
                  </span>
                  <input
                    type="number"
                    min={8}
                    max={30}
                    value={lobbyConfig.bidTimerSec}
                    onChange={(e) =>
                      setLobbyConfig((p) => ({
                        ...p,
                        bidTimerSec: Math.max(8, Math.min(30, Number(e.target.value) || 15)),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 font-mono-num font-bold text-white"
                  />
                </label>
              </div>
            </section>

            {/* Manual Team Name, Franchise & Optional Tagline Inputs */}
            <section className="mx-auto max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-4">
              {drafts.map((draft, idx) => {
                const takenByOthers = new Set(
                  drafts.filter((_, i) => i !== idx).map((d) => d.franchiseId),
                );
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-3 space-y-2"
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5B041]">
                      Player {idx + 1} Seat
                    </div>
                    <select
                      aria-label={`Player ${idx + 1} Franchise`}
                      value={draft.franchiseId}
                      onChange={(e) => {
                        const club = franchises.find((f) => f.id === e.target.value);
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? {
                                  ...d,
                                  franchiseId: e.target.value,
                                  customName: d.customName.startsWith('Player ')
                                    ? club?.name ?? d.customName
                                    : d.customName,
                                }
                              : d,
                          ),
                        );
                      }}
                      className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-xs font-bold text-white"
                    >
                      {franchises.map((f) => (
                        <option
                          key={f.id}
                          value={f.id}
                          disabled={takenByOthers.has(f.id)}
                        >
                          {f.name} ({f.shortCode}) {takenByOthers.has(f.id) ? '· Taken' : ''}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={draft.customName}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, customName: e.target.value } : d,
                          ),
                        )
                      }
                      placeholder="Enter team or player name..."
                      className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={draft.tagline}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, tagline: e.target.value } : d,
                          ),
                        )
                      }
                      placeholder="Optional tagline..."
                      className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-[11px] text-slate-200"
                    />
                  </div>
                );
              })}
            </section>
          </div>

          <footer className="sticky bottom-0 shrink-0 border-t border-[#2B2B33] bg-[#0B0B0D]/95 p-3 safe-area-pb">
            <div className="mx-auto max-w-3xl">
              <button
                type="button"
                data-pvp-start-auction="true"
                onClick={() => {
                  soundEngine.playSoldHammer();
                  setPvpState((prev) => startPvpAuctionFromLobby(prev, drafts, lobbyConfig));
                }}
                className="gold-metallic-btn neu-press w-full min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase tracking-wider text-[#0B0B0D] inline-flex items-center justify-center gap-2"
              >
                <Gavel className="h-4 w-4" />
                <span>Start {lobbyConfig.playerCount}-Player Local Auction</span>
              </button>
            </div>
          </footer>
        </>
      )}

      {/* PHASE 2: LIVE AUCTION ROOM (Strict 3-Zone 100dvh Layout — Zero Overflow in Portrait & Landscape) */}
      {pvpState.phase === 'AUCTION' && (() => {
        const unsoldPool = pvpState.auction.unsoldPool ?? [];
        const isTwoPlayer = pvpState.teams.length === 2;
        const isThreePlayer = pvpState.teams.length === 3;
        const p1Team = pvpState.teams[0];
        const p2Team = pvpState.teams[1];
        const p3Team = pvpState.teams[2];
        const p4Team = pvpState.teams[3];
        const activePlayer = pvpState.auction.activePlayer;

        const renderTeamBidCard = (team: typeof pvpState.teams[number], slimRow: boolean, extraClass = '') => {
          const check = canTeamBidOnActiveLot(pvpState, team.id);
          const isLeader = pvpState.auction.highestBidderTeamId === team.id;
          const passed = pvpState.auction.passedTeamIds.includes(team.id);
          const isSquadFull = team.squad.length >= pvpState.hostConfig.squadSize;
          const readableColor = getReadableTeamColor(team.primaryHex, team.secondaryHex);

          if (slimRow) {
            return (
              <div
                key={team.id}
                data-pvp-team-bar={team.id}
                className={`shrink-0 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 min-h-[58px] max-h-[72px] [@media(max-height:500px)]:min-h-[50px] [@media(max-height:500px)]:py-1 ${extraClass} ${
                  isSquadFull
                    ? 'border-white/10 bg-[#121216] opacity-70'
                    : isLeader
                      ? 'border-[#F5B041] bg-[#1e1a12] shadow-[0_0_14px_rgba(245,176,65,0.2)]'
                      : 'border-white/15 bg-[#16171d]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="font-display text-xs font-extrabold truncate leading-tight"
                      style={{ color: readableColor }}
                    >
                      {team.shortCode} · {team.customName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-num text-[10.5px] tabular-nums leading-tight">
                    <span className="font-bold text-[#F5B041]">₹{team.purseRemainingCr.toFixed(1)} Cr</span>
                    <span className="text-slate-400">·</span>
                    <span className={`font-bold ${isSquadFull ? 'text-emerald-400' : 'text-slate-200'}`}>
                      {team.squad.length}/{pvpState.hostConfig.squadSize}
                      {isSquadFull ? ' FULL' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-pvp-bid-btn={team.id}
                    disabled={!check.allowed || isSquadFull}
                    onClick={() => {
                      soundEngine.playBidRaise(pvpState.auction.deckIndex);
                      setPvpState((s) => placePvpBid(s, team.id));
                    }}
                    className={`h-8 [@media(max-height:500px)]:h-7 min-w-[90px] rounded-full px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                      isSquadFull
                        ? 'border border-emerald-500/35 bg-emerald-950/40 text-emerald-300/80 cursor-not-allowed'
                        : check.allowed
                          ? 'gold-metallic-btn text-[#0B0B0D]'
                          : isLeader
                            ? 'border border-[#F5B041]/60 bg-[#F5B041]/15 text-[#F5B041] cursor-default'
                            : 'border border-white/15 bg-[#0B0B0D] text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {isSquadFull
                      ? 'SQUAD FULL'
                      : check.allowed
                        ? `Bid ₹${check.nextBidCr.toFixed(2)}`
                        : isLeader
                          ? 'LEADING'
                          : passed
                            ? 'PASSED'
                            : check.reason ?? 'LOCKED'}
                  </button>
                  <button
                    type="button"
                    disabled={passed || isLeader || isSquadFull}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setPvpState((s) => passPvpLot(s, team.id));
                    }}
                    className="h-8 [@media(max-height:500px)]:h-7 rounded-full border border-white/20 bg-[#0B0B0D] px-2.5 text-xs font-bold text-slate-200 disabled:opacity-40 whitespace-nowrap"
                  >
                    Pass
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={team.id}
              data-pvp-corner={team.corner}
              className={`rounded-xl border px-2.5 py-1.5 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 flex flex-col justify-between gap-1 min-w-0 ${extraClass} ${
                isSquadFull
                  ? 'border-white/10 bg-[#121216] opacity-70'
                  : isLeader
                    ? 'border-[#F5B041] bg-[#1e1a12] shadow-[0_0_16px_rgba(245,176,65,0.22)]'
                    : 'border-white/15 bg-[#16171d]'
              }`}
            >
              {/* Single Slim Horizontal Header Line: Team Name · Purse · Squad Count */}
              <div className="flex items-center justify-between gap-1.5 min-w-0 text-xs leading-tight">
                <span
                  className="font-display text-xs font-extrabold truncate min-w-0"
                  style={{ color: readableColor }}
                >
                  {team.shortCode} · {team.customName}
                </span>
                <div className="flex items-center gap-1.5 font-mono-num text-[11px] tabular-nums shrink-0 whitespace-nowrap">
                  <span className="font-bold text-[#F5B041]">₹{team.purseRemainingCr.toFixed(1)} Cr</span>
                  <span className="text-slate-500">·</span>
                  <span className={`font-bold ${isSquadFull ? 'text-emerald-400' : 'text-slate-200'}`}>
                    {team.squad.length}/{pvpState.hostConfig.squadSize}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-pvp-bid-btn={team.id}
                  disabled={!check.allowed || isSquadFull}
                  onClick={() => {
                    soundEngine.playBidRaise(pvpState.auction.deckIndex);
                    setPvpState((s) => placePvpBid(s, team.id));
                  }}
                  className={`flex-1 h-8 [@media(max-height:500px)]:h-7 rounded-full text-xs font-bold whitespace-nowrap px-2.5 transition-colors ${
                    isSquadFull
                      ? 'border border-emerald-500/35 bg-emerald-950/40 text-emerald-300/80 cursor-not-allowed'
                      : check.allowed
                        ? 'gold-metallic-btn text-[#0B0B0D]'
                        : isLeader
                          ? 'border border-[#F5B041]/60 bg-[#F5B041]/15 text-[#F5B041] cursor-default'
                          : 'border border-white/15 bg-[#0B0B0D] text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isSquadFull
                    ? 'SQUAD FULL'
                    : check.allowed
                      ? `Bid ₹${check.nextBidCr.toFixed(2)}`
                      : isLeader
                        ? 'LEADING'
                        : passed
                          ? 'PASSED'
                          : check.reason ?? 'LOCKED'}
                </button>
                <button
                  type="button"
                  disabled={passed || isLeader || isSquadFull}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setPvpState((s) => passPvpLot(s, team.id));
                  }}
                  className="h-8 [@media(max-height:500px)]:h-7 shrink-0 rounded-full border border-white/20 bg-[#0B0B0D] px-2.5 text-xs font-bold text-slate-200 disabled:opacity-40 whitespace-nowrap"
                >
                  Pass
                </button>
              </div>
            </div>
          );
        };

        const renderCenterLotCard = () => (
          <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center rounded-2xl border border-[#F5B041]/55 bg-[radial-gradient(circle_at_50%_30%,#1a1d2a_0%,#0f1118_72%)] px-3 py-1.5 [@media(max-height:500px)]:py-1 text-center gap-1 [@media(max-height:500px)]:gap-0.5 overflow-hidden shadow-[inset_0_0_50px_rgba(245,176,65,0.1)]">
            <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-num text-[10px] [@media(max-height:500px)]:text-[9.5px] font-bold uppercase tracking-wider text-[#38BDF8] tabular-nums leading-tight">
              <span>
                {pvpState.auction.isRecallRound
                  ? 'RECALL (50% OFF) · '
                  : pvpState.auction.isMegaAuction
                    ? 'MEGA AUCTION · '
                    : ''}
                Lot {pvpState.auction.deckIndex + 1}/{pvpState.auction.deck.length} · {timerSec}s
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300">75% IND</span>
              <button
                type="button"
                data-pvp-unsold-btn="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setUnsoldListOpen(true);
                }}
                className="rounded-full border border-rose-400/45 bg-rose-950/50 px-2 py-0.5 text-[9.5px] font-extrabold text-rose-200 hover:bg-rose-900/60 whitespace-nowrap leading-none"
              >
                Unsold ({unsoldPool.length})
              </button>
            </div>

            {activePlayer && (
              <>
                <div
                  data-pvp-lot-name="true"
                  className="font-display text-xl sm:text-3xl [@media(max-height:500px)]:text-lg font-extrabold tracking-tight text-white leading-tight max-w-full truncate px-1"
                >
                  {activePlayer.name}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-x-1.5 text-[11px] [@media(max-height:500px)]:text-[10px] font-bold tabular-nums leading-tight">
                  <span className="text-[#BAE6FD]">{activePlayer.role}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-[#F5B041]">OVR {activePlayer.ovr}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-200">
                    Base ₹{(activePlayer.basePriceCr || 0.5).toFixed(2)} Cr
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className={isIndianPlayer(activePlayer) ? 'text-emerald-300' : 'text-amber-200'}>
                    {isIndianPlayer(activePlayer) ? 'IND' : 'OVERSEAS'}
                  </span>
                </div>
                <div className="font-mono-num text-xl sm:text-2xl [@media(max-height:500px)]:text-lg font-extrabold text-[#F5B041] tabular-nums leading-none">
                  ₹{pvpState.auction.currentBidCr.toFixed(2)} Cr
                </div>
                <div className="[@media(max-height:500px)]:hidden text-[10.5px] text-slate-300 truncate max-w-full px-2">
                  {pvpState.auction.lastEvent}
                </div>
                <button
                  type="button"
                  data-pvp-settle-lot="true"
                  onClick={() => {
                    soundEngine.playSoldHammer();
                    setPvpState((s) => settlePvpLot(s));
                  }}
                  className="mt-0.5 h-7 [@media(max-height:500px)]:h-7 shrink-0 rounded-full border border-[#F5B041]/70 bg-[#F5B041]/18 px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#F5B041] hover:bg-[#F5B041] hover:text-[#0B0B0D] whitespace-nowrap"
                >
                  {pvpState.auction.highestBidderTeamId ? 'Hammer: SOLD' : 'Skip Lot (Unsold)'}
                </button>
              </>
            )}
          </div>
        );

        return (
          <div
            data-pvp-auction-room="true"
            className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between p-2 gap-1.5"
          >
            {isTwoPlayer ? (
              <>
                {p2Team && renderTeamBidCard(p2Team, true, 'mr-9')}
                {renderCenterLotCard()}
                {p1Team && renderTeamBidCard(p1Team, true)}
              </>
            ) : (
              <>
                {/* Top Zone: Team 1 & Team 2 side-by-side (pr-9 clears floating top-right ⋮ icon) */}
                <div className="grid grid-cols-2 gap-1.5 shrink-0 pr-9">
                  {p1Team && renderTeamBidCard(p1Team, false)}
                  {p2Team && renderTeamBidCard(p2Team, false)}
                </div>

                {/* Middle Zone: Compact Center Player Stage */}
                {renderCenterLotCard()}

                {/* Bottom Zone: Team 3 (& Team 4 if 4 players) */}
                <div className="grid grid-cols-2 gap-1.5 shrink-0">
                  {isThreePlayer && p3Team ? (
                    renderTeamBidCard(p3Team, false, 'col-span-2 mx-auto w-full max-w-[68%] sm:max-w-[52%]')
                  ) : (
                    <>
                      {p3Team && renderTeamBidCard(p3Team, false)}
                      {p4Team && renderTeamBidCard(p4Team, false)}
                    </>
                  )}
                </div>
              </>
            )}

            {/* Unsold Player List Drawer / Modal */}
            {unsoldListOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Unsold Players List"
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-2 sm:p-4"
              >
                <div className="flex max-h-[75dvh] w-full max-w-md flex-col rounded-2xl border border-white/15 bg-[#141418] shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-white">
                        Unsold Players ({unsoldPool.length})
                      </h3>
                      <p className="text-[10.5px] text-slate-400">
                        Automatically return at 50% off after the main deck finishes.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close Unsold List"
                      onClick={() => setUnsoldListOpen(false)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto neu-scroll p-3 space-y-1.5">
                    {unsoldPool.length === 0 ? (
                      <div className="rounded-xl bg-white/5 p-4 text-center text-xs text-slate-400">
                        No players have gone unsold yet.
                      </div>
                    ) : (
                      unsoldPool.map((p, idx) => (
                        <div
                          key={`${p.id}_${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0B0D] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-white">{p.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {p.role} · OVR {p.ovr} · {isIndianPlayer(p) ? 'IND' : 'OVS'}
                            </div>
                          </div>
                          <div className="text-right font-mono-num tabular-nums shrink-0">
                            <div className="text-[10.5px] font-extrabold text-[#F5B041]">
                              Recall ₹{getRecallBasePriceCr(p).toFixed(2)} Cr
                            </div>
                            <div className="text-[9.5px] text-slate-500 line-through">
                              ₹{(p.basePriceCr || 0.5).toFixed(2)} Cr
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* PHASE 3: SEQUENTIAL LINEUP LOCK */}
      {pvpState.phase === 'LINEUP_SETUP' && currentSetupTeam && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll px-3 py-3 space-y-3">
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#F5B041]/45 bg-[#141418] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#F5B041]">
                    Pass the phone · Team {pvpState.setupTeamIndex + 1}/{pvpState.teams.length}
                  </div>
                  <h2 className="font-display text-xl font-extrabold text-white">
                    {currentSetupTeam.customName} Playing XI ({selectedXI.length}/11)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setSelectedXI(
                      autoFillTeamLineup(currentSetupTeam, pvpState.hostConfig.oversPerInnings)
                        .playingXIIds,
                    );
                  }}
                  className="min-h-[40px] rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 text-[11px] font-bold text-[#BAE6FD] whitespace-nowrap"
                >
                  Auto Best XI
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {currentSetupTeam.squad.map((p) => {
                  const picked = selectedXI.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setSelectedXI((prev) =>
                          prev.includes(p.id)
                            ? prev.filter((id) => id !== p.id)
                            : prev.length < 11
                              ? [...prev, p.id]
                              : prev,
                        );
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left text-xs ${
                        picked
                          ? 'border-[#10B981] bg-[#10B981]/15 text-white'
                          : 'border-[#2B2B33] bg-[#0B0B0D] text-slate-300'
                      }`}
                    >
                      <span className="font-semibold truncate">
                        {p.name} <span className="text-[10px] text-slate-400">({p.role})</span>
                      </span>
                      <span className="font-mono-num text-[11px] font-bold tabular-nums shrink-0">
                        {picked ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : p.ovr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <footer className="sticky bottom-0 shrink-0 border-t border-[#2B2B33] bg-[#0B0B0D]/95 p-3 safe-area-pb">
            <div className="mx-auto max-w-2xl">
              <button
                type="button"
                disabled={selectedXI.length < Math.min(11, currentSetupTeam.squad.length)}
                onClick={() => {
                  soundEngine.playSoldHammer();
                  const autoOrder = autoFillTeamLineup(
                    {
                      ...currentSetupTeam,
                      squad: currentSetupTeam.squad.filter((p) => selectedXI.includes(p.id)),
                    },
                    pvpState.hostConfig.oversPerInnings,
                  ).bowlingOrderIds;
                  setPvpState((s) =>
                    lockTeamLineup(s, currentSetupTeam.id, selectedXI, autoOrder),
                  );
                }}
                className="gold-metallic-btn w-full min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase text-[#0B0B0D] disabled:opacity-50"
              >
                Lock {currentSetupTeam.shortCode} XI &amp; Continue
              </button>
            </div>
          </footer>
        </>
      )}

      {/* PHASE 4: FULL 4-TAB PVP TOURNAMENT HUB */}
      {pvpState.phase === 'HUB' && (
        <div
          data-pvp-hub="true"
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {/* Horizontal Tab Strip */}
          <nav className="shrink-0 flex items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap border-b border-[#2B2B33] bg-[#0B0B0D] px-3 py-2 neu-scroll">
            {([
              { id: 'FIXTURES', label: 'Matches', Icon: ListOrdered },
              { id: 'STANDINGS', label: 'Standings', Icon: Trophy },
              { id: 'AWARDS', label: 'Awards', Icon: Award },
              { id: 'SQUADS', label: 'Squads', Icon: Users },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                data-pvp-hub-tab={id}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setHubTab(id);
                }}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap ${
                  hubTab === id
                    ? 'gold-metallic-btn text-[#0B0B0D]'
                    : 'border border-[#2B2B33] bg-[#141418] text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Hub Scrollable Body */}
          <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll p-3 space-y-3">
            <div className="mx-auto max-w-3xl space-y-3 pb-4">
              {/* TAB 1: MATCHES / FIXTURES */}
              {hubTab === 'FIXTURES' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-extrabold text-white">
                      Year {pvpState.year} Schedule
                    </h2>
                    <span className="font-mono-num text-xs text-[#A3A097] tabular-nums">
                      {yearFixtures.filter((f) => f.status === 'COMPLETED').length}/{yearFixtures.length} Played
                    </span>
                  </div>
                  {yearFixtures.map((fix, idx) => {
                    const home = getTeamById(fix.homeTeamId);
                    const away = getTeamById(fix.awayTeamId);
                    const isDone = fix.status === 'COMPLETED';
                    const isNext = !isDone && fix.id === pvpState.activeFixtureId;
                    return (
                      <div
                        key={fix.id}
                        className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isNext
                            ? 'border-[#F5B041] bg-[#1b1812]'
                            : 'border-[#2B2B33] bg-[#141418]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                            <span className={fix.stage === 'FINAL' ? 'text-[#F5B041]' : 'text-[#38BDF8]'}>
                              {stageLabel(fix.stage, fix.stage === 'GROUP' ? idx : undefined)}
                            </span>
                            <span className={isDone ? 'text-[#10B981]' : 'text-slate-400'}>
                              {isDone ? 'Completed' : isNext ? 'Up Next' : 'Pending'}
                            </span>
                          </div>
                          <div className="font-display text-base font-extrabold text-white truncate">
                            {home?.customName ?? 'Team A'} <span className="text-slate-500">vs</span> {away?.customName ?? 'Team B'}
                          </div>
                          {isDone ? (
                            <div className="text-xs font-semibold text-[#10B981] tabular-nums">
                              {fix.resultSummary} · {fix.innings1Score}/{fix.innings1Wickets} vs {fix.innings2Score}/{fix.innings2Wickets}
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#A3A097]">
                              {pvpState.hostConfig.oversPerInnings} overs · Local Text Simulation
                            </div>
                          )}
                        </div>
                        {!isDone && (
                          <button
                            type="button"
                            data-pvp-play-fixture={fix.id}
                            onClick={() => {
                              soundEngine.playScreenSlide();
                              setPvpState((s) => startPvpFixture(s, fix.id));
                            }}
                            className={`min-h-[44px] shrink-0 rounded-xl px-4 text-xs font-extrabold uppercase tracking-wider ${
                              isNext
                                ? 'gold-metallic-btn text-[#0B0B0D]'
                                : 'border border-[#F5B041]/55 bg-[#F5B041]/15 text-[#F5B041]'
                            }`}
                          >
                            Play Match
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: STANDINGS & POINTS */}
              {hubTab === 'STANDINGS' && (
                <div className="space-y-2.5">
                  <h2 className="font-display text-lg font-extrabold text-white">
                    Year {pvpState.year} Standings &amp; Points
                  </h2>
                  <div className="overflow-x-auto rounded-2xl border border-[#2B2B33] bg-[#141418]">
                    <table className="w-full text-xs font-mono-num tabular-nums">
                      <thead>
                        <tr className="border-b border-white/10 text-left text-[10px] uppercase text-slate-400">
                          <th className="p-2.5">#</th>
                          <th className="p-2.5">Team</th>
                          <th className="p-2.5 text-right">P</th>
                          <th className="p-2.5 text-right">W</th>
                          <th className="p-2.5 text-right">L</th>
                          <th className="p-2.5 text-right">Pts</th>
                          <th className="p-2.5 text-right">NRR</th>
                        </tr>
                      </thead>
                      <tbody>
                        {standings.map((r, idx) => (
                          <tr key={r.teamId} className="border-t border-white/5">
                            <td className="p-2.5 text-slate-400">{idx + 1}</td>
                            <td className="p-2.5 font-sans font-bold text-white">{r.customName}</td>
                            <td className="p-2.5 text-right">{r.played}</td>
                            <td className="p-2.5 text-right">{r.won}</td>
                            <td className="p-2.5 text-right">{r.lost}</td>
                            <td className="p-2.5 text-right font-extrabold text-[#F5B041]">{r.points}</td>
                            <td className="p-2.5 text-right">
                              {r.nrr >= 0 ? `+${r.nrr.toFixed(2)}` : r.nrr.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: AWARDS & LEADERBOARDS */}
              {hubTab === 'AWARDS' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-2xl border border-amber-500/45 bg-[#1b1610] p-3.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                        Orange Cap · Runs
                      </div>
                      <div className="mt-1 font-display text-lg font-extrabold text-white truncate">
                        {awards.orangeCap[0]?.playerName ?? 'TBD'}
                      </div>
                      <div className="font-mono-num text-xs text-amber-300 tabular-nums">
                        {awards.orangeCap[0]
                          ? `${awards.orangeCap[0].runs} runs (${awards.orangeCap[0].balls}b) · ${awards.orangeCap[0].teamShortCode}`
                          : 'Play matches to unlock'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-purple-500/45 bg-[#17121f] p-3.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                        Purple Cap · Wickets
                      </div>
                      <div className="mt-1 font-display text-lg font-extrabold text-white truncate">
                        {awards.purpleCap[0]?.playerName ?? 'TBD'}
                      </div>
                      <div className="font-mono-num text-xs text-purple-200 tabular-nums">
                        {awards.purpleCap[0]
                          ? `${awards.purpleCap[0].wickets} wkts (${awards.purpleCap[0].runsConceded}r) · ${awards.purpleCap[0].teamShortCode}`
                          : 'Play matches to unlock'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#38BDF8]/45 bg-[#101922] p-3.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                        MVP Leader
                      </div>
                      <div className="mt-1 font-display text-lg font-extrabold text-white truncate">
                        {awards.mvp[0]?.playerName ?? 'TBD'}
                      </div>
                      <div className="font-mono-num text-xs text-[#BAE6FD] tabular-nums">
                        {awards.mvp[0]
                          ? `${awards.mvp[0].mvpPoints} pts · ${awards.mvp[0].teamShortCode}`
                          : 'Play matches to unlock'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-3.5 space-y-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#F5B041]">
                      Squad Leaders
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {awards.squadLeaders.map((sl) => (
                        <div
                          key={sl.teamId}
                          className="rounded-xl border border-white/10 bg-[#0B0B0D] p-2.5 space-y-1"
                        >
                          <div className="font-bold text-white">{sl.teamName}</div>
                          <div className="text-[11px] text-amber-300 tabular-nums">
                            Bat: {sl.topScorer ? `${sl.topScorer.playerName} (${sl.topScorer.runs}r)` : '—'}
                          </div>
                          <div className="text-[11px] text-purple-300 tabular-nums">
                            Bowl: {sl.topWicketTaker ? `${sl.topWicketTaker.playerName} (${sl.topWicketTaker.wickets}w)` : '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: SQUADS */}
              {hubTab === 'SQUADS' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSquadTeamFilterId('ALL')}
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                        squadTeamFilterId === 'ALL'
                          ? 'gold-metallic-btn text-[#0B0B0D]'
                          : 'border border-[#2B2B33] bg-[#141418] text-slate-300'
                      }`}
                    >
                      All Teams
                    </button>
                    {pvpState.teams.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSquadTeamFilterId(t.id)}
                        className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                          squadTeamFilterId === t.id
                            ? 'bg-[#38BDF8] text-[#0B0B0D]'
                            : 'border border-[#2B2B33] bg-[#141418] text-slate-300'
                        }`}
                      >
                        {t.shortCode}
                      </button>
                    ))}
                  </div>

                  {pvpState.teams
                    .filter((t) => squadTeamFilterId === 'ALL' || t.id === squadTeamFilterId)
                    .map((team) => (
                      <div
                        key={team.id}
                        className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-base font-extrabold text-white">
                            {team.customName}
                          </h3>
                          <span className="font-mono-num text-[11px] text-[#F5B041] tabular-nums">
                            {team.squad.length} Players · ₹{team.purseRemainingCr.toFixed(1)} Cr left
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {team.squad.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-white/10 bg-[#0B0B0D] px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-white truncate">{p.name}</div>
                                <div className="text-[10px] text-[#A3A097] truncate">
                                  {p.role}{p.abilities?.[0] ? ` · ${p.abilities[0]}` : ''}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-md bg-[#F5B041]/15 border border-[#F5B041]/40 px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[#F5B041] tabular-nums">
                                {p.ovr}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 5: COIN TOSS */}
      {pvpState.phase === 'TOSS' && activeFixture && (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-4">
          <Coins className="h-12 w-12 text-[#F5B041]" />
          <h2 className="font-display text-2xl font-extrabold text-white">
            Match Toss · Year {pvpState.year}
          </h2>
          <p className="text-sm text-slate-300">
            {getTeamById(activeFixture.homeTeamId)?.customName} vs{' '}
            {getTeamById(activeFixture.awayTeamId)?.customName}
          </p>
          {!tossWinnerId ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSoldHammer();
                const winner =
                  Math.random() >= 0.5 ? activeFixture.homeTeamId : activeFixture.awayTeamId;
                setTossWinnerId(winner);
              }}
              className="gold-metallic-btn min-h-[48px] rounded-xl px-8 font-display text-base font-extrabold text-[#0B0B0D]"
            >
              Flip Coin
            </button>
          ) : (
            <div className="space-y-3">
              <div className="text-base font-bold text-[#10B981]">
                {getTeamById(tossWinnerId)?.customName} won the toss!
              </div>
              <div className="flex items-center justify-center gap-3">
                {(['BAT', 'BOWL'] as const).map((dec) => (
                  <button
                    key={dec}
                    type="button"
                    onClick={() => {
                      soundEngine.playScreenSlide();
                      const wId = tossWinnerId;
                      setTossWinnerId(null);
                      setPvpState((s) => resolvePvpToss(s, wId, dec));
                    }}
                    className="min-h-[48px] min-w-[120px] rounded-xl border border-[#F5B041] bg-[#F5B041]/20 px-5 font-display text-base font-extrabold text-[#F5B041]"
                  >
                    Elect to {dec}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPvpState((s) => ({ ...s, phase: 'HUB' }))}
            className="text-xs font-bold text-slate-400 underline pt-2"
          >
            Back to Tournament Hub
          </button>
        </div>
      )}

      {/* PHASE 6: PURE TEXT-ONLY BALL-BY-BALL MATCH SIMULATION */}
      {pvpState.phase === 'MATCHES' && activeFixture && (
        <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll flex flex-col">
          {(() => {
            const inn1Id = activeFixture.innings1TeamId ?? activeFixture.homeTeamId;
            const inn2Id =
              activeFixture.innings2TeamId ??
              (inn1Id === activeFixture.homeTeamId
                ? activeFixture.awayTeamId
                : activeFixture.homeTeamId);
            const t1 = getTeamById(inn1Id)!;
            const t2 = getTeamById(inn2Id)!;
            const isInn2 = liveMatch?.innings === 2;
            const bat = isInn2 ? t2 : t1;
            const bowl = isInn2 ? t1 : t2;
            const runs = isInn2 ? liveMatch?.s2 ?? 0 : liveMatch?.s1 ?? 0;
            const wickets = isInn2 ? liveMatch?.w2 ?? 0 : liveMatch?.w1 ?? 0;
            const balls = isInn2 ? liveMatch?.b2 ?? 0 : liveMatch?.b1 ?? 0;
            const target = isInn2 ? (liveMatch?.s1 ?? 0) + 1 : null;
            const lastLog = liveMatch?.logs[0];
            return (
              <div className="flex-1 flex flex-col">
                <div className="min-h-[380px] flex-1">
                  <ClassicPitchTextView
                    embedded={true}
                    battingShortCode={bat.shortCode}
                    bowlingShortCode={bowl.shortCode}
                    battingColorHex={bat.primaryHex === '#000000' ? '#F5B041' : bat.primaryHex}
                    bowlingColorHex={bowl.primaryHex === '#000000' ? '#38BDF8' : bowl.primaryHex}
                    runs={runs}
                    wickets={wickets}
                    balls={balls}
                    maxOvers={pvpState.hostConfig.oversPerInnings}
                    target={target}
                    strikerName={lastLog?.batterName ?? bat.squad[0]?.name ?? 'Striker'}
                    nonStrikerName={bat.squad[1]?.name ?? 'Non-Striker'}
                    bowlerName={lastLog?.bowlerName ?? bowl.squad[bowl.squad.length - 1]?.name ?? 'Bowler'}
                    lastOutcomeText={lastLog?.text ?? `Text Sim (${activeFixture.stage}) · Ready`}
                    recentBalls={(liveMatch?.logs ?? [])
                      .slice(0, 8)
                      .reverse()
                      .map((l) => ({
                        label: l.outcomeLabel,
                        isWicket: l.isWicket,
                        isBoundary: l.runs === 4 || l.runs === 6,
                      }))}
                    commentaryFeed={(liveMatch?.logs ?? []).slice(0, 14).map((l) => l.text)}
                  />
                </div>

                {/* Speed Controls */}
                <div className="border-t border-b border-[#2B2B33] bg-[#141418] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLivePaused((p) => !p)}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-white/20 bg-[#0B0B0D] px-3 text-xs font-bold text-white"
                    >
                      {livePaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                      <span>{livePaused ? 'Resume' : 'Pause'}</span>
                    </button>
                    {(['0.50X', '1X'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => handleSetSimSpeed(sp)}
                        className={`min-h-[44px] rounded-lg border px-3 font-mono-num text-xs font-extrabold ${
                          pvpState.simSpeed === sp && !livePaused
                            ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                            : 'border-white/15 bg-[#0B0B0D] text-slate-300'
                        }`}
                      >
                        {sp === '0.50X' ? '0.50x' : '1x'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPvpState((s) => ({ ...s, phase: 'HUB' }))}
                      className="min-h-[44px] rounded-lg border border-white/15 bg-[#0B0B0D] px-3 text-xs font-bold text-slate-200"
                    >
                      Hub
                    </button>
                    <button
                      type="button"
                      data-pvp-instant-sim="true"
                      onClick={handleInstantSimFixture}
                      className="gold-metallic-btn min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-4 text-xs font-extrabold text-[#0B0B0D]"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      <span>Instant Sim</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* PHASE 7: MID-SEASON HUMAN-TO-HUMAN TRADE WINDOW */}
      {pvpState.phase === 'TRADE_WINDOW' && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll p-3 space-y-3">
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#38BDF8]/40 bg-[#141418] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-[#38BDF8]" />
                <h2 className="font-display text-xl font-extrabold text-white">
                  Mid-Season Trade Window (Year {pvpState.year})
                </h2>
              </div>
              <p className="text-xs text-slate-300">
                Swap players between human squads before Knockouts begin.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase text-slate-400">From Team</label>
                  <select
                    value={tradeFromId}
                    onChange={(e) => {
                      setTradeFromId(e.target.value);
                      setTradeGiveId('');
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-white"
                  >
                    {pvpState.teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.customName}</option>
                    ))}
                  </select>
                  <select
                    value={tradeGiveId}
                    onChange={(e) => setTradeGiveId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-white"
                  >
                    <option value="">Select player to send...</option>
                    {(getTeamById(tradeFromId)?.squad ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.role} · {p.ovr})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase text-slate-400">To Team</label>
                  <select
                    value={tradeToId}
                    onChange={(e) => {
                      setTradeToId(e.target.value);
                      setTradeReceiveId('');
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-white"
                  >
                    {pvpState.teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.customName}</option>
                    ))}
                  </select>
                  <select
                    value={tradeReceiveId}
                    onChange={(e) => setTradeReceiveId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 text-white"
                  >
                    <option value="">Select player to receive...</option>
                    {(getTeamById(tradeToId)?.squad ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.role} · {p.ovr})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step={0.5}
                  value={tradeCashCr}
                  onChange={(e) => setTradeCashCr(Number(e.target.value) || 0)}
                  placeholder="Cash diff Cr"
                  className="w-32 min-h-[44px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-3 font-mono-num text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!tradeGiveId || !tradeReceiveId || tradeFromId === tradeToId) {
                      setTradeNotice('Select two different teams and players.');
                      return;
                    }
                    soundEngine.playSoldHammer();
                    setPvpState((s) =>
                      executePvpTrade(s, tradeFromId, tradeToId, tradeGiveId, tradeReceiveId, tradeCashCr),
                    );
                    setTradeGiveId('');
                    setTradeReceiveId('');
                    setTradeNotice('Trade completed cleanly.');
                  }}
                  className="min-h-[44px] rounded-lg border border-[#10B981]/60 bg-[#10B981]/15 px-4 text-xs font-extrabold text-[#6EE7B7]"
                >
                  Execute Trade
                </button>
              </div>
              {tradeNotice && (
                <p className="text-xs font-semibold text-[#F5B041]">{tradeNotice}</p>
              )}
            </div>
          </div>
          <footer className="sticky bottom-0 shrink-0 border-t border-[#2B2B33] bg-[#0B0B0D]/95 p-3 safe-area-pb">
            <div className="mx-auto max-w-2xl">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setHubTab('FIXTURES');
                  setPvpState((s) => ({ ...s, phase: 'HUB' }));
                }}
                className="gold-metallic-btn w-full min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase text-[#0B0B0D]"
              >
                Open Knockout Hub
              </button>
            </div>
          </footer>
        </>
      )}

      {/* PHASE 8: YEAR 3 MEGA AUCTION RETENTIONS */}
      {pvpState.phase === 'MEGA_RETENTION' && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] neu-scroll p-3 space-y-3">
            <div className="mx-auto max-w-3xl space-y-2">
              <div className="rounded-2xl border border-[#F5B041]/55 bg-[#141418] p-3.5">
                <div className="flex items-center gap-2 text-[#F5B041]">
                  <ShieldCheck className="h-4 w-4" />
                  <h2 className="font-display text-xl font-extrabold">
                    Year 3 Complete · Mega Auction Retentions
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Each team may retain up to {PVP_MEGA_MAX_RETENTIONS} players (slabs: ₹{PVP_RETENTION_SLABS_CR.join(' / ₹')} Cr). Unretained players re-enter the Year 4 Balanced Shuffle Mega Auction.
                </p>
              </div>
              {pvpState.teams.map((t) => {
                const picked = retentionDraft[t.id] ?? [];
                const cost = picked.reduce(
                  (sum, _, i) => sum + (PVP_RETENTION_SLABS_CR[i] ?? 5),
                  0,
                );
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[#2B2B33] bg-[#141418] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display text-base font-extrabold text-white">
                        {t.customName}
                      </span>
                      <span className="font-mono-num text-[#F5B041] font-bold">
                        {picked.length}/{PVP_MEGA_MAX_RETENTIONS} · Cost ₹{cost} Cr
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {t.squad.map((p) => {
                        const isRet = picked.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setRetentionDraft((prev) => {
                                const cur = prev[t.id] ?? [];
                                const next = cur.includes(p.id)
                                  ? cur.filter((id) => id !== p.id)
                                  : cur.length < PVP_MEGA_MAX_RETENTIONS
                                    ? [...cur, p.id]
                                    : cur;
                                return { ...prev, [t.id]: next };
                              });
                            }}
                            className={`min-h-[38px] rounded-lg border px-2.5 text-[11px] font-bold ${
                              isRet
                                ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                                : 'border-white/15 bg-[#0B0B0D] text-slate-300'
                            }`}
                          >
                            {p.name} ({p.ovr})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <footer className="sticky bottom-0 shrink-0 border-t border-[#2B2B33] bg-[#0B0B0D]/95 p-3 safe-area-pb">
            <div className="mx-auto max-w-3xl">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSoldHammer();
                  setPvpState((s) => confirmMegaRetentions(s, retentionDraft));
                }}
                className="gold-metallic-btn w-full min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase text-[#0B0B0D]"
              >
                Lock Retentions &amp; Launch Year 4 Mega Auction
              </button>
            </div>
          </footer>
        </>
      )}

      {/* PHASE 9: SEASON SUMMARY / 6-YEAR COMPLETE */}
      {(pvpState.phase === 'SEASON_SUMMARY' || pvpState.phase === 'COMPLETE') && (
        <div className="flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] flex flex-col items-center justify-center p-4 text-center space-y-4">
          <Trophy className="h-14 w-14 text-[#F5B041]" />
          <h2 className="font-display text-3xl font-extrabold text-white">
            {pvpState.phase === 'COMPLETE'
              ? '6-Year PVP Dynasty Complete!'
              : `Year ${pvpState.year} Champion Crowned!`}
          </h2>
          {pvpState.championHistory.length > 0 && (
            <div className="w-full max-w-lg rounded-2xl border border-[#F5B041]/45 bg-[#141418] p-3.5 text-left space-y-1.5">
              {pvpState.championHistory.map((ch) => (
                <div
                  key={ch.year}
                  className="flex items-center justify-between gap-2 text-xs border-b border-white/5 pb-1 last:border-b-0 last:pb-0"
                >
                  <span className="font-mono-num text-[#F5B041] font-bold">Year {ch.year}</span>
                  <span className="font-bold text-white truncate">{ch.championName}</span>
                  <span className="text-[11px] text-slate-400 truncate">vs {ch.runnerUpName}</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {pvpState.phase === 'SEASON_SUMMARY' ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setPvpState((s) => advanceFromPvpSeasonSummary(s));
                }}
                className="gold-metallic-btn min-h-[48px] rounded-xl px-7 font-display text-base font-extrabold uppercase text-[#0B0B0D]"
              >
                {pvpState.year === 3
                  ? 'Start Year 3 Mega Auction'
                  : `Continue to Year ${pvpState.year + 1}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetPvp}
                className="gold-metallic-btn min-h-[48px] rounded-xl px-7 font-display text-base font-extrabold uppercase text-[#0B0B0D]"
              >
                Play New 6-Year PVP
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Completed in {formatBallsToOvers(pvpState.fixtures.reduce((n, f) => n + f.innings1Balls + f.innings2Balls, 0))} total overs · Offline local save only.
          </p>
        </div>
      )}
    </main>
  );
};
