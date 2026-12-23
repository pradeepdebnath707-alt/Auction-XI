import React from 'react';
import { ChevronLeft, ChevronRight, Shield, X } from 'lucide-react';
import {
  BowlerSide,
  cycleFieldPreset,
  FIELD_PRESETS,
  FieldPresetId,
  FielderPlacement,
  getFieldPlacements,
  getFieldPreset,
} from '../engine/interactiveMatchEngine';
import { soundEngine } from '../utils/soundEngine';

export interface MatchFieldRadarProps {
  presetId: FieldPresetId;
  bowlerSide: BowlerSide;
  canChangeField: boolean;
  onOpenFieldModal: () => void;
  dynamicPlacements?: FielderPlacement[] | null;
  adaptiveTag?: string | null;
}

export const MatchFieldRadar: React.FC<MatchFieldRadarProps> = ({
  presetId,
  bowlerSide,
  canChangeField,
  onOpenFieldModal,
  dynamicPlacements = null,
  adaptiveTag = null,
}) => {
  const preset = getFieldPreset(presetId);
  const placements = getFieldPlacements(presetId, bowlerSide, dynamicPlacements);

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1 shrink-0">
      {/* Circular Turf Field Radar Mini-Map */}
      <button
        type="button"
        onClick={() => {
          if (!canChangeField) return;
          soundEngine.playButtonTouch();
          onOpenFieldModal();
        }}
        disabled={!canChangeField}
        aria-label={`Field radar showing ${preset.name}`}
        title={canChangeField ? `${preset.name} — Tap to change field` : preset.name}
        className={`relative h-[62px] w-[62px] lg:h-[86px] lg:w-[86px] rounded-full border-2 border-[#F5B82E]/70 shadow-[0_8px_22px_rgba(2,4,14,0.85)] overflow-hidden transition ${
          canChangeField ? 'hover:scale-105 cursor-pointer' : 'cursor-default'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, #1b8a46 0%, #115e32 62%, #0a3c20 100%)',
        }}
      >
        <svg viewBox="-105 -105 210 210" className="h-full w-full">
          {/* Outer boundary rope */}
          <circle
            cx="0"
            cy="0"
            r="96"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2.5"
          />
          {/* 30-yard inner fielding circle */}
          <circle
            cx="0"
            cy="0"
            r="52"
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="2"
            strokeDasharray="6 5"
          />
          {/* Central pitch rectangle */}
          <rect
            x="-9"
            y="-28"
            width="18"
            height="56"
            rx="3"
            fill="#D6B57C"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.5"
          />
          {/* 11 Live Fielder Dots */}
          {placements.map((f) => {
            const cx = f.x * 86;
            const cy = f.y * 86;
            const fill =
              f.role === 'BOWLER'
                ? '#00E5FF'
                : f.role === 'WK'
                  ? '#FDE047'
                  : '#FFFFFF';
            return (
              <circle
                key={f.id}
                cx={cx}
                cy={cy}
                r={f.role === 'OUTFIELDER' ? 5.2 : 5.8}
                fill={fill}
                stroke="#070B18"
                strokeWidth="1.8"
              />
            );
          })}
        </svg>
      </button>

      {canChangeField ? (
        <button
          type="button"
          onClick={() => {
            soundEngine.playButtonTouch();
            onOpenFieldModal();
          }}
          className="inline-flex items-center gap-1 rounded-md border border-blue-300/45 bg-[#102960]/95 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow hover:border-[#F5B82E] hover:text-[#FDE047] transition whitespace-nowrap"
        >
          <Shield className="h-2.5 w-2.5 text-[#F5B82E]" />
          <span>CHANGE FIELD</span>
        </button>
      ) : (
        <div className="flex flex-col items-center gap-0.5">
          <span className="rounded bg-[#070B18]/85 border border-white/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-200 whitespace-nowrap">
            {preset.name}
          </span>
          {adaptiveTag && (
            <span
              data-adaptive-tag="true"
              className="max-w-[116px] truncate rounded bg-[#08263A]/90 border border-[#00E5FF]/40 px-1.5 py-0.5 text-[7px] font-extrabold uppercase tracking-wider text-[#8FF6FF] shadow"
              title={adaptiveTag}
            >
              {adaptiveTag}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export interface MatchFieldSetupModalProps {
  presetId: FieldPresetId;
  bowlerSide: BowlerSide;
  onSelectPreset: (id: FieldPresetId) => void;
  onClose: () => void;
}

export const MatchFieldSetupModal: React.FC<MatchFieldSetupModalProps> = ({
  presetId,
  bowlerSide,
  onSelectPreset,
  onClose,
}) => {
  const preset = getFieldPreset(presetId);
  const placements = getFieldPlacements(presetId, bowlerSide);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Field Setup Modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-2 sm:p-3"
    >
      <div className="neu-card-highlight w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto neu-scroll p-3 sm:p-5 space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
              Interactive Tactical Fielding
            </div>
            <h2 className="font-display text-xl font-extrabold text-white">
              Set Fielding Preset (11 Players)
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Field Setup"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="neu-inset inline-flex h-8 w-8 items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Preset Cycler < AGGRESSIVE 4 > */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F5B82E]/40 bg-[#070B18]/90 px-3 py-2">
          <button
            type="button"
            aria-label="Previous Field Preset"
            onClick={() => {
              soundEngine.playButtonTouch();
              onSelectPreset(cycleFieldPreset(presetId, -1).id);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:border-[#F5B82E]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-center">
            <div className="font-display text-lg font-extrabold tracking-wider text-[#FDE047]">
              &lt; {preset.name} &gt;
            </div>
            <div className="text-[11px] font-semibold text-slate-300">
              {preset.subtitle}
            </div>
          </div>
          <button
            type="button"
            aria-label="Next Field Preset"
            onClick={() => {
              soundEngine.playButtonTouch();
              onSelectPreset(cycleFieldPreset(presetId, 1).id);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:border-[#F5B82E]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Enlarged Circular Field Diagram + Preset Chips */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-7 flex justify-center">
            <div
              className="relative h-[160px] w-[160px] sm:h-[188px] sm:w-[188px] rounded-full border-2 border-[#F5B82E]/75 shadow-[0_12px_30px_rgba(0,0,0,0.75)]"
              style={{
                background:
                  'radial-gradient(circle at center, #1a8f48 0%, #105c30 65%, #08331c 100%)',
              }}
            >
              <svg viewBox="-110 -110 220 220" className="h-full w-full">
                <circle
                  cx="0"
                  cy="0"
                  r="100"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="2"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="54"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.5"
                  strokeDasharray="6 5"
                />
                <rect
                  x="-9"
                  y="-28"
                  width="18"
                  height="56"
                  rx="3"
                  fill="#D6B57C"
                  stroke="rgba(255,255,255,0.7)"
                  strokeWidth="1.2"
                />
                {placements.map((f) => {
                  const cx = f.x * 88;
                  const cy = f.y * 88;
                  const fill =
                    f.role === 'BOWLER'
                      ? '#00E5FF'
                      : f.role === 'WK'
                        ? '#FDE047'
                        : '#FFFFFF';
                  return (
                    <g key={f.id}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5.2}
                        fill={fill}
                        stroke="#070B18"
                        strokeWidth="1.6"
                      />
                      <text
                        x={cx}
                        y={cy - 7}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="6.5"
                        fontWeight="700"
                      >
                        {f.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="sm:col-span-5 space-y-1.5">
            {FIELD_PRESETS.map((p) => {
              const active = p.id === presetId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSelectPreset(p.id);
                  }}
                  className={`w-full rounded-xl border px-3 py-1.5 text-left transition ${
                    active
                      ? 'border-[#F5B82E] bg-[#F5B82E]/20 text-[#FDE047]'
                      : 'border-white/15 bg-black/40 text-slate-200 hover:border-white/35'
                  }`}
                >
                  <div className="text-[11px] font-extrabold">{p.name}</div>
                  <div className="text-[9.5px] text-slate-400">{p.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold"
          >
            Apply Field Setup
          </button>
        </div>
      </div>
    </div>
  );
};
