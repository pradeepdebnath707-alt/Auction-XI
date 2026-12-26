import React, { useRef, useState } from 'react';
import { ArrowLeftRight, BookOpen, Flame, Sparkles, Trash2, Trophy, UserPlus, X } from 'lucide-react';
import { createCustomUserPlayer } from '../engine/customPlayerFactory';
import {
  ActiveRulesConfig,
  GameModeId,
  MemePoolType,
  normalizeActiveRules,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

export interface RulebookModalProps {
  open: boolean;
  onClose: () => void;
  mode: GameModeId;
  activeRules: ActiveRulesConfig;
  onChangeRules: (next: ActiveRulesConfig) => void;
}

export const RulebookModal: React.FC<RulebookModalProps> = ({
  open,
  onClose,
  mode,
  activeRules,
  onChangeRules,
}) => {
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const isBlitz = mode === 'BLITZ';
  const rules = normalizeActiveRules(activeRules, mode);
  const customPlayers = rules.customPlayers ?? [];

  const toggleRule = (key: 'impactPlayer' | 'bashBoost' | 'blazeOver' | 'memeLordsEnabled') => {
    soundEngine.playButtonTouch();
    const updated = normalizeActiveRules(
      { ...rules, [key]: !rules[key] },
      mode,
    );
    onChangeRules(updated);
  };

  const selectMemePool = (poolType: MemePoolType) => {
    if (poolType === 'ALL_MEME_BLITZ' && !isBlitz) return;
    soundEngine.playButtonTouch();
    onChangeRules(
      normalizeActiveRules({ ...rules, memePoolType: poolType }, mode),
    );
  };

  const handleAddCustomPlayer = () => {
    const trimmed = customName.trim();
    if (!trimmed) {
      setCustomError('Enter a player name first.');
      return;
    }
    soundEngine.playButtonTouch();
    const existingIds = new Set(customPlayers.map((p) => p.id));
    const created = createCustomUserPlayer(trimmed, Math.random, existingIds);
    onChangeRules(
      normalizeActiveRules(
        { ...rules, customPlayers: [...customPlayers, created] },
        mode,
      ),
    );
    setCustomName('');
    setCustomError(null);
    requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }
    });
  };

  const handleRemoveCustomPlayer = (id: string) => {
    soundEngine.playButtonTouch();
    onChangeRules(
      normalizeActiveRules(
        { ...rules, customPlayers: customPlayers.filter((p) => p.id !== id) },
        mode,
      ),
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tournament Rulebook Settings"
      data-rulebook-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 backdrop-blur-sm"
    >
      <div className="neu-card-highlight w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl border border-[#F5B82E]/50 bg-gradient-to-br from-[#0A132C]/98 via-[#070B18]/98 to-[#05070F]/98 overflow-hidden shadow-[0_18px_56px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-blue-400/20 px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]">
              <BookOpen className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                {mode.replace('_', ' ')} MODE · SAVE SLOT 1 SYNCED
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white truncate">
                Rulebook &amp; Modifiers
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Rulebook"
            data-rulebook-close="true"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Scrollable Rules Checklist */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3 sm:px-4 sm:py-3"
          style={{ maxHeight: 'calc(92dvh - 114px)' }}
        >
          <div className="grid grid-cols-1 gap-2">
            {/* Rule 1: Impact Player Rule (ON by default) */}
            <label
              data-rule-item="impactPlayer"
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition min-w-0 ${
                rules.impactPlayer
                  ? 'border-emerald-400/70 bg-emerald-500/12 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'border-white/15 bg-black/35 hover:border-emerald-400/45'
              }`}
            >
              <input
                type="checkbox"
                data-rule-toggle="impactPlayer"
                checked={rules.impactPlayer}
                onChange={() => toggleRule('impactPlayer')}
                className="mt-1 h-4 w-4 shrink-0 accent-emerald-400 cursor-pointer"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span
                    className="font-display font-extrabold uppercase tracking-wide text-white"
                    style={{ fontSize: 'clamp(11px, 1.3vw, 13px)' }}
                  >
                    Impact Player Rule
                  </span>
                  <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 font-mono-num text-[9px] font-extrabold text-emerald-200">
                    {rules.impactPlayer ? 'ON · XI + 1 SUB' : 'OFF'}
                  </span>
                </div>
                <p
                  className="text-slate-300 leading-snug"
                  style={{ fontSize: 'clamp(10px, 1.15vw, 12.5px)' }}
                >
                  Enables <strong className="text-emerald-200">1 tactical Impact Player swap</strong> per team (Playing XI + 1 Impact Sub, max 12 active). When OFF, the in-match substitution button is hidden.
                </p>
              </div>
            </label>

            {/* Rule 2: Bash Boost */}
            <label
              data-rule-item="bashBoost"
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition min-w-0 ${
                rules.bashBoost
                  ? 'border-[#00E5FF]/65 bg-[#00E5FF]/12 shadow-[0_0_16px_rgba(0,229,255,0.18)]'
                  : 'border-white/15 bg-black/35 hover:border-sky-400/45'
              }`}
            >
              <input
                type="checkbox"
                data-rule-toggle="bashBoost"
                checked={rules.bashBoost}
                onChange={() => toggleRule('bashBoost')}
                className="mt-1 h-4 w-4 shrink-0 accent-[#00E5FF] cursor-pointer"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Trophy className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                  <span
                    className="font-display font-extrabold uppercase tracking-wide text-white"
                    style={{ fontSize: 'clamp(12px, 1.4vw, 14px)' }}
                  >
                    Bash Boost (Halfway Bonus Point)
                  </span>
                  {rules.bashBoost && (
                    <span className="rounded-full border border-[#00E5FF]/60 bg-[#00E5FF]/20 px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#E0FCFF]">
                      ON
                    </span>
                  )}
                </div>
                <p
                  className="text-slate-300 leading-snug"
                  style={{ fontSize: 'clamp(11px, 1.25vw, 13px)' }}
                >
                  Awards <strong className="text-[#FDE047]">+1 Bonus Point</strong> in the standings to whichever team is ahead at the 50% mark of the 2nd innings.
                </p>
              </div>
            </label>

            {/* Rule 2: Blaze Over */}
            <label
              data-rule-item="blazeOver"
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition min-w-0 ${
                rules.blazeOver
                  ? 'border-[#F5B82E]/70 bg-[#F5B82E]/12 shadow-[0_0_16px_rgba(245,184,46,0.2)]'
                  : 'border-white/15 bg-black/35 hover:border-[#F5B82E]/45'
              }`}
            >
              <input
                type="checkbox"
                data-rule-toggle="blazeOver"
                checked={rules.blazeOver}
                onChange={() => toggleRule('blazeOver')}
                className="mt-1 h-4 w-4 shrink-0 accent-[#F5B82E] cursor-pointer"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Flame className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                  <span
                    className="font-display font-extrabold uppercase tracking-wide text-white"
                    style={{ fontSize: 'clamp(12px, 1.4vw, 14px)' }}
                  >
                    Blaze Over (Captain&apos;s Over)
                  </span>
                  {rules.blazeOver && (
                    <span className="rounded-full border border-[#F5B82E]/70 bg-[#F5B82E]/20 px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#FDE047]">
                      ON
                    </span>
                  )}
                </div>
                <p
                  className="text-slate-300 leading-snug"
                  style={{ fontSize: 'clamp(11px, 1.25vw, 13px)' }}
                >
                  Lets the batting side call <strong className="text-[#FDE047]">1 high-stakes Blaze Over per innings</strong> with boosted boundary energy and double wicket-impact reward.
                </p>
              </div>
            </label>

            {/* Rule 3: Meme Lords Mode Master Toggle */}
            <div
              data-rule-item="memeLords"
              className={`rounded-xl border px-3.5 py-2.5 transition space-y-2 min-w-0 ${
                rules.memeLordsEnabled
                  ? 'border-purple-400/75 bg-gradient-to-br from-purple-500/18 via-[#120A24]/90 to-black/60 shadow-[0_0_22px_rgba(168,85,247,0.22)]'
                  : 'border-white/15 bg-black/35 hover:border-purple-400/45'
              }`}
            >
              <label className="flex items-start gap-3 cursor-pointer min-w-0">
                <input
                  type="checkbox"
                  data-rule-toggle="memeLordsEnabled"
                  checked={rules.memeLordsEnabled}
                  onChange={() => toggleRule('memeLordsEnabled')}
                  className="mt-1 h-4 w-4 shrink-0 accent-purple-400 cursor-pointer"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-300" />
                    <span
                      className="font-display font-extrabold uppercase tracking-wide text-white"
                      style={{ fontSize: 'clamp(12px, 1.4vw, 14px)' }}
                    >
                      Meme Lords Mode
                    </span>
                    <span className="rounded-full border border-purple-400/60 bg-purple-500/20 px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold text-purple-200">
                      77 LEGENDS
                    </span>
                    {rules.memeLordsEnabled && (
                      <span className="rounded-full border border-[#F5B82E]/70 bg-[#F5B82E]/20 px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#FDE047]">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p
                    className="text-slate-300 leading-snug"
                    style={{ fontSize: 'clamp(11px, 1.25vw, 13px)' }}
                  >
                    Unlocks the 77-player Meme Roster with live Decision Board quotes &amp; perks (e.g., <strong className="text-[#FDE047]">Microsoft King +12% Toss Luck</strong>).
                  </p>
                </div>
              </label>

              {/* Sub-selector unlocked ONLY when Meme Lords Mode is ON */}
              {rules.memeLordsEnabled && (
                <div
                  data-meme-pool-selector="true"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-purple-400/25"
                >
                  <button
                    type="button"
                    disabled={!isBlitz}
                    aria-pressed={rules.memePoolType === 'ALL_MEME_BLITZ'}
                    data-meme-pool-option="ALL_MEME_BLITZ"
                    onClick={() => selectMemePool('ALL_MEME_BLITZ')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition min-w-0 ${
                      !isBlitz
                        ? 'border-white/10 bg-black/30 opacity-50 cursor-not-allowed'
                        : rules.memePoolType === 'ALL_MEME_BLITZ'
                          ? 'border-[#F5B82E] bg-[#F5B82E]/18 shadow-[0_0_16px_rgba(245,184,46,0.28)]'
                          : 'border-purple-400/35 bg-black/40 hover:border-[#F5B82E]/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className="font-display font-extrabold uppercase text-[#FDE047]"
                        style={{ fontSize: 'clamp(11px, 1.25vw, 13px)' }}
                      >
                        All-Meme Blitz
                      </span>
                      <span className="rounded-full border border-white/20 bg-black/40 px-2 py-0.5 font-mono-num text-[9px] font-bold text-slate-200">
                        {isBlitz ? '100% MEME' : 'BLITZ ONLY'}
                      </span>
                    </div>
                    <p
                      className="mt-1 text-slate-300 leading-snug"
                      style={{ fontSize: 'clamp(10.5px, 1.15vw, 12px)' }}
                    >
                      Auction pool consists exclusively of all 77 Meme Players one by one.
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={rules.memePoolType === 'MIXED'}
                    data-meme-pool-option="MIXED"
                    onClick={() => selectMemePool('MIXED')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition min-w-0 ${
                      rules.memePoolType === 'MIXED'
                        ? 'border-purple-400 bg-purple-500/22 shadow-[0_0_16px_rgba(168,85,247,0.3)]'
                        : 'border-purple-400/35 bg-black/40 hover:border-purple-300/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className="font-display font-extrabold uppercase text-purple-200"
                        style={{ fontSize: 'clamp(11px, 1.25vw, 13px)' }}
                      >
                        Mixed League
                      </span>
                      <span className="rounded-full border border-purple-300/40 bg-purple-500/20 px-2 py-0.5 font-mono-num text-[9px] font-bold text-purple-100">
                        REAL + MEME
                      </span>
                    </div>
                    <p
                      className="mt-1 text-slate-300 leading-snug"
                      style={{ fontSize: 'clamp(10.5px, 1.15vw, 12px)' }}
                    >
                      Blends all 77 Meme Players seamlessly with real IPL/historical stars.
                    </p>
                  </button>
                </div>
              )}
            </div>

            {/* Custom User Player Entry — Right under Meme Lords Mode, active in ANY mode */}
            <div
              data-rule-item="customPlayers"
              className="rounded-xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#141923]/95 via-[#0E121A]/95 to-black/75 px-3.5 py-2.5 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserPlus className="h-4 w-4 shrink-0 text-[#F5D26A]" />
                  <span
                    className="font-display font-extrabold uppercase tracking-wide text-white"
                    style={{ fontSize: 'clamp(12px, 1.35vw, 13.5px)' }}
                  >
                    Custom User Player Entry
                  </span>
                  <span className="rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2 py-0.5 font-mono-num text-[9px] font-extrabold text-[#FBE497]">
                    ANY MODE · {customPlayers.length} ADDED
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">
                  Random Class (S–D), OVR, Role &amp; Specialty
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customName}
                  maxLength={28}
                  data-custom-player-input="true"
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomPlayer();
                    }
                  }}
                  placeholder="Enter your name to join the auction..."
                  className="flex-1 min-w-0 rounded-xl border border-[#9C7A3C]/50 bg-black/55 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-[#F5D26A] focus:outline-none"
                />
                <button
                  type="button"
                  data-add-custom-player="true"
                  onClick={handleAddCustomPlayer}
                  className="gold-metallic-btn neu-press shrink-0 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>ADD TO AUCTION</span>
                </button>
              </div>

              {customError && (
                <p className="text-[11px] font-semibold text-rose-300">{customError}</p>
              )}

              {customPlayers.length > 0 && (
                <div
                  data-custom-player-list="true"
                  className="flex flex-wrap gap-1.5 pt-1"
                >
                  {customPlayers.map((cp) => {
                    const cls = cp.customClassLabel ?? cp.rank ?? 'C';
                    return (
                      <div
                        key={cp.id}
                        data-custom-player-chip={cp.name}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#1B1F29]/90 px-2.5 py-1 text-[10.5px] text-slate-100"
                      >
                        <span className="font-bold text-white truncate max-w-[120px]">
                          {cp.name}
                        </span>
                        <span className="rounded bg-[#D4AF37]/20 px-1 py-0.5 font-mono-num text-[9px] font-extrabold text-[#FBE497]">
                          {cls} · {cp.ovr}
                        </span>
                        <span className="font-mono-num text-[9px] font-bold text-sky-300">
                          {cp.role}
                        </span>
                        <span className="hidden sm:inline text-[9px] text-slate-400">
                          · {cp.abilityTag}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${cp.name}`}
                          onClick={() => handleRemoveCustomPlayer(cp.id)}
                          className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:bg-rose-500/25 hover:text-rose-200 transition"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-t border-blue-400/20 bg-[#070B18]/90 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-slate-300 min-w-0">
            <span>Active:</span>
            {!rules.impactPlayer && !rules.bashBoost && !rules.blazeOver && !rules.memeLordsEnabled && (
              <span className="text-slate-400">Classic Standard Rules (No Subs)</span>
            )}
            {rules.impactPlayer && (
              <span className="rounded-full border border-emerald-400/60 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                Impact Player
              </span>
            )}
            {rules.bashBoost && (
              <span className="rounded-full border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2 py-0.5 text-[#E0FCFF]">
                Bash Boost
              </span>
            )}
            {rules.blazeOver && (
              <span className="rounded-full border border-[#F5B82E]/60 bg-[#F5B82E]/15 px-2 py-0.5 text-[#FDE047]">
                Blaze Over
              </span>
            )}
            {rules.memeLordsEnabled && (
              <span className="rounded-full border border-purple-400/60 bg-purple-500/20 px-2 py-0.5 text-purple-100">
                {rules.memePoolType === 'ALL_MEME_BLITZ'
                  ? 'All-Meme Blitz (77)'
                  : 'Mixed Meme League'}
              </span>
            )}
            {customPlayers.length > 0 && (
              <span className="rounded-full border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-2 py-0.5 text-[#FBE497]">
                +{customPlayers.length} Custom
              </span>
            )}
          </div>
          <button
            type="button"
            data-rulebook-save="true"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="gold-metallic-btn neu-press rounded-xl px-5 py-2 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shrink-0"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
};
