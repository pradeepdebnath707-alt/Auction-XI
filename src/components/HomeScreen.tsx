import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Crown,
  Database,
  Flame,
  Gavel,
  Layers,
  Newspaper,
  Play,
  ShieldAlert,
  Shuffle,
  Sliders,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import stadiumTitleBg from '../assets/images/stadium_title_bg_1796498721671.jpg';
import trophyCrestArt from '../assets/images/trophy_crest_art_1796498720655.jpg';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import {
  CareerSnapshot,
  loadCareerSnapshot,
} from '../engine/careerEngine';
import { computeBalancedDeckSpec } from '../engine/playerLoader';
import {
  ALL_ERAS,
  AuctionDeckMode,
  BalancedShuffleDeckConfig,
  DEFAULT_FREESTYLE_RULES,
  DEFAULT_SHUFFLE_DECK_CONFIG,
  DEFAULT_TEST_FORMAT_RULES,
  DifficultyLevel,
  EraPool,
  FreestyleRules,
  GAME_MODES,
  GameModeId,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
  SELECTABLE_ERA_YEARS,
  getPresetTeamCount,
  resolveModeSpec,
} from '../engine/types';
import {
  loadLeagueHistory,
  SavedLeagueSeason,
  subscribeLeagueHistory,
  subscribeWipeAllData,
} from '../utils/leagueHistory';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { soundEngine } from '../utils/soundEngine';
import { FranchiseCoverflowPicker } from './FranchiseCoverflowPicker';
import { TopHudBar } from './GameHudChrome';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';

interface HomeScreenProps {
  onStartOfflineAuction: (config: RoomConfig, deckMode: AuctionDeckMode) => void;
  onStartCareerDynasty?: () => void;
  onStartQuickMode?: () => void;
  onStartPvp?: () => void;
  onResumeCareer?: (snapshot: CareerSnapshot) => void;
  onOpenLegacyVault?: () => void;
}

type HomeNavTab = 'HOME' | 'MODES' | 'TRADE_HUB' | 'SQUADS' | 'CUSTOMIZE';

const ERA_CHIP_LABELS: Record<EraPool, string> = {
  '2008-2010': "'08–10",
  '2011-2015': "'11–15",
  '2016-2020': "'16–20",
  '2021-2027': "'21–27",
};

const MODE_SHORT_LABELS: Record<GameModeId, string> = {
  BLITZ: 'Blitz',
  STANDARD: 'Standard',
  SUPER_REALISTIC: 'Super Realistic',
  FREESTYLE: 'Freestyle',
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartOfflineAuction,
  onStartCareerDynasty,
  onStartQuickMode,
  onStartPvp,
  onResumeCareer,
  onOpenLegacyVault,
}) => {
  const [activeTab, setActiveTab] = useState<HomeNavTab>('HOME');
  const [franchiseName, setFranchiseName] = useState<string>('');
  const [totalTeams, setTotalTeams] = useState<4 | 6 | 8 | 10>(4);
  const [mode, setMode] = useState<GameModeId>('BLITZ');
  const [blitzMatches, setBlitzMatches] = useState<2 | 3>(2);
  const [standardMatches, setStandardMatches] = useState<number>(4);
  const [leagueRounds, setLeagueRounds] = useState<1 | 2>(1);
  const [deckMode, setDeckMode] = useState<AuctionDeckMode>('BALANCED_SHUFFLE');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('PRO');
  const [freestyle, setFreestyle] = useState<FreestyleRules>(
    DEFAULT_FREESTYLE_RULES,
  );
  const [shuffleDeckConfig, setShuffleDeckConfig] =
    useState<BalancedShuffleDeckConfig>(DEFAULT_SHUFFLE_DECK_CONFIG);
  const [selectedEras, setSelectedEras] = useState<EraPool[]>(ALL_ERAS);
  const [showFreestyleModal, setShowFreestyleModal] = useState<boolean>(false);
  const [showRatiosModal, setShowRatiosModal] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [savedCareer, setSavedCareer] = useState<CareerSnapshot | null>(() =>
    loadCareerSnapshot(),
  );
  const [historySeasons, setHistorySeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );
  const { openSaveLoadModal, slots, loadFromSlot } = useSaveSystem();
  const savedSlotsCount = slots.filter(Boolean).length;
  const autoSlot1 = slots[0];

  useEffect(() => {
    return subscribeWipeAllData(() => {
      setSavedCareer(null);
      setHistorySeasons([]);
    });
  }, []);

  useEffect(() => {
    return subscribeLeagueHistory((updated) => {
      setHistorySeasons(updated);
    });
  }, []);

  const allSelected = selectedEras.length === ALL_ERAS.length;

  const deduplicatedPoolCount = useMemo(
    () => filterAndDeduplicatePool(selectedEras).length,
    [selectedEras],
  );

  const selectedOfficial = useMemo(
    () =>
      franchiseName.trim()
        ? (OFFICIAL_IPL_FRANCHISES.find(
            (f) => f.name.toLowerCase() === franchiseName.trim().toLowerCase(),
          ) ?? null)
        : null,
    [franchiseName],
  );

  const updateFreestyle = (patch: Partial<FreestyleRules>) => {
    setError(null);
    setFreestyle((prev) => {
      const next: FreestyleRules = { ...prev, ...patch };
      next.purseCr = Math.max(10, Math.min(250, Math.round(next.purseCr)));
      next.minSquadSize = Math.max(
        5,
        Math.min(30, Math.round(next.minSquadSize)),
      );
      if (patch.playingCount !== undefined) {
        next.playingCount = Math.max(
          5,
          Math.min(15, Math.round(next.playingCount)),
        );
        if (next.playingCount > next.minSquadSize) {
          next.minSquadSize = next.playingCount;
        }
      }
      next.maxSquadSize = Math.max(
        next.minSquadSize,
        Math.min(30, Math.round(next.maxSquadSize)),
      );
      next.playingCount = Math.max(
        5,
        Math.min(15, next.minSquadSize, Math.round(next.playingCount)),
      );
      next.maxOverseasSquad = Math.max(
        0,
        Math.min(next.maxSquadSize, Math.round(next.maxOverseasSquad)),
      );
      next.maxOverseasPlaying = Math.max(
        0,
        Math.min(
          next.playingCount,
          next.maxOverseasSquad,
          Math.round(next.maxOverseasPlaying),
        ),
      );
      next.oversPerInnings = Math.max(
        5,
        Math.min(100, Math.round(next.oversPerInnings)),
      );
      if (
        patch.oversPerInnings !== undefined &&
        patch.maxOversPerBowler === undefined
      ) {
        if (next.oversPerInnings > 20) {
          const minBowlerCap = Math.ceil(
            next.oversPerInnings / Math.max(1, next.playingCount - 1),
          );
          next.maxOversPerBowler = Math.min(
            next.oversPerInnings,
            Math.max(Math.ceil(next.oversPerInnings / 5), minBowlerCap),
          );
        } else if (prev.oversPerInnings > 20) {
          next.maxOversPerBowler = Math.min(3, next.oversPerInnings);
        }
      }
      next.maxOversPerBowler = Math.max(
        1,
        Math.min(next.oversPerInnings, Math.round(next.maxOversPerBowler)),
      );
      next.matchesPerTeam = Math.max(
        1,
        Math.min(14, Math.round(next.matchesPerTeam)),
      );
      return next;
    });
  };

  const toggleEra = (era: EraPool) => {
    setError(null);
    soundEngine.playButtonTouch();
    setSelectedEras((prev) =>
      prev.includes(era) ? prev.filter((e) => e !== era) : [...prev, era],
    );
  };

  const toggleAllTime = () => {
    setError(null);
    soundEngine.playButtonTouch();
    setSelectedEras((prev) =>
      prev.length === ALL_ERAS.length ? [] : [...ALL_ERAS],
    );
  };

  const computedMatchesPerTeam =
    mode === 'BLITZ'
      ? blitzMatches
      : mode === 'STANDARD'
        ? Math.max(4, standardMatches)
        : mode === 'FREESTYLE'
          ? freestyle.matchesPerTeam
          : (totalTeams - 1) * leagueRounds;

  const builtConfig = useMemo<RoomConfig>(
    () => ({
      roomId: 'OFFLINE',
      roomPin: '0000',
      hostFranchiseName: franchiseName.trim(),
      totalTeams,
      botAllowance: totalTeams - 1,
      mode,
      selectedEras,
      matchesPerTeam: computedMatchesPerTeam,
      leagueRounds: mode === 'SUPER_REALISTIC' ? leagueRounds : 1,
      rtmEnabled: false,
      difficulty,
      customRules: mode === 'FREESTYLE' ? freestyle : undefined,
      shuffleDeckConfig,
    }),
    [
      franchiseName,
      totalTeams,
      mode,
      selectedEras,
      computedMatchesPerTeam,
      leagueRounds,
      difficulty,
      freestyle,
      shuffleDeckConfig,
    ],
  );

  const selectedSpec = useMemo(() => resolveModeSpec(builtConfig), [builtConfig]);
  const balancedSpec = useMemo(
    () => computeBalancedDeckSpec(builtConfig, shuffleDeckConfig),
    [builtConfig, shuffleDeckConfig],
  );

  const requiredBowlers = Math.ceil(
    selectedSpec.oversPerInnings / selectedSpec.maxOversPerBowler,
  );
  const maxAvailableBowlersInLineup = Math.max(0, selectedSpec.playingCount - 1);
  const bowlerCoverageInvalid =
    mode === 'FREESTYLE' && maxAvailableBowlersInLineup < requiredBowlers;

  const minPlayersNeededForLeague = totalTeams * selectedSpec.minSquadSize;
  const poolTooSmallForLeague = deduplicatedPoolCount < minPlayersNeededForLeague;

  const launchOfflineAuction = (overrideConfig?: RoomConfig, overrideDeck?: AuctionDeckMode) => {
    const cfg = overrideConfig ?? builtConfig;
    const dMode = overrideDeck ?? deckMode;
    if (cfg.selectedEras.length === 0) {
      setError('Select at least one Era.');
      return;
    }
    if (!overrideConfig && bowlerCoverageInvalid) {
      setError(
        `${selectedSpec.oversPerInnings} Ov at ${selectedSpec.maxOversPerBowler}/bwl needs ${requiredBowlers} non-WK slots.`,
      );
      setShowFreestyleModal(true);
      return;
    }
    if (!overrideConfig && poolTooSmallForLeague) {
      setError(
        `Pool (${deduplicatedPoolCount}) < ${minPlayersNeededForLeague} slots needed. Select more Eras.`,
      );
      return;
    }
    soundEngine.playScreenSlide();
    onStartOfflineAuction(cfg, dMode);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showFreestyleModal || showRatiosModal) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLButtonElement
      ) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        launchOfflineAuction();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const latestSeason = historySeasons[0] ?? null;

  return (
    <main className="relative min-h-[100dvh] h-[100dvh] w-full overflow-hidden stadium-canvas text-slate-100 flex flex-col justify-between safe-area-pt safe-area-pb safe-area-px">
      {/* Broadcast Stadium Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={stadiumTitleBg}
          alt="Midnight floodlit cricket stadium bowl"
          className="h-full w-full object-cover object-center opacity-40"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 52% -8%, rgba(245,176,65,0.18), rgba(11,11,13,0.96) 66%)',
          }}
        />
      </div>

      {/* Minimal Top Broadcast Bar (branding, active save/season badge, quick settings only) */}
      <div className="shrink-0">
        <TopHudBar
          roomBadge={`YR ${savedCareer?.career.currentYear ?? 1}/${savedCareer?.career.maxYears ?? 50} · ${MODE_SHORT_LABELS[mode].toUpperCase()} · ${autoSlot1 ? `SLOT 1 (${autoSlot1.franchiseShortCode})` : 'AUTO-SAVE READY'}`}
          franchiseShortCode={selectedOfficial?.shortCode ?? 'PICK'}
          franchiseAccentHex={selectedOfficial?.primaryHex ?? '#0B0B0D'}
          purseRemainingCr={selectedSpec.startingPurseCr}
        />
      </div>

      {/* Main Single-Viewport Container (non-scrolling on HOME tab in portrait & landscape) */}
      <section
        className={`relative z-10 flex-1 min-h-0 px-2.5 py-2 sm:px-4 sm:py-3 lg:px-6 lg:py-4 landscape:py-1.5 ${
          activeTab === 'HOME'
            ? 'overflow-hidden flex flex-col justify-between'
            : 'overflow-y-auto overscroll-contain neu-scroll'
        }`}
      >
        <div
          className={`mx-auto w-full max-w-5xl flex flex-col gap-2 sm:gap-3 landscape:gap-2 ${
            activeTab === 'HOME' ? 'h-full min-h-0 justify-between' : 'justify-center min-h-full'
          }`}
        >
          {activeTab !== 'HOME' && (
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playCardSlide();
                  setActiveTab('HOME');
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[#F5B041] hover:text-[#F8F6F0] underline-offset-4 hover:underline"
              >
                ← Back to Home
              </button>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="shrink-0 flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/60 px-4 py-1.5 text-xs font-semibold text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: SINGLE-VIEWPORT NON-SCROLLING HOME (Portrait & Landscape Mobile) */}
          {activeTab === 'HOME' && (
            <div
              data-home-single-viewport="true"
              className="flex-1 min-h-0 w-full flex flex-col justify-between gap-2.5 sm:gap-3.5 landscape:gap-2 py-0.5 lg:justify-center"
            >
              {/* PRIMARY TOP HERO BLOCK: PREMIUM LEAGUE AUCTION */}
              <article
                aria-label="Premium League Auction Hero Card"
                data-premium-auction-card="true"
                className="relative flex-1 min-h-0 max-h-[46%] sm:max-h-[52%] landscape:max-h-none overflow-hidden rounded-2xl border-2 border-[#F5B041]/75 bg-[#141418]/95 p-3 sm:p-5 lg:p-6 landscape:p-3 flex flex-col justify-between gap-2 sm:gap-3 landscape:gap-2 shadow-[0_20px_44px_rgba(0,0,0,0.85)]"
              >
                <img
                  src={trophyCrestArt}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute right-0 top-0 h-full w-1/2 object-cover opacity-20 mix-blend-screen"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(115deg, rgba(11,11,13,0.96) 40%, rgba(20,20,24,0.8) 78%, rgba(217,130,43,0.14) 100%)',
                  }}
                />

                <div className="relative z-10 flex items-start justify-between gap-2.5 min-w-0">
                  <div className="min-w-0">
                    <div className="text-[11px] landscape:text-[10px] font-semibold text-[#F5B041] truncate">
                      Flagship Franchise Mode · Year {savedCareer?.career.currentYear ?? 1}/{savedCareer?.career.maxYears ?? 50}
                    </div>
                    <h1 className="mt-0.5 font-display text-[clamp(1.25rem,4.4vw,2.45rem)] landscape:text-[clamp(1.15rem,3vw,1.75rem)] font-extrabold uppercase tracking-wide text-[#F8F6F0] leading-tight text-balance">
                      Premium League Auction
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm landscape:text-[11px] text-[#A3A097] truncate">
                      {selectedOfficial ? selectedOfficial.name : 'Choose your club, build your XI, chase the title'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setActiveTab('SQUADS');
                    }}
                    title="Pick Team"
                    className="neu-press shrink-0 min-h-[48px] min-w-[48px] landscape:min-h-[44px] landscape:min-w-[44px] flex items-center justify-center rounded-xl border border-[#2B2B33] bg-[#0B0B0D]/85 px-2.5 text-xs font-display font-extrabold text-[#F8F6F0] hover:border-[#F5B041]/60"
                  >
                    {selectedOfficial?.shortCode ?? 'CLUB'}
                  </button>
                </div>

                {/* Compact Interactive Difficulty Selector */}
                <div className="relative z-10 flex items-center gap-1.5" role="group" aria-label="Auction Difficulty">
                  {(['CASUAL', 'PRO', 'HARD', 'HARDCORE'] as const).map((tier) => {
                    const active = difficulty === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setDifficulty(tier);
                        }}
                        className={`flex-1 min-h-[40px] sm:min-h-[44px] landscape:min-h-[34px] rounded-lg border px-1.5 text-[10.5px] sm:text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap ${
                          active
                            ? tier === 'HARDCORE'
                              ? 'border-[#E85D3F] bg-[#E85D3F]/20 text-[#FDBA74]'
                              : tier === 'HARD'
                                ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                                : tier === 'PRO'
                                  ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#BAE6FD]'
                                  : 'border-[#22C55E] bg-[#22C55E]/20 text-[#BBF7D0]'
                            : 'border-[#2B2B33] bg-[#0B0B0D]/75 text-[#A3A097] hover:text-[#F8F6F0]'
                        }`}
                      >
                        {tier === 'HARDCORE' ? 'Hardcore' : tier === 'HARD' ? 'Hard' : tier === 'PRO' ? 'Pro' : 'Casual'}
                      </button>
                    );
                  })}
                </div>

                {/* Primary >=48px Entry CTA */}
                <div className="relative z-10 flex items-center gap-2">
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => launchOfflineAuction()}
                    className="gold-metallic-btn neu-press flex-1 min-h-[48px] sm:min-h-[54px] landscape:min-h-[48px] rounded-xl px-4 py-2 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#0B0B0D] inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Gavel className="h-4 w-4 shrink-0" />
                    <span>
                      {savedCareer && savedCareer.career.phase !== 'CAREER_COMPLETE'
                        ? 'New Auction'
                        : 'Enter Auction Room'}
                    </span>
                  </button>
                  {savedCareer &&
                    savedCareer.career.phase !== 'CAREER_COMPLETE' &&
                    onResumeCareer && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          onResumeCareer(savedCareer);
                        }}
                        className="neu-press shrink-0 min-h-[48px] sm:min-h-[54px] landscape:min-h-[48px] rounded-xl border border-[#F5B041]/60 bg-[#1E1E24] px-3.5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#F5B041] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                        <span>Resume Yr {savedCareer.career.currentYear}</span>
                      </button>
                    )}
                </div>
              </article>

              {/* THREE-CARD SECONDARY MODE ROW (Career Dynasty, Quick Mode, & PVP 2–4P) */}
              <div
                aria-label="Primary Game Modes"
                data-four-mode-grid="true"
                className="shrink-0 grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-3 gap-2 sm:gap-3 landscape:gap-2"
              >
                {/* 1. Career Dynasty Mode */}
                <button
                  type="button"
                  data-start-dynasty="true"
                  onClick={() => {
                    soundEngine.playScreenSlide();
                    onStartCareerDynasty?.();
                  }}
                  className="neu-press min-h-[60px] sm:min-h-[92px] lg:min-h-[116px] landscape:min-h-[56px] w-full rounded-2xl border border-[#F5B041]/55 bg-[#141418]/95 px-3 py-2.5 sm:px-4 sm:py-3 landscape:py-2 text-left flex items-center sm:flex-col sm:items-start sm:justify-between landscape:flex-row landscape:items-center justify-between gap-2 hover:border-[#F5B041]"
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base lg:text-lg landscape:text-sm font-extrabold uppercase tracking-wide text-[#F8F6F0] leading-tight truncate">
                      Career Dynasty
                    </div>
                    <div className="mt-0.5 text-[10px] sm:text-xs landscape:text-[10px] text-[#A3A097] truncate sm:whitespace-normal sm:line-clamp-2 landscape:truncate">
                      16-season procedural career
                    </div>
                  </div>
                  <Crown className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#F5B041]" />
                </button>

                {/* 2. Quick Mode (Zero-Setup Instant Launch) */}
                <button
                  type="button"
                  data-start-quick-mode="true"
                  onClick={() => {
                    soundEngine.playScreenSlide();
                    onStartQuickMode?.();
                  }}
                  className="neu-press min-h-[60px] sm:min-h-[92px] lg:min-h-[116px] landscape:min-h-[56px] w-full rounded-2xl border border-[#10B981]/60 bg-[#141418]/95 px-3 py-2.5 sm:px-4 sm:py-3 landscape:py-2 text-left flex items-center sm:flex-col sm:items-start sm:justify-between landscape:flex-row landscape:items-center justify-between gap-2 hover:border-[#10B981]"
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base lg:text-lg landscape:text-sm font-extrabold uppercase tracking-wide text-[#F8F6F0] leading-tight truncate">
                      Quick Mode
                    </div>
                    <div className="mt-0.5 text-[10px] sm:text-xs landscape:text-[10px] text-[#A3A097] truncate sm:whitespace-normal sm:line-clamp-2 landscape:truncate">
                      Instant squad &amp; fixtures
                    </div>
                  </div>
                  <Zap className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#10B981]" />
                </button>

                {/* 3. PVP Mode (2–4 Player Local Pass-and-Play) */}
                <button
                  type="button"
                  data-start-pvp-mode="true"
                  onClick={() => {
                    soundEngine.playScreenSlide();
                    onStartPvp?.();
                  }}
                  className="col-span-2 sm:col-span-1 landscape:col-span-1 neu-press min-h-[56px] sm:min-h-[92px] lg:min-h-[116px] landscape:min-h-[56px] w-full rounded-2xl border border-[#38BDF8]/65 bg-[#141418]/95 px-3.5 py-2 sm:px-4 sm:py-3 landscape:py-2 text-left flex items-center sm:flex-col sm:items-start sm:justify-between landscape:flex-row landscape:items-center justify-between gap-2 hover:border-[#38BDF8]"
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base lg:text-lg landscape:text-sm font-extrabold uppercase tracking-wide text-[#F8F6F0] leading-tight truncate">
                      PVP (2–4 Players)
                    </div>
                    <div className="mt-0.5 text-[10px] sm:text-xs landscape:text-[10px] text-[#A3A097] truncate sm:whitespace-normal sm:line-clamp-2 landscape:truncate">
                      4-corner pass-and-play · 6-yr cycle
                    </div>
                  </div>
                  <Users className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#38BDF8]" />
                </button>
              </div>

              {/* QUIET SINGLE-LINE UTILITY BAR (pinned below the 2 mode cards) */}
              <div className="shrink-0 flex items-center justify-center gap-3 pt-0.5 border-t border-[#2B2B33]/70">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    openSaveLoadModal('LOAD');
                  }}
                  className="min-h-[48px] landscape:min-h-[40px] px-3 text-xs font-semibold text-[#A3A097] hover:text-[#F8F6F0] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Database className="h-3.5 w-3.5 shrink-0" />
                  <span>Save &amp; Load ({savedSlotsCount}/6)</span>
                </button>

                <span aria-hidden="true" className="text-[#2B2B33] select-none">·</span>

                {onOpenLegacyVault ? (
                  <button
                    type="button"
                    data-open-legacy-vault="true"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      onOpenLegacyVault();
                    }}
                    className="min-h-[48px] landscape:min-h-[40px] px-3 text-xs font-semibold text-[#F5B041]/90 hover:text-[#F5B041] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span>Legacy &amp; Records</span>
                  </button>
                ) : (
                  <div className="min-h-[48px] landscape:min-h-[40px] px-3 text-xs font-mono-num text-[#A3A097] flex items-center justify-center tabular-nums whitespace-nowrap">
                    {historySeasons.length} Titles Won
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MODES & FORMAT RULES */}
          {activeTab === 'MODES' && (
            <div className="rcpl-bento-tile p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                    Tournament Format &amp; Auction Deck
                  </h2>
                  <p className="text-xs text-slate-300">
                    Balanced Shuffle is active by default for high-scarcity squad wars.
                  </p>
                </div>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => launchOfflineAuction()}
                  className="gold-metallic-btn neu-press inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold uppercase tracking-wider"
                >
                  <Gavel className="h-4 w-4" />
                  <span>LAUNCH AUCTION</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => {
                  const spec = GAME_MODES[mId];
                  const active = mode === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setMode(mId);
                        const locked = getPresetTeamCount(mId);
                        if (locked !== null) setTotalTeams(locked);
                      }}
                      className={`neu-press rounded-xl border p-4 text-left space-y-2 ${
                        active
                          ? 'border-[#F5B82E] bg-[#1A264A]/90 shadow-[0_0_20px_rgba(245,184,46,0.18)]'
                          : 'border-white/10 bg-[#0A1124]/85 hover:border-sky-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xl font-extrabold uppercase text-white">
                          {spec.label}
                        </span>
                        {active && (
                          <span className="rounded bg-[#F5B82E] px-1.5 py-0.5 text-[10px] font-extrabold text-[#070812]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="font-mono-num text-[11px] text-sky-300">
                        ₹{spec.startingPurseCr}Cr · {spec.minSquadSize}-{spec.maxSquadSize} Squad · {spec.oversPerInnings} Ov
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Rules: WK≥1 · Max {spec.maxOverseasSquad} OVS Squad / {spec.maxOverseasPlaying} XI
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {mode === 'FREESTYLE' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFreestyleModal(true)}
                      className="rcpl-sapphire-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      <span>Edit Freestyle Sandbox Rules</span>
                    </button>
                    {([4, 6, 8, 10] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTotalTeams(cnt)}
                        className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-extrabold ${
                          totalTeams === cnt
                            ? 'bg-sky-400 text-[#070812]'
                            : 'neu-inset text-slate-300'
                        }`}
                      >
                        {cnt} Teams
                      </button>
                    ))}
                  </div>
                )}

                {mode === 'BLITZ' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-300">League Matches:</span>
                    {([2, 3] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setBlitzMatches(m)}
                        className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-extrabold ${
                          blitzMatches === m
                            ? 'bg-[#F5B82E] text-[#070812]'
                            : 'neu-inset text-slate-300'
                        }`}
                      >
                        {m} Matches/Team
                      </button>
                    ))}
                  </div>
                )}

                {mode === 'STANDARD' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-300">Matches / Team:</span>
                    <button
                      type="button"
                      onClick={() => setStandardMatches((v) => Math.max(4, v - 1))}
                      className="neu-inset h-8 w-8 text-sm font-bold text-white"
                    >
                      -
                    </button>
                    <span className="font-mono-num text-sm font-extrabold text-[#F5B82E] px-2">
                      {standardMatches}M
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setStandardMatches((v) =>
                          Math.min(Math.max(4, (totalTeams - 1) * 2), v + 1),
                        )
                      }
                      className="neu-inset h-8 w-8 text-sm font-bold text-white"
                    >
                      +
                    </button>
                  </div>
                )}

                {mode === 'SUPER_REALISTIC' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-300">League Rounds:</span>
                    {([1, 2] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setLeagueRounds(r)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                          leagueRounds === r
                            ? 'bg-[#F5B82E] text-[#070812]'
                            : 'neu-inset text-slate-300'
                        }`}
                      >
                        {r === 1 ? 'Single Round' : 'Home & Away (2R)'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TRADE HUB & AUTO-SAVE SLOTS */}
          {activeTab === 'TRADE_HUB' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rcpl-bento-tile p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  <ArrowLeftRight className="h-4 w-4 text-[#F5B82E]" />
                  <span>OFF-SEASON TRADE &amp; RETENTION HUB</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Complete Season Year 1 to unlock Bot AI Trade Windows, Player Swaps, Cash Deals, and the 3-Year Mega Retention Cycle across all 50 career years.
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedCareer &&
                  savedCareer.career.phase !== 'CAREER_COMPLETE' &&
                  onResumeCareer ? (
                    <button
                      type="button"
                      onClick={() => onResumeCareer(savedCareer)}
                      className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold uppercase"
                    >
                      Open Active Career (Yr {savedCareer.career.currentYear})
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-start="true"
                      onClick={() => launchOfflineAuction()}
                      className="gold-metallic-btn neu-press rounded-xl px-4 py-2 text-xs font-extrabold uppercase"
                    >
                      Start New Career Auction
                    </button>
                  )}
                </div>
              </div>

              <div className="rcpl-bento-tile p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FDE047]">
                    6-SLOT CLOUD/LOCAL VAULT (AUTO-SAVE SLOT 1)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onOpenLegacyVault && (
                      <button
                        type="button"
                        data-open-legacy-vault="true"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          onOpenLegacyVault();
                        }}
                        className="neu-press inline-flex items-center gap-1 rounded-lg border border-[#F5B82E]/55 bg-[#F5B82E]/15 px-2.5 py-1.5 text-[11px] font-extrabold text-[#FDE047] hover:bg-[#F5B82E]/25"
                      >
                        <Trophy className="h-3 w-3" />
                        <span>Legacy &amp; Records</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openSaveLoadModal('LOAD')}
                      className="rcpl-sapphire-btn neu-press rounded-lg px-3 py-1.5 text-[11px] font-extrabold"
                    >
                      Manage All 6 Slots
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {slots.slice(0, 4).map((slot, idx) => (
                    <div
                      key={idx}
                      className="neu-inset p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400">
                          SLOT {idx + 1} {idx === 0 ? '· AUTO' : ''}
                        </div>
                        <div className="font-bold text-white truncate">
                          {slot ? `${slot.franchiseShortCode} · Yr ${slot.currentYear}` : 'Empty'}
                        </div>
                      </div>
                      {slot && (
                        <button
                          type="button"
                          onClick={() => loadFromSlot((idx + 1) as 1 | 2 | 3 | 4)}
                          className="rounded bg-[#F5B82E] px-2 py-1 text-[10px] font-extrabold text-[#070812]"
                        >
                          LOAD
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SQUADS & FRANCHISE SELECTOR */}
          {activeTab === 'SQUADS' && (
            <div className="rcpl-bento-tile p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#F5B82E]" />
                  <h2 className="font-display text-xl font-extrabold uppercase text-white">
                    Select Your IPL Franchise ({selectedOfficial ? selectedOfficial.name : 'Choose a Club'})
                  </h2>
                </div>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => launchOfflineAuction()}
                  className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold uppercase"
                >
                  {selectedOfficial ? 'Confirm & Enter Auction' : 'Open Franchise Slider'}
                </button>
              </div>
              <FranchiseCoverflowPicker
                selectedName={franchiseName || OFFICIAL_IPL_FRANCHISES[0].name}
                onSelect={(team) => {
                  setError(null);
                  setFranchiseName(team.name);
                }}
              />
            </div>
          )}

          {/* TAB 5: CUSTOMIZE ERAS, DIFFICULTY & BALANCED DECK RATIOS */}
          {activeTab === 'CUSTOMIZE' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-5 rcpl-bento-tile p-4 space-y-3">
                <h2 className="font-display text-xl font-extrabold uppercase text-white">
                  Eras &amp; AI Tactical Difficulty
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={allSelected}
                    onClick={toggleAllTime}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                      allSelected ? 'gold-metallic-btn' : 'neu-inset text-slate-300'
                    }`}
                  >
                    ALL-TIME
                  </button>
                  {ALL_ERAS.map((era) => {
                    const active = selectedEras.includes(era);
                    return (
                      <button
                        key={era}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleEra(era)}
                        className={`rounded-full px-2.5 py-1 font-mono-num text-[11px] font-bold ${
                          active
                            ? 'border border-sky-400 bg-sky-400/20 text-sky-300'
                            : 'neu-inset text-slate-400'
                        }`}
                      >
                        {ERA_CHIP_LABELS[era]}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Difficulty &amp; Active Ability Tag Cap
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'CASUAL', label: 'Casual (Max 6 Tags)' },
                        { id: 'PRO', label: 'Pro (Max 6 Tags)' },
                        { id: 'HARD', label: 'Hard (Max 5 Tags)' },
                        { id: 'HARDCORE', label: 'Hardcore (Max 5 Tags)' },
                      ] as const
                    ).map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setDifficulty(tier.id);
                        }}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-extrabold ${
                          difficulty === tier.id
                            ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#FDE047]'
                            : 'border-white/10 bg-[#070B18]/75 text-slate-300'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  data-start="true"
                  onClick={() => launchOfflineAuction()}
                  className="gold-metallic-btn neu-press w-full rounded-xl py-2.5 text-xs font-extrabold uppercase tracking-wider"
                >
                  Apply &amp; Start Auction
                </button>
              </div>

              <div className="lg:col-span-7 rcpl-bento-tile p-4 overflow-y-auto neu-scroll max-h-[64dvh]">
                <ShuffleDeckRatioControl
                  config={builtConfig}
                  deckConfig={shuffleDeckConfig}
                  onChange={setShuffleDeckConfig}
                  compact
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom footer removed to preserve 100dvh Option 1B zero-scroll viewport */}

      {/* Freestyle Sandbox Rules Modal */}
      {showFreestyleModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Freestyle Custom Rules"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
        >
          <div className="neu-card flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden">
            <header className="shrink-0 flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#F5B82E]" />
                <h2 className="font-display text-2xl font-bold text-white">
                  Freestyle Rules
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setFreestyle(DEFAULT_TEST_FORMAT_RULES);
                  }}
                  className={`neu-press rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    freestyle.isTestFormat
                      ? 'gold-metallic-btn'
                      : 'neu-inset text-[#F5B82E]'
                  }`}
                >
                  Test Format (100 Ov)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setFreestyle(DEFAULT_FREESTYLE_RULES);
                  }}
                  className="neu-inset neu-press px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                >
                  Reset
                </button>
                <button
                  type="button"
                  aria-label="Close Freestyle Rules"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setShowFreestyleModal(false);
                  }}
                  className="neu-inset neu-press inline-flex h-8 w-8 items-center justify-center text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Purse (₹10–250 Cr)</span>
                  <span className="font-mono-num text-[#F5B82E]">
                    ₹{freestyle.purseCr} Cr
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Freestyle Purse"
                  min={10}
                  max={250}
                  step={5}
                  value={freestyle.purseCr}
                  onChange={(e) =>
                    updateFreestyle({ purseCr: Number(e.target.value) })
                  }
                  className="w-full accent-[#F5B82E]"
                />
              </div>

              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Squad Size (5–30)</span>
                  <span className="font-mono-num text-sky-300">
                    {freestyle.minSquadSize}–{freestyle.maxSquadSize}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    aria-label="Min Squad Size"
                    min={5}
                    max={30}
                    value={freestyle.minSquadSize}
                    onChange={(e) =>
                      updateFreestyle({
                        minSquadSize: Number(e.target.value) || 5,
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                  <input
                    type="number"
                    aria-label="Max Squad Size"
                    min={freestyle.minSquadSize}
                    max={30}
                    value={freestyle.maxSquadSize}
                    onChange={(e) =>
                      updateFreestyle({
                        maxSquadSize:
                          Number(e.target.value) || freestyle.minSquadSize,
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Playing Lineup (5–15)</span>
                  <span className="font-mono-num text-sky-300">
                    {freestyle.playingCount}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Playing Lineup Size"
                  min={5}
                  max={15}
                  value={freestyle.playingCount}
                  onChange={(e) =>
                    updateFreestyle({ playingCount: Number(e.target.value) })
                  }
                  className="w-full accent-[#38BDF8]"
                />
              </div>

              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Max Overseas</span>
                  <span className="font-mono-num text-[#F5B82E]">
                    {freestyle.maxOverseasSquad} Sq / {freestyle.maxOverseasPlaying} XI
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    aria-label="Max Overseas in Squad"
                    min={0}
                    max={freestyle.maxSquadSize}
                    value={freestyle.maxOverseasSquad}
                    onChange={(e) =>
                      updateFreestyle({
                        maxOverseasSquad: Math.max(
                          0,
                          Number(e.target.value) || 0,
                        ),
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                  <input
                    type="number"
                    aria-label="Max Overseas in XI"
                    min={0}
                    max={Math.min(
                      freestyle.playingCount,
                      freestyle.maxOverseasSquad,
                    )}
                    value={freestyle.maxOverseasPlaying}
                    onChange={(e) =>
                      updateFreestyle({
                        maxOverseasPlaying: Math.max(
                          0,
                          Number(e.target.value) || 0,
                        ),
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Overs / Bowler Cap</span>
                  <span className="font-mono-num text-sky-300">
                    {freestyle.oversPerInnings} Ov · {freestyle.maxOversPerBowler}/b
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    aria-label="Overs per Innings"
                    min={5}
                    max={100}
                    value={freestyle.oversPerInnings}
                    onChange={(e) =>
                      updateFreestyle({
                        oversPerInnings: Number(e.target.value) || 5,
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                  <input
                    type="number"
                    aria-label="Max Overs per Bowler"
                    min={1}
                    max={freestyle.oversPerInnings}
                    value={freestyle.maxOversPerBowler}
                    onChange={(e) =>
                      updateFreestyle({
                        maxOversPerBowler: Number(e.target.value) || 1,
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#090D1A] px-2.5 py-1.5 font-mono-num text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Matches / Format</span>
                  <span className="font-mono-num text-[#F5B82E]">
                    {freestyle.matchesPerTeam}M ·{' '}
                    {freestyle.isTestFormat ? 'Test' : 'LO'}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="League Matches per Team"
                  min={1}
                  max={14}
                  value={freestyle.matchesPerTeam}
                  onChange={(e) =>
                    updateFreestyle({
                      matchesPerTeam: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#F5B82E]"
                />
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    updateFreestyle({ isTestFormat: !freestyle.isTestFormat });
                  }}
                  className={`neu-press w-full rounded-lg py-1 text-[11px] font-bold ${
                    freestyle.isTestFormat
                      ? 'gold-metallic-btn'
                      : 'border border-white/15 bg-[#090D1A] text-slate-300'
                  }`}
                >
                  {freestyle.isTestFormat
                    ? '2 Innings / Team (ON)'
                    : 'Standard 2-Inn Match'}
                </button>
              </div>
            </div>

            <footer className="shrink-0 flex justify-end border-t border-white/[0.08] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowFreestyleModal(false);
                }}
                className="gold-metallic-btn neu-press rounded-xl px-6 py-2 text-xs font-extrabold"
              >
                Save Rules
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Balanced Shuffle Deck Ratio Modal */}
      {showRatiosModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Balanced Shuffle Ratios"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
        >
          <div className="neu-card flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden">
            <header className="shrink-0 flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Shuffle className="h-4 w-4 text-[#F5B82E]" />
                <h2 className="font-display text-2xl font-bold text-white">
                  Balanced Shuffle Ratios
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close Ratios"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowRatiosModal(false);
                }}
                className="neu-inset neu-press inline-flex h-8 w-8 items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-4 sm:p-5">
              <ShuffleDeckRatioControl
                config={builtConfig}
                deckConfig={shuffleDeckConfig}
                onChange={setShuffleDeckConfig}
                compact
              />
            </div>
            <footer className="shrink-0 flex justify-end border-t border-white/[0.08] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowRatiosModal(false);
                }}
                className="gold-metallic-btn neu-press rounded-xl px-6 py-2 text-xs font-extrabold"
              >
                Apply Ratios
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
};
