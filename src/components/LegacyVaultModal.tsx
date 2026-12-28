import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  ChevronRight,
  Flame,
  Shield,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  computeLegacyVaultView,
  createEmptyLegacyVault,
} from '../engine/franchiseSystemsEngine';
import {
  Franchise,
  FranchiseLegacyVault,
  LegacyPairTotals,
  LegacyPlayerTotals,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

export interface LegacyVaultModalProps {
  open: boolean;
  onClose: () => void;
  franchise: Franchise | null;
  vault: FranchiseLegacyVault | null | undefined;
  devModeUsed?: boolean;
}

type LeaderboardMetric = 'RUNS' | 'WICKETS' | 'ECONOMY' | 'MVP';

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

function formatPlayerSr(p: LegacyPlayerTotals): string {
  if (p.balls <= 0) return '0.0';
  return ((p.runs / p.balls) * 100).toFixed(1);
}

function formatPlayerEcon(p: LegacyPlayerTotals): string {
  if (p.ballsBowled <= 0) return '0.00';
  return ((p.runsConceded / p.ballsBowled) * 6).toFixed(2);
}

function formatOversShort(balls: number): string {
  const full = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${full}.${rem}`;
}

export const LegacyVaultModal: React.FC<LegacyVaultModalProps> = ({
  open,
  onClose,
  franchise,
  vault,
  devModeUsed = false,
}) => {
  const hasArchivedSeasons = (vault?.seasonsTracked?.length ?? 0) > 0;
  const [scope, setScope] = useState<'SEASON' | 'ALL_TIME'>(
    hasArchivedSeasons ? 'ALL_TIME' : 'SEASON',
  );
  const [drillDownMetric, setDrillDownMetric] = useState<LeaderboardMetric | null>(null);

  const safeVault = useMemo(
    () => vault ?? createEmptyLegacyVault(franchise?.id ?? 'franchise'),
    [vault, franchise?.id],
  );
  const view = useMemo(
    () => computeLegacyVaultView(safeVault, scope),
    [safeVault, scope],
  );

  const activeLeaderboard = useMemo(() => {
    switch (drillDownMetric) {
      case 'RUNS':
        return view.leaderboardByRuns;
      case 'WICKETS':
        return view.leaderboardByWickets;
      case 'ECONOMY':
        return view.leaderboardByEconomy;
      case 'MVP':
        return view.leaderboardByMvp;
      default:
        return [];
    }
  }, [drillDownMetric, view]);

  if (!open) return null;

  const openDrillDown = (metric: LeaderboardMetric) => {
    soundEngine.playButtonTouch();
    setDrillDownMetric(metric);
  };

  const scopeLabel =
    scope === 'ALL_TIME' ? 'All-Time 50-Yr Legacy' : 'Current Season';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Franchise Legacy Vault and 50-Year Records"
      data-legacy-vault-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 backdrop-blur-sm"
    >
      <div className="neu-card-highlight w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl p-3 sm:p-4 lg:p-5 space-y-3 overflow-hidden">
        {/* Header */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5B82E]/55 bg-[#F5B82E]/15 text-[#FDE047]">
              <Trophy className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[10px] font-semibold tracking-wide text-[#00E5FF] tabular-nums truncate">
                {franchise?.name ?? 'Franchise'} · {view.seasonsArchivedCount} Season
                {view.seasonsArchivedCount === 1 ? '' : 's'} Archived
              </p>
              <h2 className="font-display text-base sm:text-xl font-extrabold text-white truncate">
                Legacy Vault &amp; Tactical Pairs
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Strict Scope Toggle — Unboxed Underline Tabs */}
            <div
              role="tablist"
              aria-label="Legacy Vault data scope"
              className="inline-flex items-center gap-4 border-b border-white/10"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'SEASON'}
                data-legacy-scope-season="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setScope('SEASON');
                }}
                className={`min-h-[38px] border-b-2 px-1 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                  scope === 'SEASON'
                    ? 'border-[#F5B041] text-[#F8F6F0]'
                    : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                }`}
              >
                Current Season
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'ALL_TIME'}
                data-legacy-scope-alltime="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setScope('ALL_TIME');
                }}
                className={`min-h-[38px] border-b-2 px-1 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                  scope === 'ALL_TIME'
                    ? 'border-[#F5B041] text-[#F5B041]'
                    : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                }`}
              >
                All-Time 50-Yr
              </button>
            </div>

            <button
              type="button"
              aria-label="Close Legacy Vault"
              data-legacy-vault-close="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                setDrillDownMetric(null);
                onClose();
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll space-y-3 pr-0.5">
          {devModeUsed && (
            <div
              data-legacy-devmode-flag="true"
              className="rounded-xl border border-[#E85D3F]/45 bg-[#2A130F]/75 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#F8F6F0]"
            >
              <span className="font-bold text-[#E85D3F]">DEV MODE FLAGGED</span>
              <span className="text-[11px] text-[#A3A097] truncate">
                Debug currency was used on this slot — records are kept separate from normal economy balance.
              </span>
            </div>
          )}

          {/* Empty All-Time Banner (strictly separated, no blended fallback) */}
          {scope === 'ALL_TIME' && !view.hasRecords && (
            <div
              data-legacy-alltime-empty="true"
              className="rounded-xl border border-[#F5B82E]/35 bg-[#1C1609]/65 px-4 py-3 text-center space-y-1"
            >
              <div className="font-display text-sm font-bold text-[#FDE047]">
                No Archived Seasons Yet
              </div>
              <p className="text-xs text-slate-300">
                Current Season stats stay isolated here. Finish a season to lock its records permanently into the 50-Year Legacy Archive.
              </p>
            </div>
          )}

          {/* Section 1: Drill-Down Leader Cards */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[#FDE047]">
                {scope === 'ALL_TIME'
                  ? 'All-Time Franchise Leaders'
                  : 'Current Season Leaders'}
              </h3>
              <span className="text-[10.5px] text-slate-400">
                Tap any leader card for full leaderboard
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
              {/* Most Runs */}
              <button
                type="button"
                data-legacy-card="RUNS"
                onClick={() => openDrillDown('RUNS')}
                className="group rounded-xl border border-cyan-400/25 bg-[#0A132C]/90 hover:border-cyan-400/65 p-3 flex flex-col justify-between text-left gap-1.5 transition min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-[#00E5FF]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Flame className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Most Runs</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:translate-x-0.5 transition" />
                </div>
                {view.mostRuns ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.mostRuns.playerName}
                    </div>
                    <div className="font-mono-num text-base font-extrabold text-[#FDE047] tabular-nums">
                      {view.mostRuns.runs} Runs
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-300 tabular-nums truncate">
                      SR {formatPlayerSr(view.mostRuns)} · {view.mostRuns.fifties}×50 · {view.mostRuns.hundreds}×100
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">No batting records</div>
                )}
              </button>

              {/* Most Wickets */}
              <button
                type="button"
                data-legacy-card="WICKETS"
                onClick={() => openDrillDown('WICKETS')}
                className="group rounded-xl border border-rose-400/25 bg-[#1B0D16]/90 hover:border-rose-400/65 p-3 flex flex-col justify-between text-left gap-1.5 transition min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-rose-300">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Most Wickets</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:translate-x-0.5 transition" />
                </div>
                {view.mostWickets ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.mostWickets.playerName}
                    </div>
                    <div className="font-mono-num text-base font-extrabold text-rose-200 tabular-nums">
                      {view.mostWickets.wickets} Wkts
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-300 tabular-nums truncate">
                      Best {view.mostWickets.bestBowlingWkts}/
                      {view.mostWickets.bestBowlingRuns < 999
                        ? view.mostWickets.bestBowlingRuns
                        : 0}{' '}
                      · Econ {formatPlayerEcon(view.mostWickets)}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">No bowling records</div>
                )}
              </button>

              {/* Best Economy */}
              <button
                type="button"
                data-legacy-card="ECONOMY"
                onClick={() => openDrillDown('ECONOMY')}
                className="group rounded-xl border border-emerald-400/25 bg-[#081A14]/90 hover:border-emerald-400/65 p-3 flex flex-col justify-between text-left gap-1.5 transition min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Activity className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Best Economy</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:translate-x-0.5 transition" />
                </div>
                {view.bestEconomy ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestEconomy.playerName}
                    </div>
                    <div className="font-mono-num text-base font-extrabold text-emerald-200 tabular-nums">
                      {formatPlayerEcon(view.bestEconomy)} Econ
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-300 tabular-nums truncate">
                      {formatOversShort(view.bestEconomy.ballsBowled)} Ov · {view.bestEconomy.wickets} Wkts
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Min 1.0 over needed</div>
                )}
              </button>

              {/* GOAT / MVP */}
              <button
                type="button"
                data-legacy-card="MVP"
                onClick={() => openDrillDown('MVP')}
                className="group rounded-xl border border-[#F5B82E]/35 bg-[#1C1609]/90 hover:border-[#F5B82E]/75 p-3 flex flex-col justify-between text-left gap-1.5 transition min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-[#FDE047]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Franchise GOAT</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:translate-x-0.5 transition" />
                </div>
                {view.bestAllRounderMvp ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestAllRounderMvp.playerName}
                    </div>
                    <div className="font-mono-num text-base font-extrabold text-[#FDE047] tabular-nums">
                      {view.bestAllRounderMvp.mvpPoints.toFixed(1)} Pts
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-300 tabular-nums truncate">
                      {view.bestAllRounderMvp.runs} R · {view.bestAllRounderMvp.wickets} W · {view.bestAllRounderMvp.matches} M
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Play matches to rank</div>
                )}
              </button>
            </div>
          </section>

          {/* Compact Icon Appearances Strip */}
          {view.mostMatches && (
            <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Shield className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-300">
                  Most Appearances:
                </span>
                <strong className="font-display text-xs sm:text-sm text-white truncate">
                  {view.mostMatches.playerName}
                </strong>
              </div>
              <div className="font-mono-num text-xs text-emerald-200 tabular-nums shrink-0">
                {view.mostMatches.matches} Caps · {view.mostMatches.role} · Last Yr {view.mostMatches.lastYear}
              </div>
            </div>
          )}

          {/* Section 2: Tactical Best Pairs (Strictly Uniform Height & Padding) */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-[#00E5FF]">
              Tactical Pairs · {scopeLabel}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-stretch">
              {/* Best Opening / Batting Pair */}
              <div className="h-full rounded-xl border border-cyan-400/25 bg-[#081024]/90 p-3 flex flex-col justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#00E5FF]">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Best Batting Pair</span>
                </div>
                {view.bestBattingPair ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestBattingPair.playerAName} &amp; {view.bestBattingPair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-[#FDE047] tabular-nums">
                      Avg {formatBatPairAvg(view.bestBattingPair)} · SR {formatBatPairSr(view.bestBattingPair)}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400 tabular-nums">
                      {view.bestBattingPair.partnershipRuns} runs · {view.bestBattingPair.matches} inns
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">No opening pair recorded</div>
                )}
              </div>

              {/* Best Spin Pair */}
              <div className="h-full rounded-xl border border-purple-400/25 bg-[#120B24]/90 p-3 flex flex-col justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-purple-300">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Best Spin Pair</span>
                </div>
                {view.bestSpinPair ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestSpinPair.playerAName} &amp; {view.bestSpinPair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-purple-200 tabular-nums">
                      {view.bestSpinPair.combinedWickets} Wkts · Econ {formatPairEcon(view.bestSpinPair)}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400 tabular-nums">
                      {view.bestSpinPair.matches} tandem spells
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Play 2+ spinners together</div>
                )}
              </div>

              {/* Best Pace Pair */}
              <div className="h-full rounded-xl border border-amber-400/25 bg-[#1B1308]/90 p-3 flex flex-col justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#FDE047]">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Best Pace Pair</span>
                </div>
                {view.bestPacePair ? (
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display text-sm font-extrabold text-white truncate">
                      {view.bestPacePair.playerAName} &amp; {view.bestPacePair.playerBName}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-[#FDE047] tabular-nums">
                      {view.bestPacePair.combinedWickets} Wkts · Econ {formatPairEcon(view.bestPacePair)}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400 tabular-nums">
                      {view.bestPacePair.matches} tandem spells
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Play 2+ pacers together</div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Drill-Down Full Leaderboard Modal with Interactive Filter Pills */}
      {drillDownMetric && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${scopeLabel} Leaderboard`}
          data-legacy-leaderboard-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/84 p-2.5 sm:p-4 backdrop-blur-sm"
        >
          <div className="neu-card-highlight w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl overflow-hidden">
            <header className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono-num text-[10px] font-bold text-[#00E5FF] truncate">
                  {franchise?.name ?? 'Franchise'} · {scopeLabel}
                </p>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                  Full Statistical Leaderboard
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close Leaderboard"
                data-legacy-leaderboard-close="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setDrillDownMetric(null);
                }}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {/* Clean Unboxed Underline Filter Tabs */}
            <div className="shrink-0 flex flex-wrap items-center gap-4 border-b border-white/[0.08] px-4">
              {(
                [
                  { id: 'RUNS', label: 'Runs' },
                  { id: 'WICKETS', label: 'Wickets' },
                  { id: 'ECONOMY', label: 'Economy' },
                  { id: 'MVP', label: 'MVP' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-leaderboard-filter={tab.id}
                  aria-pressed={drillDownMetric === tab.id}
                  onClick={() => openDrillDown(tab.id)}
                  className={`min-h-[40px] border-b-2 px-1 py-2 text-xs font-bold whitespace-nowrap transition ${
                    drillDownMetric === tab.id
                      ? 'border-[#F5B041] text-[#F5B041]'
                      : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Compact Mobile Card Rows */}
            <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3 sm:p-4 space-y-2">
              {activeLeaderboard.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-black/35 px-4 py-8 text-center text-xs text-slate-400">
                  No qualifying {drillDownMetric.toLowerCase()} records in {scopeLabel} yet.
                </div>
              ) : (
                activeLeaderboard.map((p, idx) => (
                  <div
                    key={p.playerId}
                    className="rounded-xl border border-white/10 bg-[#0D1322]/90 px-3 py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono-num w-6 text-center text-xs font-extrabold tabular-nums shrink-0 ${
                          idx === 0
                            ? 'text-[#FDE047]'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-amber-500'
                                : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                          {p.playerName}
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400 tabular-nums">
                          {p.role} · {p.matches} M · Yr {p.lastYear}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono-num shrink-0 tabular-nums">
                      {drillDownMetric === 'RUNS' && (
                        <>
                          <div className="text-sm font-extrabold text-[#FDE047]">
                            {p.runs} R
                          </div>
                          <div className="text-[10px] text-slate-300">
                            SR {formatPlayerSr(p)} · {p.fifties}×50 · {p.hundreds}×100
                          </div>
                        </>
                      )}
                      {drillDownMetric === 'WICKETS' && (
                        <>
                          <div className="text-sm font-extrabold text-rose-200">
                            {p.wickets} W
                          </div>
                          <div className="text-[10px] text-slate-300">
                            Econ {formatPlayerEcon(p)} · {formatOversShort(p.ballsBowled)} Ov
                          </div>
                        </>
                      )}
                      {drillDownMetric === 'ECONOMY' && (
                        <>
                          <div className="text-sm font-extrabold text-emerald-200">
                            {formatPlayerEcon(p)}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {p.runsConceded}/{formatOversShort(p.ballsBowled)} · {p.wickets} W
                          </div>
                        </>
                      )}
                      {drillDownMetric === 'MVP' && (
                        <>
                          <div className="text-sm font-extrabold text-[#FDE047]">
                            {p.mvpPoints.toFixed(1)} Pts
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {p.runs} R · {p.wickets} W
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
