import React from 'react';
import { Lock } from 'lucide-react';
import {
  SimulationMatchPhase,
  SimulationMode,
} from '../engine/types';
import { canToggleSimulationMode } from '../engine/simulationModeEngine';
import { soundEngine } from '../utils/soundEngine';

export interface SimulationModeToggleProps {
  mode: SimulationMode;
  phase: SimulationMatchPhase;
  onSelectMode?: (nextMode: SimulationMode, phase: SimulationMatchPhase) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Compact single-row segmented pill toggle (Real | Unreal).
 * Enforces ≥44px touch targets on interactive states, tabular numerals,
 * 360px+ mobile safety, and explicit Lock indicator during live matches.
 */
export const SimulationModeToggle: React.FC<SimulationModeToggleProps> = ({
  mode,
  phase,
  onSelectMode,
  compact = false,
  className = '',
}) => {
  const isUnlocked = canToggleSimulationMode(phase);
  const isDisabled = !isUnlocked || !onSelectMode;

  const handleSelect = (nextMode: SimulationMode) => {
    if (isDisabled || nextMode === mode) return;
    soundEngine.playButtonTouch();
    onSelectMode(nextMode, phase);
  };

  if (compact && isDisabled) {
    return (
      <span
        data-testid="sim-mode-badge-locked"
        data-sim-mode={mode}
        title="Locked during live match — unlocks after match completes"
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider tabular-nums whitespace-nowrap ${
          mode === 'real'
            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
            : 'border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]'
        } ${className}`}
      >
        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
        <span>{mode === 'real' ? 'Real' : 'Unreal'}</span>
      </span>
    );
  }

  return (
    <div
      data-testid="simulation-mode-toggle"
      data-sim-mode={mode}
      data-sim-locked={isDisabled ? 'true' : 'false'}
      className={`inline-flex items-center gap-1 rounded-full border p-0.5 tabular-nums whitespace-nowrap shrink-0 ${
        isDisabled
          ? 'border-white/15 bg-[#070B18]/80 opacity-65'
          : 'border-blue-400/30 bg-[#080F22]/92'
      } ${className}`}
      role="radiogroup"
      aria-label="Simulation Mode"
      title={
        isDisabled
          ? 'Simulation mode is locked during live match — switch at Post-Match or Hub'
          : 'Switch simulation mode for upcoming fixtures (canonical stats remain untouched)'
      }
    >
      {isDisabled && (
        <span className="inline-flex items-center pl-1.5 pr-0.5 text-slate-400">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
        </span>
      )}
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'real'}
        disabled={isDisabled}
        data-testid="sim-mode-real"
        onClick={() => handleSelect('real')}
        className={`inline-flex min-h-[44px] items-center justify-center rounded-full px-3 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
          mode === 'real'
            ? 'bg-emerald-500 text-[#051410] shadow-[0_0_12px_rgba(16,185,129,0.4)]'
            : 'text-slate-300 hover:text-white'
        } ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        Real
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'unreal'}
        disabled={isDisabled}
        data-testid="sim-mode-unreal"
        onClick={() => handleSelect('unreal')}
        className={`inline-flex min-h-[44px] items-center justify-center rounded-full px-3 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] ${
          mode === 'unreal'
            ? 'bg-gradient-to-b from-[#FDE047] to-[#F5B82E] text-[#070812] shadow-[0_0_12px_rgba(245,184,46,0.4)]'
            : 'text-slate-300 hover:text-white'
        } ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        Unreal
      </button>
    </div>
  );
};
