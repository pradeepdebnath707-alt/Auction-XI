import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gavel,
  MapPin,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from 'lucide-react';
import stadiumTitleBg from '../assets/images/stadium_title_bg_1796498721671.jpg';
import {
  FICTIONAL_COLORS,
  FICTIONAL_STATE_CITIES,
  FICTIONAL_TEAM_SUFFIXES,
  generateRandomFictionalFranchise,
  makeFictionalShortCode,
} from '../engine/fictionalCareerGenerator';
import { getMemePlayers } from '../engine/memePlayers';
import {
  filterPlayersBySelectedYears,
  getOvrModeForSelectedYears,
  loadCuratedPlayers,
} from '../engine/playerLoader';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import { registerCustomFranchiseKit } from '../engine/athleteRig';
import {
  AUCTION_MODES,
  AUCTION_MODE_LABELS,
  ActiveRulesConfig,
  AuctionLaunchPayload,
  AuctionMode,
  CustomFranchiseConfig,
  DEFAULT_ACTIVE_RULES,
  EraPool,
  FreestyleRules,
  INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
  PitchId,
  RoomConfig,
  SELECTABLE_ERA_YEARS,
  SeasonEraPresetId,
  auctionModeToGameModeId,
  getPresetTeamCount,
  normalizeActiveRules,
  normalizeFreestyleRules,
  resolveModeSpec,
  resolveSeasonEraPresetId,
  yearsToEraPools,
} from '../engine/types';
import {
  getActiveSaveSlotNumber,
  loadAuctionModePrefs,
  saveAuctionModePrefs,
} from '../utils/saveSlots';
import { soundEngine } from '../utils/soundEngine';
import { CustomTeamModal, TributeNotificationModal } from './CustomTeamModal';
import { FreestyleCustomizerDrawer } from './FreestyleCustomizerDrawer';
import { TopHudBar } from './GameHudChrome';
import { RulebookModal } from './RulebookModal';

export const ACTIVE_FRANCHISE_CODES = [
  'MI',
  'CSK',
  'KKR',
  'RCB',
  'DC',
  'SRH',
  'RR',
  'PBKS',
  'GT',
  'LSG',
  'DCG',
  'PWI',
  'RPS',
  'GL',
  'KTK',
] as const;

const HOME_PITCH_BY_CODE: Record<string, PitchId> = {
  MI: 'wankhede',
  CSK: 'chepauk',
  RCB: 'chinnaswamy',
  KKR: 'eden',
  GT: 'narendra_modi',
  DC: 'dubai',
  PBKS: 'wanderers',
  RR: 'gabba',
  LSG: 'chepauk',
  SRH: 'wankhede',
  DCG: 'wankhede',
  PWI: 'dubai',
  RPS: 'dubai',
  GL: 'narendra_modi',
  KTK: 'chepauk',
};

const DISPLAY_BADGE_CODE: Record<string, string> = {
  DCG: 'DEC',
};

export interface FranchiseSelectScreenProps {
  pendingConfig: RoomConfig;
  isCareerDynasty?: boolean;
  initialSelectedFranchiseId?: string | null;
  activeSaveSlot?: 1 | 2 | 3 | 4 | 5 | 6;
  onBack: () => void;
  onConfirmAndEnterAuction: (
    franchise: OfficialFranchise,
    selectedEras: EraPool[],
    seasonEraId: SeasonEraPresetId,
    selectedYears: number[],
    activeRules: ActiveRulesConfig,
    customFranchise?: CustomFranchiseConfig | null,
    launchPayload?: AuctionLaunchPayload,
  ) => void;
}

export const FranchiseSelectScreen: React.FC<FranchiseSelectScreenProps> = ({
  pendingConfig,
  isCareerDynasty = false,
  initialSelectedFranchiseId = null,
  activeSaveSlot,
  onBack,
  onConfirmAndEnterAuction,
}) => {
  const [fictionalCity, setFictionalCity] = useState<string>(FICTIONAL_STATE_CITIES[0]);
  const [fictionalSuffix, setFictionalSuffix] = useState<string>(FICTIONAL_TEAM_SUFFIXES[0]);
  const [fictionalColorIdx, setFictionalColorIdx] = useState<number>(0);

  const [customFranchise, setCustomFranchise] = useState<CustomFranchiseConfig | null>(
    pendingConfig.customFranchise ?? null,
  );
  const [customTeamModalOpen, setCustomTeamModalOpen] = useState(false);
  const [tributePopupOpen, setTributePopupOpen] = useState(false);

  const activeClubs = useMemo(() => {
    const base = ACTIVE_FRANCHISE_CODES.map((code) =>
      OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === code),
    ).filter((f): f is OfficialFranchise => Boolean(f));
    if (customFranchise) {
      base.push({
        id: customFranchise.id,
        name: customFranchise.name,
        shortCode: customFranchise.shortCode,
        homeFortress: 'Custom Fortress',
        primaryHex: customFranchise.primaryHex,
        secondaryHex: customFranchise.secondaryHex,
        status: 'ACTIVE',
        isCustomTribute: true,
        tributeBadge: customFranchise.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
      });
    }
    return base;
  }, [customFranchise]);

  const resolvedSlotNumber = useMemo<1 | 2 | 3 | 4 | 5 | 6>(
    () => activeSaveSlot ?? getActiveSaveSlotNumber(),
    [activeSaveSlot],
  );

  // Default selection is strictly 'blitz' when opening Franchise Selection
  const [selectedAuctionMode, setSelectedAuctionMode] = useState<AuctionMode>('blitz');
  const [freestyleConfig, setFreestyleConfig] = useState<FreestyleRules>(() => {
    const stored = loadAuctionModePrefs(resolvedSlotNumber);
    return normalizeFreestyleRules(
      pendingConfig.customRules ?? stored.freestyleConfig,
    );
  });
  const [freestyleDrawerOpen, setFreestyleDrawerOpen] = useState<boolean>(false);

  const effectiveGameModeId = useMemo(
    () => auctionModeToGameModeId(selectedAuctionMode),
    [selectedAuctionMode],
  );

  const activeAuctionRules = useMemo(() => {
    const presetTeams = getPresetTeamCount(effectiveGameModeId);
    const derivedConfig: RoomConfig = {
      ...pendingConfig,
      mode: effectiveGameModeId,
      totalTeams: presetTeams ?? pendingConfig.totalTeams,
      customRules:
        selectedAuctionMode === 'freestyle'
          ? normalizeFreestyleRules(freestyleConfig)
          : pendingConfig.customRules,
    };
    return resolveModeSpec(derivedConfig);
  }, [pendingConfig, effectiveGameModeId, selectedAuctionMode, freestyleConfig]);

  const modeSpec = activeAuctionRules;

  const handleSelectAuctionMode = (nextMode: AuctionMode) => {
    soundEngine.playButtonTouch();
    setSelectedAuctionMode(nextMode);
    if (nextMode === 'freestyle') {
      setFreestyleDrawerOpen(true);
    } else {
      setFreestyleDrawerOpen(false);
    }
  };

  const handleSaveFreestyleConfig = (nextConfig: FreestyleRules) => {
    const normalized = normalizeFreestyleRules(nextConfig);
    setFreestyleConfig(normalized);
    saveAuctionModePrefs('freestyle', normalized, resolvedSlotNumber);
    setFreestyleDrawerOpen(false);
  };

  const allCuratedPlayers = useMemo(() => loadCuratedPlayers(), []);
  const memeCount = useMemo(() => getMemePlayers().length, []);

  // Rulebook state synced to active mode
  const [activeRules, setActiveRules] = useState<ActiveRulesConfig>(() =>
    normalizeActiveRules(
      pendingConfig.activeRules ?? DEFAULT_ACTIVE_RULES,
      effectiveGameModeId,
    ),
  );
  const [rulebookOpen, setRulebookOpen] = useState<boolean>(false);

  // Multi-Select Season / Era Year Toggle Grid (defaults to ALL ERAS unless pendingConfig specifies years)
  const [selectedYears, setSelectedYears] = useState<number[]>(() => {
    if (pendingConfig.selectedYears && pendingConfig.selectedYears.length > 0) {
      return [...pendingConfig.selectedYears].sort((a, b) => a - b);
    }
    return [...SELECTABLE_ERA_YEARS];
  });

  const isAllEras = selectedYears.length === SELECTABLE_ERA_YEARS.length;
  const activeEras = useMemo(() => yearsToEraPools(selectedYears), [selectedYears]);
  const selectedEraPresetId: SeasonEraPresetId = useMemo(
    () => (isAllEras ? 'ALL_TIME_MIX' : resolveSeasonEraPresetId(activeEras)),
    [isAllEras, activeEras],
  );
  const ovrModeMeta = useMemo(
    () => getOvrModeForSelectedYears(selectedYears),
    [selectedYears],
  );
  const realPoolCount = useMemo(
    () =>
      filterPlayersBySelectedYears(
        selectedYears,
        allCuratedPlayers,
        activeEras,
      ).length,
    [selectedYears, allCuratedPlayers, activeEras],
  );
  const customPlayerCount = activeRules.customPlayers?.length ?? 0;
  const matchingPoolCount = useMemo(() => {
    if (
      activeRules.memeLordsEnabled &&
      activeRules.memePoolType === 'ALL_MEME_BLITZ' &&
      effectiveGameModeId === 'BLITZ'
    ) {
      return memeCount + customPlayerCount;
    }
    if (activeRules.memeLordsEnabled && activeRules.memePoolType === 'MIXED') {
      return realPoolCount + memeCount + customPlayerCount;
    }
    return realPoolCount + customPlayerCount;
  }, [activeRules, effectiveGameModeId, memeCount, realPoolCount, customPlayerCount]);
  const activeRulesCount =
    (activeRules.impactPlayer ? 1 : 0) +
    (activeRules.bashBoost ? 1 : 0) +
    (activeRules.blazeOver ? 1 : 0) +
    (activeRules.memeLordsEnabled ? 1 : 0) +
    (customPlayerCount > 0 ? 1 : 0);

  const toggleAllEras = () => {
    soundEngine.playButtonTouch();
    setSelectedYears([...SELECTABLE_ERA_YEARS]);
  };

  const toggleSingleYear = (year: number) => {
    soundEngine.playButtonTouch();
    setSelectedYears((prev) => {
      if (prev.length === SELECTABLE_ERA_YEARS.length) {
        // Switching out of ALL ERAS isolates the tapped year immediately for intuitive picking
        return [year];
      }
      if (prev.includes(year)) {
        const next = prev.filter((y) => y !== year);
        return next.length === 0 ? [...SELECTABLE_ERA_YEARS] : next;
      }
      return [...prev, year].sort((a, b) => a - b);
    });
  };

  // Carousel viewport focus starts at index 0, but NO franchise is auto-selected or confirmed!
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string | null>(
    initialSelectedFranchiseId,
  );
  const [confirmedFranchiseId, setConfirmedFranchiseId] = useState<string | null>(null);
  const dragStartXRef = useRef<number | null>(null);

  // Carousel viewport includes all active clubs PLUS the "+ CREATE YOUR TEAM" sentinel at the end
  const totalSlots = activeClubs.length + 1;
  const createSlotIndex = activeClubs.length;

  const focusedClub = activeClubs[focusedIndex] ?? null;
  const selectedClub =
    activeClubs.find((f) => f.id === selectedFranchiseId) ?? null;
  const confirmedClub =
    activeClubs.find((f) => f.id === confirmedFranchiseId) ?? null;

  const shiftFocus = (delta: number) => {
    soundEngine.playCardSlide();
    setFocusedIndex((prev) => (prev + delta + totalSlots) % totalSlots);
  };

  const handleCardClick = (club: OfficialFranchise, idx: number) => {
    soundEngine.playButtonTouch();
    setFocusedIndex(idx);
    setSelectedFranchiseId(club.id);
    if (confirmedFranchiseId && confirmedFranchiseId !== club.id) {
      setConfirmedFranchiseId(null);
    }
  };

  const handleOpenCreateTeam = () => {
    soundEngine.playButtonTouch();
    setFocusedIndex(createSlotIndex);
    setCustomTeamModalOpen(true);
  };

  const handleConfirmCustomTeam = (created: CustomFranchiseConfig) => {
    registerCustomFranchiseKit(created);
    setCustomFranchise(created);
    setCustomTeamModalOpen(false);
    setSelectedFranchiseId(created.id);
    setConfirmedFranchiseId(created.id);
    // Focus newly appended custom club card
    setFocusedIndex(
      customFranchise ? activeClubs.length - 1 : activeClubs.length,
    );
    setTributePopupOpen(true);
  };

  const handleConfirmFranchise = () => {
    const target = selectedClub;
    if (!target) return;
    soundEngine.playButtonTouch();
    setConfirmedFranchiseId(target.id);
  };

  const handleEnterAuction = () => {
    if (!confirmedClub) return;
    soundEngine.playScreenSlide();
    const activeCustom =
      confirmedClub.isCustomTribute && customFranchise
        ? customFranchise
        : null;
    if (activeCustom) {
      registerCustomFranchiseKit(activeCustom);
    }
    const normalizedFreestyle = normalizeFreestyleRules(freestyleConfig);
    saveAuctionModePrefs(
      selectedAuctionMode,
      normalizedFreestyle,
      resolvedSlotNumber,
    );
    const launchPayload: AuctionLaunchPayload = {
      franchiseId: confirmedClub.id,
      era: activeEras,
      peakOvr: { mode: ovrModeMeta.mode, label: ovrModeMeta.label },
      auctionMode: selectedAuctionMode,
      rules: activeAuctionRules,
      isCustom: selectedAuctionMode === 'freestyle',
      ...(selectedAuctionMode === 'freestyle'
        ? { freestyleConfig: normalizedFreestyle }
        : {}),
    };
    onConfirmAndEnterAuction(
      confirmedClub,
      activeEras,
      selectedEraPresetId,
      selectedYears,
      normalizeActiveRules(activeRules, effectiveGameModeId),
      activeCustom,
      launchPayload,
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (Math.abs(dx) > 42) {
      shiftFocus(dx < 0 ? 1 : -1);
    }
  };

  const getRelativeOffset = (idx: number): number => {
    let diff = idx - focusedIndex;
    const half = Math.floor(totalSlots / 2);
    if (diff > half) diff -= totalSlots;
    if (diff < -half) diff += totalSlots;
    return diff;
  };

  const toneBadgeClass = (tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE') => {
    if (tone === 'GOLD') return 'border-[#F5B82E]/50 bg-[#F5B82E]/15 text-[#FDE047]';
    if (tone === 'EMERALD') return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200';
    if (tone === 'ROSE') return 'border-rose-400/50 bg-rose-500/15 text-rose-200';
    return 'border-sky-400/50 bg-sky-500/15 text-sky-200';
  };

  if (isCareerDynasty) {
    const cleanCity = fictionalCity.trim() || FICTIONAL_STATE_CITIES[0];
    const cleanSuffix = fictionalSuffix.trim() || FICTIONAL_TEAM_SUFFIXES[0];
    const palette = FICTIONAL_COLORS[fictionalColorIdx % FICTIONAL_COLORS.length];
    const previewClub: OfficialFranchise = {
      id: `fic_${cleanCity.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${cleanSuffix.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name: `${cleanCity} ${cleanSuffix}`,
      shortCode: makeFictionalShortCode(cleanCity, cleanSuffix),
      homeFortress: `${cleanCity} Grand Arena`,
      primaryHex: palette.primary,
      secondaryHex: palette.secondary,
      status: 'ACTIVE',
    };
    const filteredCities = FICTIONAL_STATE_CITIES.filter((c) =>
      c.toLowerCase().includes(fictionalCity.trim().toLowerCase()),
    );

    return (
      <main
        aria-label="Career Dynasty Fictional Franchise Builder"
        data-career-franchise-picker="true"
        className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0B0B0D] text-[#F8F6F0] safe-area-pt"
      >
        <div className="shrink-0">
          <TopHudBar
            roomBadge="CAREER DYNASTY · FICTIONAL FRANCHISE"
            franchiseShortCode={previewClub.shortCode}
            franchiseAccentHex={previewClub.primaryHex}
            purseRemainingCr={modeSpec.startingPurseCr}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] neu-scroll px-4 py-4">
          <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onBack();
              }}
              aria-label="Back to Home"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2B2B33] bg-[#141418] text-[#F8F6F0]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#F8F6F0]">
                Build Your Fictional Club
              </h1>
              <p className="text-xs text-[#A3A097]">
                12 Indian cities + procedural players · No real IPL rosters in Career Mode
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-[#F5B041]/45 bg-[#141418] p-4 space-y-4">
            {/* Live Crest Preview */}
            <div
              className="flex items-center gap-3.5 rounded-xl border border-white/10 p-3.5"
              style={{
                background: `linear-gradient(145deg, ${previewClub.primaryHex} 0%, #0B0B0D 95%)`,
              }}
            >
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold text-white"
                style={{
                  border: `2px solid ${previewClub.secondaryHex}`,
                  backgroundColor: previewClub.primaryHex,
                }}
              >
                {previewClub.shortCode}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-extrabold text-white truncate">
                  {previewClub.name}
                </div>
                <div className="text-xs text-[#F8F6F0]/75 truncate">
                  {previewClub.homeFortress}
                </div>
              </div>
            </div>

            {/* 12 State / City Autocomplete Input */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#F5B041]">
                State / City (12 Options)
              </label>
              <input
                type="text"
                list="career-fictional-cities"
                aria-label="Choose Fictional City"
                data-fictional-city-input="true"
                value={fictionalCity}
                onChange={(e) => setFictionalCity(e.target.value)}
                placeholder="Search 12 cities..."
                className="w-full min-h-[48px] rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-3.5 text-sm font-semibold text-[#F8F6F0]"
              />
              <datalist id="career-fictional-cities">
                {FICTIONAL_STATE_CITIES.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {(filteredCities.length > 0 ? filteredCities : FICTIONAL_STATE_CITIES).slice(0, 6).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFictionalCity(c)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-bold transition ${
                      fictionalCity === c
                        ? 'bg-[#F5B041] text-[#0B0B0D]'
                        : 'border border-[#2B2B33] bg-[#0B0B0D] text-[#A3A097]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Suffix Picker */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#F5B041]">
                Team Suffix
              </label>
              <select
                aria-label="Choose Team Suffix"
                value={fictionalSuffix}
                onChange={(e) => setFictionalSuffix(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-3.5 text-sm font-semibold text-[#F8F6F0]"
              >
                {FICTIONAL_TEAM_SUFFIXES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Quick Color Swatch Picker */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#F5B041]">
                Club Colors
              </label>
              <div className="flex flex-wrap gap-2">
                {FICTIONAL_COLORS.map((pal, idx) => (
                  <button
                    key={`${pal.primary}_${pal.secondary}`}
                    type="button"
                    aria-label={`Color palette ${idx + 1}`}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setFictionalColorIdx(idx);
                    }}
                    className={`h-10 w-10 rounded-xl border-2 transition ${
                      fictionalColorIdx % FICTIONAL_COLORS.length === idx
                        ? 'border-[#F5B041] scale-105'
                        : 'border-white/15 opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${pal.primary} 55%, ${pal.secondary} 100%)`,
                    }}
                  />
                ))}
              </div>
            </div>
          </section>
          </div>
        </div>

        {/* Sticky Bottom Action Bar — always reachable on 360px+ mobile */}
        <footer className="sticky bottom-0 z-20 shrink-0 border-t border-[#2B2B33] bg-[#0B0B0D]/95 backdrop-blur-md px-3 py-2.5 safe-area-pb">
          <div className="mx-auto flex w-full max-w-lg items-center gap-2">
            <button
              type="button"
              data-randomize-fictional-club="true"
              onClick={() => {
                soundEngine.playCardSlide();
                const rnd = generateRandomFictionalFranchise();
                const [city, ...rest] = rnd.name.split(' ');
                setFictionalCity(city);
                setFictionalSuffix(rest.join(' ') || FICTIONAL_TEAM_SUFFIXES[0]);
                setFictionalColorIdx(Math.floor(Math.random() * FICTIONAL_COLORS.length));
              }}
              className="min-h-[46px] flex-1 rounded-xl border border-[#2B2B33] bg-[#1E1E24] px-3 text-xs font-extrabold text-[#F8F6F0] hover:border-[#F5B041]/60 whitespace-nowrap"
            >
              Change / Replace
            </button>
            <button
              type="button"
              data-launch-career-dynasty="true"
              onClick={() => {
                soundEngine.playScreenSlide();
                onConfirmAndEnterAuction(
                  previewClub,
                  activeEras,
                  selectedEraPresetId,
                  selectedYears,
                  normalizeActiveRules(activeRules, pendingConfig.mode),
                  null,
                );
              }}
              className="min-h-[46px] flex-[1.35] gold-metallic-btn neu-press rounded-xl px-4 text-xs sm:text-sm font-extrabold text-[#0B0B0D] whitespace-nowrap"
            >
              Confirm &amp; Launch
            </button>
          </div>
        </footer>
      </main>
    );
  }

  return (
    <main
      aria-label="Manual Franchise Selection"
      className="relative h-[100dvh] w-full overflow-hidden stadium-canvas text-slate-100 flex flex-col justify-between select-none"
    >
      {/* Stadium Floodlight Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={stadiumTitleBg}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center opacity-30"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(29,78,216,0.34), rgba(7,8,18,0.96) 68%)',
          }}
        />
      </div>

      <TopHudBar
        roomBadge={`SELECT CLUB · ${modeSpec.label.toUpperCase()} · ${getPresetTeamCount(effectiveGameModeId) ?? pendingConfig.totalTeams} TEAMS`}
        franchiseShortCode={confirmedClub?.shortCode ?? selectedClub?.shortCode ?? 'PICK'}
        franchiseAccentHex={confirmedClub?.primaryHex ?? selectedClub?.primaryHex ?? '#1D4ED8'}
        purseRemainingCr={modeSpec.startingPurseCr}
      />

      {/* Uncluttered Heading + Rulebook Trigger Row */}
      <header className="relative z-20 shrink-0 px-3 sm:px-6 pt-1.5 [@media(max-height:500px)]:pt-1 pb-1 flex flex-wrap items-center justify-between gap-2 max-w-[1280px] w-full mx-auto">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              onBack();
            }}
            aria-label="Back to Home"
            className="inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-blue-400/30 bg-[#0A132C]/90 text-white hover:border-[#F5B82E]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1
              className="font-display font-extrabold uppercase tracking-wider text-white leading-none truncate"
              style={{ fontSize: 'clamp(14px, 1.9vw, 22px)' }}
            >
              Choose Your Franchise
            </h1>
            <p
              className="text-slate-300 truncate mt-0.5 [@media(max-height:500px)]:hidden"
              style={{ fontSize: 'clamp(10.5px, 1.15vw, 12.5px)' }}
            >
              Pick a club, tune Era &amp; Rulebook, confirm, then enter the Auction Room.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-open-rulebook="true"
            onClick={() => {
              soundEngine.playButtonTouch();
              setRulebookOpen(true);
            }}
            className={`neu-press inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1 font-extrabold uppercase tracking-wide whitespace-nowrap transition ${
              activeRules.memeLordsEnabled
                ? 'border-purple-400/80 bg-purple-500/22 text-purple-100 shadow-[0_0_14px_rgba(168,85,247,0.3)]'
                : activeRulesCount > 0
                  ? 'border-[#F5B82E]/70 bg-[#F5B82E]/18 text-[#FDE047]'
                  : 'border-sky-400/50 bg-[#0A132C]/90 text-sky-100 hover:border-[#F5B82E]'
            }`}
            style={{ fontSize: 'clamp(10px, 1.1vw, 11.5px)' }}
          >
            {activeRules.memeLordsEnabled ? (
              <Sparkles className="h-3.5 w-3.5 text-purple-300 shrink-0" />
            ) : (
              <BookOpen className="h-3.5 w-3.5 text-[#FDE047] shrink-0" />
            )}
            <span>Rulebook{activeRulesCount > 0 ? ` (${activeRulesCount})` : ''}</span>
          </button>

          <span
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold whitespace-nowrap ${
              confirmedClub
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : selectedClub
                  ? 'border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]'
                  : 'border-white/20 bg-white/5 text-slate-300'
            }`}
            style={{ fontSize: 'clamp(10px, 1.1vw, 11.5px)' }}
          >
            {confirmedClub ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>LOCKED: {DISPLAY_BADGE_CODE[confirmedClub.shortCode] ?? confirmedClub.shortCode}</span>
              </>
            ) : selectedClub ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>PICKED: {DISPLAY_BADGE_CODE[selectedClub.shortCode] ?? selectedClub.shortCode}</span>
              </>
            ) : (
              <span>NO CLUB LOCKED</span>
            )}
          </span>
        </div>
      </header>

      {/* Uncluttered Era & Pool Control Bar */}
      <div
        aria-label="Select Player Era or Season"
        data-era-selector="true"
        className="relative z-20 shrink-0 px-3 sm:px-6 pb-0.5 max-w-[1280px] w-full mx-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 rounded-xl border border-blue-400/25 bg-[#080F22]/88 px-2.5 sm:px-3 py-1.5 [@media(max-height:500px)]:py-1 backdrop-blur-sm">
          {/* Compact 4-Option Auction Mode Selector (inline next to ERAS & PEAK OVR) */}
          <div
            data-testid="auction-mode-selector"
            className="w-full lg:w-auto flex flex-col sm:flex-row sm:items-center gap-1.5 min-w-0"
          >
            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDE047] whitespace-nowrap">
                MODE
              </span>
              {selectedAuctionMode === 'freestyle' && (
                <button
                  type="button"
                  data-testid="freestyle-edit-btn"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setFreestyleDrawerOpen(true);
                  }}
                  className="inline-flex sm:hidden min-h-[28px] items-center gap-1 rounded-full border border-[#F5B82E]/60 bg-[#F5B82E]/15 px-2.5 text-[10px] font-extrabold text-[#FDE047] whitespace-nowrap"
                >
                  <SlidersHorizontal className="h-3 w-3 shrink-0" />
                  <span>Edit Rules</span>
                </button>
              )}
            </div>
            <div
              role="radiogroup"
              aria-label="Auction Mode"
              className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-1.5 w-full sm:w-auto min-w-0"
            >
              {AUCTION_MODES.map((m) => {
                const isActive = selectedAuctionMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    data-auction-mode-chip={m}
                    data-testid={`auction-mode-${m}`}
                    onClick={() => handleSelectAuctionMode(m)}
                    className={`neu-press min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center rounded-xl border px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-extrabold tracking-wide whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] ${
                      isActive
                        ? 'border-[#FDE047] bg-gradient-to-b from-[#FDE047] to-[#F5B82E] text-[#070812] shadow-[0_0_14px_rgba(245,184,46,0.38)]'
                        : 'border-white/15 bg-black/45 text-slate-200 hover:border-sky-300/60 hover:text-white'
                    }`}
                  >
                    {AUCTION_MODE_LABELS[m]}
                  </button>
                );
              })}
              {selectedAuctionMode === 'freestyle' && (
                <button
                  type="button"
                  data-testid="freestyle-edit-btn-desktop"
                  aria-label="Edit Freestyle Rules"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setFreestyleDrawerOpen(true);
                  }}
                  className="hidden sm:inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-[#F5B82E]/60 bg-[#F5B82E]/15 px-3 text-[11px] font-extrabold text-[#FDE047] hover:bg-[#F5B82E]/25 whitespace-nowrap shrink-0 transition"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>Edit</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDE047] whitespace-nowrap">
              ERAS
            </span>
            <span
              data-era-pool-count="true"
              className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono-num text-[9.5px] font-bold text-sky-200 whitespace-nowrap"
            >
              {matchingPoolCount} {activeRules.memeLordsEnabled && activeRules.memePoolType === 'ALL_MEME_BLITZ' && effectiveGameModeId === 'BLITZ' ? 'Memes' : 'Stars'}
            </span>
            <span
              data-era-ovr-mode="true"
              className={`rounded-full border px-2 py-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap ${
                ovrModeMeta.mode === 'PEAK'
                  ? 'border-[#FDE047]/65 bg-[#F5B82E]/20 text-[#FDE047]'
                  : ovrModeMeta.mode === 'AVG'
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              }`}
            >
              {ovrModeMeta.label}
            </span>
            {activeRules.memeLordsEnabled && (
              <span
                data-active-meme-pill="true"
                className="rounded-full border border-purple-400/70 bg-purple-500/22 px-2 py-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-purple-100 whitespace-nowrap"
              >
                {activeRules.memePoolType === 'ALL_MEME_BLITZ' && effectiveGameModeId === 'BLITZ'
                  ? 'ALL-MEME BLITZ'
                  : 'MIXED MEMES (+77)'}
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Multi-Select Era Years"
            className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0"
          >
            <button
              type="button"
              aria-pressed={isAllEras}
              data-era-pill="ALL"
              title="All Eras with Peak-Year OVR Boost"
              onClick={toggleAllEras}
              className={`neu-press rounded-full border px-2.5 py-0.5 sm:py-1 font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 transition ${
                isAllEras
                  ? 'gold-metallic-btn border-[#FDE047] text-[#070812] shadow-[0_0_12px_rgba(245,184,46,0.45)]'
                  : 'border-white/15 bg-black/45 text-slate-300 hover:border-sky-300/60 hover:text-white'
              }`}
              style={{ fontSize: 'clamp(9.5px, 1.05vw, 11px)' }}
            >
              ALL ERAS
            </button>
            {SELECTABLE_ERA_YEARS.map((year) => {
              const active = !isAllEras && selectedYears.includes(year);
              return (
                <button
                  key={year}
                  type="button"
                  aria-pressed={active}
                  data-era-pill={String(year)}
                  title={`Include players active in ${year}`}
                  onClick={() => toggleSingleYear(year)}
                  className={`neu-press rounded-full border px-2.5 py-0.5 sm:py-1 font-mono-num font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'border-[#00E5FF] bg-[#00E5FF]/25 text-[#E0FCFF] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                      : 'border-white/15 bg-black/45 text-slate-300 hover:border-sky-300/60 hover:text-white'
                  }`}
                  style={{ fontSize: 'clamp(9.5px, 1.05vw, 11px)' }}
                >
                  {year}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3D Horizontal Carousel Stage */}
      <section
        aria-label="Franchise Carousel Slider"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-2 sm:px-6 overflow-hidden"
        style={{ perspective: '1200px' }}
      >
        <button
          type="button"
          aria-label="Previous Franchise"
          onClick={() => shiftFocus(-1)}
          className="absolute left-2 sm:left-5 z-30 inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-blue-400/35 bg-[#070B18]/90 text-white shadow-xl hover:border-[#F5B82E] active:scale-95 transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="relative h-full max-h-[220px] sm:max-h-[300px] [@media(max-height:500px)]:max-h-[192px] w-full max-w-[1060px] flex items-center justify-center">
          {activeClubs.map((club, idx) => {
            const offset = getRelativeOffset(idx);
            const absOff = Math.abs(offset);
            if (absOff > 2) return null;

            const isFocused = offset === 0;
            const isSelected = selectedFranchiseId === club.id;
            const isConfirmed = confirmedFranchiseId === club.id;
            const pitchId = HOME_PITCH_BY_CODE[club.shortCode] ?? 'wankhede';
            const pitch = getPitchById(pitchId);
            const pitchBadges = getPitchBadges(pitch).slice(0, 2);

            const translateX = offset * 278;
            const translateZ = isFocused ? 50 : -absOff * 70;
            const rotateY = offset === 0 ? 0 : offset > 0 ? -16 : 16;
            const scale = isFocused ? 1.0 : absOff === 1 ? 0.82 : 0.68;
            const opacity = isFocused ? 1 : absOff === 1 ? 0.92 : 0.65;

            return (
              <button
                key={club.id}
                type="button"
                aria-pressed={isSelected}
                data-franchise-card={club.shortCode}
                onClick={() => handleCardClick(club, idx)}
                className={`absolute w-[228px] sm:w-[264px] h-[168px] sm:h-[208px] [@media(max-height:500px)]:h-[168px] rounded-2xl border p-2.5 sm:p-4 [@media(max-height:500px)]:p-2.5 text-left flex flex-col justify-between transition-all duration-300 cursor-pointer overflow-hidden ${
                  isConfirmed
                    ? 'border-emerald-400 shadow-[0_0_32px_rgba(52,211,153,0.48)]'
                    : isSelected
                      ? 'border-[#F5B82E] shadow-[0_0_32px_rgba(245,184,46,0.45)]'
                      : isFocused
                        ? 'border-sky-400/60 shadow-[0_20px_48px_rgba(2,4,14,0.92)]'
                        : 'border-white/15 shadow-[0_14px_30px_rgba(2,4,14,0.82)]'
                }`}
                style={{
                  transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity,
                  filter: isFocused ? 'none' : absOff === 1 ? 'brightness(0.72)' : 'brightness(0.5)',
                  zIndex: 20 - absOff,
                  background: `linear-gradient(155deg, ${club.primaryHex}42 0%, #0A1026 50%, #070812 100%)`,
                }}
              >
                {/* Top Crest + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex h-9 w-9 sm:h-12 sm:w-12 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8 items-center justify-center rounded-xl font-display text-sm sm:text-lg [@media(max-height:500px)]:text-sm font-extrabold text-white shadow-lg shrink-0"
                    style={{
                      background: `linear-gradient(145deg, ${club.primaryHex}, #070812 135%)`,
                      border: `2px solid ${club.secondaryHex}`,
                    }}
                  >
                    {DISPLAY_BADGE_CODE[club.shortCode] ?? club.shortCode}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {club.status === 'HISTORIC' && (
                      <span className="rounded-full border border-[#F5B82E]/60 bg-[#F5B82E]/20 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-[#FDE047]">
                        CLASSIC
                      </span>
                    )}
                    {isConfirmed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[8.5px] font-extrabold uppercase text-[#070812]">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Confirmed
                      </span>
                    ) : isSelected ? (
                      <span className="rounded-full bg-[#F5B82E] px-2 py-0.5 text-[8.5px] font-extrabold uppercase text-[#070812]">
                        Selected
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[8.5px] font-bold uppercase text-slate-300">
                        Tap to Pick
                      </span>
                    )}
                    <div className="flex items-center gap-1 [@media(max-height:500px)]:hidden">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/40"
                        style={{ backgroundColor: club.primaryHex }}
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/40"
                        style={{ backgroundColor: club.secondaryHex }}
                      />
                    </div>
                  </div>
                </div>

                {/* Club Name */}
                <div className="my-1 sm:my-1.5 [@media(max-height:500px)]:my-0.5">
                  <div className="font-display text-base sm:text-xl [@media(max-height:500px)]:text-base font-extrabold uppercase leading-tight text-white truncate">
                    {club.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] sm:text-[10.5px] font-semibold text-sky-200 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#F5B82E]" />
                    <span className="truncate">{pitch.name}</span>
                  </div>
                </div>

                {/* Pitch DNA + Starting Purse */}
                <div className="space-y-1 sm:space-y-1.5 [@media(max-height:500px)]:space-y-1 border-t border-white/10 pt-1.5 [@media(max-height:500px)]:pt-1">
                  <div className="flex flex-wrap gap-1">
                    {pitchBadges.map((b) => (
                      <span
                        key={b.label}
                        className={`rounded border px-1.5 py-0.5 text-[8.5px] sm:text-[9px] font-extrabold uppercase ${toneBadgeClass(b.tone)}`}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <Wallet className="h-3 w-3 text-[#F5B82E]" />
                      <span>Start Purse</span>
                    </span>
                    <span className="font-extrabold text-[#FDE047]">
                      ₹{modeSpec.startingPurseCr.toFixed(2)} Cr
                    </span>
                  </div>
                </div>
              </button>
            );
          })}

          {/* "+ CREATE YOUR TEAM" Card at End of Carousel Slider */}
          {(() => {
            const offset = getRelativeOffset(createSlotIndex);
            const absOff = Math.abs(offset);
            if (absOff > 2) return null;
            const isFocused = offset === 0;
            const translateX = offset * 278;
            const translateZ = isFocused ? 50 : -absOff * 70;
            const rotateY = offset === 0 ? 0 : offset > 0 ? -16 : 16;
            const scale = isFocused ? 1.0 : absOff === 1 ? 0.82 : 0.68;
            const opacity = isFocused ? 1 : absOff === 1 ? 0.92 : 0.65;
            return (
              <button
                key="create-your-team-card"
                type="button"
                data-create-team-card="true"
                onClick={handleOpenCreateTeam}
                className={`absolute w-[228px] sm:w-[264px] h-[168px] sm:h-[208px] [@media(max-height:500px)]:h-[168px] rounded-2xl border-2 border-dashed p-3 sm:p-4 text-left flex flex-col items-center justify-center gap-2 transition-all duration-300 cursor-pointer overflow-hidden ${
                  isFocused
                    ? 'border-[#D4AF37] shadow-[0_0_32px_rgba(212,175,55,0.4)]'
                    : 'border-[#D4AF37]/55 shadow-[0_14px_30px_rgba(2,4,14,0.82)]'
                }`}
                style={{
                  transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity,
                  filter: isFocused ? 'none' : absOff === 1 ? 'brightness(0.8)' : 'brightness(0.55)',
                  zIndex: 20 - absOff,
                  background:
                    'linear-gradient(155deg, rgba(11,31,58,0.92) 0%, rgba(16,24,36,0.95) 52%, rgba(47,93,58,0.88) 100%)',
                }}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D4AF37]/80 bg-[#0B1F3A]/85 text-[#FBE497] shadow-lg">
                  <Plus className="h-6 w-6" />
                </div>
                <div className="text-center">
                  <div className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-white">
                    + Create Your Team
                  </div>
                  <div className="mt-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#F5D26A]">
                    {INDIAN_ARMY_NAVY_TRIBUTE_BADGE}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-300">
                    Navy &amp; Army Green default · editable colors
                  </p>
                </div>
              </button>
            );
          })()}
        </div>

        <button
          type="button"
          aria-label="Next Franchise"
          onClick={() => shiftFocus(1)}
          className="absolute right-2 sm:right-5 z-30 inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-blue-400/35 bg-[#070B18]/90 text-white shadow-xl hover:border-[#F5B82E] active:scale-95 transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </section>

      {/* Sticky Bottom Rail: Quick 15-Club Strip + Confirm/Change + Enter Auction CTAs */}
      <footer className="sticky bottom-0 z-20 shrink-0 px-3 sm:px-6 pb-2.5 safe-area-pb [@media(max-height:500px)]:pb-1.5 pt-2 border-t border-blue-400/15 bg-[#070B18]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1280px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          {/* Quick 15-Franchise Selector Dots */}
          <div className="flex items-center gap-1 overflow-x-auto neu-scroll flex-nowrap min-w-0 w-full sm:w-auto sm:flex-1 py-0.5 [-webkit-overflow-scrolling:touch]">
            {activeClubs.map((club, idx) => {
              const isSelected = selectedFranchiseId === club.id;
              const isConfirmed = confirmedFranchiseId === club.id;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => handleCardClick(club, idx)}
                  className={`rounded-lg border px-2 py-1.5 min-h-[34px] text-[10px] font-extrabold uppercase whitespace-nowrap shrink-0 transition ${
                    isConfirmed
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                      : isSelected
                        ? 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047]'
                        : idx === focusedIndex
                          ? 'border-sky-400/60 bg-sky-500/15 text-white'
                          : 'border-white/10 bg-black/40 text-slate-400 hover:text-white'
                  }`}
                >
                  {DISPLAY_BADGE_CODE[club.shortCode] ?? club.shortCode}
                </button>
              );
            })}
            <button
              type="button"
              data-create-team-chip="true"
              onClick={handleOpenCreateTeam}
              className="rounded-lg border border-dashed border-[#D4AF37]/75 bg-[#0B1F3A]/75 px-2 py-1.5 min-h-[34px] text-[10px] font-extrabold uppercase text-[#FBE497] hover:border-[#F5D26A] hover:bg-[#2F5D3A]/60 whitespace-nowrap shrink-0 transition"
            >
              + CREATE YOUR TEAM
            </button>
          </div>

          {/* 2-Step Confirmation Action Bar — always full-width reachable on 360px mobile */}
          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
            {confirmedClub && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setConfirmedFranchiseId(null);
                }}
                className="neu-press inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-xl border border-white/20 bg-white/5 px-3 text-[11px] font-bold uppercase text-slate-200 hover:border-white/40 whitespace-nowrap"
              >
                Change
              </button>
            )}
            <button
              type="button"
              disabled={!selectedClub || Boolean(confirmedClub)}
              onClick={handleConfirmFranchise}
              data-confirm-franchise="true"
              className={`neu-press flex-1 sm:flex-none inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-4 py-1 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider whitespace-nowrap transition ${
                confirmedClub
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 cursor-default'
                  : selectedClub
                    ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#070812]'
                    : 'border-white/15 bg-white/5 text-slate-500 cursor-not-allowed opacity-55'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {confirmedClub
                  ? `CONFIRMED ${DISPLAY_BADGE_CODE[confirmedClub.shortCode] ?? confirmedClub.shortCode}`
                  : selectedClub
                    ? `CONFIRM ${DISPLAY_BADGE_CODE[selectedClub.shortCode] ?? selectedClub.shortCode}`
                    : 'CONFIRM CLUB'}
              </span>
            </button>

            <button
              type="button"
              disabled={!confirmedClub}
              onClick={handleEnterAuction}
              data-enter-auction="true"
              className={`neu-press flex-1 sm:flex-none inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 sm:px-5 py-1 font-display text-xs sm:text-base font-extrabold uppercase tracking-wider whitespace-nowrap transition ${
                confirmedClub
                  ? 'gold-metallic-btn shadow-[0_0_24px_rgba(245,184,46,0.45)] cursor-pointer'
                  : 'border border-white/15 bg-slate-800/70 text-slate-500 cursor-not-allowed opacity-50'
              }`}
            >
              <Gavel className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>ENTER AUCTION</span>
            </button>
          </div>
        </div>
        {!confirmedClub && (
          <div className="mx-auto max-w-[1280px] text-right mt-1 text-[10px] font-semibold text-slate-400 [@media(max-height:500px)]:hidden">
            Active focus: {focusedClub ? focusedClub.name : '+ Create Your Team'} — tap any card and confirm to unlock Enter Auction.
          </div>
        )}
      </footer>

      <RulebookModal
        open={rulebookOpen}
        onClose={() => setRulebookOpen(false)}
        mode={effectiveGameModeId}
        activeRules={activeRules}
        onChangeRules={setActiveRules}
      />

      <FreestyleCustomizerDrawer
        open={selectedAuctionMode === 'freestyle' && freestyleDrawerOpen}
        config={freestyleConfig}
        activeSlotNumber={resolvedSlotNumber}
        onClose={() => setFreestyleDrawerOpen(false)}
        onSave={handleSaveFreestyleConfig}
      />

      <CustomTeamModal
        open={customTeamModalOpen}
        onClose={() => setCustomTeamModalOpen(false)}
        initialFranchise={customFranchise}
        onConfirmTeam={handleConfirmCustomTeam}
      />

      <TributeNotificationModal
        open={tributePopupOpen && Boolean(customFranchise)}
        franchiseName={customFranchise?.name ?? 'Custom Team'}
        shortCode={customFranchise?.shortCode ?? 'IND'}
        primaryHex={customFranchise?.primaryHex ?? '#0B1F3A'}
        secondaryHex={customFranchise?.secondaryHex ?? '#2F5D3A'}
        onAcknowledge={() => setTributePopupOpen(false)}
      />
    </main>
  );
};
