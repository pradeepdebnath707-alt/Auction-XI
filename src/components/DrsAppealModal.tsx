import React from 'react';
import { Clock, ShieldAlert, Check, Eye } from 'lucide-react';
import {
  DrsAppealState,
  MAX_DRS_REVIEWS_PER_INNINGS,
} from '../engine/decisionBoardEngine';

export interface DrsAppealModalProps {
  appeal: DrsAppealState;
  onRequestReview: () => void;
  onAcceptOnField: () => void;
}

export const DrsAppealModal: React.FC<DrsAppealModalProps> = ({
  appeal,
  onRequestReview,
  onAcceptOnField,
}) => {
  const appealLabel =
    appeal.appealType === 'LBW'
      ? 'CLOSE LBW APPEAL'
      : appeal.appealType === 'STUMPED'
        ? 'STUMPED CHECK'
        : 'CAUGHT BEHIND (EDGE)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Decision Review System Appeal"
      data-drs-appeal-modal="true"
      className="fixed inset-x-0 top-[54px] z-50 flex justify-center px-3 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[440px] rounded-2xl border border-[#F5B82E]/70 bg-gradient-to-br from-[#0A132C]/96 via-[#080C1B]/97 to-[#05070F]/98 p-3.5 shadow-[0_14px_42px_rgba(0,0,0,0.85),0_0_24px_rgba(245,184,46,0.28)] space-y-2.5">
        {/* Top Header + Timer */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-500/20 text-[#FDE047]">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="font-mono-num text-[9.5px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                DRS · {appealLabel}
              </div>
              <div className="font-display text-sm font-extrabold text-white truncate">
                On-Field:{' '}
                <span className={appeal.onFieldOut ? 'text-rose-300' : 'text-emerald-300'}>
                  {appeal.onFieldOut ? 'OUT!' : 'NOT OUT'}
                </span>{' '}
                · {appeal.batterName}
              </div>
            </div>
          </div>

          <div
            data-drs-timer="true"
            className="flex items-center gap-1 rounded-full border border-rose-400/60 bg-rose-500/20 px-2.5 py-1 font-mono-num text-xs font-extrabold text-rose-100 shrink-0"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{appeal.secondsRemaining}s</span>
          </div>
        </div>

        {/* Live DRS Odds Badge Row */}
        <div
          data-drs-odds-pill="true"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-blue-400/25 bg-[#050814]/85 px-2.5 py-1.5 text-center font-mono-num"
        >
          <div>
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
              OUT CHANCE
            </div>
            <div className="text-xs font-extrabold text-rose-300">
              {appeal.odds.outChancePct}%
            </div>
          </div>
          <div className="border-x border-white/10">
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
              EDGE
            </div>
            <div className="text-xs font-extrabold text-[#00E5FF]">
              {appeal.odds.edgeChancePct}%
            </div>
          </div>
          <div>
            <div className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
              UMPIRE&apos;S CALL
            </div>
            <div className="text-xs font-extrabold text-[#FDE047]">
              {appeal.odds.umpiresCallPct}%
            </div>
          </div>
        </div>

        {/* Footer: Reviews Left + Actions */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300">
            <span>{appeal.teamShortCode} Reviews:</span>
            <span className="inline-flex items-center gap-1">
              {Array.from({ length: MAX_DRS_REVIEWS_PER_INNINGS }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 rounded-full border ${
                    i < appeal.reviewsRemaining
                      ? 'border-[#FDE047] bg-[#F5B82E] shadow-[0_0_8px_rgba(245,184,46,0.65)]'
                      : 'border-white/20 bg-slate-800'
                  }`}
                />
              ))}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-drs-accept="true"
              onClick={onAcceptOnField}
              className="neu-press inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-extrabold text-slate-100 hover:bg-white/15"
            >
              <Check className="h-3.5 w-3.5" />
              <span>ACCEPT</span>
            </button>
            <button
              type="button"
              data-drs-review="true"
              onClick={onRequestReview}
              className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold shadow-[0_0_16px_rgba(245,184,46,0.45)]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>REVIEW (DRS)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
