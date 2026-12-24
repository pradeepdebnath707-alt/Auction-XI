import React from 'react';
import { ArrowRight, TrendingDown, TrendingUp, AlertTriangle, ClipboardCheck } from 'lucide-react';
import { SeasonSquadAudit } from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

export interface SquadAuditCardProps {
  audit: SeasonSquadAudit;
  franchiseName: string;
  onContinue: () => void;
}

export const SquadAuditCard: React.FC<SquadAuditCardProps> = ({
  audit,
  franchiseName,
  onContinue,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="End-of-Season Squad Audit"
      data-squad-audit-card="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4 backdrop-blur-sm"
    >
      <div className="neu-card-highlight w-full max-w-xl rounded-2xl border border-[#F5B82E]/55 bg-gradient-to-br from-[#0A1430]/98 via-[#070B18]/98 to-[#05070F]/98 p-4 sm:p-5 space-y-3.5 shadow-[0_18px_54px_rgba(0,0,0,0.88)]">
        <div className="flex items-center justify-between gap-2 border-b border-blue-400/20 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                {franchiseName} · Season Year {audit.year}
              </div>
              <h2 className="font-display text-xl font-extrabold text-white">
                End-of-Season Squad Audit
              </h2>
            </div>
          </div>
          <span className="rounded-full border border-[#F5B82E]/45 bg-[#F5B82E]/15 px-2.5 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#FDE047]">
            LIVING OVR
          </span>
        </div>

        {/* 3-Row Squad Audit Summary */}
        <div className="space-y-2">
          {/* Row 1: Biggest Riser */}
          <div
            data-audit-riser="true"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <TrendingUp className="h-4.5 w-4.5 shrink-0 text-emerald-300" />
              <div className="min-w-0">
                <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-300">
                  Biggest Riser
                </div>
                <div className="font-display text-sm font-extrabold text-white truncate">
                  {audit.biggestRiser ? audit.biggestRiser.playerName : 'No Major Breakout'}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {audit.biggestRiser
                    ? `${audit.biggestRiser.note} · New OVR ${audit.biggestRiser.newOvr}`
                    : 'Steady season across the squad'}
                </div>
              </div>
            </div>
            <span className="rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 font-mono-num text-xs font-extrabold text-emerald-200 whitespace-nowrap shrink-0">
              {audit.biggestRiser ? `+${audit.biggestRiser.delta} OVR` : '0 OVR'}
            </span>
          </div>

          {/* Row 2: Biggest Dropper */}
          <div
            data-audit-dropper="true"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <TrendingDown className="h-4.5 w-4.5 shrink-0 text-rose-300" />
              <div className="min-w-0">
                <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-rose-300">
                  Biggest Dropper
                </div>
                <div className="font-display text-sm font-extrabold text-white truncate">
                  {audit.biggestDropper ? audit.biggestDropper.playerName : 'No Form Drop'}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {audit.biggestDropper
                    ? `${audit.biggestDropper.note} · New OVR ${audit.biggestDropper.newOvr}`
                    : 'Every regular held their rating'}
                </div>
              </div>
            </div>
            <span className="rounded-full border border-rose-400/60 bg-rose-500/20 px-2.5 py-1 font-mono-num text-xs font-extrabold text-rose-200 whitespace-nowrap shrink-0">
              {audit.biggestDropper ? `${audit.biggestDropper.delta} OVR` : '0 OVR'}
            </span>
          </div>

          {/* Row 3: Unused Bench Alert */}
          <div
            data-audit-bench="true"
            className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-[#FDE047]" />
              <div className="min-w-0">
                <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#FDE047]">
                  Unused Bench Alert
                </div>
                <div className="font-display text-sm font-extrabold text-white truncate">
                  {audit.unusedBenchAlert ? audit.unusedBenchAlert.playerName : 'Full Rotation Healthy'}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {audit.unusedBenchAlert
                    ? `${audit.unusedBenchAlert.note} (${audit.unusedBenchAlert.matchesPlayed}/${audit.unusedBenchAlert.teamMatches} played)`
                    : 'No players lost sharpness from bench rust'}
                </div>
              </div>
            </div>
            <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-mono-num text-xs font-extrabold text-[#FDE047] whitespace-nowrap shrink-0">
              {audit.unusedBenchAlert ? `${audit.unusedBenchAlert.delta} OVR` : 'OK'}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-audit-continue="true"
          onClick={() => {
            soundEngine.playButtonTouch();
            onContinue();
          }}
          className="gold-metallic-btn neu-press w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider shadow-[0_6px_24px_rgba(245,184,46,0.42)]"
        >
          <span>CONTINUE TO RETENTION &amp; TRADES</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
