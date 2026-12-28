import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Shield, Sparkles, X } from 'lucide-react';
import { deriveShortCodeFromTeamName } from '../engine/customPlayerFactory';
import { createDefaultJerseyKit } from '../engine/jerseyStudioEngine';
import {
  CustomFranchiseConfig,
  DEFAULT_TRIBUTE_PRIMARY_HEX,
  DEFAULT_TRIBUTE_SECONDARY_HEX,
  DEFAULT_VENOM_GOLD_TRIM_HEX,
  DEFAULT_VENOM_JADE_HEX,
  STANDARD_LOCKED_SPONSOR_NAME,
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
  id: 'preview_standard_locked_athlete',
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
  const [error, setError] = useState<string | null>(null);

  // Flagship unlocked default kit: Obsidian Venom (Black & Emerald Green with Jade chevron & Matte Gold trim)
  const primaryHex = DEFAULT_TRIBUTE_PRIMARY_HEX; // #0B0B0D
  const secondaryHex = DEFAULT_TRIBUTE_SECONDARY_HEX; // #047857
  const defaultVenomKit = useMemo(
    () =>
      createDefaultJerseyKit(
        DEFAULT_TRIBUTE_PRIMARY_HEX,
        DEFAULT_TRIBUTE_SECONDARY_HEX,
        DEFAULT_VENOM_GOLD_TRIM_HEX,
      ),
    [],
  );

  const effectiveName = name.trim() || 'Royal Tigers';
  const effectiveCode =
    (shortCode.trim() || deriveShortCodeFromTeamName(effectiveName))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'RTG';

  const previewConfig: CustomFranchiseConfig = useMemo(
    () => ({
      id: initialFranchise?.id ?? 'custom_obsidian_venom_club',
      name: effectiveName,
      shortCode: effectiveCode,
      primaryHex,
      secondaryHex,
      isCustomTribute: true,
      tributeBadge: STANDARD_LOCKED_SPONSOR_NAME,
      sponsorName: STANDARD_LOCKED_SPONSOR_NAME,
      colorsLocked: false,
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter your team name to continue (e.g., Royal Tigers, Pune Falcons).');
      return;
    }
    soundEngine.playButtonTouch();
    const finalConfig: CustomFranchiseConfig = {
      id:
        initialFranchise?.id ??
        `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 16) || 'team'}`,
      name: trimmed.slice(0, 24),
      shortCode: effectiveCode,
      primaryHex,
      secondaryHex,
      isCustomTribute: true,
      tributeBadge: STANDARD_LOCKED_SPONSOR_NAME,
      sponsorName: STANDARD_LOCKED_SPONSOR_NAME,
      colorsLocked: false,
    };
    onConfirmTeam(finalConfig);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Your Team"
      data-custom-team-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-2xl border border-[#F5B041]/55 bg-[#141418] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
      >
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-[#2B2B33] bg-[#0B0B0D]/90 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/70 bg-gradient-to-br from-[#0B0B0D] via-[#047857] to-[#10B981] text-[#D4AF37]">
              <Shield className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[10px] font-bold text-[#10B981] truncate">
                Obsidian Venom Kit · Unlocked Default
              </p>
              <h2 className="font-display text-lg font-extrabold text-[#F8F6F0] truncate">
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
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2B2B33] bg-[#1E1E24] text-[#A3A097] hover:text-[#F8F6F0] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-4 grid grid-cols-1 sm:grid-cols-[1.1fr_0.9fr] gap-4 items-center">
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-team-name"
                className="block text-xs font-bold text-[#F5B041]"
              >
                Team Name
              </label>
              <input
                id="custom-team-name"
                type="text"
                maxLength={24}
                data-custom-team-name="true"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g., Royal Tigers, Pune Falcons"
                className="block min-h-[48px] w-full rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-3.5 py-2.5 text-sm font-semibold text-[#F8F6F0] placeholder:text-[#A3A097]/60 focus:border-[#F5B041] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-team-code"
                className="block text-xs font-bold text-[#A3A097]"
              >
                Badge Code (2–4 letters)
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
                className="block min-h-[48px] w-32 rounded-xl border border-[#2B2B33] bg-[#0B0B0D] px-3.5 py-2.5 font-mono-num text-sm font-extrabold uppercase tracking-wider text-[#F5B041] focus:border-[#F5B041] focus:outline-none"
              />
            </div>

            {/* Unlocked Flagship Default Kit Summary */}
            <div
              data-obsidian-venom-kit="true"
              className="rounded-xl border border-[#10B981]/45 bg-[#0B0B0D] p-3 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#F8F6F0]">
                <Sparkles className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                <span>Obsidian Venom · Ready to Play</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono-num tabular-nums text-[#A3A097]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-3.5 w-3.5 rounded border border-white/25"
                    style={{ backgroundColor: DEFAULT_TRIBUTE_PRIMARY_HEX }}
                  />
                  #0B0B0D
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-3.5 w-3.5 rounded border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${DEFAULT_TRIBUTE_SECONDARY_HEX}, ${DEFAULT_VENOM_JADE_HEX})`,
                    }}
                  />
                  Emerald/Jade
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-3.5 w-3.5 rounded border border-white/20"
                    style={{ backgroundColor: DEFAULT_VENOM_GOLD_TRIM_HEX }}
                  />
                  Gold Trim
                </span>
              </div>
              <p className="text-[11px] text-[#A3A097] leading-snug">
                Athletic micro-mesh finish, Emerald-to-Jade chevrons, Matte Gold collar piping, and crisp white numbers. Customize further anytime in the Jersey Studio.
              </p>
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-[#E85D3F]">
                {error}
              </p>
            )}
          </div>

          {/* Live Flagship Obsidian Venom Kit Preview */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#10B981]/35 bg-gradient-to-b from-[#111816] via-[#141418] to-[#0B0B0D] p-3">
            <div className="text-[11px] font-semibold text-[#10B981] mb-1">
              Obsidian Venom Match Kit
            </div>
            <div className="h-[205px] sm:h-[225px] w-full flex items-end justify-center">
              <CricketAthleteRig
                player={PREVIEW_ATHLETE}
                pose="auction_idle"
                teamCode={previewConfig.shortCode}
                customFranchise={previewConfig}
                customJerseyKit={defaultVenomKit}
                isRankS
                className="h-full w-auto max-w-full"
              />
            </div>
            <div className="mt-1.5 text-center">
              <div className="font-display text-sm font-extrabold text-[#F8F6F0]">
                {effectiveName}
              </div>
              <div className="text-[11px] font-semibold text-[#D4AF37]">
                Black · Emerald · Matte Gold
              </div>
            </div>
          </div>
        </div>

        <footer className="shrink-0 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 border-t border-[#2B2B33] bg-[#0B0B0D]/90 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="min-h-[48px] rounded-xl border border-[#2B2B33] bg-[#1E1E24] px-4 py-2 text-xs font-bold text-[#F8F6F0]"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-confirm-custom-team="true"
            className="gold-metallic-btn neu-press min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2 font-display text-sm font-extrabold text-[#0B0B0D]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Start Team</span>
          </button>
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
      aria-label="Team Kit Confirmed"
      data-tribute-popup="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/84 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#F5B041]/60 bg-[#141418] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.92)] space-y-4">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-[#F5B041] shadow-lg"
          style={{
            background: `linear-gradient(145deg, ${primaryHex}, ${secondaryHex})`,
            borderColor: '#F5B041',
          }}
        >
          <Award className="h-7 w-7" />
        </div>

        <div className="space-y-1">
          <div className="font-mono-num text-[11px] font-bold text-[#F5B041]">
            {STANDARD_LOCKED_SPONSOR_NAME}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#F8F6F0]">
            {franchiseName} <span className="text-[#F5B041]">({shortCode})</span>
          </h3>
        </div>

        <p
          data-tribute-message="true"
          className="rounded-xl border border-[#10B981]/35 bg-[#0B0B0D] px-4 py-3 text-sm leading-relaxed text-[#A3A097]"
        >
          Your unlocked <strong className="text-[#F8F6F0]">Obsidian Venom</strong> Black &amp; Emerald Green match kit with Matte Gold trim and crisp white numbers is ready for the auction stage.
        </p>

        <button
          type="button"
          data-tribute-continue="true"
          onClick={() => {
            soundEngine.playButtonTouch();
            onAcknowledge();
          }}
          className="gold-metallic-btn neu-press min-h-[48px] w-full rounded-xl py-2.5 font-display text-sm font-extrabold text-[#0B0B0D]"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
