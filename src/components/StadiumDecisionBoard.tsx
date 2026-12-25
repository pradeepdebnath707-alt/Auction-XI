import React, { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { DecisionBoardState } from '../engine/decisionBoardEngine';

export interface StadiumDecisionBoardProps {
  decision: DecisionBoardState | null;
  captionChemistryBadge?: string | null;
  compact?: boolean;
}

const ACCENT_STYLES: Record<
  DecisionBoardState['accent'],
  { border: string; bg: string; text: string; glow: string }
> = {
  CRIMSON: {
    border: 'border-rose-400/80',
    bg: 'from-[#2A0710]/96 via-[#16050B]/96 to-[#070812]/96',
    text: 'text-rose-300',
    glow: 'shadow-[0_0_26px_rgba(244,63,94,0.48)]',
  },
  EMERALD: {
    border: 'border-emerald-400/80',
    bg: 'from-[#05261A]/96 via-[#061813]/96 to-[#070812]/96',
    text: 'text-emerald-300',
    glow: 'shadow-[0_0_26px_rgba(16,185,129,0.42)]',
  },
  GOLD: {
    border: 'border-[#F5B82E]/85',
    bg: 'from-[#2A1D06]/96 via-[#161005]/96 to-[#070812]/96',
    text: 'text-[#FDE047]',
    glow: 'shadow-[0_0_28px_rgba(245,184,46,0.5)]',
  },
  CYAN: {
    border: 'border-[#00E5FF]/80',
    bg: 'from-[#052130]/96 via-[#061421]/96 to-[#070812]/96',
    text: 'text-[#7CF4FF]',
    glow: 'shadow-[0_0_24px_rgba(0,229,255,0.42)]',
  },
  AMBER: {
    border: 'border-amber-400/85',
    bg: 'from-[#2B1B05]/96 via-[#171005]/96 to-[#070812]/96',
    text: 'text-amber-200',
    glow: 'shadow-[0_0_24px_rgba(245,158,11,0.45)]',
  },
};

function renderTrackingBadge(
  label: string,
  val: string,
  tone: 'PENDING' | 'RED' | 'GREEN' | 'AMBER',
) {
  const toneCls =
    tone === 'RED'
      ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
      : tone === 'GREEN'
        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
        : tone === 'AMBER'
          ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
          : 'border-white/15 bg-white/5 text-slate-400';

  return (
    <div
      className={`flex items-center justify-between gap-1.5 rounded-md border px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide ${toneCls}`}
    >
      <span className="opacity-80">{label}</span>
      <span className="inline-flex items-center gap-0.5">
        {tone === 'RED' && <CheckCircle2 className="h-2.5 w-2.5" />}
        {tone === 'GREEN' && <XCircle className="h-2.5 w-2.5" />}
        {tone === 'AMBER' && <AlertCircle className="h-2.5 w-2.5" />}
        <span>{val}</span>
      </span>
    </div>
  );
}

export const StadiumDecisionBoard: React.FC<StadiumDecisionBoardProps> = ({
  decision,
  captionChemistryBadge,
  compact = false,
}) => {
  const isActiveDrs = decision?.kind === 'REVIEW_PENDING';
  const [isVisible, setIsVisible] = useState<boolean>(Boolean(decision));

  useEffect(() => {
    if (!decision) {
      setIsVisible(false);
      return;
    }
    setIsVisible(true);
    if (isActiveDrs) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIsVisible(false);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [decision?.id, isActiveDrs]);

  const style = decision
    ? ACCENT_STYLES[decision.accent]
    : {
        border: 'border-blue-400/35',
        bg: 'from-[#0A132C]/90 via-[#070B18]/92 to-[#050812]/92',
        text: 'text-sky-200',
        glow: 'shadow-[0_6px_22px_rgba(3,4,12,0.68)]',
      };

  const tracking = decision?.drsTracking ?? null;

  return (
    <aside
      aria-label="Stadium Decision Board"
      data-stadium-decision-board="true"
      data-decision-visible={isVisible ? 'true' : 'false'}
      data-decision-drs-hold={isActiveDrs ? 'true' : 'false'}
      style={{
        opacity: isVisible ? 1 : 0,
        transition: 'opacity 250ms ease',
        pointerEvents: 'none',
      }}
      className={`pointer-events-none select-none rounded-xl border bg-gradient-to-br px-2.5 py-1.5 backdrop-blur-md ${style.border} ${style.bg} ${style.glow} ${
        compact ? 'w-[186px] sm:w-[218px]' : 'w-[205px] sm:w-[248px]'
      }`}
    >
      {/* Upper Sponsor Pill Row */}
      <div className="flex items-center justify-between gap-1.5 border-b border-white/10 pb-1 mb-1">
        <span className="font-mono-num text-[7.5px] sm:text-[8px] font-extrabold uppercase tracking-[0.14em] text-slate-300/90">
          DECISION BOARD
        </span>
        <span
          data-study-pilot-badge="true"
          className="inline-flex items-center gap-0.5 rounded-full border border-sky-300/35 bg-white/[0.08] px-1.5 py-[1px] text-[7px] sm:text-[7.5px] font-extrabold uppercase tracking-wider text-sky-100 backdrop-blur-sm whitespace-nowrap"
        >
          <Sparkles className="h-2 w-2 text-[#FDE047]" />
          <span>POWERED BY STUDY PILOT AI</span>
        </span>
      </div>

      {/* Main LED Call */}
      <div className="text-center py-0.5">
        {decision ? (
          <>
            <div
              key={decision.id}
              data-decision-headline="true"
              className={`font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.14em] leading-none ${style.text} ${
                decision.kind === 'MILESTONE' ||
                decision.kind === 'OUT' ||
                decision.kind === 'SIX'
                  ? 'animate-pulse'
                  : ''
              }`}
            >
              {decision.headline}
            </div>
            {decision.subline && (
              <div className="mt-0.5 text-[9px] font-semibold text-slate-200 leading-tight truncate">
                {decision.subline}
              </div>
            )}
            {decision.compliment && (
              <div
                data-milestone-compliment="true"
                className="mt-1 rounded-md border border-[#FDE047]/40 bg-[#F5B82E]/12 px-1.5 py-0.5 text-[8.5px] sm:text-[9px] font-bold text-[#FDE047] leading-tight"
              >
                {decision.compliment}
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center gap-1.5 py-0.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
            <span className="font-mono-num text-[9px] font-bold uppercase tracking-widest text-slate-300">
              LIVE • READY
            </span>
          </div>
        )}
      </div>

      {/* Optional DRS UltraEdge + Ball-Tracking Checklist */}
      {tracking && (
        <div
          data-drs-tracking-panel="true"
          className="mt-1.5 space-y-1 border-t border-white/10 pt-1"
        >
          {renderTrackingBadge(
            'ULTRAEDGE',
            tracking.ultraEdgeSpike === null
              ? '...'
              : tracking.ultraEdgeSpike
                ? 'SPIKE'
                : 'FLAT',
            tracking.ultraEdgeSpike === null
              ? 'PENDING'
              : tracking.ultraEdgeSpike
                ? 'RED'
                : 'GREEN',
          )}
          {renderTrackingBadge(
            'PITCHING',
            tracking.pitching === 'PENDING'
              ? '...'
              : tracking.pitching.replace('_', ' '),
            tracking.pitching === 'PENDING'
              ? 'PENDING'
              : tracking.pitching === 'OUTSIDE_LEG'
                ? 'GREEN'
                : 'RED',
          )}
          {renderTrackingBadge(
            'IMPACT',
            tracking.impact === 'PENDING'
              ? '...'
              : tracking.impact.replace('_', ' '),
            tracking.impact === 'PENDING'
              ? 'PENDING'
              : tracking.impact === 'UMPIRES_CALL'
                ? 'AMBER'
                : tracking.impact === 'OUTSIDE'
                  ? 'GREEN'
                  : 'RED',
          )}
          {renderTrackingBadge(
            'WICKETS',
            tracking.wickets === 'PENDING'
              ? '...'
              : tracking.wickets.replace('_', ' '),
            tracking.wickets === 'PENDING'
              ? 'PENDING'
              : tracking.wickets === 'UMPIRES_CALL'
                ? 'AMBER'
                : tracking.wickets === 'MISSING'
                  ? 'GREEN'
                  : 'RED',
          )}
        </div>
      )}

      {/* Optional Captain Chemistry Badge */}
      {captionChemistryBadge && !tracking && (
        <div className="mt-1 flex justify-center border-t border-white/10 pt-1">
          <span
            data-captain-chemistry-hud="true"
            className="inline-flex items-center gap-1 rounded-full border border-[#F5B82E]/55 bg-[#F5B82E]/15 px-2 py-[1px] text-[7.5px] font-extrabold uppercase tracking-wider text-[#FDE047]"
          >
            <span>★ {captionChemistryBadge}</span>
          </span>
        </div>
      )}
    </aside>
  );
};
