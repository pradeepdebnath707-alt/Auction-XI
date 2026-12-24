import React, { useMemo, useState } from 'react';
import { Award, Flame, Shield, Trophy, Users, X, Zap } from 'lucide-react';
import {
  computeLegacyVaultView,
  createEmptyLegacyVault,
} from '../engine/franchiseSystemsEngine';
import {
  Franchise,
  FranchiseLegacyVault,
  LegacyPairTotals,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

export interface LegacyVaultModalProps {
  open: boolean;
  onClose: () => void;
  franchise: Franchise | null;
  vault: FranchiseLegacyVault | null | undefined;
}

function formatPairEcon(pair: LegacyPairTotals): string {
  if (pair.combinedBallsBowled <= 0) return '0.00';
  return ((pair.combinedRunsConceded / pair.combinedBallsBowled) * 6).toFixed(2);
}

function formatBatPairAvg(pair: LegacyPairTotals): string {
  return (pair.partnershipRuns / Math.max(1, pair.matches)).toFixed(1);
}

function formatBatPairSr(pair: LegacyPairTotals): string {
  if (pair.partnershipBalls <= 0) return '0.0';
  return ((pair.partnershipRuns / pair.partnershipBalls) * 100).toFixed(1);
}

export const LegacyVaultModal: React.FC<LegacyVaultModalProps> = ({
  open,
  onClose,
  franchise,
  vault,
}) => {
  const [scope, setScope] = useState<'SEASON' | 'ALL_TIME'>('ALL_TIME');

  const safeVault = useMemo(
    () => vault ?? createEmptyLegacyVault(franchise?.id ?? 'franchise'),
    [vault, franchise?.id],
  );
  const view = useMemo(
    () => computeLegacyVaultView(safeVault, scope),
    [safeVault, scope],
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Franchise Legacy Vault and 50-Year Records"
      data-legacy-vault-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 backdrop-blur-sm"
    >
      <div className="neu-card-highlight w-full max-w-4xl max-h-[90dvh] flex flex-col p-3 sm:p-4 lg:p-5 space-y-2.5 overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-blue-400/20 pb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5B82E]/60 bg-[#F5B82E]/15 text-[#FDE047]">
              <Trophy className="h-4 w-4 lg:h-5 lg:w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                {franchise?.name ?? 'Franchise'} · {safeVault.seasonsTracked.length} Season
                {safeVault.seasonsTracked.length === 1 ? '' : 's'} Archived
              </p>
              <h2 className="font-display text-base sm:text-xl lg:text-2xl font-extrabold text-white truncate">
                Legacy Vault &amp; Tactical Pairs
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Instant Scope Toggle */}
            <div className="neu-inset inline-flex items-center p-0.5 gap-0.5">
              <button
                type="button"
                data-legacy-scope-season="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setScope('SEASON');
                }}
                className={`rounded-lg px-2 py-1 text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap transition ${
                  scope === 'SEASON'
                    ? 'bg-[#00E5FF] text-[#090D1A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Current Season
              </button>
              <button
                type="button"
                data-legacy-scope-alltime="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setScope('ALL_TIME');
                }}
                className={`rounded-lg px-2 py-1 text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap transition ${
                  scope === 'ALL_TIME'
                    ? 'bg-[#F5B82E] text-[#090D1A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                All-Time 50-Yr Legacy
              </button>
            </div>

            <button
              type="button"
              aria-label="Close Legacy Vault"
              data-legacy-vault-close="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onClose();
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll space-y-2.5 pr-1">
          {/* 4 All-Time Franchise Leaders */}
          <section className="space-y-1.5">
            <h3 className="font-mono-num text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-widest text-[#FDE047]">
              {scope === 'ALL_TIME' ? 'All-Time Franchise Leaders' : 'Current Season Leaders'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {/* Most Runs */}
              <div className="rounded-xl border border-cyan-400/30 bg-[#0A132C]/85 p-2.5 lg:p-3 space-y-0.5 lg:space-y-1">
                <div className="flex items-center gap-1.5 text-[9.5px] lg:text-[10px] font-bold uppercase text-[#00E5FF]">
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Most Runs</span>
                </div>
                {view.mostRuns ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.mostRuns.playerName}
                    </div>
                    <div className="font-mono-num text-sm lg:text-base font-extrabold text-[#FDE047]">
                      {view.mostRuns.runs} Runs
                    </div>
                    <div className="font-mono-num text-[9.5px] text-slate-300">
                      SR{' '}
                      {view.mostRuns.balls > 0
                        ? ((view.mostRuns.runs / view.mostRuns.balls) * 100).toFixed(1)
                        : '0.0'}{' '}
                      · {view.mostRuns.fifties}×50 · {view.mostRuns.hundreds}×100
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] lg:text-xs text-slate-400">No batting records yet</div>
                )}
              </div>

              {/* Most Wickets */}
              <div className="rounded-xl border border-rose-400/30 bg-[#1B0D16]/85 p-2.5 lg:p-3 space-y-0.5 lg:space-y-1">
                <div className="flex items-center gap-1.5 text-[9.5px] lg:text-[10px] font-bold uppercase text-rose-300">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Most Wickets</span>
                </div>
                {view.mostWickets ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.mostWickets.playerName}
                    </div>
                    <div className="font-mono-num text-sm lg:text-base font-extrabold text-rose-200">
                      {view.mostWickets.wickets} Wkts
                    </div>
                    <div className="font-mono-num text-[9.5px] text-slate-300">
                      Best {view.mostWickets.bestBowlingWkts}/
                      {view.mostWickets.bestBowlingRuns < 999
                        ? view.mostWickets.bestBowlingRuns
                        : 0}{' '}
                      · Econ{' '}
                      {view.mostWickets.ballsBowled > 0
                        ? (
                            (view.mostWickets.runsConceded /
                              view.mostWickets.ballsBowled) *
                            6
                          ).toFixed(2)
                        : '0.00'}
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] lg:text-xs text-slate-400">No bowling records yet</div>
                )}
              </div>

              {/* GOAT / MVP */}
              <div className="rounded-xl border border-[#F5B82E]/40 bg-[#1C1609]/85 p-2.5 lg:p-3 space-y-0.5 lg:space-y-1">
                <div className="flex items-center gap-1.5 text-[9.5px] lg:text-[10px] font-bold uppercase text-[#FDE047]">
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Franchise GOAT (MVP)</span>
                </div>
                {view.bestAllRounderMvp ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestAllRounderMvp.playerName}
                    </div>
                    <div className="font-mono-num text-sm lg:text-base font-extrabold text-[#FDE047]">
                      {view.bestAllRounderMvp.mvpPoints.toFixed(1)} Pts
                    </div>
                    <div className="font-mono-num text-[9.5px] text-slate-300">
                      {view.bestAllRounderMvp.runs} R · {view.bestAllRounderMvp.wickets} W
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] lg:text-xs text-slate-400">Play matches to crown GOAT</div>
                )}
              </div>

              {/* Most Matches */}
              <div className="rounded-xl border border-emerald-400/30 bg-[#081A14]/85 p-2.5 lg:p-3 space-y-0.5 lg:space-y-1">
                <div className="flex items-center gap-1.5 text-[9.5px] lg:text-[10px] font-bold uppercase text-emerald-300">
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Most Matches / Icon</span>
                </div>
                {view.mostMatches ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.mostMatches.playerName}
                    </div>
                    <div className="font-mono-num text-sm lg:text-base font-extrabold text-emerald-200">
                      {view.mostMatches.matches} Caps
                    </div>
                    <div className="font-mono-num text-[9.5px] text-slate-300">
                      {view.mostMatches.role} · Last Yr {view.mostMatches.lastYear}
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] lg:text-xs text-slate-400">No appearances logged yet</div>
                )}
              </div>
            </div>
          </section>

          {/* Tactical Best Pairs */}
          <section className="space-y-1.5">
            <h3 className="font-mono-num text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
              Tactical View · Best Franchise Pairs
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Best Opening / Batting Pair */}
              <div className="rounded-xl border border-cyan-400/30 bg-[#081024]/90 p-2.5 lg:p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-[9.5px] lg:text-[10px] font-extrabold uppercase text-[#00E5FF]">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Best Batting Pair</span>
                </div>
                {view.bestBattingPair ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white">
                      {view.bestBattingPair.playerAName} &amp; {view.bestBattingPair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-[#FDE047]">
                      Avg {formatBatPairAvg(view.bestBattingPair)} runs · SR{' '}
                      {formatBatPairSr(view.bestBattingPair)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {view.bestBattingPair.partnershipRuns} combined runs across{' '}
                      {view.bestBattingPair.matches} inns
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400">No opening pair recorded yet</div>
                )}
              </div>

              {/* Best Spin Pair */}
              <div className="rounded-xl border border-purple-400/30 bg-[#120B24]/90 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-purple-300">
                  <Users className="h-3.5 w-3.5" />
                  <span>Best Spin Pair</span>
                </div>
                {view.bestSpinPair ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white">
                      {view.bestSpinPair.playerAName} &amp; {view.bestSpinPair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-purple-200">
                      {view.bestSpinPair.combinedWickets} Wkts · Econ{' '}
                      {formatPairEcon(view.bestSpinPair)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {view.bestSpinPair.matches} tandem spells
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400">Play 2+ spinners together to track</div>
                )}
              </div>

              {/* Best Pace Pair */}
              <div className="rounded-xl border border-amber-400/30 bg-[#1B1308]/90 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-[#FDE047]">
                  <Users className="h-3.5 w-3.5" />
                  <span>Best Pace Pair</span>
                </div>
                {view.bestPacePair ? (
                  <>
                    <div className="font-display text-sm font-extrabold text-white">
                      {view.bestPacePair.playerAName} &amp; {view.bestPacePair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-[#FDE047]">
                      {view.bestPacePair.combinedWickets} Wkts · Econ{' '}
                      {formatPairEcon(view.bestPacePair)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {view.bestPacePair.matches} tandem spells
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400">Play 2+ pacers together to track</div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
