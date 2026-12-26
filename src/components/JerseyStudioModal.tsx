import React, { useMemo, useState } from 'react';
import {
  Check,
  Lock,
  Palette,
  RotateCw,
  Shirt,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import {
  applyJerseyPalette,
  assignCustomJerseyNumber,
  CUSTOM_JERSEY_NUMBER_COST_CR,
  CUSTOM_SWATCH_OVERRIDE_COST_CR,
  getJerseyStyleUnlockEligibility,
  JERSEY_COLLARS,
  JERSEY_COLOR_PALETTES,
  JERSEY_FONTS,
  JERSEY_MATERIALS,
  JERSEY_STYLES,
  JERSEY_TRIMS,
  PRESTIGE_GOLD_FOIL_COST_CR,
  purchaseOrEquipJerseyStyle,
  purchaseOrEquipUpgrade,
  togglePrestigeGoldFoil,
  unlockOrUpdateCustomSwatches,
} from '../engine/jerseyStudioEngine';
import {
  CareerDynastyState,
  Franchise,
  JerseyColorPalette,
  JerseyKitConfig,
  Player,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { CricketAthleteRig } from './CricketAthleteRig';

interface JerseyStudioModalProps {
  open: boolean;
  onClose: () => void;
  franchise: Franchise;
  dynasty: CareerDynastyState;
  devMode: boolean;
  onUpdateKit: (
    nextKit: JerseyKitConfig,
    nextTreasuryCr: number,
    chargedCr: number,
    logLabel: string,
    updatedPlayerNumber?: { playerId: string; jerseyNumber: number },
  ) => void;
}

type StudioTab = 'STYLES' | 'COLORS' | 'UPGRADES' | 'NUMBERS';

const PALETTE_GROUPS: JerseyColorPalette['group'][] = [
  'Signature & Elemental',
  'Classic Franchise',
  'Bold & Modern',
  'Heritage & Royal',
  'Neon & Night-Match',
];

export const JerseyStudioModal: React.FC<JerseyStudioModalProps> = ({
  open,
  onClose,
  franchise,
  dynasty,
  devMode,
  onUpdateKit,
}) => {
  const [tab, setTab] = useState<StudioTab>('STYLES');
  const [view, setView] = useState<'FRONT' | 'BACK'>('FRONT');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    franchise.squad[0]?.player.id ?? '',
  );
  const [desiredNumber, setDesiredNumber] = useState<string>('7');
  const [swatchPrimary, setSwatchPrimary] = useState<string>(dynasty.jerseyKit.primaryHex);
  const [swatchSecondary, setSwatchSecondary] = useState<string>(dynasty.jerseyKit.secondaryHex);
  const [swatchAccent, setSwatchAccent] = useState<string>(dynasty.jerseyKit.accentHex);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const kit = dynasty.jerseyKit;

  const previewPlayer: Player = useMemo(() => {
    const found = franchise.squad.find((s) => s.player.id === selectedPlayerId)?.player;
    if (found) return found;
    return {
      id: 'preview_captain',
      name: franchise.name,
      shortName: franchise.shortCode,
      role: 'BAT',
      auctionSet: 'MARQUEE',
      nationality: 'India',
      isOverseas: false,
      basePriceCr: 2,
      eras: ['2021-2027'],
      abilities: [],
      publicStats: {},
      jerseyNumber: 7,
      skinTone: 'medium_tan',
      bodyBuild: 'athletic',
      hiddenEngine: {
        hittingRate: 0.7,
        boundaryBias: 0.4,
        wicketAccuracy: 0.5,
        economyControl: 0.5,
        fieldingImpact: 0.7,
      },
    };
  }, [franchise, selectedPlayerId]);

  if (!open) return null;

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jersey Customization Studio"
      data-jersey-studio-modal="true"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 backdrop-blur-md p-2.5 sm:p-4"
    >
      <div className="neu-card-gold flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden bg-[#141418]">
        {/* Header */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[#2B2B33] bg-[#0B0B0D]/90 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5B041]/55 bg-[#F5B041]/15 text-[#F5B041]">
              <Shirt className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#F8F6F0] truncate">
                Jersey Customization Studio
              </h2>
              <p className="text-[11px] text-[#A3A097] truncate">
                Career Dynasty Only · Funded via Club Treasury (INR ₹) · 15 Styles × 25 Palettes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-2.5 py-1 text-right">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#22C55E]">
                Club Treasury
              </div>
              <div className="font-mono-num text-xs font-extrabold text-[#F8F6F0] tabular-nums">
                {devMode ? '₹∞ UNLIMITED' : formatCr(dynasty.clubTreasuryCr)}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Jersey Studio"
              onClick={() => {
                soundEngine.playButtonTouch();
                onClose();
              }}
              className="neu-inset neu-press inline-flex h-9 w-9 items-center justify-center text-[#A3A097] hover:text-[#F8F6F0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] overflow-hidden">
          {/* Left: Live Athlete Preview */}
          <aside className="shrink-0 flex flex-row lg:flex-col items-center justify-between gap-3 border-b lg:border-b-0 lg:border-r border-[#2B2B33] bg-[#0B0B0D]/70 p-3 lg:p-4">
            <div className="relative flex h-[155px] sm:h-[180px] lg:h-[290px] w-[140px] lg:w-full items-end justify-center rounded-xl border border-[#2B2B33] bg-gradient-to-b from-[#1E1E24] via-[#141418] to-[#0B0B0D] p-2 overflow-hidden">
              <CricketAthleteRig
                player={previewPlayer}
                teamCode={franchise.shortCode}
                customJerseyKit={kit}
                view={view}
                className="h-full w-auto"
              />
              {kit.prestigeGoldFoil && (
                <span className="absolute left-2 top-2 rounded border border-[#F5B041]/60 bg-[#F5B041]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#F5B041]">
                  GOLD FOIL
                </span>
              )}
            </div>

            <div className="flex-1 lg:flex-none lg:w-full space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setView((v) => (v === 'FRONT' ? 'BACK' : 'FRONT'));
                  }}
                  className="flex-1 neu-press inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F5B041]/45 bg-[#1E1E24] px-2.5 py-1.5 text-[11px] font-bold text-[#F5B041]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{view === 'FRONT' ? 'View Back' : 'View Front'}</span>
                </button>
              </div>

              <div className="rounded-lg border border-[#2B2B33] bg-[#141418] p-2 text-[11px] space-y-0.5">
                <div className="font-bold text-[#F8F6F0] truncate">
                  {JERSEY_STYLES.find((s) => s.id === kit.styleId)?.name}
                </div>
                <div className="text-[#A3A097] truncate">
                  {kit.materialId.toUpperCase()} · {kit.collarId.replace(/_/g, ' ')}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  {[kit.primaryHex, kit.secondaryHex, kit.accentHex].map((hex, i) => (
                    <span
                      key={i}
                      className="h-3.5 w-6 rounded border border-white/20"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                  <span className="ml-auto font-mono-num text-[10px] text-[#F5B041]">
                    #{previewPlayer.jerseyNumber ?? 7}
                  </span>
                </div>
              </div>

              {franchise.squad.length > 0 && (
                <select
                  aria-label="Preview Player"
                  value={selectedPlayerId}
                  onChange={(e) => {
                    setSelectedPlayerId(e.target.value);
                    const p = franchise.squad.find((s) => s.player.id === e.target.value)?.player;
                    if (p?.jerseyNumber !== undefined) setDesiredNumber(String(p.jerseyNumber));
                  }}
                  className="w-full rounded-lg border border-[#2B2B33] bg-[#141418] px-2.5 py-1.5 text-[11px] text-[#F8F6F0]"
                >
                  {franchise.squad.map((s) => (
                    <option key={s.player.id} value={s.player.id}>
                      #{s.player.jerseyNumber ?? '?'} {s.player.name} ({s.player.role})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </aside>

          {/* Right: Controls */}
          <section className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Tabs */}
            <div className="shrink-0 flex items-center gap-1.5 border-b border-[#2B2B33] bg-[#141418] px-3 py-2 overflow-x-auto neu-scroll">
              {([
                { id: 'STYLES', label: '15 Styles', Icon: Shirt },
                { id: 'COLORS', label: '25 Palettes', Icon: Palette },
                { id: 'UPGRADES', label: 'Finishes & Trims', Icon: Sparkles },
                { id: 'NUMBERS', label: 'Player Numbers', Icon: Type },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setTab(id);
                    setFeedback(null);
                  }}
                  className={`neu-press inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                    tab === id
                      ? 'gold-metallic-btn text-[#0B0B0D]'
                      : 'border border-[#2B2B33] bg-[#1E1E24] text-[#A3A097] hover:text-[#F8F6F0]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {feedback && (
              <div
                className={`shrink-0 mx-3 mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  feedback.kind === 'ok'
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                    : 'border-[#E85D3F]/45 bg-[#E85D3F]/10 text-[#E85D3F]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3 space-y-3">
              {/* TAB: 15 STYLES */}
              {tab === 'STYLES' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {JERSEY_STYLES.map((style) => {
                    const elig = getJerseyStyleUnlockEligibility(
                      style,
                      dynasty.seasonNumber,
                      dynasty.titlesWon,
                      kit.unlockedStyleIds,
                    );
                    const active = kit.styleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          const res = purchaseOrEquipJerseyStyle(
                            kit,
                            style.id,
                            dynasty.clubTreasuryCr,
                            dynasty.seasonNumber,
                            dynasty.titlesWon,
                            devMode,
                          );
                          if (!res.ok) {
                            showToast('err', res.error ?? 'Locked');
                            return;
                          }
                          soundEngine.playSoldHammer();
                          onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, `Jersey Style: ${style.name}`);
                          showToast('ok', res.chargedCr > 0 ? `Purchased & equipped ${style.name} (−₹${res.chargedCr} Cr)` : `Equipped ${style.name}`);
                        }}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#F5B041] bg-[#1E1E24] shadow-[0_0_12px_rgba(245,176,65,0.2)]'
                            : 'border-[#2B2B33] bg-[#0B0B0D]/70 hover:border-[#F5B041]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-[#F8F6F0] truncate">
                            {style.name}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-[#F5B041] shrink-0">
                            {active ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : elig.unlocked ? (
                              'OWNED'
                            ) : !elig.eligible && !devMode ? (
                              <Lock className="h-3 w-3 text-[#A3A097]" />
                            ) : (
                              `₹${style.costCr}Cr`
                            )}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#A3A097] line-clamp-2">
                          {elig.unlocked || elig.eligible || devMode ? style.description : elig.reason}
                        </div>
                        <div className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#8B5CF6]">
                          {style.tier}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB: 25 CURATED PALETTES */}
              {tab === 'COLORS' && (
                <div className="space-y-3">
                  {PALETTE_GROUPS.map((grp) => (
                    <div key={grp} className="space-y-1.5">
                      <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5B041]">
                        {grp}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {JERSEY_COLOR_PALETTES.filter((p) => p.group === grp).map((pal) => {
                          const active = kit.paletteId === pal.id;
                          return (
                            <button
                              key={pal.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                const nextKit = applyJerseyPalette(kit, pal.id);
                                setSwatchPrimary(pal.primary);
                                setSwatchSecondary(pal.secondary);
                                setSwatchAccent(pal.accent);
                                onUpdateKit(nextKit, dynasty.clubTreasuryCr, 0, `Palette: ${pal.name}`);
                                showToast('ok', `Applied ${pal.name}`);
                              }}
                              className={`flex items-center justify-between gap-2 rounded-xl border p-2 text-left ${
                                active
                                  ? 'border-[#F5B041] bg-[#1E1E24]'
                                  : 'border-[#2B2B33] bg-[#0B0B0D]/70 hover:border-[#F5B041]/45'
                              }`}
                            >
                              <span className="text-[11px] font-bold text-[#F8F6F0] truncate">
                                {pal.name}
                              </span>
                              <span className="flex items-center gap-0.5 shrink-0">
                                {[pal.primary, pal.secondary, pal.accent].map((hex, i) => (
                                  <span
                                    key={i}
                                    className="h-4 w-3.5 rounded-sm border border-white/20"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Optional Paid Manual Swatch Override */}
                  <div className="rounded-xl border border-[#2B2B33] bg-[#1E1E24]/70 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#F8F6F0]">
                        Manual Swatch Override
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-[#F5B041]">
                        {kit.customSwatchesUnlocked
                          ? 'UNLOCKED'
                          : `₹${CUSTOM_SWATCH_OVERRIDE_COST_CR.toFixed(2)} Cr`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-[11px] text-[#A3A097]">
                        Primary
                        <input
                          type="color"
                          value={swatchPrimary}
                          onChange={(e) => setSwatchPrimary(e.target.value)}
                          className="h-7 w-9 cursor-pointer rounded border border-[#2B2B33] bg-transparent"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#A3A097]">
                        Secondary
                        <input
                          type="color"
                          value={swatchSecondary}
                          onChange={(e) => setSwatchSecondary(e.target.value)}
                          className="h-7 w-9 cursor-pointer rounded border border-[#2B2B33] bg-transparent"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#A3A097]">
                        Accent
                        <input
                          type="color"
                          value={swatchAccent}
                          onChange={(e) => setSwatchAccent(e.target.value)}
                          className="h-7 w-9 cursor-pointer rounded border border-[#2B2B33] bg-transparent"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const res = unlockOrUpdateCustomSwatches(
                            kit,
                            swatchPrimary,
                            swatchSecondary,
                            swatchAccent,
                            dynasty.clubTreasuryCr,
                            devMode,
                          );
                          if (!res.ok) {
                            showToast('err', res.error ?? 'Insufficient funds');
                            return;
                          }
                          soundEngine.playSoldHammer();
                          onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, 'Custom Swatch Override');
                          showToast('ok', res.chargedCr > 0 ? `Unlocked & applied custom swatches (−₹${res.chargedCr} Cr)` : 'Updated custom swatches');
                        }}
                        className="ml-auto gold-metallic-btn neu-press rounded-lg px-3 py-1.5 text-xs font-extrabold text-[#0B0B0D]"
                      >
                        {kit.customSwatchesUnlocked ? 'Apply Colors' : `Unlock (₹${CUSTOM_SWATCH_OVERRIDE_COST_CR}Cr)`}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: MATERIALS, FONTS, COLLARS, TRIMS & GOLD FOIL */}
              {tab === 'UPGRADES' && (
                <div className="space-y-3">
                  {/* Prestige Gold Foil */}
                  <div className="rounded-xl border border-[#F5B041]/55 bg-[#1E1E24] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-[#F5B041]">
                        Prestige Gold Foil Numbering
                      </div>
                      <div className="text-[11px] text-[#A3A097]">
                        Reflective Sunrise Gold (#F5B041 / #D9822B) embossed numbering + +28% merch yield
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = togglePrestigeGoldFoil(kit, dynasty.clubTreasuryCr, devMode);
                        if (!res.ok) {
                          showToast('err', res.error ?? 'Insufficient funds');
                          return;
                        }
                        soundEngine.playSoldHammer();
                        onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, 'Prestige Gold Foil Numbering');
                        showToast('ok', res.kit.prestigeGoldFoil ? 'Prestige Gold Foil active!' : 'Gold Foil toggled off.');
                      }}
                      className={`neu-press rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        kit.prestigeGoldFoil
                          ? 'bg-[#22C55E] text-[#0B0B0D]'
                          : 'gold-metallic-btn text-[#0B0B0D]'
                      }`}
                    >
                      {kit.prestigeGoldFoil ? 'ACTIVE (Toggle)' : `Unlock (₹${PRESTIGE_GOLD_FOIL_COST_CR} Cr)`}
                    </button>
                  </div>

                  {/* Material Finishes */}
                  <div className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">Material Finishes</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {JERSEY_MATERIALS.map((mat) => {
                        const owned = kit.unlockedMaterialIds.includes(mat.id);
                        const active = kit.materialId === mat.id;
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => {
                              const res = purchaseOrEquipUpgrade(kit, 'material', mat.id, dynasty.clubTreasuryCr, devMode);
                              if (!res.ok) return showToast('err', res.error ?? 'Insufficient funds');
                              onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, `Material: ${mat.name}`);
                              showToast('ok', `Equipped ${mat.name}`);
                            }}
                            className={`rounded-lg border p-2 text-left text-[11px] ${
                              active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]/70'
                            }`}
                          >
                            <div className="font-bold text-[#F8F6F0] truncate">{mat.name}</div>
                            <div className="font-mono-num text-[10px] text-[#F5B041]">
                              {active ? 'ACTIVE' : owned ? 'OWNED' : `₹${mat.costCr}Cr`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Font Styles */}
                  <div className="space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">Custom Back Fonts</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {JERSEY_FONTS.map((f) => {
                        const owned = kit.unlockedFontIds.includes(f.id);
                        const active = kit.fontId === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              const res = purchaseOrEquipUpgrade(kit, 'font', f.id, dynasty.clubTreasuryCr, devMode);
                              if (!res.ok) return showToast('err', res.error ?? 'Insufficient funds');
                              setView('BACK');
                              onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, `Font: ${f.name}`);
                              showToast('ok', `Applied ${f.name}`);
                            }}
                            className={`rounded-lg border p-2 text-left text-[11px] ${
                              active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]/70'
                            }`}
                          >
                            <div className="font-bold text-[#F8F6F0] truncate" style={{ fontFamily: f.cssFamily }}>
                              {f.name}
                            </div>
                            <div className="font-mono-num text-[10px] text-[#F5B041]">
                              {active ? 'ACTIVE' : owned ? 'OWNED' : `₹${f.costCr}Cr`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collars & Trims */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">Collar Styles</h3>
                      <div className="space-y-1">
                        {JERSEY_COLLARS.map((c) => {
                          const owned = kit.unlockedCollarIds.includes(c.id);
                          const active = kit.collarId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                const res = purchaseOrEquipUpgrade(kit, 'collar', c.id, dynasty.clubTreasuryCr, devMode);
                                if (!res.ok) return showToast('err', res.error ?? 'Insufficient funds');
                                onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, `Collar: ${c.name}`);
                                showToast('ok', `Applied ${c.name}`);
                              }}
                              className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                                active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]/70'
                              }`}
                            >
                              <span className="font-bold text-[#F8F6F0]">{c.name}</span>
                              <span className="font-mono-num text-[10px] text-[#F5B041]">
                                {active ? 'ACTIVE' : owned ? 'OWNED' : `₹${c.costCr}Cr`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">Sleeve &amp; Cuff Trim</h3>
                      <div className="space-y-1">
                        {JERSEY_TRIMS.map((tr) => {
                          const owned = kit.unlockedTrimIds.includes(tr.id);
                          const active = kit.trimId === tr.id;
                          return (
                            <button
                              key={tr.id}
                              type="button"
                              onClick={() => {
                                const res = purchaseOrEquipUpgrade(kit, 'trim', tr.id, dynasty.clubTreasuryCr, devMode);
                                if (!res.ok) return showToast('err', res.error ?? 'Insufficient funds');
                                onUpdateKit(res.kit, res.treasuryCr, res.chargedCr, `Trim: ${tr.name}`);
                                showToast('ok', `Applied ${tr.name}`);
                              }}
                              className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                                active ? 'border-[#F5B041] bg-[#1E1E24]' : 'border-[#2B2B33] bg-[#0B0B0D]/70'
                              }`}
                            >
                              <span className="font-bold text-[#F8F6F0]">{tr.name}</span>
                              <span className="font-mono-num text-[10px] text-[#F5B041]">
                                {active ? 'ACTIVE' : owned ? 'OWNED' : `₹${tr.costCr}Cr`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: PLAYER NUMBERS */}
              {tab === 'NUMBERS' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#2B2B33] bg-[#1E1E24]/70 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#F8F6F0]">
                        Assign Specific Jersey Number (₹{CUSTOM_JERSEY_NUMBER_COST_CR.toFixed(2)} Cr)
                      </span>
                      <span className="text-[10px] text-[#A3A097]">Default on join is random</span>
                    </div>
                    {franchise.squad.length === 0 ? (
                      <p className="text-xs text-[#A3A097]">
                        Complete your Pre-Season Auction or add a Rookie School player to assign custom numbers.
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Select Player for Number"
                          value={selectedPlayerId}
                          onChange={(e) => setSelectedPlayerId(e.target.value)}
                          className="flex-1 min-w-[160px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-xs text-[#F8F6F0]"
                        >
                          {franchise.squad.map((s) => (
                            <option key={s.player.id} value={s.player.id}>
                              #{s.player.jerseyNumber ?? '?'} {s.player.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={desiredNumber}
                          onChange={(e) => setDesiredNumber(e.target.value)}
                          aria-label="Desired Jersey Number"
                          className="w-20 rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 font-mono-num text-xs text-[#F5B041] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = assignCustomJerseyNumber(
                              kit,
                              selectedPlayerId,
                              Number(desiredNumber),
                              dynasty.clubTreasuryCr,
                              devMode,
                            );
                            if (!res.ok) return showToast('err', res.error ?? 'Failed');
                            soundEngine.playSoldHammer();
                            setView('BACK');
                            onUpdateKit(
                              res.kit,
                              res.treasuryCr,
                              res.chargedCr,
                              `Assigned #${res.jerseyNumber} to ${previewPlayer.name}`,
                              { playerId: selectedPlayerId, jerseyNumber: res.jerseyNumber },
                            );
                            showToast('ok', `Assigned #${res.jerseyNumber} to ${previewPlayer.name}`);
                          }}
                          className="gold-metallic-btn neu-press rounded-lg px-3 py-1.5 text-xs font-extrabold text-[#0B0B0D]"
                        >
                          Assign #{desiredNumber || '?'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {franchise.squad.map((s) => (
                      <button
                        key={s.player.id}
                        type="button"
                        onClick={() => {
                          setSelectedPlayerId(s.player.id);
                          setDesiredNumber(String(s.player.jerseyNumber ?? 7));
                          setView('BACK');
                        }}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs ${
                          selectedPlayerId === s.player.id
                            ? 'border-[#F5B041] bg-[#1E1E24]'
                            : 'border-[#2B2B33] bg-[#0B0B0D]/70'
                        }`}
                      >
                        <span className="truncate font-semibold text-[#F8F6F0]">{s.player.name}</span>
                        <span className="font-mono-num font-extrabold text-[#F5B041] tabular-nums ml-2">
                          #{s.player.jerseyNumber ?? '?'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
