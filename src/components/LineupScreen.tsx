import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, ShieldAlert, Star } from 'lucide-react';
import { autoSelectLineup, validateLineupSelection } from '../engine/matchSimulator';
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
  const initialAuto = useMemo(
    () => autoSelectLineup(userFranchise, mode),
    [userFranchise, mode],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(initialAuto.playingIds);
  const [designatedWkId, setDesignatedWkId] = useState<string | null>(
    initialAuto.designatedWkId,
  );
  const [namedSubIds, setNamedSubIds] = useState<string[]>(initialAuto.namedSubIds);
  const [primaryImpactId, setPrimaryImpactId] = useState<string | null>(
    initialAuto.primaryImpactId,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [error, setError] = useState<string | null>(null);

  const squadPlayers = userFranchise.squad.map((s) => s.player);
  const playingPlayers = squadPlayers.filter((p) => selectedIds.includes(p.id));
  const selectedOverseasCount = playingPlayers.filter((p) => p.isOverseas).length;
  const benchPlayers = squadPlayers.filter((p) => !selectedIds.includes(p.id));

  const validation = useMemo(
    () => validateLineupSelection(playingPlayers, mode, designatedWkId),
    [playingPlayers, mode, designatedWkId],
  );

  const togglePlayer = (playerId: string, isOverseas: boolean) => {
    setError(null);
    if (selectedIds.includes(playerId)) {
      const nextIds = selectedIds.filter((id) => id !== playerId);
      setSelectedIds(nextIds);
      if (designatedWkId === playerId) {
        const replacementWk = squadPlayers.find(
          (p) => nextIds.includes(p.id) && p.role === 'WK',
        );
        setDesignatedWkId(replacementWk?.id ?? null);
      }
      return;
    }
    if (selectedIds.length >= mode.playingCount) {
      setError(
        `Starting lineup is full (${mode.playingCount} players). Deselect someone first.`,
      );
      return;
    }
    if (isOverseas && selectedOverseasCount >= mode.maxOverseasPlaying) {
      setError(
        `Maximum ${mode.maxOverseasPlaying} overseas players allowed in Starting lineup.`,
      );
      return;
    }
    const nextIds = [...selectedIds, playerId];
    setSelectedIds(nextIds);
    setNamedSubIds((prev) => prev.filter((id) => id !== playerId));
    if (primaryImpactId === playerId) {
      setPrimaryImpactId(null);
    }
    const added = squadPlayers.find((p) => p.id === playerId);
    if (added?.role === 'WK' && !designatedWkId) {
      setDesignatedWkId(added.id);
    }
  };

  const toggleNamedSub = (playerId: string) => {
    setError(null);
    if (namedSubIds.includes(playerId)) {
      const next = namedSubIds.filter((id) => id !== playerId);
      setNamedSubIds(next);
      if (primaryImpactId === playerId) {
        setPrimaryImpactId(next[0] ?? null);
      }
      return;
    }
    if (namedSubIds.length >= mode.maxNamedSubs) {
      setError(`You can designate up to ${mode.maxNamedSubs} Named Substitutes.`);
      return;
    }
    const next = [...namedSubIds, playerId];
    setNamedSubIds(next);
    if (!primaryImpactId) {
      setPrimaryImpactId(playerId);
    }
  };

  // Sync bench subs when starting lineup changes
  useEffect(() => {
    const validSubs = namedSubIds.filter((id) => !selectedIds.includes(id));
    if (validSubs.length === 0 && benchPlayers.length > 0) {
      const autoSubs = benchPlayers.slice(0, mode.maxNamedSubs).map((p) => p.id);
      setNamedSubIds(autoSubs);
      setPrimaryImpactId(autoSubs[0] ?? null);
    }
  }, [selectedIds]);

  const lockedRef = useRef(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft <= 0]);

  useEffect(() => {
    if (secondsLeft !== 0 || lockedRef.current) return;
    lockedRef.current = true;
    const fallback = autoSelectLineup(userFranchise, mode);
    const validBenchIds = benchPlayers
      .slice(0, mode.maxNamedSubs)
      .map((p) => p.id);
    const resolvedSubs = namedSubIds.length > 0 ? namedSubIds : validBenchIds;
    onLockLineup(
      validation.valid
        ? {
            franchiseId: userFranchise.id,
            playingIds: selectedIds,
            designatedWkId,
            namedSubIds: resolvedSubs,
            primaryImpactId: primaryImpactId ?? resolvedSubs[0] ?? null,
          }
        : fallback,
    );
  }, [
    secondsLeft,
    userFranchise,
    mode,
    selectedIds,
    designatedWkId,
    namedSubIds,
    primaryImpactId,
    benchPlayers,
    validation.valid,
    onLockLineup,
  ]);

  const handleConfirm = () => {
    if (lockedRef.current) return;
    if (!validation.valid) {
      setError(validation.error ?? 'Lineup requirements not satisfied.');
      return;
    }
    lockedRef.current = true;
    const validBenchIds = benchPlayers
      .slice(0, mode.maxNamedSubs)
      .map((p) => p.id);
    const resolvedSubs = namedSubIds.length > 0 ? namedSubIds : validBenchIds;
    onLockLineup({
      franchiseId: userFranchise.id,
      playingIds: selectedIds,
      designatedWkId,
      namedSubIds: resolvedSubs,
      primaryImpactId:
        primaryImpactId ?? resolvedSubs[0] ?? benchPlayers[0]?.id ?? null,
    });
  };

  const designatedWkPlayer = playingPlayers.find((p) => p.id === designatedWkId);

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1120px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              {fixture.label} · vs {opponentFranchise.name} · {mode.oversPerInnings} Overs (Max {mode.maxOversPerBowler} Ov/Bowler)
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Starting {mode.playingCount}, Match WK &amp; Substitutes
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

        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-300">
          <span>
            Starting:{' '}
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
            Match WK (No Bowl):{' '}
            <strong
              className={designatedWkPlayer ? 'text-emerald-400' : 'text-amber-300'}
            >
              {designatedWkPlayer ? designatedWkPlayer.name : 'Unassigned'}
            </strong>
          </span>
          <span>
            Bowling Pool:{' '}
            <strong
              className={`font-mono-num ${
                validation.nonWkCount >= validation.requiredBowlers
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {validation.nonWkCount}/{validation.requiredBowlers} non-WK min
            </strong>
          </span>
          <span>
            Named Subs:{' '}
            <strong className="font-mono-num text-[#D4AF37]">
              {namedSubIds.length}/{mode.maxNamedSubs}
            </strong>
          </span>
        </div>

        {validation.tacticalWarning && !error && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{validation.tacticalWarning}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm text-rose-200"
          >
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Squad Selection */}
          <section className="lg:col-span-7 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. Pick Starting {mode.playingCount} &amp; Assign 1 Match WK ({squadPlayers.length} in Squad)
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {squadPlayers.map((p) => {
                const inXI = selectedIds.includes(p.id);
                const isDesignatedWk = inXI && designatedWkId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 transition-colors ${
                      isDesignatedWk
                        ? 'border-[#D4AF37] bg-[#16203D]'
                        : inXI
                          ? 'border-[#00E5FF] bg-[#16203D]'
                          : 'border-white/10 bg-[#111830] hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePlayer(p.id, p.isOverseas)}
                      className="flex-1 text-left"
                    >
                      <div className="text-sm font-bold text-white">{p.name}</div>
                      <div className="text-xs text-slate-400">
                        {p.role} · {p.nationality}
                        {p.isOverseas ? ' · Overseas' : ''}
                        {isDesignatedWk ? ' · WK (Cannot Bowl)' : ''}
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      {inXI && p.role === 'WK' && (
                        <button
                          type="button"
                          onClick={() => setDesignatedWkId(p.id)}
                          className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                            isDesignatedWk
                              ? 'bg-[#D4AF37] text-[#0B1021]'
                              : 'border border-white/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          {isDesignatedWk ? 'Match WK' : 'Set WK'}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Toggle ${p.name}`}
                        onClick={() => togglePlayer(p.id, p.isOverseas)}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md border ${
                          inXI
                            ? 'border-[#00E5FF] bg-[#00E5FF] text-[#0B1021]'
                            : 'border-white/20 text-transparent'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Named Substitutes & Primary Impact Designation */}
          <aside className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111830] p-5">
            <h2 className="text-sm font-bold text-white mb-1">
              2. Named Substitutes (Up to {mode.maxNamedSubs})
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Select up to {mode.maxNamedSubs} bench substitutes and mark 1 primary Impact Player. During the match you can choose who enters and who exits.
            </p>
            {benchPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">
                Leave bench slots free to designate Named Substitutes.
              </p>
            ) : (
              <div className="space-y-2">
                {benchPlayers.map((p) => {
                  const isNamed = namedSubIds.includes(p.id);
                  const isPrimary = primaryImpactId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                        isPrimary
                          ? 'border-[#D4AF37] bg-[#16203D]'
                          : isNamed
                            ? 'border-[#00E5FF]/50 bg-[#0F172E]'
                            : 'border-white/10 bg-[#0B1021]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleNamedSub(p.id)}
                        className="flex-1 text-left"
                      >
                        <div className="text-sm font-bold text-white">
                          {p.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {p.role} · {p.nationality}
                          {p.isOverseas ? ' · Overseas' : ''}
                          {isNamed ? ' · Named Sub' : ''}
                        </div>
                      </button>

                      {isNamed && (
                        <button
                          type="button"
                          onClick={() => setPrimaryImpactId(p.id)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${
                            isPrimary
                              ? 'bg-[#D4AF37] text-[#0B1021]'
                              : 'border border-white/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Star className="h-3 w-3" />
                          <span>{isPrimary ? 'Primary' : 'Set Impact'}</span>
                        </button>
                      )}
                    </div>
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
