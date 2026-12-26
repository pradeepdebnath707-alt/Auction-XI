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
  onResumeCareer?: (snapshot: CareerSnapshot) => void;
  onOpenLegacyVault?: () => void;
}

type HomeNavTab = 'HOME' | 'MODES' | 'TRADE_HUB' | 'SQUADS' | 'CUSTOMIZE';

const HOME_TABS: Array<{ id: HomeNavTab; label: string }> = [
  { id: 'HOME', label: 'HOME' },
  { id: 'MODES', label: 'MODES' },
  { id: 'TRADE_HUB', label: 'TRADE HUB' },
  { id: 'SQUADS', label: 'SQUADS' },
  { id: 'CUSTOMIZE', label: 'CUSTOMIZE' },
];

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

  const launchQuickMatch = () => {
    const quickCfg: RoomConfig = {
      ...builtConfig,
      mode: 'BLITZ',
      totalTeams: 4,
      botAllowance: 3,
      matchesPerTeam: 2,
      leagueRounds: 1,
      selectedEras: [...ALL_ERAS],
      selectedYears: [...SELECTABLE_ERA_YEARS],
    };
    launchOfflineAuction(quickCfg, 'BALANCED_SHUFFLE');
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
    <main className="relative h-[100dvh] w-full overflow-hidden stadium-canvas text-slate-100 flex flex-col justify-between">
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

      {/* Top 44px Broadcast Resource Bar */}
      <TopHudBar
        roomBadge={`YR ${savedCareer?.career.currentYear ?? 1}/${savedCareer?.career.maxYears ?? 50} · ${MODE_SHORT_LABELS[mode].toUpperCase()} · ${autoSlot1 ? `SLOT 1 (${autoSlot1.franchiseShortCode})` : 'AUTO-SAVE READY'}`}
        franchiseShortCode={selectedOfficial?.shortCode ?? 'PICK'}
        franchiseAccentHex={selectedOfficial?.primaryHex ?? '#1D4ED8'}
        purseRemainingCr={selectedSpec.startingPurseCr}
      />

      {/* Compact 36px Navigation Pill Strip */}
      <nav
        aria-label="Main Broadcast Sections"
        className="relative z-20 shrink-0 h-[36px] border-b border-[#2B2B33] bg-[#141418]/92 px-2.5 sm:px-5 flex items-center"
      >
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 overflow-x-auto neu-scroll flex-nowrap py-0.5">
            {HOME_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    soundEngine.playCardSlide();
                    setActiveTab(t.id);
                  }}
                  className={`neu-press rounded-full px-3.5 py-1 text-[12px] font-extrabold tracking-[0.08em] uppercase whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'gold-metallic-btn text-[#0B0B0D] shadow-[0_0_12px_rgba(245,176,65,0.3)]'
                      : 'border border-[#2B2B33] bg-[#1E1E24] text-[#F8F6F0]/85 hover:border-[#F5B041]/50 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 font-mono-num text-[10px] shrink-0">
            <span className="rounded-full border border-blue-400/25 bg-[#0A1430]/90 px-2.5 py-0.5 text-sky-300">
              WK≥1 · OVS≤{selectedSpec.maxOverseasSquad}/{selectedSpec.maxOverseasPlaying}
            </span>
            <span className="rounded-full border border-[#F5B82E]/35 bg-[#1C160C]/85 px-2.5 py-0.5 text-[#FDE047]">
              {deckMode === 'BALANCED_SHUFFLE'
                ? `BALANCED (${balancedSpec.deckSize})`
                : 'CLASSIC SETS'}
            </span>
          </div>
        </div>
      </nav>

      {/* Main 16:9 Broadcast Viewport */}
      <section
        className={`relative z-10 flex-1 min-h-0 px-3 py-1.5 sm:px-4 sm:py-2 lg:px-6 lg:py-3 ${
          activeTab === 'HOME'
            ? 'overflow-hidden flex items-center justify-center'
            : 'overflow-y-auto neu-scroll'
        }`}
      >
        <div
          className={`mx-auto w-full max-w-[1260px] flex flex-col ${
            activeTab === 'HOME' ? 'h-full justify-center gap-2' : 'gap-2.5'
          }`}
        >
          {error && (
            <div
              role="alert"
              className="shrink-0 flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/60 px-4 py-1.5 text-xs font-semibold text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: OPTION 1B — 3D HORIZONTAL CAROUSEL CARDS */}
          {activeTab === 'HOME' && (
            <div className="carousel-stage w-full flex-1 min-h-0 flex items-center justify-center">
              <div className="w-full h-full max-h-[470px] grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.95fr)_minmax(0,0.85fr)] sm:gap-2.5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.72fr)_minmax(0,0.92fr)] lg:gap-4 items-stretch">
                {/* LEFT WING CARD: QUICK ERA CLASH (-4deg Perspective Tilt) */}
                <article
                  aria-label="Quick Era Clash Card"
                  data-quick-era-clash="true"
                  className="carousel-wing-left relative overflow-hidden rounded-2xl border border-sky-400/35 bg-gradient-to-br from-[#0F295C]/85 via-[#091229]/92 to-[#070812]/96 backdrop-blur-md p-2.5 sm:p-3 lg:p-5 flex flex-col justify-between shadow-[0_18px_40px_rgba(2,4,14,0.82),inset_0_1px_0_rgba(147,197,253,0.18)]"
                >
                  <div className="space-y-1 sm:space-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-sky-300 whitespace-nowrap">
                      <Zap className="h-3 w-3 text-[#F5B82E]" />
                      <span>PEAK-ERA CLASH</span>
                    </div>
                    <h2 className="font-display text-xl sm:text-[clamp(1.15rem,2.0vw,1.8rem)] font-extrabold uppercase tracking-wide text-white leading-none">
                      QUICK ERA CLASH
                    </h2>
                    <p className="text-[10px] lg:text-xs text-slate-300 leading-snug">
                      Peak Legends vs Modern &bull; Adaptive AI
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:space-y-2 pt-1.5">
                    <div className="neu-inset px-2 py-1 lg:px-2.5 lg:py-1.5 text-[9px] lg:text-[10px] font-mono-num tracking-tight text-sky-200 flex items-center justify-between gap-1">
                      <span className="whitespace-nowrap">Peak OVR · 4 Teams</span>
                      <span className="text-[#FDE047] font-bold shrink-0">{computeBalancedDeckSpec({ ...builtConfig, mode: 'BLITZ', totalTeams: 4 }).deckSize}-Star</span>
                    </div>
                    <button
                      type="button"
                      onClick={launchQuickMatch}
                      className="rcpl-crimson-btn neu-press w-full min-h-[34px] sm:min-h-[38px] rounded-xl px-3 py-1.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>PLAY NOW</span>
                    </button>
                  </div>
                </article>

                {/* CENTER HERO CARD: PREMIER LEAGUE AUCTION (Elevated + Gold Border Glow) */}
                <article
                  aria-label="Premier League Auction Hero Card"
                  className="carousel-hero-center relative overflow-hidden rounded-2xl border-2 border-[#F5B041]/75 bg-[#141418]/95 p-3 sm:p-3.5 lg:p-5 flex flex-col justify-between shadow-[0_22px_50px_rgba(0,0,0,0.88),0_0_24px_rgba(245,176,65,0.16),inset_0_1px_0_rgba(245,176,65,0.18)]"
                >
                  <img
                    src={trophyCrestArt}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-0 h-full w-3/5 object-cover opacity-20 mix-blend-screen"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(115deg, rgba(11,11,13,0.96) 36%, rgba(20,20,24,0.78) 76%, rgba(217,130,43,0.16) 100%)',
                    }}
                  />

                  {/* Top Row: Title + Franchise Shield */}
                  <div className="relative z-10 flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1 rounded bg-[#DC2626]/90 px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-white whitespace-nowrap">
                        <Flame className="h-2.5 w-2.5 shrink-0" />
                        <span>MAIN FRANCHISE CAREER</span>
                      </div>
                      <h1 className="mt-1 font-display text-[clamp(1.18rem,2.35vw,2.2rem)] font-extrabold uppercase tracking-wide text-white leading-none whitespace-nowrap">
                        PREMIER LEAGUE AUCTION
                      </h1>
                      <p className="mt-0.5 text-[10.5px] sm:text-xs font-medium text-sky-200 whitespace-nowrap">
                        {selectedOfficial
                          ? selectedOfficial.name
                          : 'Pick Franchise at Start'}{' '}
                        &bull; Season Year {savedCareer?.career.currentYear ?? 1}/
                        {savedCareer?.career.maxYears ?? 50}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setActiveTab('SQUADS');
                      }}
                      title="Pick Team"
                      className="neu-press shrink-0 flex items-center gap-2 rounded-xl border border-white/15 bg-[#070B18]/85 px-2 py-1 sm:px-2.5 sm:py-1.5 text-left hover:border-[#F5B82E]/65"
                    >
                      <span
                        className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg font-display text-[11px] font-extrabold text-white"
                        style={{
                          background: selectedOfficial
                            ? `linear-gradient(145deg, ${selectedOfficial.primaryHex}, #070812 130%)`
                            : 'linear-gradient(145deg, #1E3A8A, #070812 130%)',
                          border: `1.5px solid ${selectedOfficial?.secondaryHex ?? '#F5B82E'}`,
                        }}
                      >
                        {selectedOfficial?.shortCode ?? 'CLUB'}
                      </span>
                      <div className="hidden lg:block">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {selectedOfficial ? 'Selected' : 'Pick Team'}
                        </div>
                        <div className="font-display text-xs font-extrabold text-white leading-tight">
                          {selectedOfficial?.shortCode ?? 'MANUAL'}
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Middle Row: Compact Mode + Deck + Difficulty Strip */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-1 my-0.5">
                    <div className="neu-inset inline-flex items-center gap-0.5 p-0.5">
                      {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => (
                        <button
                          key={mId}
                          type="button"
                          aria-pressed={mode === mId}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            setError(null);
                            setMode(mId);
                            const locked = getPresetTeamCount(mId);
                            if (locked !== null) setTotalTeams(locked);
                            if (mId === 'FREESTYLE') setShowFreestyleModal(true);
                          }}
                          className={`neu-press rounded-md px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9.5px] sm:text-[10px] font-extrabold whitespace-nowrap ${
                            mode === mId
                              ? 'gold-metallic-btn'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {MODE_SHORT_LABELS[mId]}
                        </button>
                      ))}
                    </div>

                    <div className="neu-inset inline-flex items-center gap-0.5 p-0.5">
                      <button
                        type="button"
                        aria-pressed={deckMode === 'BALANCED_SHUFFLE'}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setDeckMode('BALANCED_SHUFFLE');
                        }}
                        className={`neu-press inline-flex items-center gap-1 rounded-md px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9.5px] sm:text-[10px] font-extrabold whitespace-nowrap ${
                          deckMode === 'BALANCED_SHUFFLE'
                            ? 'gold-metallic-btn'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Shuffle className="h-2.5 w-2.5" />
                        <span>Balanced ({balancedSpec.deckSize})</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={deckMode === 'SET_WISE'}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setDeckMode('SET_WISE');
                        }}
                        className={`neu-press inline-flex items-center gap-1 rounded-md px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9.5px] sm:text-[10px] font-extrabold whitespace-nowrap ${
                          deckMode === 'SET_WISE'
                            ? 'bg-sky-400 text-[#070812]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Layers className="h-2.5 w-2.5" />
                        <span>Classic</span>
                      </button>
                      {deckMode === 'BALANCED_SHUFFLE' && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            setShowRatiosModal(true);
                          }}
                          className="rounded-md border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-1.5 py-0.5 sm:py-1 text-[9px] font-bold text-[#FDE047]"
                        >
                          Ratios
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Difficulty + Compact Single-Line CTAs */}
                  <div className="relative z-10 flex flex-col gap-1.5 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {(['CASUAL', 'PRO', 'HARD', 'HARDCORE'] as const).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            aria-pressed={difficulty === tier}
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setDifficulty(tier);
                            }}
                            className={`rounded px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold uppercase ${
                              difficulty === tier
                                ? tier === 'HARDCORE'
                                  ? 'bg-[#DC2626] text-white'
                                  : tier === 'HARD'
                                    ? 'bg-[#F5B82E] text-[#070812]'
                                    : tier === 'PRO'
                                      ? 'bg-sky-400 text-[#070812]'
                                      : 'bg-emerald-400 text-[#070812]'
                                : 'border border-white/10 bg-[#070B18]/75 text-slate-400 hover:text-white'
                            }`}
                          >
                            {tier}
                          </button>
                        ))}
                      </div>

                      <span className="hidden sm:inline font-mono-num text-[9.5px] text-slate-400">
                        WK≥1 · Max {selectedSpec.maxOverseasPlaying} OVS XI
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          openSaveLoadModal('LOAD');
                        }}
                        className="rcpl-sapphire-btn neu-press inline-flex min-h-[32px] lg:min-h-[38px] items-center justify-center gap-1 rounded-xl px-2 lg:px-3.5 py-1 text-[8.5px] sm:text-[9px] lg:text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0"
                      >
                        <Database className="h-3 w-3 lg:h-3.5 lg:w-3.5 shrink-0" />
                        <span>SAVE &amp; LOAD ({savedSlotsCount}/6)</span>
                      </button>

                      {onOpenLegacyVault && (
                        <button
                          type="button"
                          data-open-legacy-vault="true"
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            onOpenLegacyVault();
                          }}
                          className="neu-press inline-flex min-h-[32px] lg:min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#F5B82E]/50 bg-[#F5B82E]/12 px-2 lg:px-2.5 py-1 text-[8.5px] sm:text-[9px] lg:text-[10.5px] font-extrabold uppercase tracking-wide text-[#FDE047] hover:bg-[#F5B82E]/20 whitespace-nowrap shrink-0"
                        >
                          <Trophy className="h-3 w-3 shrink-0" />
                          <span>LEGACY &amp; RECORDS</span>
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 min-w-0 ml-auto">
                        {savedCareer &&
                          savedCareer.career.phase !== 'CAREER_COMPLETE' &&
                          onResumeCareer && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                onResumeCareer(savedCareer);
                              }}
                              className="gold-metallic-btn neu-press inline-flex min-h-[32px] lg:min-h-[38px] items-center gap-1 rounded-xl px-2 lg:px-3.5 py-1 font-display text-[10.5px] sm:text-[11px] lg:text-sm font-extrabold uppercase tracking-wider whitespace-nowrap shadow-[0_0_20px_rgba(245,184,46,0.38)]"
                            >
                              <Play className="h-3 w-3 fill-current shrink-0" />
                              <span>RESUME YR {savedCareer.career.currentYear}</span>
                            </button>
                          )}

                        <button
                          type="button"
                          data-start="true"
                          onClick={() => launchOfflineAuction()}
                          className="gold-metallic-btn neu-press inline-flex min-h-[32px] lg:min-h-[38px] items-center justify-center gap-1 rounded-xl px-2.5 lg:px-4 py-1 font-display text-[10.5px] sm:text-[11.5px] lg:text-base font-extrabold uppercase tracking-wider whitespace-nowrap shadow-[0_0_24px_rgba(245,184,46,0.4)]"
                        >
                          <Gavel className="h-3 w-3 lg:h-4 lg:w-4 shrink-0" />
                          <span>
                            {savedCareer &&
                            savedCareer.career.phase !== 'CAREER_COMPLETE'
                              ? 'NEW AUCTION'
                              : 'ENTER AUCTION ROOM'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>

                {/* RIGHT WING CARD: CAREER MODE (DYNASTY) — SEPARATE FROM STANDARD IPL MODE */}
                <article
                  aria-label="Career Mode Dynasty Card"
                  className="carousel-wing-right relative overflow-hidden rounded-2xl border border-[#F5B041]/55 bg-gradient-to-bl from-[#221A0E]/92 via-[#141418]/95 to-[#0B0B0D]/98 backdrop-blur-md p-2.5 sm:p-3 lg:p-5 flex flex-col justify-between shadow-[0_18px_40px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,176,65,0.2)]"
                >
                  <div className="space-y-1 sm:space-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1 rounded-full border border-[#F5B041]/45 bg-[#F5B041]/15 px-2 py-0.5 text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#F5B041] whitespace-nowrap">
                      <Crown className="h-3 w-3 text-[#F5B041]" />
                      <span>NEW · v1.3.00</span>
                    </div>
                    <h2 className="font-display text-xl sm:text-[clamp(1.2rem,2.1vw,1.8rem)] font-extrabold uppercase tracking-wide text-[#F8F6F0] leading-none">
                      CAREER MODE (DYNASTY)
                    </h2>
                    <p className="text-[10.5px] sm:text-xs text-[#A3A097] leading-snug">
                      16-Season Chairperson · Treasury · Jersey Studio
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:space-y-2 pt-1.5">
                    <div className="neu-inset px-2 py-1 sm:px-2.5 sm:py-1.5 text-[9.5px] sm:text-[10px] text-[#A3A097] space-y-0.5">
                      <div className="flex items-center justify-between gap-1.5 font-mono-num">
                        <span className="inline-flex items-center gap-1 text-[#F5B041] font-bold">
                          <Trophy className="h-3 w-3" />
                          <span>{historySeasons.length} Titles</span>
                        </span>
                        <span className="text-[#22C55E] font-bold">
                          15×25 Kits
                        </span>
                      </div>
                      <div className="truncate text-[#A3A097] flex items-center gap-1">
                        <Newspaper className="h-3 w-3 text-[#D9822B] shrink-0" />
                        <span className="truncate">
                          {latestSeason
                            ? `Champ: ${latestSeason.champion.shortCode} · HoF Ready`
                            : 'Separate Chairperson Mode'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {onStartCareerDynasty && (
                        <button
                          type="button"
                          data-start-dynasty="true"
                          onClick={() => {
                            soundEngine.playScreenSlide();
                            onStartCareerDynasty();
                          }}
                          className="gold-metallic-btn neu-press w-full min-h-[34px] sm:min-h-[38px] rounded-xl px-3 py-1.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5"
                        >
                          <Crown className="h-3.5 w-3.5 shrink-0" />
                          <span>START DYNASTY</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playCardSlide();
                          setActiveTab('TRADE_HUB');
                        }}
                        className="neu-press w-full rounded-lg border border-[#2B2B33] bg-[#1E1E24] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F8F6F0]/80 hover:border-[#F5B041]/50 hover:text-white"
                      >
                        Trade Hub &amp; Vault
                      </button>
                    </div>
                  </div>
                </article>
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
