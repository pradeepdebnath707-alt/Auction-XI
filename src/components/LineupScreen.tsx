import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crown,
  Lock,
  MapPin,
  Play,
  ShieldAlert,
  Star,
  Users,
} from 'lucide-react';
import { autoSelectLineup, validateLineupSelection } from '../engine/matchSimulator';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import {
  Franchise,
  MatchFixture,
  MatchLineup,
  Player,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { TopHudBar } from './GameHudChrome';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';
import { soundEngine } from '../utils/soundEngine';

interface LineupScreenProps {
  config: RoomConfig;
  fixture: MatchFixture;
  userFranchise: Franchise;
  opponentFranchise: Franchise;
  onLockLineup: (userLineup: MatchLineup) => void;
}

type LineupTab = 'BATTING_ORDER' | 'SUBSTITUTES';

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
  const [error, setError] = useState<string | null>(null);
  const venuePitch = useMemo(
    () => fixture.pitch ?? getPitchById(),
    [fixture.pitch],
  );
  const pitchBadges = useMemo(() => getPitchBadges(venuePitch), [venuePitch]);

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
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`${fixture.label} vs ${opponentFranchise.shortCode} · ${mode.oversPerInnings} Ov`}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
        rightActions={
          <div className="neu-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5 text-[#00E5FF]" />
            <span className="font-semibold text-slate-200 truncate max-w-[180px]">
              {venuePitch.name}
            </span>
          </div>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1140px] space-y-5 pb-2">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
                {fixture.label} · vs {opponentFranchise.name} · {mode.oversPerInnings} Overs (Max {mode.maxOversPerBowler} Ov/Bowler)
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Pre-Match Lineup &amp; Pitch Report
              </h1>
            </div>
          </div>

          {/* World Venue & Pitch Intelligence Card */}
          <section
            aria-label="Venue and Pitch Conditions"
            className="neu-card-highlight p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#F5B82E]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {venuePitch.name} · {venuePitch.city}
                </span>
              </div>
              <div className="text-sm font-bold text-white">
                {venuePitch.tagline}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {venuePitch.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {pitchBadges.map((badge) => (
                <span
                  key={badge.label}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap ${
                    badge.tone === 'GOLD'
                      ? 'border-[#F5B82E]/50 bg-[#F5B82E]/15 text-[#F5B82E]'
                      : badge.tone === 'EMERALD'
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : badge.tone === 'ROSE'
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                          : 'border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]'
                  }`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          </section>

          {/* Summary Status Strip */}
          <div className="neu-inset flex flex-wrap items-center gap-4 px-4 py-3 text-xs sm:text-sm text-slate-300">
            <span>
              Starting:{' '}
              <strong className="font-mono-num text-white">
                {selectedIds.length}/{mode.playingCount}
              </strong>
            </span>
            {captainPlayer && (
              <span className="inline-flex items-center gap-1 text-[#F5B82E]">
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
              <strong className="font-mono-num text-[#F5B82E]">
                {namedSubIds.length}/{mode.maxNamedSubs}
              </strong>
            </span>
          </div>

          {validation.tacticalWarning && !error && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{validation.tacticalWarning}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Two Dedicated Tabs */}
          <div
            role="tablist"
            aria-label="Pre-Match Lineup Tabs"
            className="neu-inset flex flex-wrap items-center gap-2 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'BATTING_ORDER'}
              onClick={() => {
                soundEngine.playScreenSlide();
                setActiveTab('BATTING_ORDER');
              }}
              className={`neu-press inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold ${
                activeTab === 'BATTING_ORDER'
                  ? 'bg-[#00E5FF] text-[#090D1A]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>1. Batting Order &amp; Playing Lineup ({selectedIds.length}/{mode.playingCount})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'SUBSTITUTES'}
              onClick={() => {
                soundEngine.playScreenSlide();
                setActiveTab('SUBSTITUTES');
              }}
              className={`neu-press inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold ${
                activeTab === 'SUBSTITUTES'
                  ? 'gold-metallic-btn'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>2. Substitution &amp; Impact Bench ({benchPlayers.length} Bench)</span>
            </button>
          </div>

        {/* TAB 1: Batting Order & Playing Lineup */}
        {activeTab === 'BATTING_ORDER' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Ordered Batting Positions 1..N */}
            <section className="lg:col-span-6 neu-card p-5 space-y-3">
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
                  const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                  const country = getCountryDisplay(p.nationality);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                        isCaptain ? 'neu-card-gold' : 'neu-inset'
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
                              <span className="rounded bg-[#F5B82E] px-1.5 py-0.5 text-[10px] font-extrabold text-[#090D1A]">
                                [C]
                              </span>
                            )}
                            {isWk && (
                              <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                [WK]
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <span className={roleTag.textClass}>{roleTag.label}</span>
                            <span>· {country.flag} {country.code}</span>
                            {p.isOverseas ? '· OVS' : ''}
                            {isWk ? '· Cannot Bowl' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Move ${p.name} up`}
                          disabled={idx === 0}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            moveBattingOrder(idx, -1);
                          }}
                          className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:border-[#00E5FF] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${p.name} down`}
                          disabled={idx === playingPlayers.length - 1}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            moveBattingOrder(idx, 1);
                          }}
                          className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:border-[#00E5FF] disabled:opacity-30"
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
                  const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                  const country = getCountryDisplay(p.nationality);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-4 py-3 ${
                        isCaptain
                          ? 'neu-card-gold'
                          : isDesignatedWk
                            ? 'neu-card border-emerald-500/60 bg-[#14252F]'
                            : inXI
                              ? 'neu-card-highlight'
                              : 'neu-inset hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          togglePlayer(p.id, p.isOverseas);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-sm font-bold text-white truncate">
                          {p.name} {isCaptain ? '[C]' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          <span className={roleTag.textClass}>{roleTag.label}</span> · {country.flag} {country.code}
                          {p.isOverseas ? ' · OVS' : ''}
                          {isCaptain ? ' · Locked' : ''}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {inXI && p.role === 'WK' && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setDesignatedWkId(p.id);
                            }}
                            className={`neu-press rounded-lg px-2 py-1 text-[11px] font-bold ${
                              isDesignatedWk
                                ? 'bg-emerald-500 text-[#090D1A]'
                                : 'border border-white/15 text-slate-300 hover:text-white'
                            }`}
                          >
                            {isDesignatedWk ? 'Match WK' : 'Set WK'}
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Toggle ${p.name}`}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            togglePlayer(p.id, p.isOverseas);
                          }}
                          className={`neu-press inline-flex h-6 w-6 items-center justify-center rounded-md border ${
                            isCaptain
                              ? 'border-[#F5B82E] bg-[#F5B82E] text-[#090D1A]'
                              : inXI
                                ? 'border-[#00E5FF] bg-[#00E5FF] text-[#090D1A]'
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
          <section className="neu-card-gold p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Substitution &amp; Impact Bench ({benchPlayers.length} Available)
                </h2>
                <p className="text-xs text-slate-400">
                  Select up to {mode.maxNamedSubs} Designated Substitutes and nominate 1 Primary Impact Player. Remember: Season Captain [C] cannot be substituted out.
                </p>
              </div>
              <div className="neu-pill px-3 py-1 text-xs font-mono-num text-[#F5B82E]">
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
                  const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                  const country = getCountryDisplay(p.nationality);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                        isPrimary
                          ? 'neu-card-gold'
                          : isNamed
                            ? 'neu-card-highlight'
                            : 'neu-inset'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          toggleNamedSub(p.id);
                        }}
                        className="flex-1 text-left"
                      >
                        <div className="text-sm font-bold text-white">{p.name}</div>
                        <div className="text-xs text-slate-400">
                          <span className={roleTag.textClass}>{roleTag.label}</span> · {country.flag} {country.code}
                          {p.isOverseas ? ' · OVS' : ''}
                          {isNamed ? ' · Designated Sub' : ' · Click to Designate'}
                        </div>
                      </button>

                      {isNamed && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            setPrimaryImpactId(p.id);
                          }}
                          className={`neu-press inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            isPrimary
                              ? 'gold-metallic-btn'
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
      </div>

      <footer className="shrink-0 z-20 border-t border-white/[0.07] bg-[#0A0F1E]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            XI: <strong className="text-white">{selectedIds.length}/{mode.playingCount}</strong> · Match WK:{' '}
            <strong className="text-emerald-400">{designatedWkPlayer?.name ?? 'Unassigned'}</strong> ·{' '}
            Impact Sub: <strong className="text-[#F5B82E]">{benchPlayers.find((p) => p.id === primaryImpactId)?.name ?? 'Auto'}</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              handleConfirm();
            }}
            className="gold-metallic-btn neu-press inline-flex min-h-[44px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>START MATCH</span>
          </button>
        </div>
      </footer>
    </main>
  );
};
