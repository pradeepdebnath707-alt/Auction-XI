import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Layers,
  Play,
  ShieldAlert,
  Shuffle,
  Sliders,
  X,
} from 'lucide-react';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import { computeBalancedDeckSpec } from '../engine/playerLoader';
import {
  CareerSnapshot,
  loadCareerSnapshot,
} from '../engine/careerEngine';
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
  getPresetTeamCount,
  resolveModeSpec,
} from '../engine/types';
import { subscribeWipeAllData } from '../utils/leagueHistory';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { soundEngine } from '../utils/soundEngine';
import { FranchiseCoverflowPicker } from './FranchiseCoverflowPicker';
import { TopHudBar } from './GameHudChrome';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';

interface HomeScreenProps {
  onStartOfflineAuction: (config: RoomConfig, deckMode: AuctionDeckMode) => void;
  onResumeCareer?: (snapshot: CareerSnapshot) => void;
}

const ERA_CHIP_LABELS: Record<EraPool, string> = {
  '2008-2010': "'08–10",
  '2011-2015': "'11–15",
  '2016-2020': "'16–20",
  '2021-2027': "'21–27",
};

const MODE_SHORT_LABELS: Record<GameModeId, string> = {
  BLITZ: 'Blitz',
  STANDARD: 'Standard',
  SUPER_REALISTIC: 'Super',
  FREESTYLE: 'Freestyle',
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartOfflineAuction,
  onResumeCareer,
}) => {
  const [franchiseName, setFranchiseName] = useState<string>(
    OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'MI')?.name ??
      'Mumbai Indians',
  );
  const [totalTeams, setTotalTeams] = useState<4 | 6 | 8 | 10>(4);
  const [mode, setMode] = useState<GameModeId>('BLITZ');
  const [blitzMatches, setBlitzMatches] = useState<2 | 3>(2);
  const [standardMatches, setStandardMatches] = useState<number>(4);
  const [leagueRounds, setLeagueRounds] = useState<1 | 2>(1);
  const [deckMode, setDeckMode] = useState<AuctionDeckMode>('BALANCED_SHUFFLE');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('NORMAL');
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
  const { openSaveLoadModal, slots } = useSaveSystem();
  const savedSlotsCount = slots.filter(Boolean).length;

  useEffect(() => {
    return subscribeWipeAllData(() => {
      setSavedCareer(null);
    });
  }, []);

  const allSelected = selectedEras.length === ALL_ERAS.length;

  const deduplicatedPoolCount = useMemo(
    () => filterAndDeduplicatePool(selectedEras).length,
    [selectedEras],
  );

  const selectedOfficial = useMemo(
    () =>
      OFFICIAL_IPL_FRANCHISES.find(
        (f) => f.name.toLowerCase() === franchiseName.trim().toLowerCase(),
      ) ?? OFFICIAL_IPL_FRANCHISES[5],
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

  const launchOfflineAuction = () => {
    if (selectedEras.length === 0) {
      setError('Select at least one Era.');
      return;
    }
    if (bowlerCoverageInvalid) {
      setError(
        `${selectedSpec.oversPerInnings} Ov at ${selectedSpec.maxOversPerBowler}/bwl needs ${requiredBowlers} non-WK slots.`,
      );
      setShowFreestyleModal(true);
      return;
    }
    if (poolTooSmallForLeague) {
      setError(
        `Pool (${deduplicatedPoolCount}) < ${minPlayersNeededForLeague} slots needed. Select more Eras.`,
      );
      return;
    }
    soundEngine.playScreenSlide();
    onStartOfflineAuction(builtConfig, deckMode);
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

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden stadium-canvas text-slate-100 flex flex-col justify-between">
      {/* Subtle Stadium Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src="/src/assets/images/stadium_title_bg_1796498721671.jpg"
          alt="Midnight floodlit cricket stadium bowl"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-45"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(0,229,255,0.12), rgba(10,15,30,0.94) 68%)',
          }}
        />
      </div>

      {/* Minimal Top Bar */}
      <TopHudBar
        roomBadge="Offline Career"
        franchiseShortCode={selectedOfficial.shortCode}
        franchiseAccentHex={selectedOfficial.primaryHex}
      />

      {/* Scroll-Bounded Center Stage */}
      <section className="relative z-10 flex-1 min-h-0 overflow-y-auto neu-scroll px-3 py-3 sm:px-8 flex flex-col justify-center">
        <div className="mx-auto w-full max-w-[1060px] space-y-3 sm:space-y-4">
          {/* Compact Control Deck */}
          <div className="neu-card p-3 sm:p-4 space-y-2.5">
            {/* Row 1: Mode + Teams + Matches + Deck */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* 4 Modes */}
              <div
                role="group"
                aria-label="Game Mode"
                className="neu-inset flex items-center gap-1 p-1"
              >
                {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => {
                  const active = mode === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setError(null);
                        setMode(mId);
                        const lockedTeams = getPresetTeamCount(mId);
                        if (lockedTeams !== null) {
                          setTotalTeams(lockedTeams);
                        }
                        if (mId === 'FREESTYLE') {
                          setShowFreestyleModal(true);
                        }
                      }}
                      className={`neu-press rounded-lg px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap ${
                        active
                          ? 'gold-metallic-btn'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {MODE_SHORT_LABELS[mId]}
                    </button>
                  );
                })}
                {mode === 'FREESTYLE' && (
                  <button
                    type="button"
                    aria-label="Edit Freestyle Rules"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setShowFreestyleModal(true);
                    }}
                    className="neu-press inline-flex items-center gap-1 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#00E5FF] whitespace-nowrap"
                  >
                    <Sliders className="h-3 w-3" />
                    <span>Rules</span>
                  </button>
                )}
              </div>

              {/* Total Teams (Customizable ONLY in Freestyle Mode; locked in Blitz/Standard/Super) */}
              {mode === 'FREESTYLE' && (
                <div
                  role="group"
                  aria-label="Total Teams"
                  className="neu-inset flex items-center gap-1 p-1"
                >
                  {([4, 6, 8, 10] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      aria-pressed={totalTeams === cnt}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setError(null);
                        setTotalTeams(cnt);
                      }}
                      className={`neu-press rounded-lg px-2.5 py-1.5 font-mono-num text-[11px] sm:text-xs font-extrabold whitespace-nowrap ${
                        totalTeams === cnt
                          ? 'bg-[#00E5FF] text-[#090D1A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cnt}T
                    </button>
                  ))}
                </div>
              )}

              {/* Matches / Rounds Pill */}
              {mode === 'BLITZ' && (
                <div
                  role="group"
                  aria-label="Matches per Team"
                  className="neu-inset flex items-center gap-1 p-1"
                >
                  {([2, 3] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={blitzMatches === m}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setBlitzMatches(m);
                      }}
                      className={`neu-press rounded-lg px-2.5 py-1.5 font-mono-num text-[11px] font-extrabold whitespace-nowrap ${
                        blitzMatches === m
                          ? 'bg-[#F5B82E] text-[#090D1A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m}M
                    </button>
                  ))}
                </div>
              )}

              {mode === 'STANDARD' && (
                <div className="neu-inset flex items-center gap-1.5 px-2 py-1 text-xs">
                  <button
                    type="button"
                    aria-label="Decrease matches per team"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setStandardMatches((v) => Math.max(4, v - 1));
                    }}
                    className="neu-card h-6 w-6 rounded text-xs font-bold text-white"
                  >
                    -
                  </button>
                  <span className="font-mono-num text-[11px] font-extrabold text-[#F5B82E] px-1">
                    {standardMatches}M
                  </span>
                  <button
                    type="button"
                    aria-label="Increase matches per team"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setStandardMatches((v) =>
                        Math.min(Math.max(4, (totalTeams - 1) * 2), v + 1),
                      );
                    }}
                    className="neu-card h-6 w-6 rounded text-xs font-bold text-white"
                  >
                    +
                  </button>
                </div>
              )}

              {mode === 'SUPER_REALISTIC' && (
                <div
                  role="group"
                  aria-label="League Rounds"
                  className="neu-inset flex items-center gap-1 p-1"
                >
                  {([1, 2] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={leagueRounds === r}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setLeagueRounds(r);
                      }}
                      className={`neu-press rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap ${
                        leagueRounds === r
                          ? 'bg-[#F5B82E] text-[#090D1A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {r === 1 ? '1R' : '2R'}
                    </button>
                  ))}
                </div>
              )}

              {/* Deck Mode Toggle */}
              <div
                role="group"
                aria-label="Auction Deck Mode"
                className="neu-inset flex items-center gap-1 p-1"
              >
                <button
                  type="button"
                  aria-pressed={deckMode === 'SET_WISE'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setDeckMode('SET_WISE');
                  }}
                  className={`neu-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap ${
                    deckMode === 'SET_WISE'
                      ? 'bg-[#00E5FF] text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Layers className="h-3 w-3 shrink-0" />
                  <span>Classic Sets</span>
                </button>
                <button
                  type="button"
                  aria-pressed={deckMode === 'BALANCED_SHUFFLE'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setDeckMode('BALANCED_SHUFFLE');
                  }}
                  className={`neu-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap ${
                    deckMode === 'BALANCED_SHUFFLE'
                      ? 'gold-metallic-btn'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Shuffle className="h-3 w-3 shrink-0" />
                  <span>Balanced ({balancedSpec.deckSize})</span>
                </button>
                {deckMode === 'BALANCED_SHUFFLE' && (
                  <button
                    type="button"
                    aria-label="Customize Balanced Shuffle Ratios"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setShowRatiosModal(true);
                    }}
                    className="neu-press rounded-lg border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-2 py-1.5 text-[11px] font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    Ratios
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Era Chips + Difficulty + Pool Count */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
              <div
                role="group"
                aria-label="IPL Era Filter"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={allSelected}
                  onClick={toggleAllTime}
                  className={`neu-press rounded-full px-3 py-1 text-[11px] font-extrabold whitespace-nowrap ${
                    allSelected
                      ? 'gold-metallic-btn'
                      : 'neu-inset text-slate-300 hover:text-white'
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
                      className={`neu-press rounded-full px-2.5 py-1 font-mono-num text-[11px] font-bold whitespace-nowrap ${
                        active
                          ? 'bg-[#00E5FF]/20 border border-[#00E5FF] text-[#00E5FF]'
                          : 'neu-inset text-slate-400 hover:text-white'
                      }`}
                    >
                      {ERA_CHIP_LABELS[era]}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
                {/* 3-Tier Match Difficulty Selector */}
                <div
                  role="group"
                  aria-label="Match Difficulty"
                  className="neu-inset inline-flex items-center gap-1 p-1 font-sans"
                >
                  {(
                    [
                      { id: 'NORMAL', label: 'Normal' },
                      { id: 'HARD', label: 'Hard' },
                      { id: 'INDIAN_LEVEL', label: 'Indian Level' },
                    ] as const
                  ).map((tier) => {
                    const active = difficulty === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setDifficulty(tier.id);
                        }}
                        className={`neu-press rounded-lg px-2 py-1 text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap ${
                          active
                            ? tier.id === 'INDIAN_LEVEL'
                              ? 'bg-rose-500 text-white'
                              : tier.id === 'HARD'
                                ? 'bg-[#F5B82E] text-[#090D1A]'
                                : 'bg-[#00E5FF] text-[#090D1A]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>

                <span
                  className={`neu-pill px-2.5 py-1 font-bold ${
                    poolTooSmallForLeague
                      ? 'text-amber-300 border-amber-500/40'
                      : 'text-[#00E5FF]'
                  }`}
                >
                  {deduplicatedPoolCount} Stars
                </span>
                <span className="neu-pill px-2.5 py-1 font-bold text-[#F5B82E]">
                  ₹{selectedSpec.startingPurseCr}Cr · {selectedSpec.minSquadSize === selectedSpec.maxSquadSize ? selectedSpec.minSquadSize : `${selectedSpec.minSquadSize}-${selectedSpec.maxSquadSize}`} Squad · {selectedSpec.oversPerInnings}Ov
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-950/45 px-4 py-2.5 text-xs font-semibold text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Hero 3D Sliding Franchise Carousel */}
          <FranchiseCoverflowPicker
            selectedName={franchiseName}
            onSelect={(team) => {
              setError(null);
              setFranchiseName(team.name);
            }}
          />
        </div>
      </section>

      {/* Pinned Thumb-Zone Start CTA */}
      <footer className="relative z-10 shrink-0 border-t border-white/[0.07] bg-[#0A0F1E]/95 backdrop-blur-md px-2.5 py-2 sm:px-8 sm:py-2.5">
        <div className="mx-auto flex max-w-[1060px] flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <span
              className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white shadow"
              style={{
                background: `linear-gradient(145deg, ${selectedOfficial.primaryHex}, #0A0F1E 125%)`,
                border: `1.5px solid ${selectedOfficial.secondaryHex}`,
              }}
            >
              {selectedOfficial.shortCode}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs sm:text-sm font-bold text-white">
                {selectedOfficial.name}
              </div>
              <div className="truncate font-mono-num text-[10px] sm:text-[11px] text-slate-400">
                {selectedSpec.label} · {totalTeams} Teams ·{' '}
                {deckMode === 'BALANCED_SHUFFLE'
                  ? `Balanced (${balancedSpec.deckSize})`
                  : 'Classic Sets'}
              </div>
            </div>
          </div>

          <div className="flex flex-1 md:flex-initial flex-wrap items-center justify-end gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                openSaveLoadModal('LOAD');
              }}
              className="neu-pill neu-press inline-flex min-h-[44px] items-center justify-center gap-1.5 border-[#00E5FF]/40 px-3 py-2 text-[11px] sm:text-xs font-extrabold text-[#00E5FF] hover:border-[#00E5FF] whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="sm:hidden">Slots</span>
                <span className="hidden sm:inline">Save &amp; Load</span>
                {savedSlotsCount > 0 ? ` (${savedSlotsCount}/6)` : ''}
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
                  className="neu-press inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#090D1A] whitespace-nowrap shrink-0"
                >
                  <span>Resume Yr {savedCareer.career.currentYear}/16</span>
                </button>
              )}

            <button
              type="button"
              data-start="true"
              onClick={launchOfflineAuction}
              className="gold-metallic-btn neu-press inline-flex flex-1 sm:flex-initial min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3.5 sm:px-7 py-2 text-xs sm:text-sm font-extrabold tracking-wide whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current shrink-0" />
              <span className="sm:hidden">START AUCTION</span>
              <span className="hidden sm:inline">START OFFLINE AUCTION</span>
            </button>
          </div>
        </div>
      </footer>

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
              {/* Purse */}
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

              {/* Squad Min / Max */}
              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Squad Size (5–30)</span>
                  <span className="font-mono-num text-[#00E5FF]">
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

              {/* Playing Lineup */}
              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Playing Lineup (5–15)</span>
                  <span className="font-mono-num text-[#00E5FF]">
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
                  className="w-full accent-[#00E5FF]"
                />
              </div>

              {/* Overseas Squad & XI */}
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

              {/* Overs & Bowler Cap */}
              <div className="neu-inset p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Overs / Bowler Cap</span>
                  <span className="font-mono-num text-[#00E5FF]">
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

              {/* Matches & Test Format */}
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
