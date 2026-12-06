import React, { useEffect, useState } from 'react';
import { Check, Play, ShieldAlert } from 'lucide-react';
import { autoSelectLineup } from '../engine/matchSimulator';
import {
  Franchise,
  GAME_MODES,
  MatchFixture,
  MatchLineup,
  RoomConfig,
} from '../engine/types';

interface LineupScreenProps {
  config: RoomConfig;
  fixture: MatchFixture;
  userFranchise: Franchise;
  opponentFranchise: Franchise;
  onLockLineup: (userLineup: MatchLineup) => void;
}

export const LineupScreen: React.FC<LineupScreenProps> = ({
  config,
  fixture,
  userFranchise,
  opponentFranchise,
  onLockLineup,
}) => {
  const mode = GAME_MODES[config.mode];
  const initialAuto = autoSelectLineup(userFranchise, mode);

  const [selectedIds, setSelectedIds] = useState<string[]>(initialAuto.playingIds);
  const [impactId, setImpactId] = useState<string | null>(
    initialAuto.impactPlayerId,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [error, setError] = useState<string | null>(null);

  const squadPlayers = userFranchise.squad.map((s) => s.player);
  const selectedOverseasCount = squadPlayers.filter(
    (p) => selectedIds.includes(p.id) && p.isOverseas,
  ).length;

  const benchPlayers = squadPlayers.filter((p) => !selectedIds.includes(p.id));

  const togglePlayer = (playerId: string, isOverseas: boolean) => {
    setError(null);
    if (selectedIds.includes(playerId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== playerId));
      return;
    }
    if (selectedIds.length >= mode.playingCount) {
      setError(`Playing lineup is full (${mode.playingCount} players). Deselect someone first.`);
      return;
    }
    if (isOverseas && selectedOverseasCount >= mode.maxOverseasPlaying) {
      setError(`Maximum ${mode.maxOverseasPlaying} overseas players allowed in Playing lineup.`);
      return;
    }
    setSelectedIds((prev) => [...prev, playerId]);
    if (impactId === playerId) {
      setImpactId(null);
    }
  };

  // Auto-pick valid impact sub if cleared
  useEffect(() => {
    if (impactId && !selectedIds.includes(impactId)) return;
    setImpactId(benchPlayers[0]?.id ?? null);
  }, [selectedIds]);

  // 30-second countdown auto-submit
  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const fallback = autoSelectLineup(userFranchise, mode);
          onLockLineup(
            selectedIds.length === mode.playingCount
              ? {
                  franchiseId: userFranchise.id,
                  playingIds: selectedIds,
                  impactPlayerId: impactId,
                }
              : fallback,
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [selectedIds, impactId]);

  const handleConfirm = () => {
    if (selectedIds.length !== mode.playingCount) {
      setError(`Select exactly ${mode.playingCount} players for your Playing lineup.`);
      return;
    }
    onLockLineup({
      franchiseId: userFranchise.id,
      playingIds: selectedIds,
      impactPlayerId: impactId,
    });
  };

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1080px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              {fixture.label} · vs {opponentFranchise.name}
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Select Playing {mode.playingCount} &amp; Impact Sub
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs uppercase text-slate-400">Lineup Timer</div>
              <div className="font-mono-num text-2xl font-bold text-[#D4AF37]">
                {secondsLeft}s
              </div>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Lock Lineup &amp; Start</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-300">
          <span>
            Selected:{' '}
            <strong className="font-mono-num text-white">
              {selectedIds.length}/{mode.playingCount}
            </strong>
          </span>
          <span>
            Overseas in XI:{' '}
            <strong className="font-mono-num text-[#00E5FF]">
              {selectedOverseasCount}/{mode.maxOverseasPlaying}
            </strong>
          </span>
          <span>
            Impact Player:{' '}
            <strong className="text-[#D4AF37]">
              {squadPlayers.find((p) => p.id === impactId)?.name ?? 'None'}
            </strong>
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm text-rose-200"
          >
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Squad Selection */}
          <section className="lg:col-span-8 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Full Squad ({squadPlayers.length})
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {squadPlayers.map((p) => {
                const inXI = selectedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlayer(p.id, p.isOverseas)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                      inXI
                        ? 'border-[#00E5FF] bg-[#16203D]'
                        : 'border-white/10 bg-[#111830] hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {p.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.role} · {p.nationality}
                        {p.isOverseas ? ' · Overseas' : ''}
                      </div>
                    </div>
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-md border ${
                        inXI
                          ? 'border-[#00E5FF] bg-[#00E5FF] text-[#0B1021]'
                          : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Impact Sub Designation */}
          <aside className="lg:col-span-4 rounded-xl border border-white/10 bg-[#111830] p-5">
            <h2 className="text-sm font-bold text-white mb-1">
              Designate Impact Player
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Automatically substitutes in at the 14th over or if 5 wickets fall early.
            </p>
            {benchPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">
                Leave at least 1 player on the bench to designate an Impact Sub.
              </p>
            ) : (
              <div className="space-y-2">
                {benchPlayers.map((p) => {
                  const isImpact = impactId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setImpactId(p.id)}
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                        isImpact
                          ? 'border-[#D4AF37] bg-[#16203D] text-white font-bold'
                          : 'border-white/10 bg-[#0B1021] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div>{p.name}</div>
                      <div className="text-xs text-slate-400">
                        {p.role} · {p.nationality}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};
