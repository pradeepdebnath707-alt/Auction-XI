import React, { useMemo, useState } from 'react';
import { Check, Crown, Lock, MapPin, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { autoSelectCaptain, formatCr } from '../engine/auctionEngine';
import {
  PITCH_DATABASE,
  assignHomePitchesToFranchises,
  buildCustomGroundPitch,
  getPitchById,
} from '../engine/pitchDatabase';
import { sanitizeDisplayAbilities } from '../engine/playerLoader';
import { CustomGroundProfile, Franchise, PitchId, Player } from '../engine/types';
import { TopHudBar } from './GameHudChrome';
import { RankOvrPill } from './PlayerRankMeta';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';
import { soundEngine } from '../utils/soundEngine';

interface CaptainSelectScreenProps {
  franchises: Franchise[];
  userFranchiseId: string;
  initialCustomGround?: CustomGroundProfile | null;
  onConfirmCaptains: (
    updatedFranchises: Franchise[],
    customGround?: CustomGroundProfile | null,
  ) => void;
}

function summarizeStat(player: Player): string {
  if (player.isMemePlayer) {
    return player.memeSpecialty ?? player.abilityTag ?? '';
  }
  const s = player.base2026Stats ?? player.publicStats;
  const parts: string[] = [];
  if (s.matches !== undefined) parts.push(`${s.matches}M`);
  if (s.runs !== undefined) parts.push(`${s.runs} Runs (SR ${(s.strikeRate ?? 0).toFixed(1)})`);
  if (s.wickets !== undefined) parts.push(`${s.wickets} Wkts (Econ ${(s.economy ?? 0).toFixed(2)})`);
  if (s.catches !== undefined && player.role === 'WK') parts.push(`${s.catches} Ct`);
  return parts.join(' · ');
}

export const CaptainSelectScreen: React.FC<CaptainSelectScreenProps> = ({
  franchises,
  userFranchiseId,
  initialCustomGround = null,
  onConfirmCaptains,
}) => {
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const suggestedCaptainId = useMemo(
    () => autoSelectCaptain(userFranchise),
    [userFranchise],
  );

  const savedGround = userFranchise.customGround ?? initialCustomGround ?? null;

  const [selectedCaptainId, setSelectedCaptainId] = useState<string | null>(
    userFranchise.captainId ?? suggestedCaptainId,
  );
  const [selectedHomePitchId, setSelectedHomePitchId] = useState<PitchId>(
    userFranchise.homePitchId && userFranchise.homePitchId !== 'neutral_championship'
      ? userFranchise.homePitchId
      : savedGround
        ? 'custom_home'
        : 'wankhede',
  );
  const [customGround, setCustomGround] = useState<CustomGroundProfile>(() => ({
    name: savedGround?.name || `${userFranchise.shortCode} Fortress Arena`,
    spinPct: savedGround?.spinPct ?? 55,
    pacePct: savedGround?.pacePct ?? 60,
    battingPct: savedGround?.battingPct ?? 65,
  }));
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selectedCaptainId) {
      setError('Appoint 1 Permanent Captain from your acquired squad to begin the season.');
      return;
    }

    const activeCustomGround: CustomGroundProfile | null =
      selectedHomePitchId === 'custom_home'
        ? {
            name: customGround.name.trim() || `${userFranchise.shortCode} Fortress Arena`,
            spinPct: Math.max(0, Math.min(100, Math.round(customGround.spinPct))),
            pacePct: Math.max(0, Math.min(100, Math.round(customGround.pacePct))),
            battingPct: Math.max(0, Math.min(100, Math.round(customGround.battingPct))),
          }
        : null;

    const withCaptains = franchises.map((f) => {
      if (f.id === userFranchise.id) {
        return {
          ...f,
          captainId: selectedCaptainId,
          homePitchId: selectedHomePitchId,
          customGround: activeCustomGround,
        };
      }
      if (f.isBot) {
        return { ...f, captainId: autoSelectCaptain(f) };
      }
      return { ...f, captainId: f.captainId ?? autoSelectCaptain(f) };
    });

    const updated = assignHomePitchesToFranchises(
      withCaptains,
      userFranchise.id,
      selectedHomePitchId,
      activeCustomGround,
    );

    onConfirmCaptains(updated, activeCustomGround);
  };

  const selectedEntry = userFranchise.squad.find(
    (s) => s.player.id === selectedCaptainId,
  );
  const selectedHomePitch =
    selectedHomePitchId === 'custom_home'
      ? buildCustomGroundPitch(customGround)
      : getPitchById(selectedHomePitchId);

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`Captaincy & Home Ground · ${userFranchise.name}`}
        purseRemainingCr={userFranchise.purseRemainingCr}
        squadCount={userFranchise.squad.length}
        maxSquadSize={userFranchise.squad.length}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1160px] space-y-6 pb-2">
          {/* Home Ground & Pitch DNA Selector */}
          <section
            aria-label="Select Home Fortress Stadium"
            className="neu-card-highlight p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F5B82E]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Home Ground Advantage (Playoffs Lock to Neutral Track)</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Select Home Fortress Stadium
                </h2>
              </div>
              <div className="neu-pill px-3 py-1.5 text-xs font-bold text-purple-200">
                Selected: <span className="text-[#F5B82E]">{selectedHomePitch.name}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              {PITCH_DATABASE.slice(0, 5).map((pitch) => {
                const isPitchSelected = pitch.id === selectedHomePitchId;
                return (
                  <button
                    key={pitch.id}
                    type="button"
                    aria-pressed={isPitchSelected}
                    data-pitch-card={pitch.id}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSelectedHomePitchId(pitch.id);
                    }}
                    className={`neu-press rounded-xl p-3 text-left transition-all ${
                      isPitchSelected
                        ? 'neu-card-gold border-[#F5B82E]'
                        : 'neu-inset hover:border-purple-400/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-display text-sm font-extrabold text-white leading-tight truncate">
                        {pitch.name.split('(')[0].trim()}
                      </span>
                      {isPitchSelected && (
                        <Check className="h-3.5 w-3.5 text-[#F5B82E] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] font-semibold text-purple-300 truncate mt-0.5">
                      {pitch.tagline}
                    </div>
                    <div className="mt-2 space-y-1 text-[10px] font-mono-num">
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Spin</span>
                        <span className="text-emerald-300 font-bold">{pitch.spinTurn}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${pitch.spinTurn}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Pace</span>
                        <span className="text-sky-300 font-bold">{pitch.paceBounce}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${pitch.paceBounce}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Bat</span>
                        <span className="text-[#F5B82E] font-bold">
                          {pitch.battingFlatness}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* CUSTOM GROUND Card */}
              <button
                type="button"
                aria-pressed={selectedHomePitchId === 'custom_home'}
                data-pitch-card="custom_home"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setSelectedHomePitchId('custom_home');
                }}
                className={`neu-press rounded-xl p-3 text-left transition-all ${
                  selectedHomePitchId === 'custom_home'
                    ? 'border border-[#D4AF37] bg-gradient-to-br from-[#2B2210]/90 via-[#151822]/95 to-[#0B1018]/95 shadow-[0_0_20px_rgba(212,175,55,0.28)]'
                    : 'border border-dashed border-[#D4AF37]/55 bg-[#0F1522]/85 hover:border-[#F5D26A]'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold text-[#FBE497] leading-tight">
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Custom Ground</span>
                  </span>
                  {selectedHomePitchId === 'custom_home' && (
                    <Check className="h-3.5 w-3.5 text-[#F5B82E] shrink-0" />
                  )}
                </div>
                <div className="text-[10px] font-semibold text-slate-300 truncate mt-0.5">
                  Home matches only
                </div>
                <div className="mt-2 space-y-1 text-[10px] font-mono-num">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Spin</span>
                    <span className="text-emerald-300 font-bold">{customGround.spinPct}%</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${customGround.spinPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Pace</span>
                    <span className="text-sky-300 font-bold">{customGround.pacePct}%</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${customGround.pacePct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Bat</span>
                    <span className="text-[#F5B82E] font-bold">{customGround.battingPct}%</span>
                  </div>
                </div>
              </button>
            </div>

            {/* Expandable Custom Ground Pitch Slider Panel */}
            {selectedHomePitchId === 'custom_home' && (
              <div
                data-custom-ground-panel="true"
                className="rounded-xl border border-[#D4AF37]/50 bg-[#0B101B]/95 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-1 min-w-[220px] flex-col gap-1">
                    <label
                      htmlFor="custom-ground-name"
                      className="text-[10px] font-extrabold uppercase tracking-wider text-[#FBE497]"
                    >
                      Custom Ground Name
                    </label>
                    <input
                      id="custom-ground-name"
                      type="text"
                      maxLength={38}
                      data-custom-ground-name="true"
                      value={customGround.name}
                      onChange={(e) =>
                        setCustomGround((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="Enter your custom stadium name..."
                      className="w-full rounded-xl border border-[#9C7A3C]/55 bg-black/60 px-3 py-2 text-xs sm:text-sm font-semibold text-white placeholder:text-slate-500 focus:border-[#F5D26A] focus:outline-none"
                    />
                  </div>
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-right">
                    <div className="font-mono-num text-[10px] font-extrabold uppercase text-emerald-300">
                      {selectedHomePitch.tagline}
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Applies ONLY to your home matches · Saved in Slot 1
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* SPIN % */}
                  <div className="rounded-xl border border-emerald-500/25 bg-black/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                        SPIN %
                      </span>
                      <span
                        data-value-spin="true"
                        className="font-mono-num text-sm font-extrabold text-white"
                      >
                        {customGround.spinPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      data-slider-spin="true"
                      value={customGround.spinPct}
                      onChange={(e) =>
                        setCustomGround((prev) => ({
                          ...prev,
                          spinPct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-400">
                      Turn, grip &amp; wicket/dot boost ·{' '}
                      <strong className="text-emerald-200">
                        {customGround.spinPct >= 70
                          ? 'Rank Turner'
                          : customGround.spinPct >= 40
                            ? 'Balanced Grip'
                            : 'Minimal Turn'}
                      </strong>
                    </p>
                  </div>

                  {/* PACE % */}
                  <div className="rounded-xl border border-sky-500/25 bg-black/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider text-sky-300">
                        PACE %
                      </span>
                      <span
                        data-value-pace="true"
                        className="font-mono-num text-sm font-extrabold text-white"
                      >
                        {customGround.pacePct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      data-slider-pace="true"
                      value={customGround.pacePct}
                      onChange={(e) =>
                        setCustomGround((prev) => ({
                          ...prev,
                          pacePct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-400">
                      Seam, bounce &amp; speed zip ·{' '}
                      <strong className="text-sky-200">
                        {customGround.pacePct >= 70
                          ? 'Lightning Seam'
                          : customGround.pacePct >= 40
                            ? 'True Carry'
                            : 'Slow Skiddy'}
                      </strong>
                    </p>
                  </div>

                  {/* BATTING % */}
                  <div className="rounded-xl border border-[#F5B82E]/30 bg-black/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#FBE497]">
                        BATTING %
                      </span>
                      <span
                        data-value-batting="true"
                        className="font-mono-num text-sm font-extrabold text-white"
                      >
                        {customGround.battingPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      data-slider-batting="true"
                      value={customGround.battingPct}
                      onChange={(e) =>
                        setCustomGround((prev) => ({
                          ...prev,
                          battingPct: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#F5B82E] cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-400">
                      Sweet spot &amp; boundaries ·{' '}
                      <strong className="text-[#FDE047]">
                        {customGround.battingPct >= 70
                          ? 'Batting Belter'
                          : customGround.battingPct >= 40
                            ? 'Sporting Track'
                            : 'Tough Deck'}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Appoint Season Captain
              </h1>
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B82E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Season Lock: Auto-included in XI · Cannot be Impact Subbed</span>
              </div>
            </div>
            {selectedEntry && (
              <div className="neu-card-gold px-4 py-2 text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Captain [C]
                </div>
                <div className="font-display text-xl font-bold text-[#F5B82E]">
                  {selectedEntry.player.name}
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {userFranchise.squad.map(({ player, boughtPriceCr }) => {
              const isSelected = player.id === selectedCaptainId;
              const roleTag = getDisplayRoleTag(player.role, player.bowlingStyle);
              const country = getCountryDisplay(player.nationality);
              const cleanAbilities = sanitizeDisplayAbilities(player.abilities, player);
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setError(null);
                    setSelectedCaptainId(player.id);
                  }}
                  className={`neu-press flex flex-col justify-between p-5 text-left ${
                    isSelected
                      ? 'neu-card-gold'
                      : 'neu-card hover:border-purple-400/35'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                          >
                            {roleTag.label}
                          </span>
                          <span className="text-slate-300">
                            {country.flag} {country.code}
                          </span>
                          {player.isOverseas && (
                            <span className="text-[#F5B82E]">· OVS</span>
                          )}
                        </div>
                        <RankOvrPill player={player} compact />
                        <h2 className="font-display text-2xl font-bold text-white mt-1 truncate">
                          {player.name}
                        </h2>
                      </div>
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                          isSelected
                            ? 'border-[#F5B82E] bg-[#F5B82E] text-[#090D1A]'
                            : 'border-white/15 bg-[#090D1A] text-slate-500'
                        }`}
                      >
                        {isSelected ? <Check className="h-4 w-4" /> : <Crown className="h-3.5 w-3.5" />}
                      </span>
                    </div>

                    <p className="neu-inset px-3 py-2 font-mono-num text-xs text-slate-300 mb-3">
                      {summarizeStat(player)}
                    </p>

                    {cleanAbilities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {cleanAbilities.map((ab) => (
                          <span
                            key={ab}
                            className="neu-pill px-2.5 py-0.5 text-[11px] font-medium text-purple-200"
                          >
                            {ab}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs">
                    <span className="text-slate-400">Signed For</span>
                    <span className="font-mono-num font-bold text-[#F5B82E]">
                      {formatCr(boughtPriceCr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="shrink-0 z-20 border-t border-purple-400/15 bg-[#070812]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Captain [C]:{' '}
            <strong className="text-[#F5B82E]">
              {selectedEntry ? selectedEntry.player.name : 'Select a squad leader'}
            </strong>
            <span className="mx-2 text-slate-600">·</span>
            Home Ground:{' '}
            <strong className="text-purple-200">{selectedHomePitch.name}</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              handleConfirm();
            }}
            className="gold-metallic-btn neu-press inline-flex min-h-[44px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Crown className="h-4 w-4" />
            <span>Confirm Captain &amp; Home Ground</span>
          </button>
        </div>
      </footer>
    </main>
  );
};
