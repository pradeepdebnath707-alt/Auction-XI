import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  GripVertical,
  Lock,
  MapPin,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import stadiumTitleBg from '../assets/images/stadium_title_bg_1796498721671.jpg';
import {
  calculateBatterBaseScore,
  getBowlerTacticalProfile,
  getOfficialAbilityTag,
} from '../engine/ballResolutionEngine';
import {
  autoFillBowlingPlan,
  countBowlerPlannedOvers,
  getBowlerOverNumbers,
  getNormalizedBowlingPlans,
  validateBowlingPlanAssignment,
} from '../engine/bowlingPlanEngine';
import {
  autoSelectLineup,
  reorderBattingOrderByIndex,
  resolveTournamentXI,
  validateLineupSelection,
} from '../engine/matchSimulator';
import {
  getCaptainChemistryBonus,
  getEffectivePlayerOvr,
} from '../engine/franchiseSystemsEngine';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import {
  BowlingPlanPreset,
  BowlingPlanPresetId,
  BowlingSelectionMode,
  Franchise,
  MatchFixture,
  MatchLineup,
  Player,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import {
  UndoToast,
  getBattingSlotTag,
  useDragReorder,
} from './BattingOrderDragControls';
import { TopHudBar } from './GameHudChrome';
import { RankOvrPill } from './PlayerRankMeta';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';
import { soundEngine } from '../utils/soundEngine';

interface LineupScreenProps {
  config: RoomConfig;
  fixture: MatchFixture;
  userFranchise: Franchise;
  opponentFranchise: Franchise;
  onLockLineup: (
    userLineup: MatchLineup,
    bowlingPlansPayload?: {
      savedBowlingPlans: BowlingPlanPreset[];
      activeBowlingPlanId: BowlingPlanPresetId;
      bowlingSelectionMode: BowlingSelectionMode;
    },
  ) => void;
  onSkipWithAutoXI?: () => void;
}

type LineupTab = 'BATTING_ORDER' | 'SUBSTITUTES' | 'BOWLING_LINEUP';

export const LineupScreen: React.FC<LineupScreenProps> = ({
  config,
  fixture,
  userFranchise,
  opponentFranchise,
  onLockLineup,
  onSkipWithAutoXI,
}) => {
  const mode = resolveModeSpec(config);
  const venuePitch = useMemo(
    () => fixture.pitch ?? getPitchById(),
    [fixture.pitch],
  );
  const resolvedInitial = useMemo(
    () => resolveTournamentXI(userFranchise, mode, venuePitch, config.difficulty),
    [userFranchise, mode, venuePitch, config.difficulty],
  );

  const [activeTab, setActiveTab] = useState<LineupTab>('BATTING_ORDER');
  const [lineupSource, setLineupSource] = useState<'SAVED' | 'AUTO_FALLBACK'>(
    resolvedInitial.source,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    resolvedInitial.lineup.playingIds,
  );
  const [designatedWkId, setDesignatedWkId] = useState<string | null>(
    resolvedInitial.lineup.designatedWkId,
  );
  const [namedSubIds, setNamedSubIds] = useState<string[]>(
    resolvedInitial.lineup.namedSubIds,
  );
  const [primaryImpactId, setPrimaryImpactId] = useState<string | null>(
    resolvedInitial.lineup.primaryImpactId,
  );
  const [bowlingPlans, setBowlingPlans] = useState<BowlingPlanPreset[]>(() =>
    getNormalizedBowlingPlans(userFranchise.savedBowlingPlans),
  );
  const [activeBowlingPlanId, setActiveBowlingPlanId] =
    useState<BowlingPlanPresetId>(
      userFranchise.activeBowlingPlanId ?? 'plan_1',
    );
  const [bowlingSelectionMode, setBowlingSelectionMode] =
    useState<BowlingSelectionMode>(
      userFranchise.bowlingSelectionMode ?? 'MANUAL',
    );
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoveredBenchId, setHoveredBenchId] = useState<string | null>(null);
  const [collapsingIds, setCollapsingIds] = useState<Record<string, boolean>>({});
  const [undoEntry, setUndoEntry] = useState<{
    player: Player;
    index: number;
    wasWk: boolean;
  } | null>(null);
  const collapseTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    return () => {
      Object.values(collapseTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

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
        config.difficulty,
      ),
    [playingPlayers, mode, designatedWkId, userFranchise.captainId, config.difficulty],
  );

  const commitRemoveFromPlaying = (playerId: string) => {
    if (collapseTimersRef.current[playerId]) {
      window.clearTimeout(collapseTimersRef.current[playerId]);
      delete collapseTimersRef.current[playerId];
    }
    const idx = selectedIds.indexOf(playerId);
    if (idx < 0) {
      setCollapsingIds((prev) => {
        if (!prev[playerId]) return prev;
        const copy = { ...prev };
        delete copy[playerId];
        return copy;
      });
      return;
    }
    const removedPlayer = squadPlayers.find((p) => p.id === playerId);
    const wasWk = designatedWkId === playerId;
    const nextIds = selectedIds.filter((id) => id !== playerId);

    setSelectedIds(nextIds);
    setCollapsingIds((prev) => {
      const copy = { ...prev };
      delete copy[playerId];
      return copy;
    });
    if (wasWk) {
      const replacementWk = squadPlayers.find(
        (p) => nextIds.includes(p.id) && p.role === 'WK',
      );
      setDesignatedWkId(replacementWk?.id ?? null);
    }
    if (removedPlayer) {
      setUndoEntry({ player: removedPlayer, index: idx, wasWk });
    }
  };

  const triggerCollapseBench = (playerId: string) => {
    if (collapsingIds[playerId]) return;
    closeSwipe();
    setCollapsingIds((prev) => ({ ...prev, [playerId]: true }));
    collapseTimersRef.current[playerId] = window.setTimeout(() => {
      commitRemoveFromPlaying(playerId);
    }, 280);
  };

  const handleUndoBench = () => {
    if (!undoEntry) return;
    const { player, index, wasWk } = undoEntry;
    setUndoEntry(null);
    setError(null);
    if (selectedIds.includes(player.id)) return;
    if (selectedIds.length >= mode.playingCount) {
      setError(`Lineup is already full (${mode.playingCount}). Remove someone to undo.`);
      return;
    }
    if (player.isOverseas && selectedOverseasCount >= mode.maxOverseasPlaying) {
      setError(`Overseas cap (${mode.maxOverseasPlaying}) reached; cannot restore ${player.name}.`);
      return;
    }
    const nextIds = [...selectedIds];
    nextIds.splice(Math.min(index, nextIds.length), 0, player.id);
    setSelectedIds(nextIds);
    setNamedSubIds((prev) => prev.filter((id) => id !== player.id));
    if (wasWk || (player.role === 'WK' && !designatedWkId)) {
      setDesignatedWkId(player.id);
    }
  };

  const handleReorderByIndex = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    soundEngine.playButtonTouch();
    setSelectedIds((prev) => reorderBattingOrderByIndex(prev, fromIndex, toIndex));
  };

  const {
    containerRef: dragContainerRef,
    dragState,
    startPointer,
    movePointer,
    endPointer,
    getRowTransform,
    closeSwipe,
  } = useDragReorder({
    itemIds: selectedIds,
    onReorder: handleReorderByIndex,
    defaultRowHeight: 50,
    maxSwipeLeftPx: 162,
  });

  const togglePlayer = (playerId: string, isOverseas: boolean) => {
    setError(null);
    if (selectedIds.includes(playerId)) {
      if (userFranchise.captainId && playerId === userFranchise.captainId) {
        setError('Permanent Season Captain [C] is locked into every Starting Lineup.');
        return;
      }
      triggerCollapseBench(playerId);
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
    const added = squadPlayers.find((p) => p.id === playerId);
    const nextIds = [...selectedIds, playerId];
    setSelectedIds(nextIds);
    setNamedSubIds((prev) => prev.filter((id) => id !== playerId));
    if (primaryImpactId === playerId) {
      setPrimaryImpactId(null);
    }
    if (added?.role === 'WK' && !designatedWkId) {
      setDesignatedWkId(added.id);
    }
  };

  const handleResetToAutoBestXI = () => {
    soundEngine.playButtonTouch();
    const auto = autoSelectLineup(userFranchise, mode, venuePitch, config.difficulty);
    setSelectedIds(auto.playingIds);
    setDesignatedWkId(auto.designatedWkId);
    setNamedSubIds(auto.namedSubIds);
    setPrimaryImpactId(auto.primaryImpactId);
    setLineupSource('AUTO_FALLBACK');
    setError(null);
    closeSwipe();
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

  const activeBowlingPlan = useMemo(
    () =>
      bowlingPlans.find((p) => p.id === activeBowlingPlanId) ?? bowlingPlans[0],
    [bowlingPlans, activeBowlingPlanId],
  );

  const eligibleBowlers = useMemo(
    () =>
      playingPlayers.filter((p) => p.id !== designatedWkId),
    [playingPlayers, designatedWkId],
  );

  const assignedOversCount = useMemo(() => {
    let count = 0;
    for (let ov = 1; ov <= mode.oversPerInnings; ov++) {
      const assignedId = activeBowlingPlan.overs[ov];
      if (assignedId && selectedIds.includes(assignedId) && assignedId !== designatedWkId) {
        count += 1;
      }
    }
    return count;
  }, [activeBowlingPlan, mode.oversPerInnings, selectedIds, designatedWkId]);

  const handleAssignOverBowler = (overNumber: number, bowlerId: string | null) => {
    setError(null);
    setPlanNotice(null);
    const check = validateBowlingPlanAssignment({
      overs: activeBowlingPlan.overs,
      overNumber,
      bowlerId,
      maxOvers: mode.oversPerInnings,
      maxOversPerBowler: mode.maxOversPerBowler,
      playingIds: selectedIds,
      designatedWkId,
    });
    if (!check.valid) {
      setError(check.reason ?? 'Invalid bowling assignment.');
      return;
    }
    soundEngine.playButtonTouch();
    setBowlingPlans((prev) =>
      prev.map((plan) =>
        plan.id === activeBowlingPlanId
          ? {
              ...plan,
              overs: {
                ...plan.overs,
                [overNumber]: bowlerId,
              },
            }
          : plan,
      ),
    );
    if (bowlerId && bowlingSelectionMode !== 'PLAN') {
      setBowlingSelectionMode('PLAN');
    }
  };

  const handleAutoFillBowlingPlan = () => {
    soundEngine.playButtonTouch();
    setError(null);
    const filled = autoFillBowlingPlan({
      playingPlayers,
      designatedWkId,
      maxOvers: mode.oversPerInnings,
      maxOversPerBowler: mode.maxOversPerBowler,
    });
    setBowlingPlans((prev) =>
      prev.map((plan) =>
        plan.id === activeBowlingPlanId ? { ...plan, overs: filled } : plan,
      ),
    );
    setBowlingSelectionMode('PLAN');
    setPlanNotice(
      `Auto-filled ${activeBowlingPlan.name} (${mode.oversPerInnings} overs, max ${mode.maxOversPerBowler}/bowler).`,
    );
  };

  const handleClearBowlingPlan = () => {
    soundEngine.playButtonTouch();
    setError(null);
    setBowlingPlans((prev) =>
      prev.map((plan) =>
        plan.id === activeBowlingPlanId ? { ...plan, overs: {} } : plan,
      ),
    );
    setPlanNotice(`Cleared ${activeBowlingPlan.name}. Manual selection will prompt between overs.`);
  };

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
    const currentPlan =
      bowlingPlans.find((p) => p.id === activeBowlingPlanId) ?? bowlingPlans[0];
    onLockLineup(
      {
        franchiseId: userFranchise.id,
        playingIds: selectedIds,
        designatedWkId,
        namedSubIds: resolvedSubs,
        primaryImpactId:
          primaryImpactId ?? resolvedSubs[0] ?? benchPlayers[0]?.id ?? null,
        bowlingSelectionMode,
        activeBowlingPlanId,
        bowlingPlanOvers: currentPlan.overs,
      },
      {
        savedBowlingPlans: bowlingPlans,
        activeBowlingPlanId,
        bowlingSelectionMode,
      },
    );
  };

  const designatedWkPlayer = playingPlayers.find((p) => p.id === designatedWkId);
  const captainPlayer = squadPlayers.find((p) => p.id === userFranchise.captainId);

  return (
    <main className="relative h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <img
        src={stadiumTitleBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
      />

      <TopHudBar
        roomBadge={`${fixture.label} vs ${opponentFranchise.shortCode} · ${mode.oversPerInnings} Ov`}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
        rightActions={
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 font-mono-num text-[10px] font-extrabold whitespace-nowrap ${
                lineupSource === 'SAVED'
                  ? 'border-[#F5B82E]/60 bg-[#F5B82E]/15 text-[#FDE047]'
                  : 'border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]'
              }`}
            >
              {lineupSource === 'SAVED' ? 'SAVED TOURNAMENT XI' : 'AUTO BEST XI'}
            </span>
            <span className="rounded-full border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-1 font-mono-num text-[11px] font-extrabold text-emerald-200 whitespace-nowrap">
              WK≥1 · OVS≤{mode.maxOverseasPlaying}
            </span>
            <div className="neu-pill hidden md:inline-flex items-center gap-1.5 px-3 py-1 text-xs">
              <MapPin className="h-3.5 w-3.5 text-[#00E5FF]" />
              <span className="font-semibold text-slate-200 truncate max-w-[160px]">
                {venuePitch.name}
              </span>
            </div>
          </div>
        }
      />

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto neu-scroll px-3 py-3 sm:px-6">
        <div className="mx-auto max-w-[1320px] space-y-3 pb-2">
          {/* PRE-MATCH BROADCAST STADIUM SUMMARY CARD */}
          <section
            aria-label="Pre-Match Stadium Summary"
            className="neu-card-highlight p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="rounded-lg px-2.5 py-1 font-display text-sm font-extrabold text-white shadow"
                  style={{ backgroundColor: userFranchise.accentHex }}
                >
                  {userFranchise.shortCode}
                </span>
                <span className="text-xs font-extrabold text-[#F5B82E]">VS</span>
                <span
                  className="rounded-lg px-2.5 py-1 font-display text-sm font-extrabold text-white shadow"
                  style={{ backgroundColor: opponentFranchise.accentHex }}
                >
                  {opponentFranchise.shortCode}
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#F5B82E]">
                  <span>{fixture.label}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#00E5FF]">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {venuePitch.name}, {venuePitch.city}
                  </span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                  {userFranchise.name} vs {opponentFranchise.name} · {venuePitch.tagline}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {pitchBadges.map((badge) => (
                <span
                  key={badge.label}
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap ${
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

          {/* Compact Tactical Readiness Strip + Tab Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Pre-Match Lineup Tabs"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'BATTING_ORDER'}
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setActiveTab('BATTING_ORDER');
                }}
                className={`rcpl-angled-tab px-4 py-2 text-xs font-extrabold tracking-wider ${
                  activeTab === 'BATTING_ORDER'
                    ? 'bg-[#F5B82E] text-[#070812]'
                    : 'border border-blue-400/25 bg-[#0F172A]/85 text-slate-200 hover:text-white'
                }`}
              >
                <span>
                  1. PLAYING XI &amp; BATTING ORDER ({selectedIds.length}/{mode.playingCount})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'SUBSTITUTES'}
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setActiveTab('SUBSTITUTES');
                }}
                className={`rcpl-angled-tab px-4 py-2 text-xs font-extrabold tracking-wider ${
                  activeTab === 'SUBSTITUTES'
                    ? 'bg-[#F5B82E] text-[#070812]'
                    : 'border border-blue-400/25 bg-[#0F172A]/85 text-slate-200 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  2. BENCH &amp; IMPACT SUBS ({benchPlayers.length})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-tab-bowling-lineup="true"
                aria-selected={activeTab === 'BOWLING_LINEUP'}
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setActiveTab('BOWLING_LINEUP');
                }}
                className={`rcpl-angled-tab px-4 py-2 text-xs font-extrabold tracking-wider ${
                  activeTab === 'BOWLING_LINEUP'
                    ? 'bg-[#F5B82E] text-[#070812]'
                    : 'border border-blue-400/25 bg-[#0F172A]/85 text-slate-200 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  3. BOWLING LINEUP ({bowlingSelectionMode === 'PLAN' ? `${assignedOversCount}/${mode.oversPerInnings}` : 'MANUAL'})
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="neu-inset flex flex-wrap items-center gap-3 px-3 py-1.5 text-[11px] text-slate-300">
                {captainPlayer && (() => {
                  const chem = getCaptainChemistryBonus(userFranchise.captainTenureYears ?? 1);
                  return (
                    <span className="inline-flex items-center gap-1.5 text-[#F5B82E]">
                      <Crown className="h-3 w-3" />
                      <strong>{captainPlayer.name} [C]</strong>
                      {chem.badgeLabel && (
                        <span
                          data-captain-chemistry-squad="true"
                          title={chem.description}
                          className="rounded-full border border-[#F5B82E]/70 bg-[#F5B82E]/20 px-2 py-0.5 font-mono-num text-[9px] font-extrabold tracking-wide text-[#FDE047]"
                        >
                          ★ {chem.badgeLabel}
                        </span>
                      )}
                    </span>
                  );
                })()}
                <span>
                  OVS:{' '}
                  <strong className="font-mono-num text-[#00E5FF]">
                    {selectedOverseasCount}/{mode.maxOverseasPlaying}
                  </strong>
                </span>
                <span>
                  WK:{' '}
                  <strong className={designatedWkPlayer ? 'text-emerald-400' : 'text-amber-300'}>
                    {designatedWkPlayer ? designatedWkPlayer.name : 'Unassigned'}
                  </strong>
                </span>
                <span>
                  Bowlers:{' '}
                  <strong className="font-mono-num text-sky-300">
                    {validation.specialistBowlersCount}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetToAutoBestXI}
                className="neu-inset neu-press inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#00E5FF] hover:border-[#00E5FF]/60"
                title="Auto-select highest OVR valid XI"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Auto Best XI</span>
              </button>
            </div>
          </div>

          {validation.tacticalWarning && !error && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/35 px-3.5 py-2 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{validation.tacticalWarning}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/45 px-3.5 py-2 text-xs sm:text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: DRAG-TO-REORDER / DRAG-LEFT PLAYING XI & CAROUSEL BENCH */}
          {activeTab === 'BATTING_ORDER' && (
            <div className="space-y-3">
              <section
                aria-label="Horizontal Playing XI Tactical Grid"
                className="neu-card overflow-hidden"
              >
                {/* Shared Horizontally Scrollable Table Frame (header + rows stay aligned) */}
                <div className="overflow-x-auto neu-scroll pr-[16px]">
                  <div className="min-w-[720px]">
                    {/* Header Strip */}
                    <div className="lineup-row border-b border-blue-400/20 bg-[#0F295C]/55 text-[9.5px] lg:text-[10px] font-extrabold uppercase tracking-wider text-blue-100">
                      <span>#</span>
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span>Player</span>
                        <span className="hidden sm:inline font-normal normal-case text-sky-300/80 truncate">
                          (drag row to reorder)
                        </span>
                      </span>
                      <span>Role / Rank</span>
                      <span className="text-center">Bat</span>
                      <span className="text-center">Bowl / Type</span>
                      <span>Ability Tag</span>
                      <span className="text-right">Order / Status</span>
                    </div>

                    {/* GPU-Accelerated Drag-to-Reorder Row Cards */}
                    <div
                      ref={dragContainerRef}
                      className="divide-y divide-white/[0.06] py-1.5 pl-1.5 pr-1 space-y-1.5"
                    >
                  {playingPlayers.map((p, idx) => {
                    const isCaptain = p.id === userFranchise.captainId;
                    const isWk = p.id === designatedWkId;
                    const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                    const country = getCountryDisplay(p.nationality);
                    const batScore = Math.round(calculateBatterBaseScore(p).BatBase);
                    const tac = getBowlerTacticalProfile(p);
                    const officialTag = getOfficialAbilityTag(p);
                    const isCollapsing = Boolean(collapsingIds[p.id]);
                    const { style: dragStyle, isDragging } =
                      getRowTransform(idx, p.id);
                    const slotLabel = getBattingSlotTag(idx + 1, playingPlayers.length);

                    return (
                      <div
                        key={p.id}
                        data-drag-row="true"
                        onTransitionEnd={(e) => {
                          if (
                            isCollapsing &&
                            e.propertyName === 'max-height'
                          ) {
                            commitRemoveFromPlaying(p.id);
                          }
                        }}
                        className={`collapse-delete-item relative rounded-xl overflow-hidden border border-white/[0.06] bg-[#060916]/65 ${
                          isCollapsing ? 'is-collapsing' : ''
                        }`}
                      >
                        {/* Foreground Draggable Card Surface (Quick-slot pills & duplicate arrows removed) */}
                        <div
                          onPointerDown={(e) => startPointer(e, idx, p.id, false)}
                          onPointerMove={movePointer}
                          onPointerUp={endPointer}
                          onPointerCancel={endPointer}
                          style={{
                            ...dragStyle,
                            touchAction: 'pan-y',
                          }}
                          className={`spring-reorder-item lineup-row relative z-10 rounded-xl select-none cursor-grab active:cursor-grabbing ${
                            isDragging
                              ? 'is-dragging bg-[#15295B]'
                              : isCaptain
                                ? 'bg-[#2B1D12] hover:bg-[#362417]'
                                : isWk
                                  ? 'bg-[#092822] hover:bg-[#0D332B]'
                                  : 'bg-[#0B1226] hover:bg-[#111C38]'
                          }`}
                        >
                          {/* Slot # + Drag Grip */}
                          <div className="flex items-center gap-0.5 whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Drag ${p.name} to reorder`}
                              onPointerDown={(e) => startPointer(e, idx, p.id, true)}
                              onPointerMove={movePointer}
                              onPointerUp={endPointer}
                              onPointerCancel={endPointer}
                              className="inline-flex h-6 w-4 items-center justify-center text-slate-400 hover:text-[#F5B82E] cursor-grab active:cursor-grabbing touch-none"
                              title="Drag to reorder"
                            >
                              <GripVertical className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono-num text-xs font-extrabold text-[#00E5FF]">
                              #{idx + 1}
                            </span>
                          </div>

                          {/* Player Name + Flags + Badges */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-bold text-white truncate">
                                {p.name}
                              </span>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {country.flag} {country.code}
                              </span>
                              {p.isOverseas && (
                                <span className="rounded bg-[#00E5FF]/15 border border-[#00E5FF]/40 px-1 text-[9px] font-bold text-[#00E5FF] shrink-0">
                                  OVS
                                </span>
                              )}
                              {isCaptain && (
                                <span className="rounded bg-[#F5B82E] px-1.5 py-0.2 text-[9px] font-extrabold text-[#070812] shrink-0">
                                  [C]
                                </span>
                              )}
                              {isWk && (
                                <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300 shrink-0">
                                  [WK]
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400/90 leading-tight">
                              {slotLabel}
                            </div>
                          </div>

                          {/* Role / Rank */}
                          <div className="flex items-center gap-1 whitespace-nowrap min-w-0 pr-0.5">
                            <span
                              className={`rounded border px-1 py-0.5 text-[9.5px] font-extrabold leading-none shrink-0 ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                            >
                              {roleTag.label}
                            </span>
                            {(() => {
                              const tier = p.rank ?? p.rankTier ?? 'C';
                              const living = getEffectivePlayerOvr(p);
                              const badgeCls =
                                tier === 'S'
                                  ? 'rank-badge-s'
                                  : tier === 'A'
                                    ? 'rank-badge-a'
                                    : tier === 'B'
                                      ? 'rank-badge-b'
                                      : 'rank-badge-c';
                              const rankPrefix = p.isMemePlayer
                                ? `CLASS ${tier}`
                                : `RANK ${tier}`;
                              return (
                                <span
                                  data-live-ovr={living}
                                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold uppercase tracking-tight leading-none whitespace-nowrap shrink-0 ${badgeCls}`}
                                >
                                  <span>{rankPrefix}</span>
                                  <span className="opacity-65">·</span>
                                  <span>{living}</span>
                                </span>
                              );
                            })()}
                            {(() => {
                              const base = p.baseEraOvr ?? p.ovr ?? 72;
                              const living = getEffectivePlayerOvr(p);
                              const diff = living - base;
                              if (diff === 0) return null;
                              return (
                                <span
                                  data-living-ovr-delta="true"
                                  title={`Living OVR ${living} (Base ${base})`}
                                  className={`rounded px-1 py-0.5 font-mono-num text-[8.5px] font-extrabold leading-none shrink-0 ${
                                    diff > 0
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-rose-500/20 text-rose-300'
                                  }`}
                                >
                                  {diff > 0 ? `+${diff}` : diff}
                                </span>
                              );
                            })()}
                          </div>

                          {/* Bat */}
                          <div className="text-center font-mono-num text-xs font-bold text-white whitespace-nowrap">
                            {batScore}
                          </div>

                          {/* Bowl / Type */}
                          <div className="text-center font-mono-num text-xs whitespace-nowrap">
                            {tac.isValidBowler ? (
                              <span className="text-[#00E5FF] font-bold">
                                {tac.accuracy} · {tac.bowlingCode}
                              </span>
                            ) : (
                              <span className="text-slate-500 font-bold">0 · NO</span>
                            )}
                          </div>

                          {/* Ability Tag */}
                          <div className="whitespace-nowrap truncate">
                            {officialTag ? (
                              <span className="rounded border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE047]">
                                {officialTag.title}
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </div>

                          {/* Controls: Standalone Crimson BENCH Button Only (drag row to reorder) */}
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap" data-no-drag="true">
                            {p.role === 'WK' && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playButtonTouch();
                                  setDesignatedWkId(p.id);
                                }}
                                className={`rounded px-1.5 py-1 text-[10px] font-bold shrink-0 ${
                                  isWk
                                    ? 'bg-emerald-500 text-[#070812]'
                                    : 'border border-white/15 text-slate-300 hover:text-white'
                                }`}
                              >
                                {isWk ? 'WK' : 'Set WK'}
                              </button>
                            )}
                            {isCaptain ? (
                              <span
                                aria-label={`${p.name} captain locked`}
                                title="Captain Locked"
                                className="inline-flex min-w-[72px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#F5B82E] bg-[#F5B82E] px-[14px] py-[6px] text-[10px] font-extrabold uppercase text-[#070812] whitespace-nowrap"
                              >
                                <Lock className="h-3 w-3 shrink-0" />
                                <span>Locked</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Bench ${p.name}`}
                                onClick={() => {
                                  soundEngine.playButtonTouch();
                                  togglePlayer(p.id, p.isOverseas);
                                }}
                                className="lineup-bench-btn neu-press inline-flex items-center justify-center rounded-lg border border-rose-400/70 bg-rose-900/75 text-[10px] font-extrabold uppercase tracking-wider text-rose-50 hover:bg-rose-600 hover:border-rose-300"
                                title="Move to Bench"
                              >
                                BENCH
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Horizontal Squad Bench Strip with Subtle 3D Carousel Depth */}
              {benchPlayers.length > 0 && (
                <section aria-label="Squad Bench Selection" className="neu-card p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                      Available Squad Bench ({benchPlayers.length}) — Tap to Add to Starting Lineup
                    </span>
                    {dragState.activeIndex !== null && (
                      <span className="text-[11px] font-bold text-[#F5B82E]">
                        Drop on slot #{(dragState.hoverIndex ?? dragState.activeIndex) + 1}
                      </span>
                    )}
                  </div>
                  <div
                    className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
                    onMouseLeave={() => setHoveredBenchId(null)}
                  >
                    {benchPlayers.map((p) => {
                      const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                      const tag = getOfficialAbilityTag(p);
                      const isActive = hoveredBenchId === p.id;
                      const isRecessed = hoveredBenchId !== null && !isActive;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => setHoveredBenchId(p.id)}
                          onFocus={() => setHoveredBenchId(p.id)}
                          onBlur={() => setHoveredBenchId(null)}
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            togglePlayer(p.id, p.isOverseas);
                          }}
                          className={`carousel-depth-card neu-inset neu-press p-2.5 text-left hover:border-[#00E5FF]/60 space-y-1 ${
                            isActive
                              ? 'is-depth-active'
                              : isRecessed
                                ? 'is-recessed'
                                : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className={`font-extrabold ${roleTag.textClass}`}>
                              {roleTag.label}
                              {p.isOverseas ? ' · OVS' : ''}
                            </span>
                            <span className="font-mono-num text-slate-400">
                              OVR {getEffectivePlayerOvr(p)}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          {tag && (
                            <div className="text-[10px] font-bold text-[#FDE047] truncate">
                              ★ {tag.title}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: HORIZONTAL SUBSTITUTION & IMPACT BENCH */}
          {activeTab === 'SUBSTITUTES' && (
            <section className="neu-card-gold p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    Substitution &amp; Impact Bench ({benchPlayers.length} Available)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Select up to {mode.maxNamedSubs} Designated Substitutes and nominate 1 Primary Impact Player.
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
                <div className="overflow-x-auto neu-scroll">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                        <th className="px-3 py-2">Bench Player</th>
                        <th className="px-2 py-2">Role</th>
                        <th className="px-2 py-2 text-center">Bat</th>
                        <th className="px-2 py-2 text-center">Bowl</th>
                        <th className="px-3 py-2">Ability Tag</th>
                        <th className="px-3 py-2 text-right">Sub / Impact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {benchPlayers.map((p) => {
                        const isNamed = namedSubIds.includes(p.id);
                        const isPrimary = primaryImpactId === p.id;
                        const roleTag = getDisplayRoleTag(p.role, p.bowlingStyle);
                        const country = getCountryDisplay(p.nationality);
                        const batScore = Math.round(calculateBatterBaseScore(p).BatBase);
                        const tac = getBowlerTacticalProfile(p);
                        const tag = getOfficialAbilityTag(p);
                        return (
                          <tr key={p.id} className="border-b border-white/[0.06]">
                            <td className="px-3 py-2 font-bold text-white whitespace-nowrap">
                              {p.name}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                {country.flag} {country.code}
                                {p.isOverseas ? ' · OVS' : ''}
                              </span>
                            </td>
                            <td className="px-2 py-2 whitespace-nowrap">
                              <span className={`font-extrabold ${roleTag.textClass}`}>
                                {roleTag.label}
                              </span>
                            </td>
                            <td className="px-2 py-2 text-center font-mono-num text-white">
                              {batScore}
                            </td>
                            <td className="px-2 py-2 text-center font-mono-num text-[#00E5FF]">
                              {tac.isValidBowler ? `${tac.accuracy} · ${tac.bowlingCode}` : 'NO'}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {tag ? (
                                <span className="text-[#FDE047] font-bold">{tag.title}</span>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playButtonTouch();
                                    toggleNamedSub(p.id);
                                  }}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                    isNamed
                                      ? 'bg-[#00E5FF] text-[#070812]'
                                      : 'border border-white/20 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {isNamed ? 'Designated Sub' : 'Designate'}
                                </button>
                                {isNamed && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playButtonTouch();
                                      setPrimaryImpactId(p.id);
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                      isPrimary
                                        ? 'gold-metallic-btn'
                                        : 'border border-white/15 text-slate-300 hover:text-white'
                                    }`}
                                  >
                                    <Star className="h-3 w-3" />
                                    <span>{isPrimary ? 'Impact Player' : 'Nominate'}</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB 3: BOWLING LINEUP (SAVED OVER-BY-OVER PRESETS 1 & 2 OR MANUAL FALLBACK) */}
          {activeTab === 'BOWLING_LINEUP' && (
            <section
              aria-label="Bowling Lineup & Over-by-Over Plan"
              className="space-y-3"
            >
              {/* Mode Toggle + Preset Switcher */}
              <div className="neu-card-highlight p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                      Bowling Lineup Strategy
                    </h2>
                    <p className="text-xs text-[#A3A097] mt-0.5">
                      Save up to 2 over-by-over plans per franchise for the whole season, or pick bowlers manually between overs.
                    </p>
                  </div>
                  <div className="font-mono-num text-[11px] font-bold text-[#F5B041] tabular-nums">
                    {mode.oversPerInnings} Overs · Max {mode.maxOversPerBowler}/Bowler
                  </div>
                </div>

                {/* Primary Choice: Saved Bowling Plan vs Manual Selection */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    data-bowling-mode="PLAN"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setBowlingSelectionMode('PLAN');
                      setPlanNotice(null);
                    }}
                    className={`min-h-[48px] rounded-xl border p-3 text-left transition ${
                      bowlingSelectionMode === 'PLAN'
                        ? 'border-[#F5B041] bg-[#F5B041]/15 text-white'
                        : 'border-[#2B2B33] bg-[#141418] text-[#A3A097] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                      <span>Saved Bowling Plan (Over-by-Over)</span>
                      {bowlingSelectionMode === 'PLAN' && (
                        <CheckCircle2 className="h-4 w-4 text-[#F5B041] shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A3A097]">
                      Auto-assigns scheduled bowler before each over during live play.
                    </div>
                  </button>

                  <button
                    type="button"
                    data-bowling-mode="MANUAL"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setBowlingSelectionMode('MANUAL');
                      setPlanNotice(null);
                    }}
                    className={`min-h-[48px] rounded-xl border p-3 text-left transition ${
                      bowlingSelectionMode === 'MANUAL'
                        ? 'border-[#00E5FF] bg-[#00E5FF]/12 text-white'
                        : 'border-[#2B2B33] bg-[#141418] text-[#A3A097] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                      <span>Manual On-Ground Selection</span>
                      {bowlingSelectionMode === 'MANUAL' && (
                        <CheckCircle2 className="h-4 w-4 text-[#00E5FF] shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A3A097]">
                      Pauses cleanly between overs so you choose the next bowler live.
                    </div>
                  </button>
                </div>

                {/* Preset Bar (Plan 1 & Plan 2) + Auto-Fill & Clear */}
                {bowlingSelectionMode === 'PLAN' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B2B33] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {bowlingPlans.map((plan) => {
                        const isActive = plan.id === activeBowlingPlanId;
                        const filledCount = Array.from(
                          { length: mode.oversPerInnings },
                          (_, i) => plan.overs[i + 1],
                        ).filter(Boolean).length;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            data-bowling-preset={plan.id}
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setActiveBowlingPlanId(plan.id);
                              setPlanNotice(null);
                              setError(null);
                            }}
                            className={`min-h-[42px] rounded-lg border px-3.5 py-1.5 text-xs font-extrabold transition ${
                              isActive
                                ? 'border-[#F5B041] bg-[#F5B041] text-[#0B0B0D]'
                                : 'border-[#2B2B33] bg-[#141418] text-[#F8F6F0] hover:border-[#F5B041]/50'
                            }`}
                          >
                            {plan.name}{' '}
                            <span className="font-mono-num tabular-nums opacity-80">
                              ({filledCount}/{mode.oversPerInnings})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-auto-fill-plan="true"
                        onClick={handleAutoFillBowlingPlan}
                        className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-[#F5B041]/60 bg-[#F5B041]/15 px-3 py-1.5 text-xs font-extrabold text-[#F5B041] hover:bg-[#F5B041] hover:text-[#0B0B0D] transition"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Auto-Fill Plan</span>
                      </button>
                      <button
                        type="button"
                        data-clear-plan="true"
                        onClick={handleClearBowlingPlan}
                        className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/35 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-600 hover:text-white transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear (Manual)</span>
                      </button>
                    </div>
                  </div>
                )}

                {planNotice && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                    {planNotice}
                  </div>
                )}
              </div>

              {/* Bowler Workload Summary Strip */}
              {bowlingSelectionMode === 'PLAN' && (
                <>
                  <div className="neu-card p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">
                      <span>Bowler Quota Allocation ({activeBowlingPlan.name})</span>
                      <span className="font-mono-num tabular-nums text-[#F5B041]">
                        {assignedOversCount}/{mode.oversPerInnings} Overs Set
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {eligibleBowlers.map((p) => {
                        const used = countBowlerPlannedOvers(
                          activeBowlingPlan.overs,
                          p.id,
                          mode.oversPerInnings,
                        );
                        const overList = getBowlerOverNumbers(
                          activeBowlingPlan.overs,
                          p.id,
                          mode.oversPerInnings,
                        );
                        const tac = getBowlerTacticalProfile(p);
                        if (!tac.isValidBowler && used === 0) return null;
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#2B2B33] bg-[#0B0B0D]/80 px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[#F8F6F0]">
                                {p.name}
                              </div>
                              <div className="text-[10px] text-[#A3A097] font-mono-num tabular-nums truncate">
                                {tac.bowlingCode} · Acc {tac.accuracy}
                                {overList.length > 0 ? ` · Ov ${overList.join(', ')}` : ''}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 font-mono-num tabular-nums text-xs font-extrabold ${
                                used >= mode.maxOversPerBowler
                                  ? 'text-[#F5B041]'
                                  : used > 0
                                    ? 'text-emerald-400'
                                    : 'text-[#A3A097]'
                              }`}
                            >
                              {used}/{mode.maxOversPerBowler}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Over-by-Over Selector Grid */}
                  <div className="neu-card p-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#A3A097]">
                      Over-by-Over Assignment · Unassigned overs fall back to Manual Picker
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {Array.from(
                        { length: mode.oversPerInnings },
                        (_, idx) => idx + 1,
                      ).map((overNum) => {
                        const assignedId = activeBowlingPlan.overs[overNum] ?? '';
                        const phaseLabel =
                          overNum <= Math.min(6, Math.ceil(mode.oversPerInnings * 0.3))
                            ? 'PP'
                            : overNum >= Math.max(2, mode.oversPerInnings - 3)
                              ? 'DEATH'
                              : 'MID';
                        return (
                          <div
                            key={overNum}
                            className={`rounded-lg border p-2.5 space-y-1.5 ${
                              assignedId
                                ? 'border-[#F5B041]/40 bg-[#141418]'
                                : 'border-[#2B2B33] bg-[#0B0B0D]/75'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] font-extrabold">
                              <span className="font-mono-num tabular-nums text-white">
                                Over {overNum}
                              </span>
                              <span
                                className={`text-[9px] tracking-wider ${
                                  phaseLabel === 'DEATH'
                                    ? 'text-rose-300'
                                    : phaseLabel === 'PP'
                                      ? 'text-[#00E5FF]'
                                      : 'text-[#A3A097]'
                                }`}
                              >
                                {phaseLabel}
                              </span>
                            </div>
                            <select
                              aria-label={`Assign bowler for Over ${overNum}`}
                              value={assignedId}
                              onChange={(e) =>
                                handleAssignOverBowler(
                                  overNum,
                                  e.target.value || null,
                                )
                              }
                              className="min-h-[42px] w-full rounded-lg border border-[#2B2B33] bg-[#1E1E24] px-2 py-1.5 text-xs font-semibold text-[#F8F6F0] focus:border-[#F5B041] focus:outline-none"
                            >
                              <option value="">Manual Pick (Unassigned)</option>
                              {eligibleBowlers.map((p) => {
                                const used = countBowlerPlannedOvers(
                                  activeBowlingPlan.overs,
                                  p.id,
                                  mode.oversPerInnings,
                                );
                                const tac = getBowlerTacticalProfile(p);
                                const isSelf = assignedId === p.id;
                                const isConsecutive =
                                  activeBowlingPlan.overs[overNum - 1] === p.id ||
                                  activeBowlingPlan.overs[overNum + 1] === p.id;
                                const isCapped =
                                  !isSelf && used >= mode.maxOversPerBowler;
                                return (
                                  <option
                                    key={p.id}
                                    value={p.id}
                                    disabled={isConsecutive || isCapped}
                                  >
                                    {p.name} ({tac.bowlingCode} · {used}/{mode.maxOversPerBowler}
                                    {isConsecutive ? ' · Consec.' : ''}
                                    {isCapped ? ' · Full' : ''})
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      </div>

      <UndoToast
        message={undoEntry ? `Moved ${undoEntry.player.name} to bench` : null}
        onUndo={handleUndoBench}
        onDismiss={() => setUndoEntry(null)}
      />

      <footer className="relative z-20 shrink-0 border-t border-blue-400/20 bg-[#070812]/95 px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            XI: <strong className="text-white">{selectedIds.length}/{mode.playingCount}</strong> · Match WK:{' '}
            <strong className="text-emerald-400">{designatedWkPlayer?.name ?? 'Unassigned'}</strong> ·{' '}
            OVS: <strong className="text-[#00E5FF]">{selectedOverseasCount}/{mode.maxOverseasPlaying}</strong> ·{' '}
            Impact Sub: <strong className="text-[#F5B82E]">{benchPlayers.find((p) => p.id === primaryImpactId)?.name ?? 'Auto'}</strong>
          </div>
          <div className="flex items-center gap-2">
            {onSkipWithAutoXI && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onSkipWithAutoXI();
                }}
                className="neu-inset neu-press inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-[#00E5FF] hover:border-[#00E5FF]/60"
              >
                <span>Quick Play ({lineupSource === 'SAVED' ? 'Saved XI' : 'Auto XI'})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                handleConfirm();
              }}
              className="gold-metallic-btn neu-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-7 py-2 text-sm font-extrabold"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>START MATCH</span>
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
};
