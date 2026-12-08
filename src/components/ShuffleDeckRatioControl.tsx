import React, { useId, useMemo } from 'react';
import { Lock, Minus, Plus, RotateCcw, Sliders } from 'lucide-react';
import { computeBalancedDeckSpec } from '../engine/playerLoader';
import {
  BalancedShuffleDeckConfig,
  BalancedShuffleRoleWeights,
  DEFAULT_SHUFFLE_WEIGHTS,
  RoomConfig,
  ShuffleRatioMode,
  resolveModeSpec,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

interface ShuffleDeckRatioControlProps {
  config: RoomConfig;
  deckConfig: BalancedShuffleDeckConfig;
  onChange: (next: BalancedShuffleDeckConfig) => void;
  compact?: boolean;
}

const ROLE_SLIDER_ROWS: Array<{
  key: keyof BalancedShuffleRoleWeights;
  label: string;
  shortLabel: string;
  accentColor: string;
  accentTextClass: string;
}> = [
  {
    key: 'wk',
    label: 'Extra WKs Weight',
    shortLabel: 'WK',
    accentColor: '#F5B82E',
    accentTextClass: 'text-[#F5B82E]',
  },
  {
    key: 'bat',
    label: 'Batters Weight',
    shortLabel: 'BAT',
    accentColor: '#F5B82E',
    accentTextClass: 'text-[#F5B82E]',
  },
  {
    key: 'all',
    label: 'All-Rounders Weight',
    shortLabel: 'ALL',
    accentColor: '#34D399',
    accentTextClass: 'text-emerald-400',
  },
  {
    key: 'pace',
    label: 'Fast Bowlers Weight',
    shortLabel: 'PACE',
    accentColor: '#00E5FF',
    accentTextClass: 'text-[#00E5FF]',
  },
  {
    key: 'spin',
    label: 'Spinners Weight',
    shortLabel: 'SPIN',
    accentColor: '#A855F7',
    accentTextClass: 'text-purple-400',
  },
];

export const ShuffleDeckRatioControl: React.FC<ShuffleDeckRatioControlProps> = ({
  config,
  deckConfig,
  onChange,
  compact = false,
}) => {
  const baseId = useId();
  const modeSpec = useMemo(() => resolveModeSpec(config), [config]);
  const spec = useMemo(
    () => computeBalancedDeckSpec(config, deckConfig),
    [config, deckConfig],
  );

  const adjustableSlots = Math.max(0, spec.deckSize - spec.minWkFloor);
  const wkWeight = deckConfig.weights.wk ?? 0;
  const weightSum =
    wkWeight +
    deckConfig.weights.bat +
    deckConfig.weights.all +
    deckConfig.weights.pace +
    deckConfig.weights.spin;

  const setRatioMode = (ratioMode: ShuffleRatioMode) => {
    soundEngine.playButtonTouch();
    onChange({
      ...deckConfig,
      ratioMode,
    });
  };

  const updateWeight = (key: keyof BalancedShuffleRoleWeights, value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    onChange({
      ratioMode: 'CUSTOM_RATIOS',
      weights: {
        ...deckConfig.weights,
        [key]: clamped,
      },
    });
  };

  const resetEqualWeights = () => {
    soundEngine.playButtonTouch();
    onChange({
      ...deckConfig,
      weights: { ...DEFAULT_SHUFFLE_WEIGHTS },
    });
  };

  const specRoleCount = (key: keyof BalancedShuffleRoleWeights): number => {
    if (key === 'wk') return spec.wkCount;
    if (key === 'bat') return spec.batCount;
    if (key === 'all') return spec.allCount;
    if (key === 'pace') return spec.paceCount;
    return spec.spinCount;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-2 font-mono-num">
          <span className="font-bold text-white">
            ({modeSpec.minSquadSize} × {config.totalTeams}) + 4 = {spec.deckSize} Players Total
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="inline-flex items-center gap-1 text-[#F5B82E] font-semibold">
            <Lock className="h-3 w-3 shrink-0" />
            <span>
              WK Floor Locked: {spec.wkCount} (min {spec.minWkFloor})
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="text-slate-400">
            {adjustableSlots} Flex Pool Slots
          </span>
        </div>
      </div>

      {/* Mode Toggle: Auto-Balanced Preset vs Custom Role Ratio Sliders */}
      <div
        role="group"
        aria-label="Deck Role Proportion Mode"
        className="neu-inset flex items-center gap-1.5 p-1.5"
      >
        <button
          type="button"
          aria-pressed={deckConfig.ratioMode === 'AUTO_BALANCED'}
          onClick={() => setRatioMode('AUTO_BALANCED')}
          className={`neu-press flex-1 min-h-[38px] rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
            deckConfig.ratioMode === 'AUTO_BALANCED'
              ? 'gold-metallic-btn'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Auto-Balanced Preset
        </button>
        <button
          type="button"
          aria-pressed={deckConfig.ratioMode === 'CUSTOM_RATIOS'}
          onClick={() => setRatioMode('CUSTOM_RATIOS')}
          className={`neu-press flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
            deckConfig.ratioMode === 'CUSTOM_RATIOS'
              ? 'bg-[#00E5FF] text-[#090D1A] shadow-[0_4px_14px_rgba(0,229,255,0.28)]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 shrink-0" />
          <span>Custom 5-Role Sliders</span>
        </button>
      </div>

      {/* Live 5-Role Breakdown */}
      <div className="grid grid-cols-5 gap-2 text-center font-mono-num text-xs">
        <div className="neu-inset border border-[#F5B82E]/35 py-2 px-1">
          <div className="text-sm font-bold text-[#F5B82E] tabular-nums">
            {spec.wkCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-300">
            WK ({spec.minWkFloor}+)
          </div>
        </div>
        <div className="neu-inset py-2 px-1">
          <div className="text-sm font-bold text-[#F5B82E] tabular-nums">
            {spec.batCount}
          </div>
          <div className="text-[11px] text-slate-400">BAT</div>
        </div>
        <div className="neu-inset py-2 px-1">
          <div className="text-sm font-bold text-emerald-400 tabular-nums">
            {spec.allCount}
          </div>
          <div className="text-[11px] text-slate-400">ALL</div>
        </div>
        <div className="neu-inset py-2 px-1">
          <div className="text-sm font-bold text-[#00E5FF] tabular-nums">
            {spec.paceCount}
          </div>
          <div className="text-[11px] text-slate-400">PACE</div>
        </div>
        <div className="neu-inset py-2 px-1">
          <div className="text-sm font-bold text-purple-400 tabular-nums">
            {spec.spinCount}
          </div>
          <div className="text-[11px] text-slate-400">SPIN</div>
        </div>
      </div>

      {/* Custom Sliders & Steppers when CUSTOM_RATIOS active */}
      {deckConfig.ratioMode === 'CUSTOM_RATIOS' && (
        <div className="space-y-3 border-t border-white/[0.08] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Distribute {adjustableSlots} flex slots across WK, BAT, ALL, PACE &amp; SPIN ({spec.minWkFloor} WK floor stays locked)
            </span>
            <button
              type="button"
              onClick={resetEqualWeights}
              className="neu-pill neu-press inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#00E5FF] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Equal</span>
            </button>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-5'
            }`}
          >
            {ROLE_SLIDER_ROWS.map((row) => {
              const weightVal =
                row.key === 'wk' ? wkWeight : deckConfig.weights[row.key] ?? 0;
              const pct =
                weightSum > 0
                  ? Math.round((weightVal / weightSum) * 100)
                  : row.key === 'wk'
                    ? 0
                    : 25;
              const allocated = specRoleCount(row.key);
              const inputId = `${baseId}-${row.key}`;

              return (
                <div key={row.key} className="neu-inset p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={inputId}
                      className="font-semibold text-slate-200 whitespace-nowrap"
                    >
                      {row.shortLabel}
                    </label>
                    <span
                      className={`font-mono-num font-bold tabular-nums whitespace-nowrap ${row.accentTextClass}`}
                    >
                      {allocated} ({pct}%)
                    </span>
                  </div>
                  <input
                    id={inputId}
                    aria-label={row.label}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weightVal}
                    onChange={(e) => updateWeight(row.key, Number(e.target.value))}
                    style={{ accentColor: row.accentColor }}
                    className="w-full cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono-num text-slate-400">
                    <button
                      type="button"
                      aria-label={`Decrease ${row.label}`}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        updateWeight(row.key, weightVal - 5);
                      }}
                      className="neu-card neu-press inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-200 hover:border-[#00E5FF]"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span>w:{weightVal}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${row.label}`}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        updateWeight(row.key, weightVal + 5);
                      }}
                      className="neu-card neu-press inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-200 hover:border-[#00E5FF]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {weightSum === 0 && (
            <p className="text-xs text-amber-300">
              All custom weights are set to 0 — equal balanced distribution is applied automatically.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

