import React, { useId, useMemo } from 'react';
import { Lock, RotateCcw, Sliders } from 'lucide-react';
import { computeBalancedDeckSpec } from '../engine/playerLoader';
import {
  BalancedShuffleDeckConfig,
  BalancedShuffleRoleWeights,
  DEFAULT_SHUFFLE_WEIGHTS,
  RoomConfig,
  ShuffleRatioMode,
} from '../engine/types';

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
    key: 'bat',
    label: 'Batters Weight',
    shortLabel: 'BAT',
    accentColor: '#D4AF37',
    accentTextClass: 'text-[#D4AF37]',
  },
  {
    key: 'all',
    label: 'All-Rounders Weight',
    shortLabel: 'ALL',
    accentColor: '#D4AF37',
    accentTextClass: 'text-[#D4AF37]',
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
    accentColor: '#00E5FF',
    accentTextClass: 'text-[#00E5FF]',
  },
];

export const ShuffleDeckRatioControl: React.FC<ShuffleDeckRatioControlProps> = ({
  config,
  deckConfig,
  onChange,
  compact = false,
}) => {
  const baseId = useId();
  const spec = useMemo(
    () => computeBalancedDeckSpec(config, deckConfig),
    [config, deckConfig],
  );

  const nonWkSlots = Math.max(0, spec.deckSize - spec.wkCount);
  const weightSum =
    deckConfig.weights.bat +
    deckConfig.weights.all +
    deckConfig.weights.pace +
    deckConfig.weights.spin;

  const setRatioMode = (ratioMode: ShuffleRatioMode) => {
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
    onChange({
      ...deckConfig,
      weights: { ...DEFAULT_SHUFFLE_WEIGHTS },
    });
  };

  const specRoleCount = (key: keyof BalancedShuffleRoleWeights): number => {
    if (key === 'bat') return spec.batCount;
    if (key === 'all') return spec.allCount;
    if (key === 'pace') return spec.paceCount;
    return spec.spinCount;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-2 font-mono-num">
          <span className="font-bold text-white">{spec.deckSize} Players Total</span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="inline-flex items-center gap-1 text-[#D4AF37] font-semibold">
            <Lock className="h-3 w-3 shrink-0" />
            <span>
              WK Floor Locked: {spec.wkCount} (min {spec.minWkFloor})
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="text-slate-400">{nonWkSlots} Non-WK Slots</span>
        </div>
      </div>

      {/* Mode Toggle: Auto-Balanced Preset vs Custom Role Ratio Sliders */}
      <div
        role="group"
        aria-label="Deck Role Proportion Mode"
        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B1021] p-1"
      >
        <button
          type="button"
          aria-pressed={deckConfig.ratioMode === 'AUTO_BALANCED'}
          onClick={() => setRatioMode('AUTO_BALANCED')}
          className={`flex-1 min-h-[40px] rounded-md px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
            deckConfig.ratioMode === 'AUTO_BALANCED'
              ? 'bg-[#D4AF37] text-[#0B1021]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Auto-Balanced Preset
        </button>
        <button
          type="button"
          aria-pressed={deckConfig.ratioMode === 'CUSTOM_RATIOS'}
          onClick={() => setRatioMode('CUSTOM_RATIOS')}
          className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
            deckConfig.ratioMode === 'CUSTOM_RATIOS'
              ? 'bg-[#00E5FF] text-[#0B1021]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 shrink-0" />
          <span>Custom Role Ratio Sliders</span>
        </button>
      </div>

      {/* Live 5-Role Breakdown */}
      <div className="grid grid-cols-5 gap-2 text-center font-mono-num text-xs">
        <div className="rounded-lg border border-[#D4AF37]/40 bg-[#0B1021] py-2 px-1">
          <div className="text-sm font-bold text-[#D4AF37] tabular-nums">
            {spec.wkCount}
          </div>
          <div className="text-[11px] font-semibold text-slate-300">WK (Lock)</div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0B1021] py-2 px-1">
          <div className="text-sm font-bold text-[#D4AF37] tabular-nums">
            {spec.batCount}
          </div>
          <div className="text-[11px] text-slate-400">BAT</div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0B1021] py-2 px-1">
          <div className="text-sm font-bold text-[#D4AF37] tabular-nums">
            {spec.allCount}
          </div>
          <div className="text-[11px] text-slate-400">ALL</div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0B1021] py-2 px-1">
          <div className="text-sm font-bold text-[#00E5FF] tabular-nums">
            {spec.paceCount}
          </div>
          <div className="text-[11px] text-slate-400">PACE</div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0B1021] py-2 px-1">
          <div className="text-sm font-bold text-[#00E5FF] tabular-nums">
            {spec.spinCount}
          </div>
          <div className="text-[11px] text-slate-400">SPIN</div>
        </div>
      </div>

      {/* Custom Sliders when CUSTOM_RATIOS active */}
      {deckConfig.ratioMode === 'CUSTOM_RATIOS' && (
        <div className="space-y-3 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Adjust non-WK weights ({nonWkSlots} players across Batters, All-Rounders, Pace &amp; Spin)
            </span>
            <button
              type="button"
              onClick={resetEqualWeights}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-white/15 bg-[#0B1021] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#00E5FF] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Equal</span>
            </button>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {ROLE_SLIDER_ROWS.map((row) => {
              const weightVal = deckConfig.weights[row.key];
              const pct =
                weightSum > 0 ? Math.round((weightVal / weightSum) * 100) : 25;
              const allocated = specRoleCount(row.key);
              const inputId = `${baseId}-${row.key}`;

              return (
                <div
                  key={row.key}
                  className="rounded-lg border border-white/10 bg-[#0B1021] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={inputId}
                      className="font-semibold text-slate-200 whitespace-nowrap"
                    >
                      {row.label}
                    </label>
                    <span
                      className={`font-mono-num font-bold tabular-nums whitespace-nowrap ${row.accentTextClass}`}
                    >
                      {allocated} ({pct}%)
                    </span>
                  </div>
                  <input
                    id={inputId}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weightVal}
                    onChange={(e) => updateWeight(row.key, Number(e.target.value))}
                    style={{ accentColor: row.accentColor }}
                    className="w-full cursor-pointer"
                  />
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
