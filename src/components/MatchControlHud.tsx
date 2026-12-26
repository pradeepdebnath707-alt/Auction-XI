import React, { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  ListOrdered,
  ArrowLeftRight,
  Pause,
  StepForward,
  Zap,
} from 'lucide-react';
import {
  angleFromVector,
  BowlerSide,
  FIELD_PRESETS,
  FielderPlacement,
  FieldPresetId,
  getTimingSweetSpotHalfWidth,
  resolvePitchTargetZone,
  resolveShotSector,
  SHOT_DIRECTION_SECTORS,
  ShotPowerMode,
  TimingZone,
} from '../engine/interactiveMatchEngine';
import { BowlingStyle, DeliveryType, DifficultyLevel } from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { MatchFieldRadar } from './MatchFieldRadar';
import { InteractiveCanvasPhase } from './MatchPitchCanvas';

const BatterIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
    <circle cx="15" cy="6.5" r="2.6" fill="currentColor" />
    <path
      d="M11 11.5C11 10.1 12.2 9.2 13.7 9.2H16.6C18.1 9.2 19.2 10.2 19.2 11.6V17.4L21.4 25.5H18.4L16.3 19.5L13.4 25.5H10.4L12.6 18.2V11.5Z"
      fill="currentColor"
    />
    <path
      d="M18.8 11.4L25.8 5.2L27.2 6.8L20.1 13.4"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

const BowlerIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
    <circle cx="16.5" cy="6.5" r="2.6" fill="currentColor" />
    <path
      d="M13 11.5C13 10.2 14.2 9.3 15.8 9.3H17.8C19.3 9.3 20.4 10.4 20.1 12L18.5 18.4L22.8 25.4H19.6L16 20.2L12.2 25.4H9.1L13.5 17.8L13 11.5Z"
      fill="currentColor"
    />
    <path
      d="M19.5 10.8L24.5 4.8"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="25.6" cy="4.2" r="1.8" fill="#F43F5E" />
  </svg>
);

export interface MatchControlHudProps {
  userSide: 'BATTING' | 'BOWLING' | null;
  interactivePhase: InteractiveCanvasPhase;
  awaitingBowlerPick: boolean;
  isDisabled: boolean;
  difficulty?: DifficultyLevel;
  isFreeHit?: boolean;

  // Field Radar
  fieldPresetId: FieldPresetId;
  dynamicFieldPlacements?: FielderPlacement[] | null;
  botAdaptivePlanTag?: string | null;
  bowlerSide: BowlerSide;
  onChangeBowlerSide: (side: BowlerSide) => void;
  onOpenFieldModal: () => void;

  // Batting Controls
  creaseOffset: number; // -1..1
  onChangeCreaseOffset: (offset: number) => void;
  shotAngleDeg: number;
  onChangeShotAngle: (deg: number) => void;
  selectedPowerMode: ShotPowerMode;
  onTriggerShot: (powerMode: ShotPowerMode) => void;
  superHitReady: boolean;
  superHitUsed: boolean;
  shotProbabilities: Record<string, number>;
  timingNeedleRef: React.RefObject<HTMLDivElement | null>;
  lastTimingFeedback: { zone: TimingZone; label: string } | null;

  // Running Between Wickets
  runningHudActive: boolean;
  runningRunsDisplay: number;
  runningStatusLabel: string;
  runnerDotARef: React.RefObject<HTMLDivElement | null>;
  runnerDotBRef: React.RefObject<HTMLDivElement | null>;
  throwWarningActive: boolean;
  onTapRun: () => void;
  onTapCancelRun: () => void;

  // Bowling Controls
  bowlingStyle: BowlingStyle;
  bowlTargetX: number; // -1..1
  bowlTargetY01: number; // 0..1
  onChangeBowlTarget: (x: number, y01: number) => void;
  swingAngleDeg: number;
  onChangeSwingAngle: (deg: number) => void;
  speedNeedleRef: React.RefObject<HTMLDivElement | null>;
  speedReadoutRef: React.RefObject<HTMLSpanElement | null>;
  selectedDeliveryLabel: string;
  selectedDeliveryExecPct: number;
  onReleaseBowl: () => void;
  allowedDeliveries: ReadonlyArray<{ id: DeliveryType; shortLabel: string }>;
  selectedDeliveryId: DeliveryType | null;
  onSelectDeliveryId: (id: DeliveryType) => void;

  // Over & Sim Quick Bar
  overBallSlots: Array<{ label: string; filled: boolean }>;
  overRuns: number;
  speed: '0.50X' | '0.75X' | 'PAUSED';
  onSetSpeed: (s: '0.50X' | '0.75X' | 'PAUSED') => void;
  onNextBall: () => void;
  onInstantResult: () => void;
  canChangeBattingOrder: boolean;
  onOpenOrderModal: () => void;
  canTriggerImpactSub: boolean;
  onOpenImpactSubModal: () => void;
  canTriggerBlazeOver?: boolean;
  blazeOverActive?: boolean;
  onTriggerBlazeOver?: () => void;

  // Compact matchup labels for top-right bowling HUD
  bowlerLabel: string;
  bowlerFigures: string;
  strikerLabel: string;
  strikerFigures: string;
}

function ballDotClass(symbol: string): string {
  if (symbol === 'W') return 'border-rose-400 bg-rose-600/60 text-rose-100';
  if (symbol === '6') return 'border-[#F5B82E] bg-[#F5B82E]/40 text-[#FDE047]';
  if (symbol === '4') return 'border-[#00E5FF] bg-[#00E5FF]/35 text-[#E0FCFF]';
  if (symbol === 'WD') return 'border-amber-400 bg-amber-500/30 text-amber-200';
  if (symbol === 'NB') return 'border-rose-400 bg-amber-600/45 text-[#FDE047]';
  if (symbol === '0') return 'border-white/20 bg-black/60 text-slate-400';
  return 'border-white/35 bg-white/15 text-white';
}

const DELIVERY_SHORT_CODE: Record<DeliveryType, string> = {
  // Pace Bowlers
  OUTSWINGER: 'OUT',
  INSWINGER: 'IN',
  YORKER: 'YRK',
  BOUNCER: 'BNC',
  OFF_CUTTER: 'SLW',
  KNUCKLE_BALL: 'KNK',
  // Spin Bowlers
  STOCK_SPIN: 'STK',
  GOOGLY_DOOSRA: 'GGL',
  CARROM_BALL: 'CRM',
  ARM_BALL: 'ARM',
  FLIGHTED: 'FLT',
  FLAT_DART: 'DRT',
};

export const MatchControlHud: React.FC<MatchControlHudProps> = ({
  userSide,
  interactivePhase,
  awaitingBowlerPick,
  isDisabled,
  difficulty = 'PRO',
  isFreeHit = false,
  fieldPresetId,
  dynamicFieldPlacements = null,
  botAdaptivePlanTag = null,
  bowlerSide,
  onChangeBowlerSide,
  onOpenFieldModal,
  creaseOffset,
  onChangeCreaseOffset,
  shotAngleDeg,
  onChangeShotAngle,
  selectedPowerMode,
  onTriggerShot,
  superHitReady,
  superHitUsed,
  shotProbabilities,
  timingNeedleRef,
  lastTimingFeedback,
  runningHudActive,
  runningRunsDisplay,
  runningStatusLabel,
  runnerDotARef,
  runnerDotBRef,
  throwWarningActive,
  onTapRun,
  onTapCancelRun,
  bowlingStyle,
  bowlTargetX,
  bowlTargetY01,
  onChangeBowlTarget,
  swingAngleDeg,
  onChangeSwingAngle,
  speedNeedleRef,
  speedReadoutRef,
  selectedDeliveryLabel,
  selectedDeliveryExecPct,
  onReleaseBowl,
  allowedDeliveries,
  selectedDeliveryId,
  onSelectDeliveryId,
  overBallSlots,
  overRuns,
  speed,
  onSetSpeed,
  onNextBall,
  onInstantResult,
  canChangeBattingOrder,
  onOpenOrderModal,
  canTriggerImpactSub,
  onOpenImpactSubModal,
  canTriggerBlazeOver = false,
  blazeOverActive = false,
  onTriggerBlazeOver,
  bowlerLabel,
  bowlerFigures,
  strikerLabel,
  strikerFigures,
}) => {
  const shotWheelRef = useRef<HTMLDivElement | null>(null);
  const swingWheelRef = useRef<HTMLDivElement | null>(null);
  const pitchPadRef = useRef<HTMLDivElement | null>(null);

  const handleWheelPointer = (
    e: React.PointerEvent<HTMLDivElement>,
    ref: React.RefObject<HTMLDivElement | null>,
    onAngle: (deg: number) => void,
  ) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 5) return;
    onAngle(angleFromVector(dx, dy));
  };

  const handlePitchPadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = pitchPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    // Top of pitch pad = SHORT (1), Bottom of pitch pad = YORKER (0)
    const ny01 = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    onChangeBowlTarget(nx, ny01);
  };

  const activeSector = resolveShotSector(shotAngleDeg);
  const shotKnobRad = (shotAngleDeg * Math.PI) / 180;
  const shotKnobLeftPct = 50 + Math.sin(shotKnobRad) * 19;
  const shotKnobTopPct = 50 - Math.cos(shotKnobRad) * 19;

  const swingKnobRad = (swingAngleDeg * Math.PI) / 180;
  const swingKnobLeftPct = 50 + Math.sin(swingKnobRad) * 20;
  const swingKnobTopPct = 50 - Math.cos(swingKnobRad) * 20;

  const pitchZone = resolvePitchTargetZone(bowlTargetY01);

  const isAiming = interactivePhase === 'AIMING' && !awaitingBowlerPick && !isDisabled;

  const powerCircles: Array<{
    mode: ShotPowerMode;
    label: string;
    probKey: string;
    ringClass: string;
    activeClass: string;
  }> = [
    {
      mode: 'DEFENSIVE',
      label: 'DEFENSIVE',
      probKey: 'DEFEND',
      ringClass: 'border-emerald-400 text-emerald-100',
      activeClass: 'bg-emerald-950/90 shadow-[0_0_16px_rgba(52,211,153,0.45)]',
    },
    {
      mode: 'STROKE',
      label: 'STROKE',
      probKey: 'FOUR',
      ringClass: 'border-[#00E5FF] text-[#E0FCFF]',
      activeClass: 'bg-[#0F295C]/95 shadow-[0_0_16px_rgba(0,229,255,0.45)]',
    },
    {
      mode: 'LOFT',
      label: 'LOFT',
      probKey: 'SIX',
      ringClass: 'border-[#F5B82E] text-[#FDE047]',
      activeClass: 'bg-[#2C1D12]/95 shadow-[0_0_18px_rgba(245,184,46,0.5)]',
    },
  ];

  const activePresetLabel =
    FIELD_PRESETS.find((p) => p.id === fieldPresetId)?.name ?? 'BALANCED';

  return (
    <div className="pointer-events-none box-border relative z-20 w-full max-w-full h-full flex-1 min-h-0 flex flex-col justify-between overflow-hidden px-1.5 lg:px-3 pt-0.5 pb-1">
      {/* UPPER PERIMETER ROW: TOP-LEFT RADAR + TOP-RIGHT TIMING BAR / MATCHUP */}
      <div className="flex items-start justify-between gap-2">
        {/* TOP-LEFT: Field Radar Mini-Map + Move Batsman / Bowler Side */}
        <div className="flex flex-col items-start gap-1 lg:gap-1.5">
          <div className="flex items-start gap-2">
            <MatchFieldRadar
              presetId={fieldPresetId}
              bowlerSide={bowlerSide}
              canChangeField={userSide === 'BOWLING' && !isDisabled}
              onOpenFieldModal={onOpenFieldModal}
              dynamicPlacements={dynamicFieldPlacements}
              adaptiveTag={botAdaptivePlanTag}
            />

            {/* Compact Over Tracker Pills next to Radar on wider screens */}
            <div className="pointer-events-auto hidden md:flex items-center gap-1 rounded-xl border border-blue-400/25 bg-[#070B18]/88 px-2 py-1 shadow-lg">
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-300 mr-0.5">
                OV
              </span>
              {overBallSlots.map((slot, idx) => (
                <span
                  key={`hud-ov-${idx}`}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono-num text-[9px] font-extrabold ${
                    slot.filled ? ballDotClass(slot.label) : 'border-dashed border-white/20 text-slate-500'
                  }`}
                >
                  {slot.filled ? slot.label : '·'}
                </span>
              ))}
              <span className="ml-1 font-mono-num text-[10px] font-extrabold text-[#F5B82E]">
                {overRuns}r
              </span>
            </div>
          </div>

          {/* MID-LEFT WIDGET: MOVE BATSMAN or CHANGE BOWLER SIDE */}
          {!isDisabled && userSide === 'BATTING' && (
            <div
              aria-label="Move Batsman Crease Control"
              className="pointer-events-auto flex items-center gap-1 rounded-xl border border-blue-400/35 bg-[#070B18]/90 px-1.5 py-1 shadow-lg"
            >
              <button
                type="button"
                aria-label="Move Batsman Left"
                disabled={!isAiming}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onChangeCreaseOffset(Math.max(-1, Number((creaseOffset - 0.35).toFixed(2))));
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:border-[#00E5FF] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex flex-col items-center px-1">
                <BatterIcon className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span className="text-[7.5px] font-extrabold uppercase tracking-wider text-slate-200 leading-none mt-0.5">
                  MOVE BATSMAN
                </span>
              </div>
              <button
                type="button"
                aria-label="Move Batsman Right"
                disabled={!isAiming}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onChangeCreaseOffset(Math.min(1, Number((creaseOffset + 0.35).toFixed(2))));
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:border-[#00E5FF] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!isDisabled && userSide === 'BOWLING' && (
            <div
              aria-label="Change Bowler Side Control"
              className="pointer-events-auto flex items-center gap-1 rounded-xl border border-blue-400/35 bg-[#070B18]/90 px-1.5 py-1 shadow-lg"
            >
              <button
                type="button"
                aria-label="Bowl Over the Wicket"
                disabled={!isAiming}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onChangeBowlerSide('OVER');
                }}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border text-white transition ${
                  bowlerSide === 'OVER'
                    ? 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047]'
                    : 'border-white/20 bg-white/10'
                }`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex flex-col items-center px-1">
                <BowlerIcon className="h-3.5 w-3.5 text-[#F5B82E]" />
                <span className="text-[7.5px] font-extrabold uppercase tracking-wider text-slate-200 leading-none mt-0.5">
                  {bowlerSide === 'OVER' ? 'OVER WKT' : 'ROUND WKT'}
                </span>
              </div>
              <button
                type="button"
                aria-label="Bowl Round the Wicket"
                disabled={!isAiming}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onChangeBowlerSide('ROUND');
                }}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border text-white transition ${
                  bowlerSide === 'ROUND'
                    ? 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047]'
                    : 'border-white/20 bg-white/10'
                }`}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: BATTING TIMING BAR OR BOWLING MATCHUP PILL */}
        <div className="flex flex-col items-end gap-1.5">
          {!isDisabled && userSide === 'BATTING' && (
            <div
              aria-label="Timing Meter"
              className={`pointer-events-auto w-[184px] sm:w-[228px] rounded-xl border bg-[#070B18]/90 px-2.5 py-1.5 shadow-lg space-y-1 ${
                isFreeHit
                  ? 'border-[#FDE047]/80 shadow-[0_0_16px_rgba(245,184,46,0.4)]'
                  : 'border-blue-400/35'
              }`}
            >
              <div className="flex items-center justify-between text-[8.5px] font-extrabold uppercase tracking-wider">
                <span className="text-rose-400">EARLY</span>
                <span className="text-[#FDE047]">
                  {isFreeHit ? 'FREE HIT!' : 'PERFECT'}
                </span>
                <span className="text-rose-400">LATE</span>
              </div>
              <div className="relative h-3 w-full rounded-full border border-white/20 bg-[#05060E] overflow-hidden [contain:strict]">
                {/* Red - Gold/Emerald Sweet Spot - Red (scales with difficulty + Free Hit boost) */}
                {(() => {
                  const sweetHalfPct = getTimingSweetSpotHalfWidth(difficulty, isFreeHit) * 100;
                  const gStart = Math.max(8, 50 - sweetHalfPct);
                  const gEnd = Math.min(92, 50 + sweetHalfPct);
                  const rInnerStart = Math.max(4, gStart - 10);
                  const rInnerEnd = Math.min(96, gEnd + 10);
                  return (
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(90deg, rgba(225,29,72,0.72) 0%, rgba(225,29,72,0.32) ${rInnerStart.toFixed(1)}%, rgba(16,185,129,0.82) ${gStart.toFixed(1)}%, rgba(253,224,71,0.95) 50%, rgba(16,185,129,0.82) ${gEnd.toFixed(1)}%, rgba(225,29,72,0.32) ${rInnerEnd.toFixed(1)}%, rgba(225,29,72,0.72) 100%)`,
                      }}
                    />
                  );
                })()}
                {/* Center sweet-spot notch */}
                <div className="absolute inset-y-0 left-1/2 w-[2px] -ml-[1px] bg-white/70" />
                {/* Oscillating 60FPS needle */}
                <div
                  ref={timingNeedleRef}
                  className="absolute inset-y-0 w-2 -ml-1 rounded-full bg-white shadow-[0_0_8px_#FDE047]"
                  style={{ left: '50%' }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] font-bold">
                <span className="text-slate-300 truncate max-w-[110px]">
                  {bowlerLabel} · {bowlerFigures}
                </span>
                {lastTimingFeedback ? (
                  <span
                    className={`font-extrabold ${
                      lastTimingFeedback.zone === 'PERFECT'
                        ? 'text-[#FDE047]'
                        : 'text-rose-300'
                    }`}
                  >
                    {lastTimingFeedback.label}
                  </span>
                ) : (
                  <span className="text-[#00E5FF]">AIM &amp; TAP SHOT</span>
                )}
              </div>
            </div>
          )}

          {!isDisabled && userSide === 'BOWLING' && (
            <div className="pointer-events-auto flex flex-col items-end gap-1 max-w-[208px] sm:max-w-[248px]">
              <div
                aria-label="Matchup Summary"
                className="w-full rounded-xl border border-[#F5B82E]/35 bg-[#070B18]/90 px-2 py-1 shadow-lg text-right space-y-0.5"
              >
                <div className="text-[9.5px] sm:text-[10px] font-extrabold text-white truncate">
                  {bowlerLabel} <span className="font-mono-num text-[#00E5FF]">{bowlerFigures}</span>
                </div>
                <div className="text-[9px] sm:text-[9.5px] font-semibold text-slate-300 truncate">
                  vs {strikerLabel} <span className="font-mono-num text-[#FDE047]">{strikerFigures}</span>
                </div>
                <div className="text-[8px] sm:text-[8.5px] font-bold uppercase tracking-wider text-purple-200 truncate">
                  {activePresetLabel} · {selectedDeliveryLabel} ({selectedDeliveryExecPct}%)
                </div>
              </div>

              {/* Compact Short-Form Delivery Pills (Upper-Right, Zero Overflow) */}
              <div
                role="radiogroup"
                aria-label="Bowling Delivery Type Selector"
                data-delivery-selector="true"
                className="flex flex-wrap justify-end gap-1 w-full rounded-xl border border-blue-400/35 bg-[#070B18]/92 p-1 shadow-lg box-border"
              >
                {allowedDeliveries.map((del) => {
                  const active = selectedDeliveryId === del.id;
                  const shortCode = DELIVERY_SHORT_CODE[del.id] ?? del.shortLabel.slice(0, 3).toUpperCase();
                  return (
                    <button
                      key={del.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={del.shortLabel}
                      title={del.shortLabel}
                      disabled={!isAiming}
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        onSelectDeliveryId(del.id);
                      }}
                      className={`min-w-[34px] rounded-md border px-1 py-1 text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 transition disabled:opacity-45 ${
                        active
                          ? 'border-[#FDE047] bg-[#F5B82E]/30 text-[#FDE047] ring-1 ring-[#FDE047] shadow-[0_0_10px_rgba(245,184,46,0.6)]'
                          : 'border-white/15 bg-black/55 text-slate-200 hover:border-sky-300/65 hover:text-white'
                      }`}
                    >
                      {shortCode}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* LOWER PERIMETER ROW: BOTTOM-LEFT WHEEL/TARGET + BOTTOM-CENTER SIM/RUNNING + BOTTOM-RIGHT POWER/SPEEDOMETER */}
      {!isDisabled && (
        <div className="flex items-end justify-between gap-2 pb-0.5 [@media(min-height:381px)]:pb-1">
          {/* BOTTOM-LEFT: RUN button during chase OR 8-Way Shot Wheel (Bat) OR Pitch Target + Swing Wheel (Bowl) */}
          {runningHudActive && userSide === 'BATTING' ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onTapRun();
              }}
              aria-label="Run between wickets"
              className="pointer-events-auto h-[54px] w-[104px] lg:h-[68px] lg:w-[132px] rounded-2xl border-2 border-[#FDE047] bg-gradient-to-br from-[#FDE047] via-[#F5B82E] to-[#B45309] text-[#070812] font-display text-xl lg:text-2xl font-extrabold tracking-widest shadow-[0_0_26px_rgba(245,184,46,0.75)] active:scale-95 transition flex flex-col items-center justify-center leading-none"
            >
              <span>RUN</span>
              <span className="text-[8.5px] lg:text-[9px] font-sans font-extrabold uppercase tracking-wider mt-0.5">
                PUSH +1
              </span>
            </button>
          ) : userSide === 'BATTING' ? (
            <div className="pointer-events-auto flex items-end gap-2 shrink-0 pb-1.5">
              <div
                ref={shotWheelRef}
                role="slider"
                aria-label="8-Way Shot Direction Wheel"
                aria-valuetext={activeSector.label}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleWheelPointer(e, shotWheelRef, onChangeShotAngle);
                }}
                onPointerMove={(e) => {
                  if (e.buttons !== 1 && e.pointerType === 'mouse') return;
                  handleWheelPointer(e, shotWheelRef, onChangeShotAngle);
                }}
                className="relative h-[86px] w-[86px] lg:h-[112px] lg:w-[112px] rounded-full border-2 border-blue-400/50 bg-[#070B18]/90 shadow-[0_10px_28px_rgba(2,4,14,0.85)] touch-none select-none cursor-crosshair flex items-center justify-center"
              >
                {/* 8 Directional Compass Ticks */}
                {SHOT_DIRECTION_SECTORS.map((sec) => {
                  const rad = (sec.angleDeg * Math.PI) / 180;
                  const leftPct = 50 + Math.sin(rad) * 39;
                  const topPct = 50 - Math.cos(rad) * 39;
                  const active = sec.id === activeSector.id;
                  return (
                    <span
                      key={sec.id}
                      style={{
                        left: `${leftPct.toFixed(1)}%`,
                        top: `${topPct.toFixed(1)}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 text-[6.5px] lg:text-[7.5px] font-extrabold leading-none pointer-events-none ${
                        active ? 'text-[#FDE047]' : 'text-slate-400'
                      }`}
                    >
                      {sec.shortLabel}
                    </span>
                  );
                })}
                {/* Inner Ring */}
                <div className="h-[44%] w-[44%] rounded-full border border-white/15 bg-black/45 pointer-events-none" />
                {/* Red Draggable Center Thumbstick */}
                <div
                  className="absolute h-4 w-4 lg:h-5 lg:w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gradient-to-br from-rose-500 to-rose-700 shadow-[0_0_14px_rgba(244,63,94,0.8)] pointer-events-none transition-[left,top] duration-75"
                  style={{
                    left: `${shotKnobLeftPct.toFixed(1)}%`,
                    top: `${shotKnobTopPct.toFixed(1)}%`,
                  }}
                />
                <span className="absolute -bottom-2.5 rounded-full border border-[#F5B82E]/70 bg-[#070B18] px-2 py-0.5 text-[7.5px] lg:text-[8.5px] font-extrabold uppercase tracking-wider text-[#FDE047] whitespace-nowrap shadow">
                  {activeSector.label}
                </span>
              </div>
            </div>
          ) : userSide === 'BOWLING' ? (
            <div className="pointer-events-auto flex items-end gap-2 shrink-0">
              {/* Pitch Target Pad with Red Target Ring ◎ */}
              <div className="flex flex-col items-center gap-1">
                <div
                  ref={pitchPadRef}
                  aria-label="Pitch Target Zone Pad"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    handlePitchPadPointer(e);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
                    handlePitchPadPointer(e);
                  }}
                  className="relative h-[54px] w-[48px] [@media(min-height:381px)]:h-[74px] [@media(min-height:381px)]:w-[54px] lg:h-[98px] lg:w-[68px] rounded-lg border-2 border-[#F5B82E]/55 bg-gradient-to-b from-[#9c7d50] to-[#c4a46d] shadow-[0_8px_22px_rgba(2,4,14,0.85)] touch-none cursor-crosshair overflow-hidden"
                >
                  {/* Zone Guidelines */}
                  <div className="absolute inset-x-0 top-[22%] border-t border-dashed border-white/35" />
                  <div className="absolute inset-x-0 top-[52%] border-t border-dashed border-white/35" />
                  <div className="absolute inset-x-0 bottom-[22%] border-t border-white/75" />
                  <span className="absolute top-0.5 left-1 text-[6px] lg:text-[6.5px] font-extrabold text-black/70">
                    SHORT
                  </span>
                  <span className="absolute bottom-0.5 left-1 text-[6px] lg:text-[6.5px] font-extrabold text-black/70">
                    YORKER
                  </span>

                  {/* Glowing Red Target Ring ◎ */}
                  <div
                    className="absolute h-4 w-4 lg:h-5 lg:w-5 -ml-2 -mt-2 lg:-ml-2.5 lg:-mt-2.5 rounded-full border-2 border-rose-500 bg-rose-500/30 shadow-[0_0_10px_rgba(244,63,94,0.9)] flex items-center justify-center pointer-events-none"
                    style={{
                      left: `${((bowlTargetX + 1) * 50).toFixed(1)}%`,
                      top: `${((1 - bowlTargetY01) * 100).toFixed(1)}%`,
                    }}
                  >
                    <div className="h-1.5 w-1.5 rounded-full bg-[#FDE047]" />
                  </div>
                </div>
                <span className="rounded bg-[#070B18]/90 border border-white/15 px-1.5 py-0.5 text-[7.5px] lg:text-[8px] font-extrabold uppercase text-rose-300">
                  {pitchZone}
                </span>
              </div>

              {/* 8-Way Swing / Spin Direction Wheel */}
              <div className="flex flex-col items-center gap-0.5 lg:gap-1">
                <div
                  ref={swingWheelRef}
                  aria-label="8-Way Swing and Spin Wheel"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    handleWheelPointer(e, swingWheelRef, onChangeSwingAngle);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
                    handleWheelPointer(e, swingWheelRef, onChangeSwingAngle);
                  }}
                  className="relative h-[56px] w-[56px] [@media(min-height:381px)]:h-[74px] [@media(min-height:381px)]:w-[74px] lg:h-[96px] lg:w-[96px] rounded-full border-2 border-purple-300/45 bg-[#070B18]/90 shadow-[0_8px_22px_rgba(2,4,14,0.85)] touch-none cursor-crosshair flex items-center justify-center"
                >
                  <div className="h-[46%] w-[46%] rounded-full border border-white/15 bg-black/45 pointer-events-none" />
                  <span className="absolute top-1 text-[6px] lg:text-[6.5px] font-extrabold text-slate-300 pointer-events-none">
                    {bowlingStyle === 'SPIN' ? 'FLIGHT' : 'STR'}
                  </span>
                  <span className="absolute right-1 text-[6px] lg:text-[6.5px] font-extrabold text-slate-300 pointer-events-none">
                    {bowlingStyle === 'SPIN' ? 'GOOG' : 'OUT'}
                  </span>
                  <span className="absolute left-1 text-[6px] lg:text-[6.5px] font-extrabold text-slate-300 pointer-events-none">
                    {bowlingStyle === 'SPIN' ? 'TURN' : 'IN'}
                  </span>
                  <span className="absolute bottom-1 text-[6px] lg:text-[6.5px] font-extrabold text-slate-300 pointer-events-none">
                    CUT
                  </span>
                  <div
                    className="absolute h-4 w-4 lg:h-5 lg:w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gradient-to-br from-rose-500 to-amber-500 shadow-[0_0_12px_rgba(244,63,94,0.8)] pointer-events-none"
                    style={{
                      left: `${swingKnobLeftPct.toFixed(1)}%`,
                      top: `${swingKnobTopPct.toFixed(1)}%`,
                    }}
                  />
                </div>
                <span className="rounded bg-[#070B18]/90 border border-white/15 px-1.5 py-0.5 text-[7.5px] lg:text-[8px] font-extrabold uppercase text-[#00E5FF]">
                  {bowlingStyle === 'SPIN' ? 'SPIN WHEEL' : 'SWING WHEEL'}
                </span>
              </div>
            </div>
          ) : (
            <div />
          )}

          {/* BOTTOM-CENTER: RUNNING BETWEEN WICKETS MINI-BAR OR SIM CONTROLS */}
          {runningHudActive && userSide === 'BATTING' ? (
            <div
              aria-label="Running Between Wickets Crease Strip"
              className={`pointer-events-auto flex-1 max-w-[300px] rounded-2xl border px-3 py-2 shadow-2xl space-y-1.5 ${
                throwWarningActive
                  ? 'border-rose-400 bg-rose-950/92'
                  : 'border-[#F5B82E]/55 bg-[#070B18]/92'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                <span className={throwWarningActive ? 'text-rose-300' : 'text-[#FDE047]'}>
                  {throwWarningActive ? 'THROW COMING IN!' : runningStatusLabel}
                </span>
                <span className="font-mono-num text-white">
                  RUNS: {runningRunsDisplay}
                </span>
              </div>
              {/* 22-Yard Mini Crease Track + 2 Moving Batter Dots */}
              <div className="relative h-5 w-full rounded-lg border border-white/25 bg-[#c4a46d]/85 px-2 flex items-center">
                <div className="absolute left-3 inset-y-0 border-l-2 border-white" />
                <div className="absolute right-3 inset-y-0 border-r-2 border-white" />
                <div
                  ref={runnerDotARef}
                  className="absolute top-1 h-3 w-3 -ml-1.5 rounded-full border border-white bg-[#F5B82E] shadow"
                  style={{ left: '10%' }}
                />
                <div
                  ref={runnerDotBRef}
                  className="absolute bottom-1 h-3 w-3 -ml-1.5 rounded-full border border-white bg-[#00E5FF] shadow"
                  style={{ left: '90%' }}
                />
              </div>
            </div>
          ) : (
            <div className="pointer-events-auto hidden sm:flex flex-nowrap items-center gap-1 rounded-xl border border-blue-400/25 bg-[#070B18]/88 px-2 py-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onSetSpeed('PAUSED');
                  onNextBall();
                }}
                className="inline-flex h-6 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2 text-[9px] font-extrabold text-white hover:bg-white/20"
              >
                <StepForward className="h-3 w-3 text-[#00E5FF]" />
                <span>Next</span>
              </button>

              <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/15 bg-black/45 p-0.5">
                <button
                  type="button"
                  aria-label="Set speed 0.50x"
                  aria-pressed={speed === '0.50X'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSetSpeed('0.50X');
                  }}
                  className={`rounded px-1.5 py-0.5 font-mono-num tabular-nums text-[9px] font-extrabold ${
                    speed === '0.50X' ? 'bg-[#00E5FF] text-[#070812]' : 'text-slate-300'
                  }`}
                >
                  0.50x
                </button>
                <button
                  type="button"
                  aria-label="Set speed 0.75x"
                  aria-pressed={speed === '0.75X'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSetSpeed('0.75X');
                  }}
                  className={`rounded px-1.5 py-0.5 font-mono-num tabular-nums text-[9px] font-extrabold ${
                    speed === '0.75X' ? 'bg-[#F5B82E] text-[#070812]' : 'text-slate-300'
                  }`}
                >
                  0.75x
                </button>
                <button
                  type="button"
                  aria-label="Pause simulation"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSetSpeed('PAUSED');
                  }}
                  className={`rounded px-1 py-0.5 text-[9px] font-extrabold ${
                    speed === 'PAUSED' ? 'bg-white/25 text-white' : 'text-slate-300'
                  }`}
                >
                  <Pause className="h-3 w-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={onInstantResult}
                aria-label="Instant finish current innings"
                title="Finishes only the current innings and pauses at the break"
                data-live-instant-innings="true"
                className="inline-flex h-6 items-center gap-1 rounded-lg border border-[#F5B82E]/50 bg-[#F5B82E]/20 px-2 text-[9px] font-extrabold text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#070812] whitespace-nowrap"
              >
                <FastForward className="h-3 w-3" />
                <span>Instant</span>
              </button>

              {canChangeBattingOrder && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSetSpeed('PAUSED');
                    onOpenOrderModal();
                  }}
                  className="inline-flex h-6 items-center gap-1 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2 text-[9px] font-extrabold text-[#E0FCFF] hover:bg-[#00E5FF] hover:text-[#070812]"
                >
                  <ListOrdered className="h-3 w-3" />
                  <span>Order</span>
                </button>
              )}

              {canTriggerImpactSub && (
                <button
                  type="button"
                  data-trigger-impact-sub="true"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    onSetSpeed('PAUSED');
                    onOpenImpactSubModal();
                  }}
                  className="inline-flex h-6 items-center gap-1 rounded-lg border border-emerald-400/55 bg-emerald-500/15 px-2 text-[9px] font-extrabold text-emerald-200 hover:bg-emerald-400 hover:text-[#070812]"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>Impact</span>
                </button>
              )}

              {(canTriggerBlazeOver || blazeOverActive) && (
                <button
                  type="button"
                  data-trigger-blaze-over="true"
                  disabled={blazeOverActive}
                  onClick={() => onTriggerBlazeOver?.()}
                  className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[9px] font-extrabold uppercase tracking-wide ${
                    blazeOverActive
                      ? 'border-orange-400 bg-orange-500/30 text-[#FDE047] shadow-[0_0_12px_rgba(249,115,22,0.45)]'
                      : 'border-[#F5B82E]/65 bg-[#F5B82E]/18 text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#070812]'
                  }`}
                >
                  <span>{blazeOverActive ? '🔥 BLAZE ACTIVE' : '🔥 BLAZE OVER'}</span>
                </button>
              )}
            </div>
          )}

          {/* BOTTOM-RIGHT: CANCEL (running) OR 3-Circle Shot Power Selector (Bat) OR Vertical Speedometer + OK (Bowl) */}
          {runningHudActive && userSide === 'BATTING' ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onTapCancelRun();
              }}
              aria-label="Cancel run and return to crease"
              className="pointer-events-auto h-[54px] w-[104px] lg:h-[68px] lg:w-[132px] rounded-2xl border-2 border-[#00E5FF] bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#0F295C] text-white font-display text-xl lg:text-2xl font-extrabold tracking-widest shadow-[0_0_24px_rgba(37,99,235,0.7)] active:scale-95 transition flex flex-col items-center justify-center leading-none"
            >
              <span>CANCEL</span>
              <span className="text-[8.5px] lg:text-[9px] font-sans font-extrabold uppercase tracking-wider text-blue-100 mt-0.5">
                TURN BACK
              </span>
            </button>
          ) : userSide === 'BATTING' ? (
            <div
              aria-label="Shot Power Selector"
              className="pointer-events-auto flex items-end gap-1.5 lg:gap-2 shrink-0"
            >
              {powerCircles.map((btn) => {
                const hitPct = shotProbabilities[btn.probKey] ?? 55;
                const active = selectedPowerMode === btn.mode;
                return (
                  <button
                    key={btn.mode}
                    type="button"
                    disabled={!isAiming}
                    onClick={() => onTriggerShot(btn.mode)}
                    className={`relative rcpl-circular-node h-[48px] w-[48px] lg:h-[60px] lg:w-[60px] flex flex-col items-center justify-center text-center disabled:opacity-45 ${btn.ringClass} ${btn.activeClass} ${
                      active ? 'ring-2 ring-white/80' : ''
                    }`}
                  >
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-white/25 bg-[#070B18] px-1.5 font-mono-num text-[7.5px] lg:text-[8.5px] font-extrabold text-white">
                      {hitPct}%
                    </span>
                    <span className="text-[7.5px] lg:text-[9px] font-extrabold tracking-tight leading-none">
                      {btn.label}
                    </span>
                  </button>
                );
              })}

              {superHitReady && !superHitUsed && (
                <button
                  type="button"
                  disabled={!isAiming}
                  onClick={() => onTriggerShot('SUPER_HIT')}
                  aria-label="Super Hit Power Shot"
                  className="relative rcpl-circular-node h-[50px] w-[50px] lg:h-[62px] lg:w-[62px] flex flex-col items-center justify-center text-center border-[#FDE047] bg-gradient-to-br from-[#FDE047]/35 to-[#92400E]/85 text-[#FDE047] shadow-[0_0_20px_rgba(245,184,46,0.65)] disabled:opacity-45"
                >
                  <Zap className="h-3 w-3 lg:h-3.5 lg:w-3.5 fill-current" />
                  <span className="text-[7px] lg:text-[7.5px] font-extrabold leading-none mt-0.5">
                    SUPER
                  </span>
                </button>
              )}
            </div>
          ) : userSide === 'BOWLING' ? (
            <div className="pointer-events-auto flex items-end gap-1.5 pr-1 shrink-0 box-border">
              {/* Compact Vertical Bowling Speedometer (Fits inside Android 16:9 frame) */}
              <div
                aria-label="Bowling Speedometer"
                data-speedometer="true"
                className="flex flex-col items-center gap-0.5 rounded-xl border border-blue-400/35 bg-[#070B18]/92 px-1.5 py-1 shadow-lg box-border"
              >
                <span
                  ref={speedReadoutRef}
                  className="font-mono-num inline-block h-[13px] w-[54px] leading-[13px] text-center text-[8.5px] font-extrabold text-[#FDE047] whitespace-nowrap [contain:strict]"
                >
                  138 KM/H
                </span>
                <div className="relative h-[92px] lg:h-[110px] w-[22px] lg:w-[24px] rounded-full border border-white/25 bg-[#05060E] overflow-hidden [contain:strict]">
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(225,29,72,0.85) 0%, rgba(245,184,46,0.9) 28%, rgba(16,185,129,0.88) 54%, rgba(59,130,246,0.7) 100%)',
                    }}
                  />
                  {/* Oscillating Speed Needle */}
                  <div
                    ref={speedNeedleRef}
                    className="absolute inset-x-0 h-1.5 -mt-[3px] rounded-full bg-white shadow-[0_0_8px_#FFFFFF]"
                    style={{ top: '42%' }}
                  />
                </div>
                <span className="text-[7px] font-extrabold uppercase tracking-wider text-slate-300">
                  SPEED
                </span>
              </div>

              {/* Compact Circular Gold OK Release Button (48px x 48px mobile) */}
              <button
                type="button"
                disabled={!isAiming}
                onClick={onReleaseBowl}
                aria-label="Release Delivery OK"
                data-release-ok="true"
                className="rcpl-circular-node h-[48px] w-[48px] lg:h-[60px] lg:w-[60px] shrink-0 border-2 border-[#FDE047] bg-gradient-to-br from-[#FDE047] via-[#F5B82E] to-[#B45309] text-[#070812] font-display text-base lg:text-xl font-extrabold tracking-wider shadow-[0_0_20px_rgba(245,184,46,0.68)] disabled:opacity-45 flex items-center justify-center"
              >
                OK
              </button>
            </div>
          ) : (
            <div />
          )}
        </div>
      )}
    </div>
  );
};
