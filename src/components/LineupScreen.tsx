import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crown,
  Lock,
  Play,
  ShieldAlert,
  Star,
  Users,
} from 'lucide-react';
import { autoSelectLineup, validateLineupSelection } from '../engine/matchSimulator';
import {
  Franchise,
  MatchFixture,
  MatchLineup,
  Player,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';

interface LineupScreenProps {
  config: RoomConfig;
  fixture: MatchFixture;
  userFranchise: Franchise;
  opponentFranchise: Franchise;
  onLockLineup: (userLineup: MatchLineup) => void;
}

type LineupTab = 'BATTING_ORDER' | 'SUBSTITUTES';

function formatCountdown(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const LineupScreen: React.FC<LineupScreenProps> = ({
  config,
  fixture,
  userFranchise,
  opponentFranchise,
  onLockLineup,
}) => {
  const mode = resolveModeSpec(config);
  const initialAuto = useMemo(
    () => autoSelectLineup(userFranchise, mode),
    [userFranchise, mode],
  );

  const [activeTab, setActiveTab] = useState<LineupTab>('BATTING_ORDER');
  const [selectedIds, setSelectedIds] = useState<string[]>(initialAuto.playingIds);
  const [designatedWkId, setDesignatedWkId] = useState<string | null>(
    initialAuto.designatedWkId,
  );
  const [namedSubIds, setNamedSubIds] = useState<string[]>(initialAuto.namedSubIds);
  const [primaryImpactId, setPrimaryImpactId] = useState<string | null>(
    initialAuto.primaryImpactId,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(120);
  const [error, setError] = useState<string | null>(null);

  const squadPlayers = userFranchise.squad.map((s) => s.player);
  const playingPlayers: Player[] = selectedIds
    .map((id) => squadPlayers.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const selectedOverseasCount = playingPlayers.filter((p) => p.isOverseas).length;
  const benchPlayers = squadPlayers.filter((p) => !selectedIds.includes(p.id));

  const validation = useMemo(
    () =>
      validateLineupSelection(
        playingPlayers,
        mode,
        designatedWkId,
        userFranchise.captainId,
      ),
    [playingPlayers, mode, designatedWkId, userFranchise.captainId],
  );

  const togglePlayer = (playerId: string, isOverseas: boolean) => {
    setError(null);
    if (selectedIds.includes(playerId)) {
      if (userFranchise.captainId && playerId === userFranchise.captainId) {
        setError('Permanent Season Captain [C] is locked into every Starting Lineup.');
        return;
      }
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

  const moveBattingOrder = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= selectedIds.length) return;
    const reordered = [...selectedIds];
    [reordered[index], reordered[targetIdx]] = [
      reordered[targetIdx],
      reordered[index],
    ];
    setSelectedIds(reordered);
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
      setError(`You can designate up to ${mode.maxNamedSubs} Designated Substitutes.`);
      return;
    }
    const next = [...namedSubIds, playerId];
    setNamedSubIds(next);
    if (!primaryImpactId) {
      setPrimaryImpactId(playerId);
    }
  };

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
  const captainPlayer = squadPlayers.find((p) => p.id === userFranchise.captainId);

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1140px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              {fixture.label} · vs {opponentFranchise.name} · {mode.oversPerInnings} Overs (Max {mode.maxOversPerBowler} Ov/Bowler)
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Pre-Match Strategy Window
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs uppercase text-slate-400">
                Strategy Timer (2:00)
              </div>
              <div className="font-mono-num text-2xl font-bold text-[#D4AF37]">
                {formatCountdown(secondsLeft)} ({secondsLeft}s)
              </div>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Lock In &amp; Ready</span>
            </button>
          </div>
        </div>

        {/* Summary Status Strip */}
        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-300">
          <span>
            Starting:{' '}
            <strong className="font-mono-num text-white">
              {selectedIds.length}/{mode.playingCount}
            </strong>
          </span>
          {captainPlayer && (
            <span className="inline-flex items-center gap-1 text-[#D4AF37]">
              <Crown className="h-3.5 w-3.5" />
              <span>
                Captain [C]: <strong>{captainPlayer.name}</strong>
              </span>
            </span>
          )}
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
            Subs / Impact:{' '}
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

        {/* Two Dedicated Tabs */}
        <div
          role="tablist"
          aria-label="Pre-Match Lineup Tabs"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#111830] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'BATTING_ORDER'}
            onClick={() => setActiveTab('BATTING_ORDER')}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold transition-colors ${
              activeTab === 'BATTING_ORDER'
                ? 'bg-[#00E5FF] text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>1. Batting Order &amp; Playing Lineup ({selectedIds.length}/{mode.playingCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SUBSTITUTES'}
            onClick={() => setActiveTab('SUBSTITUTES')}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold transition-colors ${
              activeTab === 'SUBSTITUTES'
                ? 'bg-[#D4AF37] text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>2. Substitution &amp; Impact Bench ({benchPlayers.length} Bench)</span>
          </button>
        </div>

        {/* TAB 1: Batting Order & Playing Lineup */}
        {activeTab === 'BATTING_ORDER' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Ordered Batting Positions 1..N */}
            <section className="lg:col-span-6 rounded-xl border border-[#00E5FF]/35 bg-[#111830] p-5 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Batting Order (#1 to #{mode.playingCount})
                </h2>
                <p className="text-xs text-slate-400">
                  Use Up / Down buttons to set your exact batting positions. Captain [C] is permanently locked.
                </p>
              </div>

              <div className="space-y-2">
                {playingPlayers.map((p, idx) => {
                  const isCaptain = p.id === userFranchise.captainId;
                  const isWk = p.id === designatedWkId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                        isCaptain
                          ? 'border-[#D4AF37]/70 bg-[#16203D]'
                          : 'border-white/10 bg-[#0B1021]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num text-xs font-extrabold text-[#00E5FF] w-6 shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                            <span>{p.name}</span>
                            {isCaptain && (
                              <span className="rounded bg-[#D4AF37] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0B1021]">
                                [C]
                              </span>
                            )}
                            {isWk && (
                              <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                [WK]
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {p.role} · {p.nationality}
                            {p.isOverseas ? ' · Overseas' : ''}
                            {isWk ? ' · Cannot Bowl' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Move ${p.name} up`}
                          disabled={idx === 0}
                          onClick={() => moveBattingOrder(idx, -1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-[#111830] text-slate-200 hover:border-[#00E5FF] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${p.name} down`}
                          disabled={idx === playingPlayers.length - 1}
                          onClick={() => moveBattingOrder(idx, 1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-[#111830] text-slate-200 hover:border-[#00E5FF] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right: Squad Roster Selection & WK Assignment */}
            <section className="lg:col-span-6 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Squad Roster ({squadPlayers.length} Signed) — Pick {mode.playingCount} &amp; 1 Match WK
                </h2>
                <p className="text-xs text-slate-400">
                  Toggle players between Starting Lineup and Bench. Switch to Tab 2 to configure Subs &amp; Impact Player.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {squadPlayers.map((p) => {
                  const inXI = selectedIds.includes(p.id);
                  const isCaptain = p.id === userFranchise.captainId;
                  const isDesignatedWk = inXI && designatedWkId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 transition-colors ${
                        isCaptain
                          ? 'border-[#D4AF37] bg-[#16203D]'
                          : isDesignatedWk
                            ? 'border-emerald-500/60 bg-[#16203D]'
                            : inXI
                              ? 'border-[#00E5FF] bg-[#16203D]'
                              : 'border-white/10 bg-[#111830] hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePlayer(p.id, p.isOverseas)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-sm font-bold text-white truncate">
                          {p.name} {isCaptain ? '[C]' : ''}
                        </div>
                        <div className="text-xs text-slate-400">
                          {p.role} · {p.nationality}
                          {p.isOverseas ? ' · Overseas' : ''}
                          {isCaptain ? ' · Locked' : ''}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {inXI && p.role === 'WK' && (
                          <button
                            type="button"
                            onClick={() => setDesignatedWkId(p.id)}
                            className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                              isDesignatedWk
                                ? 'bg-emerald-500 text-[#0B1021]'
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
                            isCaptain
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B1021]'
                              : inXI
                                ? 'border-[#00E5FF] bg-[#00E5FF] text-[#0B1021]'
                                : 'border-white/20 text-transparent'
                          }`}
                        >
                          {isCaptain ? (
                            <Lock className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: Substitution & Impact Bench */}
        {activeTab === 'SUBSTITUTES' && (
          <section className="rounded-xl border border-[#D4AF37]/35 bg-[#111830] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Substitution &amp; Impact Bench ({benchPlayers.length} Available)
                </h2>
                <p className="text-xs text-slate-400">
                  Select up to {mode.maxNamedSubs} Designated Substitutes and nominate 1 Primary Impact Player. Remember: Season Captain [C] cannot be substituted out.
                </p>
              </div>
              <div className="text-xs font-mono-num text-[#D4AF37]">
                Designated: {namedSubIds.length} / {mode.maxNamedSubs}
              </div>
            </div>

            {benchPlayers.length === 0 ? (
              <p className="text-sm text-slate-400">
                No players on the bench. Deselect a non-captain player in Tab 1 to free bench options.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {benchPlayers.map((p) => {
                  const isNamed = namedSubIds.includes(p.id);
                  const isPrimary = primaryImpactId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 ${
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
                        <div className="text-sm font-bold text-white">{p.name}</div>
                        <div className="text-xs text-slate-400">
                          {p.role} · {p.nationality}
                          {p.isOverseas ? ' · Overseas' : ''}
                          {isNamed ? ' · Designated Sub' : ' · Click to Designate'}
                        </div>
                      </button>

                      {isNamed && (
                        <button
                          type="button"
                          onClick={() => setPrimaryImpactId(p.id)}
                          className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold ${
                            isPrimary
                              ? 'bg-[#D4AF37] text-[#0B1021]'
                              : 'border border-white/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" />
                          <span>{isPrimary ? 'Impact Player' : 'Nominate Impact'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
};
