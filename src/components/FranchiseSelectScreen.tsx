import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gavel,
  MapPin,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import stadiumTitleBg from '../assets/images/stadium_title_bg_1796498721671.jpg';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import {
  EraPool,
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
  PitchId,
  RoomConfig,
  SEASON_ERA_PRESETS,
  SeasonEraPresetId,
  resolveModeSpec,
  resolveSeasonEraPresetId,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { TopHudBar } from './GameHudChrome';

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
};

export interface FranchiseSelectScreenProps {
  pendingConfig: RoomConfig;
  initialSelectedFranchiseId?: string | null;
  onBack: () => void;
  onConfirmAndEnterAuction: (
    franchise: OfficialFranchise,
    selectedEras: EraPool[],
    seasonEraId: SeasonEraPresetId,
  ) => void;
}

export const FranchiseSelectScreen: React.FC<FranchiseSelectScreenProps> = ({
  pendingConfig,
  initialSelectedFranchiseId = null,
  onBack,
  onConfirmAndEnterAuction,
}) => {
  const activeClubs = useMemo(
    () =>
      ACTIVE_FRANCHISE_CODES.map((code) =>
        OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === code),
      ).filter((f): f is OfficialFranchise => Boolean(f)),
    [],
  );

  const modeSpec = useMemo(() => resolveModeSpec(pendingConfig), [pendingConfig]);

  // Season / Era preset selector (defaults from pendingConfig)
  const [selectedEraPresetId, setSelectedEraPresetId] = useState<SeasonEraPresetId>(
    () => pendingConfig.seasonEraId ?? resolveSeasonEraPresetId(pendingConfig.selectedEras),
  );
  const selectedEraPreset = useMemo(
    () =>
      SEASON_ERA_PRESETS.find((p) => p.id === selectedEraPresetId) ??
      SEASON_ERA_PRESETS[SEASON_ERA_PRESETS.length - 1],
    [selectedEraPresetId],
  );
  const activeEras = selectedEraPreset.eras;
  const matchingPoolCount = useMemo(
    () => filterAndDeduplicatePool(activeEras).length,
    [activeEras],
  );

  // Carousel viewport focus starts at index 0, but NO franchise is auto-selected or confirmed!
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string | null>(
    initialSelectedFranchiseId,
  );
  const [confirmedFranchiseId, setConfirmedFranchiseId] = useState<string | null>(null);
  const dragStartXRef = useRef<number | null>(null);

  const focusedClub = activeClubs[focusedIndex] ?? activeClubs[0];
  const selectedClub =
    activeClubs.find((f) => f.id === selectedFranchiseId) ?? null;
  const confirmedClub =
    activeClubs.find((f) => f.id === confirmedFranchiseId) ?? null;

  const shiftFocus = (delta: number) => {
    soundEngine.playCardSlide();
    setFocusedIndex((prev) => (prev + delta + activeClubs.length) % activeClubs.length);
  };

  const handleCardClick = (club: OfficialFranchise, idx: number) => {
    soundEngine.playButtonTouch();
    setFocusedIndex(idx);
    setSelectedFranchiseId(club.id);
    if (confirmedFranchiseId && confirmedFranchiseId !== club.id) {
      setConfirmedFranchiseId(null);
    }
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
    onConfirmAndEnterAuction(confirmedClub, activeEras, selectedEraPresetId);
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
    const half = Math.floor(activeClubs.length / 2);
    if (diff > half) diff -= activeClubs.length;
    if (diff < -half) diff += activeClubs.length;
    return diff;
  };

  const toneBadgeClass = (tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE') => {
    if (tone === 'GOLD') return 'border-[#F5B82E]/50 bg-[#F5B82E]/15 text-[#FDE047]';
    if (tone === 'EMERALD') return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200';
    if (tone === 'ROSE') return 'border-rose-400/50 bg-rose-500/15 text-rose-200';
    return 'border-sky-400/50 bg-sky-500/15 text-sky-200';
  };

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
        roomBadge={`SELECT CLUB · ${modeSpec.label.toUpperCase()} · ${pendingConfig.totalTeams} TEAMS`}
        franchiseShortCode={confirmedClub?.shortCode ?? selectedClub?.shortCode ?? 'PICK'}
        franchiseAccentHex={confirmedClub?.primaryHex ?? selectedClub?.primaryHex ?? '#1D4ED8'}
        purseRemainingCr={modeSpec.startingPurseCr}
      />

      {/* Slim Heading Row */}
      <header className="relative z-20 shrink-0 px-3 sm:px-6 pt-2 pb-1 flex items-center justify-between gap-3 max-w-[1280px] w-full mx-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              onBack();
            }}
            aria-label="Back to Home"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-400/30 bg-[#0A132C]/90 text-white hover:border-[#F5B82E]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-wider text-white leading-none truncate">
              Choose Your Franchise
            </h1>
            <p className="text-[10.5px] sm:text-xs text-slate-300 truncate">
              Tap a club card to select, confirm your pick, then enter the Auction Room.
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0 text-[11px] font-bold">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${
              confirmedClub
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : selectedClub
                  ? 'border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]'
                  : 'border-white/20 bg-white/5 text-slate-300'
            }`}
          >
            {confirmedClub ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>LOCKED: {confirmedClub.shortCode}</span>
              </>
            ) : selectedClub ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>SELECTED: {selectedClub.shortCode} (CONFIRM BELOW)</span>
              </>
            ) : (
              <span>NO FRANCHISE SELECTED</span>
            )}
          </span>
        </div>
      </header>

      {/* Compact Season / Era Year Selector Bar */}
      <div
        aria-label="Select Player Era or Season"
        data-era-selector="true"
        className="relative z-20 shrink-0 px-3 sm:px-6 pb-1 max-w-[1280px] w-full mx-auto"
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl border border-blue-400/25 bg-[#080F22]/88 px-2.5 py-1.5 backdrop-blur-sm">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span className="text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-wider text-[#FDE047] whitespace-nowrap">
              SELECT PLAYER ERA / SEASON
            </span>
            <span
              data-era-pool-count="true"
              className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono-num text-[9.5px] font-bold text-sky-200 whitespace-nowrap"
            >
              {matchingPoolCount} Stars
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Season Era Presets"
            className="flex items-center gap-1 overflow-x-auto neu-scroll flex-nowrap py-0.5"
          >
            {SEASON_ERA_PRESETS.map((preset) => {
              const active = preset.id === selectedEraPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-era-pill={preset.id}
                  title={preset.subtitle}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setSelectedEraPresetId(preset.id);
                  }}
                  className={`neu-press rounded-full border px-2.5 py-1 text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'gold-metallic-btn border-[#FDE047] text-[#070812] shadow-[0_0_12px_rgba(245,184,46,0.45)]'
                      : 'border-white/15 bg-black/45 text-slate-300 hover:border-sky-300/60 hover:text-white'
                  }`}
                >
                  {preset.label}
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
          className="absolute left-2 sm:left-5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-blue-400/35 bg-[#070B18]/90 text-white shadow-xl hover:border-[#F5B82E] active:scale-95 transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="relative h-full max-h-[290px] sm:max-h-[320px] w-full max-w-[1060px] flex items-center justify-center">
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
            const scale = isFocused ? 1.05 : absOff === 1 ? 0.84 : 0.7;
            const opacity = isFocused ? 1 : absOff === 1 ? 0.92 : 0.65;

            return (
              <button
                key={club.id}
                type="button"
                aria-pressed={isSelected}
                data-franchise-card={club.shortCode}
                onClick={() => handleCardClick(club, idx)}
                className={`absolute w-[238px] sm:w-[264px] rounded-2xl border p-3.5 sm:p-4 text-left flex flex-col justify-between transition-all duration-300 cursor-pointer overflow-hidden ${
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
                  minHeight: '220px',
                }}
              >
                {/* Top Crest + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl font-display text-lg font-extrabold text-white shadow-lg shrink-0"
                    style={{
                      background: `linear-gradient(145deg, ${club.primaryHex}, #070812 135%)`,
                      border: `2px solid ${club.secondaryHex}`,
                    }}
                  >
                    {club.shortCode}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {isConfirmed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-extrabold uppercase text-[#070812]">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Confirmed
                      </span>
                    ) : isSelected ? (
                      <span className="rounded-full bg-[#F5B82E] px-2 py-0.5 text-[9px] font-extrabold uppercase text-[#070812]">
                        Selected
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[9px] font-bold uppercase text-slate-300">
                        Tap to Pick
                      </span>
                    )}
                    <div className="flex items-center gap-1">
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
                <div className="my-2">
                  <div className="font-display text-xl sm:text-2xl font-extrabold uppercase leading-tight text-white">
                    {club.name}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-sky-200 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#F5B82E]" />
                    <span className="truncate">{pitch.name}</span>
                  </div>
                </div>

                {/* Pitch DNA + Starting Purse */}
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <div className="flex flex-wrap gap-1">
                    {pitchBadges.map((b) => (
                      <span
                        key={b.label}
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${toneBadgeClass(b.tone)}`}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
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
        </div>

        <button
          type="button"
          aria-label="Next Franchise"
          onClick={() => shiftFocus(1)}
          className="absolute right-2 sm:right-5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-blue-400/35 bg-[#070B18]/90 text-white shadow-xl hover:border-[#F5B82E] active:scale-95 transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </section>

      {/* Bottom Rail: Quick 10-Club Strip + Confirm + Enter Auction CTAs */}
      <footer className="relative z-20 shrink-0 px-3 sm:px-6 pb-3 pt-1.5 border-t border-blue-400/15 bg-[#070B18]/90">
        <div className="mx-auto max-w-[1280px] flex flex-wrap items-center justify-between gap-2.5">
          {/* Quick 10-Franchise Selector Dots */}
          <div className="flex items-center gap-1 overflow-x-auto neu-scroll flex-nowrap">
            {activeClubs.map((club, idx) => {
              const isSelected = selectedFranchiseId === club.id;
              const isConfirmed = confirmedFranchiseId === club.id;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => handleCardClick(club, idx)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold uppercase whitespace-nowrap transition ${
                    isConfirmed
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                      : isSelected
                        ? 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047]'
                        : idx === focusedIndex
                          ? 'border-sky-400/60 bg-sky-500/15 text-white'
                          : 'border-white/10 bg-black/40 text-slate-400 hover:text-white'
                  }`}
                >
                  {club.shortCode}
                </button>
              );
            })}
          </div>

          {/* 2-Step Confirmation Action Bar */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              disabled={!selectedClub || Boolean(confirmedClub)}
              onClick={handleConfirmFranchise}
              data-confirm-franchise="true"
              className={`neu-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider transition ${
                confirmedClub
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 cursor-default'
                  : selectedClub
                    ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#070812]'
                    : 'border-white/15 bg-white/5 text-slate-500 cursor-not-allowed opacity-55'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {confirmedClub
                  ? `CONFIRMED ${confirmedClub.shortCode}`
                  : selectedClub
                    ? `CONFIRM ${selectedClub.shortCode}`
                    : 'CONFIRM FRANCHISE'}
              </span>
            </button>

            <button
              type="button"
              disabled={!confirmedClub}
              onClick={handleEnterAuction}
              data-enter-auction="true"
              className={`neu-press inline-flex min-h-[38px] items-center gap-2 rounded-xl px-5 py-1.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider transition ${
                confirmedClub
                  ? 'gold-metallic-btn shadow-[0_0_24px_rgba(245,184,46,0.45)] cursor-pointer'
                  : 'border border-white/15 bg-slate-800/70 text-slate-500 cursor-not-allowed opacity-50'
              }`}
            >
              <Gavel className="h-4 w-4" />
              <span>ENTER AUCTION</span>
            </button>
          </div>
        </div>
        {!confirmedClub && (
          <div className="mx-auto max-w-[1280px] text-right mt-1 text-[10px] font-semibold text-slate-400">
            Active club focus: {focusedClub.name} — tap any card and confirm to unlock Enter Auction.
          </div>
        )}
      </footer>
    </main>
  );
};
