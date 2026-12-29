import React, { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw, Save, X } from 'lucide-react';
import {
  DEFAULT_FREESTYLE_RULES,
  FreestyleRules,
  normalizeFreestyleRules,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

export interface FreestyleCustomizerDrawerProps {
  open: boolean;
  config: FreestyleRules;
  activeSlotNumber?: 1 | 2 | 3 | 4 | 5 | 6;
  onClose: () => void;
  onSave: (nextConfig: FreestyleRules) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  valueOverride?: string;
  testId: string;
  onChange: (nextVal: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  disabled = false,
  valueOverride,
  testId,
  onChange,
}) => {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={disabled || value <= min}
            aria-label={`Decrease ${label}`}
            onClick={() => {
              soundEngine.playButtonTouch();
              onChange(clamp(value - step));
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/25 bg-[#060B18] text-slate-200 hover:border-[#F5B82E]/60 disabled:opacity-40 transition"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid={`${testId}-value`}
            className="min-w-[54px] text-center font-mono-num text-xs font-extrabold text-[#FDE047] tabular-nums"
          >
            {valueOverride ?? `${value}${unit}`}
          </span>
          <button
            type="button"
            disabled={disabled || value >= max}
            aria-label={`Increase ${label}`}
            onClick={() => {
              soundEngine.playButtonTouch();
              onChange(clamp(value + step));
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/25 bg-[#060B18] text-slate-200 hover:border-[#F5B82E]/60 disabled:opacity-40 transition"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        data-testid={testId}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="w-full h-2 rounded-full bg-slate-800 accent-[#F5B82E] cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  );
};

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onLabel?: string;
  offLabel?: string;
  testId: string;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  onLabel = 'On',
  offLabel = 'Off',
  testId,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    data-testid={testId}
    onClick={() => {
      soundEngine.playButtonTouch();
      onToggle();
    }}
    className={`w-full min-h-[48px] flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
      checked
        ? 'border-[#F5B82E]/65 bg-[#F5B82E]/12'
        : 'border-blue-400/20 bg-[#060B18]/75 hover:border-blue-400/40'
    }`}
  >
    <div className="min-w-0">
      <div className="text-xs font-bold text-slate-100 leading-tight">{label}</div>
      <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{description}</div>
    </div>
    <span
      className={`shrink-0 rounded-full border px-2.5 py-1 font-mono-num text-[10px] font-extrabold uppercase tracking-wider tabular-nums ${
        checked
          ? 'border-[#FDE047] bg-[#F5B82E] text-[#070812]'
          : 'border-white/15 bg-black/50 text-slate-300'
      }`}
    >
      {checked ? onLabel : offLabel}
    </span>
  </button>
);

export const FreestyleCustomizerDrawer: React.FC<FreestyleCustomizerDrawerProps> = ({
  open,
  config,
  activeSlotNumber = 1,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<FreestyleRules>(() =>
    normalizeFreestyleRules(config),
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(normalizeFreestyleRules(config));
      const raf = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(raf);
    }
    setVisible(false);
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playButtonTouch();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const patchDraft = (patch: Partial<FreestyleRules>) => {
    setDraft((prev) => normalizeFreestyleRules({ ...prev, ...patch }));
  };

  const handleReset = () => {
    soundEngine.playButtonTouch();
    setDraft(normalizeFreestyleRules(DEFAULT_FREESTYLE_RULES));
  };

  const handleSave = () => {
    soundEngine.playButtonTouch();
    onSave(normalizeFreestyleRules(draft));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Freestyle Auction Customizer"
      data-testid="freestyle-customizer-drawer"
    >
      {/* Backdrop Scrim */}
      <div
        onClick={() => {
          soundEngine.playButtonTouch();
          onClose();
        }}
        className={`absolute inset-0 bg-black/70 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Slide-Up Bottom Sheet */}
      <div
        className={`relative z-10 w-full max-w-[760px] max-h-[86dvh] flex flex-col rounded-t-3xl border-t border-x border-blue-400/35 bg-[#080F22] shadow-[0_-18px_50px_rgba(0,0,0,0.72)] transition-transform duration-200 ease-out motion-reduce:transition-none ${
          visible ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* Handle + Header */}
        <div className="shrink-0 px-4 pt-2.5 pb-3 border-b border-blue-400/20">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-600/80" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white truncate">
                Freestyle Rules Customizer
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                Slot {activeSlotNumber} · ₹{draft.purseCr} Cr · {draft.minSquadSize}–{draft.maxSquadSize} Squad · {draft.playingCount} XI · {draft.unlimitedTimer ? '∞ Timer' : `${draft.bidTimerSeconds ?? 12}s Timer`}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close Freestyle Customizer"
              onClick={() => {
                soundEngine.playButtonTouch();
                onClose();
              }}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/25 bg-[#060B18] text-slate-200 hover:border-[#F5B82E]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Grouped Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5">
          {/* Group 1: Purse & Squad */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
              Purse &amp; Squad
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-2xl border border-blue-400/20 bg-[#050A17]/80 p-3.5">
              <SliderRow
                label="Purse Cap"
                value={draft.purseCr}
                min={10}
                max={250}
                step={5}
                unit=" Cr"
                testId="freestyle-purse"
                onChange={(purseCr) => patchDraft({ purseCr })}
              />
              <SliderRow
                label="Playing XI"
                value={draft.playingCount}
                min={5}
                max={Math.min(15, draft.minSquadSize)}
                testId="freestyle-playing-xi"
                onChange={(playingCount) => patchDraft({ playingCount })}
              />
              <SliderRow
                label="Min Squad Size"
                value={draft.minSquadSize}
                min={5}
                max={draft.maxSquadSize}
                testId="freestyle-min-squad"
                onChange={(minSquadSize) => patchDraft({ minSquadSize })}
              />
              <SliderRow
                label="Max Squad Size"
                value={draft.maxSquadSize}
                min={draft.minSquadSize}
                max={30}
                testId="freestyle-max-squad"
                onChange={(maxSquadSize) => patchDraft({ maxSquadSize })}
              />
            </div>
          </section>

          {/* Group 2: Match & Overseas */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
              Match &amp; Overseas Limits
            </h3>
            <div className="space-y-3.5 rounded-2xl border border-blue-400/20 bg-[#050A17]/80 p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SliderRow
                  label="Overs per Innings"
                  value={draft.oversPerInnings}
                  min={5}
                  max={100}
                  step={draft.oversPerInnings >= 40 ? 5 : 1}
                  unit=" ov"
                  testId="freestyle-overs"
                  onChange={(oversPerInnings) =>
                    patchDraft({
                      oversPerInnings,
                      maxOversPerBowler: Math.min(
                        draft.maxOversPerBowler,
                        oversPerInnings,
                      ),
                    })
                  }
                />
                <SliderRow
                  label="Max Overs / Bowler"
                  value={draft.maxOversPerBowler}
                  min={1}
                  max={draft.oversPerInnings}
                  unit=" ov"
                  testId="freestyle-bowler-overs"
                  onChange={(maxOversPerBowler) => patchDraft({ maxOversPerBowler })}
                />
                <SliderRow
                  label="Overseas Squad Limit"
                  value={draft.maxOverseasSquad}
                  min={0}
                  max={draft.maxSquadSize}
                  testId="freestyle-overseas-squad"
                  onChange={(maxOverseasSquad) => patchDraft({ maxOverseasSquad })}
                />
                <SliderRow
                  label="Overseas Playing Limit"
                  value={draft.maxOverseasPlaying}
                  min={0}
                  max={Math.min(draft.playingCount, draft.maxOverseasSquad)}
                  testId="freestyle-overseas-playing"
                  onChange={(maxOverseasPlaying) => patchDraft({ maxOverseasPlaying })}
                />
              </div>
              <ToggleRow
                label="Test Match Format"
                description="Two innings per side with extended bowling quotas."
                checked={Boolean(draft.isTestFormat)}
                testId="freestyle-test-format"
                onToggle={() =>
                  patchDraft({
                    isTestFormat: !draft.isTestFormat,
                    oversPerInnings: !draft.isTestFormat ? 90 : 20,
                    maxOversPerBowler: !draft.isTestFormat ? 20 : 3,
                  })
                }
              />
            </div>
          </section>

          {/* Group 3: Auction Flow & AI */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
              Auction Flow &amp; AI
            </h3>
            <div className="space-y-3 rounded-2xl border border-blue-400/20 bg-[#050A17]/80 p-3.5">
              <SliderRow
                label="Bid Timer Duration"
                value={draft.bidTimerSeconds ?? 12}
                min={5}
                max={30}
                unit="s"
                disabled={Boolean(draft.unlimitedTimer)}
                valueOverride={draft.unlimitedTimer ? '∞' : `${draft.bidTimerSeconds ?? 12}s`}
                testId="freestyle-bid-timer"
                onChange={(bidTimerSeconds) => patchDraft({ bidTimerSeconds })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <ToggleRow
                  label="Unlimited Bid Timer"
                  description="Pause countdown during live bidding lots."
                  checked={Boolean(draft.unlimitedTimer)}
                  onLabel="Unlimited"
                  offLabel="Timed"
                  testId="freestyle-unlimited-timer"
                  onToggle={() => patchDraft({ unlimitedTimer: !draft.unlimitedTimer })}
                />
                <ToggleRow
                  label="Retentions"
                  description="Allow retaining core players between cycles."
                  checked={draft.retentionsEnabled !== false}
                  testId="freestyle-retentions"
                  onToggle={() =>
                    patchDraft({ retentionsEnabled: draft.retentionsEnabled === false })
                  }
                />
                <ToggleRow
                  label="Right to Match (RTM)"
                  description="Enable RTM card option on eligible returning lots."
                  checked={Boolean(draft.rtmEnabled)}
                  testId="freestyle-rtm"
                  onToggle={() => patchDraft({ rtmEnabled: !draft.rtmEnabled })}
                />
                <ToggleRow
                  label="Accelerated Bidding"
                  description="Recall unsold lots at reduced base price."
                  checked={draft.acceleratedBidding !== false}
                  testId="freestyle-accelerated"
                  onToggle={() =>
                    patchDraft({
                      acceleratedBidding: draft.acceleratedBidding === false,
                    })
                  }
                />
                <ToggleRow
                  label="Dynamic AI Bidding"
                  description="Bots counter-bid based on budget and squad gaps."
                  checked={draft.dynamicAiBidding !== false}
                  testId="freestyle-dynamic-ai"
                  onToggle={() =>
                    patchDraft({ dynamicAiBidding: draft.dynamicAiBidding === false })
                  }
                />
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 px-4 py-3 border-t border-blue-400/20 bg-[#070D1D] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="freestyle-reset-btn"
            onClick={handleReset}
            className="min-h-[46px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-400/30 bg-[#0A132C] px-4 text-xs font-extrabold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white whitespace-nowrap transition"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Reset to Default</span>
          </button>
          <button
            type="button"
            data-testid="freestyle-save-btn"
            onClick={handleSave}
            className="min-h-[46px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FDE047] bg-gradient-to-b from-[#FDE047] to-[#F5B82E] px-5 text-xs font-extrabold text-[#070812] shadow-[0_0_20px_rgba(245,184,46,0.35)] hover:brightness-105 whitespace-nowrap transition"
          >
            <Save className="h-3.5 w-3.5 shrink-0" />
            <span>Save Configuration</span>
          </button>
        </div>
      </div>
    </div>
  );
};
