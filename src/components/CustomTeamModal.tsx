import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Palette, Shield, X } from 'lucide-react';
import { deriveShortCodeFromTeamName } from '../engine/customPlayerFactory';
import {
  CustomFranchiseConfig,
  DEFAULT_TRIBUTE_PRIMARY_HEX,
  DEFAULT_TRIBUTE_SECONDARY_HEX,
  INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  INDIAN_ARMY_NAVY_TRIBUTE_MESSAGE,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { CricketAthleteRig } from './CricketAthleteRig';

export interface CustomTeamModalProps {
  open: boolean;
  onClose: () => void;
  initialFranchise?: CustomFranchiseConfig | null;
  onConfirmTeam: (franchise: CustomFranchiseConfig) => void;
}

const PREVIEW_ATHLETE = {
  id: 'preview_tribute_athlete',
  name: 'Team Captain',
  previousTeam: null,
  skinTone: 'medium_tan' as const,
  bodyBuild: 'athletic' as const,
  isMemePlayer: false,
};

export const CustomTeamModal: React.FC<CustomTeamModalProps> = ({
  open,
  onClose,
  initialFranchise = null,
  onConfirmTeam,
}) => {
  const [name, setName] = useState<string>(initialFranchise?.name ?? '');
  const [shortCode, setShortCode] = useState<string>(initialFranchise?.shortCode ?? '');
  const [codeEdited, setCodeEdited] = useState<boolean>(Boolean(initialFranchise?.shortCode));
  const [primaryHex, setPrimaryHex] = useState<string>(
    initialFranchise?.primaryHex ?? DEFAULT_TRIBUTE_PRIMARY_HEX,
  );
  const [secondaryHex, setSecondaryHex] = useState<string>(
    initialFranchise?.secondaryHex ?? DEFAULT_TRIBUTE_SECONDARY_HEX,
  );
  const [error, setError] = useState<string | null>(null);

  const effectiveName = name.trim() || 'Royal Tigers';
  const effectiveCode = (
    shortCode.trim() || deriveShortCodeFromTeamName(effectiveName)
  )
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'RTG';

  const previewConfig: CustomFranchiseConfig = useMemo(
    () => ({
      id: initialFranchise?.id ?? 'custom_tribute_club',
      name: effectiveName,
      shortCode: effectiveCode,
      primaryHex,
      secondaryHex,
      isCustomTribute: true,
      tributeBadge: INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
    }),
    [initialFranchise?.id, effectiveName, effectiveCode, primaryHex, secondaryHex],
  );

  if (!open) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!codeEdited) {
      setShortCode(deriveShortCodeFromTeamName(val));
    }
    if (error) setError(null);
  };

  const handleResetDefaults = () => {
    soundEngine.playButtonTouch();
    setPrimaryHex(DEFAULT_TRIBUTE_PRIMARY_HEX);
    setSecondaryHex(DEFAULT_TRIBUTE_SECONDARY_HEX);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter your custom team name (e.g., Royal Tigers, Pune Falcons).');
      return;
    }
    soundEngine.playButtonTouch();
    const finalConfig: CustomFranchiseConfig = {
      id: initialFranchise?.id ?? `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 16) || 'team'}`,
      name: trimmed.slice(0, 24),
      shortCode: effectiveCode,
      primaryHex,
      secondaryHex,
      isCustomTribute: true,
      tributeBadge: INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
    };
    onConfirmTeam(finalConfig);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Your Custom Tribute Franchise"
      data-custom-team-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl border border-[#D4AF37]/65 bg-gradient-to-br from-[#0B1F3A]/98 via-[#0A1320]/98 to-[#122618]/98 overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
      >
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-[#D4AF37]/30 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/70 bg-[#2F5D3A]/45 text-[#FBE497]">
              <Shield className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[#F5D26A]">
                {INDIAN_ARMY_NAVY_TRIBUTE_BADGE}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white truncate">
                Create Your Team
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Create Your Team"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-4 grid grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-4 items-center">
          {/* Form Controls */}
          <div className="space-y-3.5">
            <div className="space-y-1">
              <label
                htmlFor="custom-team-name"
                className="block text-[10.5px] font-extrabold uppercase tracking-wider text-[#FBE497]"
              >
                Custom Team Name
              </label>
              <input
                id="custom-team-name"
                type="text"
                maxLength={24}
                data-custom-team-name="true"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g., Royal Tigers, Pune Falcons"
                className="block w-full rounded-xl border border-[#D4AF37]/45 bg-black/55 px-3 py-2 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-[#F5D26A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="custom-team-code"
                className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-300"
              >
                Short Badge Code (2–4 Letters)
              </label>
              <input
                id="custom-team-code"
                type="text"
                maxLength={4}
                data-custom-team-code="true"
                value={shortCode}
                onChange={(e) => {
                  setCodeEdited(true);
                  setShortCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
                }}
                placeholder="RTG"
                className="block w-28 rounded-xl border border-white/20 bg-black/55 px-3 py-2 font-mono-num text-sm font-extrabold uppercase tracking-wider text-[#FBE497] focus:border-[#F5D26A] focus:outline-none"
              />
            </div>

            {/* Editable Tribute Colors */}
            <div className="rounded-xl border border-[#D4AF37]/30 bg-black/35 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#FBE497]">
                  <Palette className="h-3.5 w-3.5" />
                  <span>Jersey Colors (Editable)</span>
                </span>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="text-[10px] font-bold text-emerald-300 hover:underline"
                >
                  Reset Navy &amp; Green
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/45 px-2.5 py-2 cursor-pointer">
                  <input
                    type="color"
                    data-custom-primary-color="true"
                    value={primaryHex}
                    onChange={(e) => setPrimaryHex(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Primary
                    </div>
                    <div className="font-mono-num text-[10px] font-extrabold text-white">
                      {primaryHex.toUpperCase()}
                    </div>
                  </div>
                </label>

                <label className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/45 px-2.5 py-2 cursor-pointer">
                  <input
                    type="color"
                    data-custom-secondary-color="true"
                    value={secondaryHex}
                    onChange={(e) => setSecondaryHex(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-bold uppercase text-slate-300">
                      Secondary
                    </div>
                    <div className="font-mono-num text-[10px] font-extrabold text-white">
                      {secondaryHex.toUpperCase()}
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {error}
              </p>
            )}
          </div>

          {/* Live Kit Preview with Chest Branding Hierarchy */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-gradient-to-b from-[#081526]/80 via-[#09121C]/90 to-[#06080D]/95 p-3">
            <div className="text-[9.5px] font-mono-num font-extrabold uppercase tracking-widest text-[#F5D26A] mb-1">
              Live Tribute Kit Preview
            </div>
            <div className="h-[198px] sm:h-[228px] w-full flex items-end justify-center">
              <CricketAthleteRig
                player={PREVIEW_ATHLETE}
                pose="auction_idle"
                teamCode={previewConfig.shortCode}
                customFranchise={previewConfig}
                isRankS
                className="h-full w-auto max-w-full"
              />
            </div>
            <div className="mt-1 text-center">
              <div className="font-display text-xs font-extrabold uppercase tracking-wider text-white">
                {effectiveName}
              </div>
              <div className="font-mono-num text-[9px] font-bold text-[#FBE497]">
                {INDIAN_ARMY_NAVY_TRIBUTE_BADGE}
              </div>
            </div>
          </div>
        </div>

        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/25 bg-black/45 px-4 py-2.5">
          <span className="text-[10.5px] text-slate-300">
            Default tribute palette: Navy Blue (#0B1F3A) &amp; Army Green (#2F5D3A)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onClose();
              }}
              className="rounded-xl border border-white/20 bg-white/[0.06] px-4 py-2 text-xs font-bold text-slate-200 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-confirm-custom-team="true"
              className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-5 py-2 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Confirm Team</span>
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
};

export interface TributeNotificationModalProps {
  open: boolean;
  franchiseName: string;
  shortCode: string;
  primaryHex: string;
  secondaryHex: string;
  onAcknowledge: () => void;
}

export const TributeNotificationModal: React.FC<TributeNotificationModalProps> = ({
  open,
  franchiseName,
  shortCode,
  primaryHex,
  secondaryHex,
  onAcknowledge,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Indian Army & Navy Tribute"
      data-tribute-popup="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/84 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/80 bg-gradient-to-br from-[#0B1F3A] via-[#0B1726] to-[#1D3B26] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.92)] space-y-4">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-[#FBE497] shadow-lg"
          style={{
            background: `linear-gradient(145deg, ${primaryHex}, ${secondaryHex})`,
            borderColor: '#D4AF37',
          }}
        >
          <Award className="h-7 w-7" />
        </div>

        <div className="space-y-1">
          <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#F5D26A]">
            {INDIAN_ARMY_NAVY_TRIBUTE_BADGE}
          </div>
          <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            {franchiseName}{' '}
            <span className="text-[#FBE497]">({shortCode})</span>
          </h3>
        </div>

        <p
          data-tribute-message="true"
          className="rounded-xl border border-[#D4AF37]/35 bg-black/35 px-4 py-3 text-sm font-medium leading-relaxed text-slate-100"
        >
          {INDIAN_ARMY_NAVY_TRIBUTE_MESSAGE}
        </p>

        <button
          type="button"
          data-tribute-continue="true"
          onClick={() => {
            soundEngine.playButtonTouch();
            onAcknowledge();
          }}
          className="gold-metallic-btn neu-press w-full rounded-xl py-2.5 font-display text-sm font-extrabold uppercase tracking-wider"
        >
          Jai Hind · Continue
        </button>
      </div>
    </div>
  );
};
