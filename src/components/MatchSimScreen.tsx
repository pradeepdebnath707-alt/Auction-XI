import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Database,
  FastForward,
  Flame,
  GripVertical,
  Home,
  ListOrdered,
  MapPin,
  MoreVertical,
  Play,
  Save,
  Settings,
  ShieldAlert,
  Sparkles,
  StepForward,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import matchStadiumHero from '../assets/images/match_stadium_hero_1796813845449.jpg';
import {
  computeDeliveryExecutionProbability,
  computeShotIntentHitProbabilities,
  getAllowedDeliveriesForBowler,
  getBowlerTacticalProfile,
  getOfficialAbilityTag,
} from '../engine/ballResolutionEngine';
import {
  BatterHitZoneHeatmap,
  BowlerSide,
  computeBowlingSpeedometerReading,
  FieldPresetId,
  mapBattingControlsToEngine,
  mapBowlingControlsToEngine,
  recordShotIntoHeatmap,
  resolveRunningOutcomeAtThrowImpact,
  RunningBetweenWicketsState,
  selectAdaptiveBotFieldAndPlan,
  ShotPowerMode,
  simulateBallTrajectoryAndFielding,
  TimingZone,
} from '../engine/interactiveMatchEngine';
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import { pickRandomRoastQuote } from '../engine/roastQuotes';
import {
  InteractiveBallOptions,
  WormDataPoint,
  applyInteractiveBattingImpactSub,
  applyInteractiveBowlingImpactSub,
  canBatterUseSuperHit,
  computeBatterVsBowlerH2H,
  computeFranchiseSeasonH2H,
  computeInningsWormPoints,
  computeMatchManOfTheMatch,
  computeMatchResult,
  computeTestMatchLiveStatus,
  computeTestMatchResult,
  createInitialInnings,
  createSuperOverSetup,
  formatOvers,
  getBowlerEligibility,
  isInningsComplete,
  isTestInnings3EndsMatch,
  isTiedWhiteBallMatch,
  pickAutoEligibleBowlerIndex,
  previewInteractiveDeliveryResolution,
  reorderUnbattedBatter,
  reorderUnbattedBatterToSlot,
  resolveSuperOverInstant,
  selectNextBowler,
  simulateFullInnings,
  simulateNextBall,
  simulateSuperOverBall,
  startSuperOverPlay,
  syncLineupAfterImpactSub,
  validateImpactSubSwap,
} from '../engine/matchSimulator';
import {
  DeliveryType,
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  InningsState,
  LiveMatchSnapshot,
  ManOfTheMatchAward,
  MatchFixture,
  MatchLineup,
  Player,
  ShotIntent,
  SuperOverState,
} from '../engine/types';
import {
  loadLeagueHistory,
  SavedLeagueSeason,
  subscribeLeagueHistory,
} from '../utils/leagueHistory';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { matchSfx } from '../utils/matchSfx';
import { soundEngine } from '../utils/soundEngine';
import { getBattingSlotTag, useDragReorder } from './BattingOrderDragControls';
import { BrandLogo } from './BrandLogo';
import { ArcadeSettingsModal } from './GameHudChrome';
import { HistoryDrawer } from './HistoryDrawer';
import { MatchControlHud } from './MatchControlHud';
import { MatchFieldSetupModal } from './MatchFieldRadar';
import {
  createDecisionBoardCall,
  DecisionBoardState,
  DrsAppealState,
  MAX_DRS_REVIEWS_PER_INNINGS,
  maybeCreateCloseDrsAppeal,
  pickMilestoneCompliment,
  resolveDrsReview,
} from '../engine/decisionBoardEngine';
import { getCaptainChemistryBonus } from '../engine/franchiseSystemsEngine';
import { DrsAppealModal } from './DrsAppealModal';
import {
  ActiveDeliveryAnimation,
  InteractiveCanvasPhase,
  MatchPitchCanvas,
} from './MatchPitchCanvas';
import {
  ActiveRulesConfig,
  normalizeActiveRules,
} from '../engine/types';
import { getMemePlayerByIdOrName } from '../engine/memePlayers';
import {
  getActiveBowlingPlan,
  resolveScheduledBowlerForOver,
} from '../engine/bowlingPlanEngine';
import { detectNewlyTriggeredMilestones } from '../engine/milestoneEngine';
import {
  ActiveCelebrationState,
  computeDeliveryTelemetry,
  computeMatchChemistry,
  createCelebrationFromMilestone,
  resolveArchetypeMatchup,
} from '../engine/matchChemistryEngine';
import {
  stampBallLedgerProvenance,
  stampMatchSummaryProvenance,
} from '../engine/simulationModeEngine';
import { ClassicPitchTextView } from './ClassicPitchTextView';
import { SimulationMatchPhase, SimulationMode } from '../engine/types';
import {
  BoundaryCelebrationEvent,
  BoundaryCelebrationOverlay,
} from './BoundaryCelebrationOverlay';
import { MatchIntroOverlay } from './MatchIntroOverlay';
import {
  MilestoneCelebrationEvent,
  MilestoneCelebrationOverlay,
} from './MilestoneCelebrationOverlay';
import { StadiumDecisionBoard } from './StadiumDecisionBoard';

interface MatchSimScreenProps {
  mode: GameModeSpec;
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  userFranchiseId: string;
  difficulty?: DifficultyLevel;
  activeRules?: ActiveRulesConfig;
  seasonFixtures?: MatchFixture[];
  muted: boolean;
  onToggleMute: () => void;
  initialMatchSnapshot?: LiveMatchSnapshot | null;
  onBackToHub?: () => void;
  onOpenDynastyHub?: () => void;
  onMatchComplete: (completedFixture: MatchFixture) => void;
  simulationMode?: SimulationMode;
  onToggleSimulationMode?: (nextMode: SimulationMode, phase: SimulationMatchPhase) => void;
}

type SimSpeed = '0.50X' | '0.75X' | 'PAUSED';

function getPreferredSimSpeed(): SimSpeed {
  return soundEngine.getSettings().simSpeed === '0.75X' ? '0.75X' : '0.50X';
}

interface BroadcastCallout {
  id: number;
  kind: 'RUN' | 'SIX' | 'FOUR' | 'WICKET';
  headline: string;
  subline: string;
}

function ballBadgeStyle(symbol: string): string {
  if (symbol === 'W') {
    return 'border-rose-400 bg-rose-600/45 text-rose-100 shadow-[0_0_10px_rgba(244,63,94,0.55)]';
  }
  if (symbol === '6') {
    return 'border-[#F5B82E] bg-[#F5B82E]/35 text-[#FDE047] shadow-[0_0_12px_rgba(245,184,46,0.5)]';
  }
  if (symbol === '4') {
    return 'border-[#00E5FF] bg-[#00E5FF]/30 text-[#E0FCFF] shadow-[0_0_10px_rgba(0,229,255,0.45)]';
  }
  if (symbol === 'WD') {
    return 'border-amber-400/70 bg-amber-500/25 text-amber-200';
  }
  if (symbol === 'NB') {
    return 'border-rose-400 bg-amber-600/45 text-[#FDE047] shadow-[0_0_10px_rgba(245,158,11,0.55)]';
  }
  if (symbol === '0') {
    return 'border-white/20 bg-slate-950/60 text-slate-400';
  }
  return 'border-white/30 bg-white/15 text-white';
}

interface ProgressionWormChartProps {
  innings1: InningsState;
  innings2: InningsState | null;
  innings3: InningsState | null;
  innings4: InningsState | null;
  firstTeam: Franchise;
  secondTeam: Franchise;
  maxOvers: number;
  target: number | null;
  isTestMatch: boolean;
}

const ProgressionWormChart: React.FC<ProgressionWormChartProps> = ({
  innings1,
  innings2,
  innings3,
  innings4,
  firstTeam,
  secondTeam,
  maxOvers,
  target,
  isTestMatch,
}) => {
  const pts1 = useMemo(() => computeInningsWormPoints(innings1), [innings1]);
  const pts2 = useMemo(() => computeInningsWormPoints(innings2), [innings2]);
  const pts3 = useMemo(() => computeInningsWormPoints(innings3), [innings3]);
  const pts4 = useMemo(() => computeInningsWormPoints(innings4), [innings4]);

  const seriesList = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      color: string;
      points: WormDataPoint[];
    }> = [
      {
        id: 'inn1',
        label: isTestMatch
          ? `${firstTeam.shortCode} 1st`
          : `${firstTeam.shortCode}`,
        color: '#00E5FF',
        points: pts1,
      },
    ];
    if (innings2 && pts2.length > 0) {
      items.push({
        id: 'inn2',
        label: isTestMatch
          ? `${secondTeam.shortCode} 1st`
          : `${secondTeam.shortCode}`,
        color: '#F5B82E',
        points: pts2,
      });
    }
    if (innings3 && pts3.length > 0) {
      items.push({
        id: 'inn3',
        label: `${firstTeam.shortCode} 2nd`,
        color: '#38BDF8',
        points: pts3,
      });
    }
    if (innings4 && pts4.length > 0) {
      items.push({
        id: 'inn4',
        label: `${secondTeam.shortCode} 2nd`,
        color: '#FB923C',
        points: pts4,
      });
    }
    return items;
  }, [
    isTestMatch,
    firstTeam.shortCode,
    secondTeam.shortCode,
    pts1,
    pts2,
    pts3,
    pts4,
    innings2,
    innings3,
    innings4,
  ]);

  const width = 560;
  const height = 190;
  const padLeft = 38;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxDataOver = Math.max(
    1,
    maxOvers,
    ...seriesList.flatMap((s) => s.points.map((p) => p.over)),
  );
  const maxRunsVal = Math.max(
    40,
    target ?? 0,
    ...seriesList.flatMap((s) => s.points.map((p) => p.runs)),
  );
  const yCeiling = Math.ceil(maxRunsVal / 20) * 20;

  const mapX = (ov: number) => padLeft + (ov / maxDataOver) * plotW;
  const mapY = (runs: number) => padTop + plotH - (runs / yCeiling) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) =>
    Math.round(yCeiling * frac),
  );
  const xTickCount = Math.min(5, Math.max(2, maxDataOver));
  const xTicks = Array.from({ length: xTickCount + 1 }, (_, idx) =>
    Math.round((maxDataOver * idx) / xTickCount),
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          {seriesList.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 text-slate-200">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1 text-rose-300">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-500 ring-1 ring-white/70" />
            <span>Wicket</span>
          </span>
        </div>
        {target !== null && !isTestMatch && (
          <span className="font-mono-num text-[10px] font-bold text-rose-300">
            Target Line: {target}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Team Run Progression Worm Graph"
      >
        {yTicks.map((val) => {
          const y = mapY(val);
          return (
            <g key={`y-${val}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(255,255,255,0.1)"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono-num"
              >
                {val}
              </text>
            </g>
          );
        })}

        {xTicks.map((ov, i) => {
          const x = mapX(ov);
          return (
            <text
              key={`x-${ov}-${i}`}
              x={x}
              y={height - 6}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono-num"
            >
              {ov}ov
            </text>
          );
        })}

        {target !== null && !isTestMatch && (
          <line
            x1={padLeft}
            y1={mapY(target)}
            x2={width - padRight}
            y2={mapY(target)}
            stroke="rgba(244,63,94,0.65)"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        )}

        {seriesList.map((s) => {
          const polyPts = s.points
            .map((p) => `${mapX(p.over).toFixed(1)},${mapY(p.runs).toFixed(1)}`)
            .join(' ');
          return (
            <g key={s.id}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polyPts}
              />
              {s.points.map((p, idx) =>
                p.wicketFall ? (
                  <circle
                    key={`${s.id}-w-${idx}`}
                    cx={mapX(p.over)}
                    cy={mapY(p.runs)}
                    r="3.8"
                    fill="#F43F5E"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                ) : null,
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const MatchSimScreen: React.FC<MatchSimScreenProps> = ({
  mode,
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  userFranchiseId,
  difficulty = 'PRO',
  activeRules: rawActiveRules,
  seasonFixtures = [],
  muted,
  onToggleMute,
  initialMatchSnapshot = null,
  onBackToHub,
  onOpenDynastyHub,
  onMatchComplete,
  simulationMode = 'unreal',
  onToggleSimulationMode,
}) => {
  const effectiveRules = useMemo(
    () => normalizeActiveRules(rawActiveRules, mode.id),
    [rawActiveRules, mode.id],
  );
  const [blazeOverUsedByInn, setBlazeOverUsedByInn] = useState<Record<number, boolean>>({});
  const [blazeOverNumByInn, setBlazeOverNumByInn] = useState<Record<number, number | null>>({});
  const [bashBoostWinnerId, setBashBoostWinnerId] = useState<string | null>(null);
  const bashBoostEvaluatedRef = useRef<boolean>(false);
  const venuePitch = useMemo(
    () => fixture.pitch ?? getPitchById(),
    [fixture.pitch],
  );
  const pitchBadges = useMemo(() => getPitchBadges(venuePitch), [venuePitch]);
  const firstBattingTeam =
    fixture.firstInningsTeamId === awayFranchise.id
      ? awayFranchise
      : homeFranchise;
  const secondBattingTeam =
    firstBattingTeam.id === homeFranchise.id ? awayFranchise : homeFranchise;

  const matchingSnap =
    initialMatchSnapshot && initialMatchSnapshot.fixtureId === fixture.id
      ? initialMatchSnapshot
      : null;

  const [lineupMap, setLineupMap] = useState<Record<string, MatchLineup>>(() =>
    matchingSnap?.lineupMap ?? {
      [homeFranchise.id]: homeLineup,
      [awayFranchise.id]: awayLineup,
    },
  );

  const firstBattingLineup = lineupMap[firstBattingTeam.id] ?? homeLineup;
  const secondBattingLineup = lineupMap[secondBattingTeam.id] ?? awayLineup;

  const isTestMatch = Boolean(mode.isTestFormat || fixture.isTestMatch);
  const [inningsNum, setInningsNum] = useState<1 | 2 | 3 | 4>(
    () => matchingSnap?.inningsNum ?? 1,
  );
  const [scorecardTab, setScorecardTab] = useState<1 | 2 | 3 | 4>(
    () => matchingSnap?.scorecardTab ?? 1,
  );
  const [innings1, setInnings1] = useState<InningsState>(() =>
    matchingSnap?.innings1 ??
    createInitialInnings(
      firstBattingTeam,
      secondBattingTeam,
      firstBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup,
      secondBattingTeam.id === homeFranchise.id ? homeLineup : awayLineup,
      mode,
    ),
  );
  const [innings2, setInnings2] = useState<InningsState | null>(
    () => matchingSnap?.innings2 ?? null,
  );
  const [innings3, setInnings3] = useState<InningsState | null>(
    () => matchingSnap?.innings3 ?? null,
  );
  const [innings4, setInnings4] = useState<InningsState | null>(
    () => matchingSnap?.innings4 ?? null,
  );
  const isUserMatch =
    homeFranchise.id === userFranchiseId ||
    awayFranchise.id === userFranchiseId;
  const [speed, setSpeed] = useState<SimSpeed>(() =>
    matchingSnap || isUserMatch ? 'PAUSED' : getPreferredSimSpeed(),
  );
  const [pickedOverKey, setPickedOverKey] = useState<string | null>(
    () => matchingSnap?.pickedOverKey ?? null,
  );
  const [matchResult, setMatchResult] = useState<{
    winnerId: string | null;
    isDraw?: boolean;
    resultSummary: string;
    manOfTheMatch: ManOfTheMatchAward | null;
  } | null>(null);
  const [roastBanner, setRoastBanner] = useState<{
    outcome: 'WIN' | 'LOSS';
    quote: string;
    dismissed: boolean;
  } | null>(null);

  const [eventCallout, setEventCallout] = useState<BroadcastCallout | null>(null);
  const [boundaryBurst, setBoundaryBurst] =
    useState<BoundaryCelebrationEvent | null>(null);
  const [showMatchIntro, setShowMatchIntro] = useState<boolean>(
    () => !matchingSnap && innings1.ballsBowled === 0 && !fixture.completed,
  );
  const [milestoneQueue, setMilestoneQueue] = useState<
    MilestoneCelebrationEvent[]
  >([]);
  const [bowlingPlanToast, setBowlingPlanToast] = useState<string | null>(null);
  const preMilestoneSpeedRef = useRef<SimSpeed | null>(null);
  const [shakeActive, setShakeActive] = useState<boolean>(false);
  const [decisionBoard, setDecisionBoard] = useState<DecisionBoardState | null>(
    null,
  );
  const [drsAppeal, setDrsAppeal] = useState<DrsAppealState | null>(null);
  const [drsInProgress, setDrsInProgress] = useState<boolean>(false);
  const [drsReviewsByInnings, setDrsReviewsByInnings] = useState<
    Record<number, { bat: number; bowl: number }>
  >({
    1: { bat: MAX_DRS_REVIEWS_PER_INNINGS, bowl: MAX_DRS_REVIEWS_PER_INNINGS },
    2: { bat: MAX_DRS_REVIEWS_PER_INNINGS, bowl: MAX_DRS_REVIEWS_PER_INNINGS },
    3: { bat: MAX_DRS_REVIEWS_PER_INNINGS, bowl: MAX_DRS_REVIEWS_PER_INNINGS },
    4: { bat: MAX_DRS_REVIEWS_PER_INNINGS, bowl: MAX_DRS_REVIEWS_PER_INNINGS },
  });
  const seenMilestonesRef = useRef<Set<string>>(new Set());
  const seenOverlayMilestonesRef = useRef<Set<string>>(new Set());
  const drsTimersRef = useRef<number[]>([]);

  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [showOrderModal, setShowOrderModal] = useState<boolean>(false);
  const [subInId, setSubInId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subError, setSubError] = useState<string | null>(null);

  // Interactive Tactical Engine & Super Over State
  const [superOverState, setSuperOverState] = useState<SuperOverState | null>(
    () => fixture.superOver ?? null,
  );
  const [lastShotIntent, setLastShotIntent] = useState<ShotIntent | null>(null);
  const [lastSuperHit, setLastSuperHit] = useState<boolean>(false);
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryType | null>(
    null,
  );
  const [pendingBowlerId, setPendingBowlerId] = useState<string | null>(null);
  const [bowlerModalDismissed, setBowlerModalDismissed] =
    useState<boolean>(false);
  const [lastTimingTag, setLastTimingTag] = useState<{
    zone: TimingZone;
    label: string;
  } | null>(null);
  const timingPosRef = useRef<number>(0.5);
  const timingNeedleRef = useRef<HTMLDivElement | null>(null);

  // RCPL / RC GO Interactive Gameplay State
  const [interactivePhase, setInteractivePhase] =
    useState<InteractiveCanvasPhase>('AIMING');
  const [fieldPresetId, setFieldPresetId] =
    useState<FieldPresetId>('BALANCED');
  const [batterHeatmaps, setBatterHeatmaps] =
    useState<BatterHitZoneHeatmap>({});
  const [showFieldModal, setShowFieldModal] = useState<boolean>(false);
  const [bowlerSide, setBowlerSide] = useState<BowlerSide>('OVER');
  const [creaseOffset, setCreaseOffset] = useState<number>(0);
  const [shotAngleDeg, setShotAngleDeg] = useState<number>(45);
  const [selectedPowerMode, setSelectedPowerMode] =
    useState<ShotPowerMode>('STROKE');
  const [bowlTargetX, setBowlTargetX] = useState<number>(0.22);
  const [bowlTargetY01, setBowlTargetY01] = useState<number>(0.58);
  const [swingAngleDeg, setSwingAngleDeg] = useState<number>(45);
  const [activeDelivery, setActiveDelivery] =
    useState<ActiveDeliveryAnimation | null>(null);
  const [activeCelebration, setActiveCelebration] =
    useState<ActiveCelebrationState | null>(null);
  const [runningHudActive, setRunningHudActive] = useState<boolean>(false);
  const [runningRunsDisplay, setRunningRunsDisplay] = useState<number>(0);
  const [runningStatusLabel, setRunningStatusLabel] =
    useState<string>('RUNNING');
  const [throwWarningActive, setThrowWarningActive] = useState<boolean>(false);

  const speedNeedlePosRef = useRef<number>(0.55);
  const speedNeedleRef = useRef<HTMLDivElement | null>(null);
  const speedReadoutRef = useRef<HTMLSpanElement | null>(null);
  const runningStateRef = useRef<RunningBetweenWicketsState | null>(null);
  const runnerDotARef = useRef<HTMLDivElement | null>(null);
  const runnerDotBRef = useRef<HTMLDivElement | null>(null);
  const interactiveTimersRef = useRef<number[]>([]);

  // Liquid Glass Header Menus & Modals + Swipe-up Bottom Drawer
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [seasons, setSeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);

  const {
    canSaveCurrentGame,
    openSaveLoadModal,
    registerLiveMatchProvider,
    returnToMainMenu,
  } = useSaveSystem();

  useEffect(() => {
    try {
      const orientation = window.screen?.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
      };
      orientation?.lock?.('landscape').catch(() => {});
    } catch {
      // Ignore unsupported orientation lock
    }
  }, []);

  useEffect(() => {
    return subscribeLeagueHistory((updated) => {
      setSeasons(updated);
    });
  }, []);

  // Re-hydrate if user loads a different live match slot while already on MatchSimScreen
  useEffect(() => {
    if (!initialMatchSnapshot || initialMatchSnapshot.fixtureId !== fixture.id) {
      return;
    }
    setLineupMap(initialMatchSnapshot.lineupMap);
    setInningsNum(initialMatchSnapshot.inningsNum);
    setScorecardTab(initialMatchSnapshot.scorecardTab);
    setInnings1(initialMatchSnapshot.innings1);
    setInnings2(initialMatchSnapshot.innings2);
    setInnings3(initialMatchSnapshot.innings3);
    setInnings4(initialMatchSnapshot.innings4);
    setPickedOverKey(initialMatchSnapshot.pickedOverKey);
    setSpeed('PAUSED');
  }, [initialMatchSnapshot, fixture.id]);

  // Register live snapshot provider for 6-slot Save & Load
  const getLiveSnapshot = useCallback(
    (): LiveMatchSnapshot => ({
      fixtureId: fixture.id,
      inningsNum,
      scorecardTab,
      innings1,
      innings2,
      innings3,
      innings4,
      lineupMap,
      pickedOverKey,
    }),
    [
      fixture.id,
      inningsNum,
      scorecardTab,
      innings1,
      innings2,
      innings3,
      innings4,
      lineupMap,
      pickedOverKey,
    ],
  );

  useEffect(() => {
    registerLiveMatchProvider(getLiveSnapshot);
    return () => {
      registerLiveMatchProvider(null);
    };
  }, [registerLiveMatchProvider, getLiveSnapshot]);

  useEffect(() => {
    if (!eventCallout) return;
    const t = window.setTimeout(() => setEventCallout(null), 1300);
    return () => window.clearTimeout(t);
  }, [eventCallout]);

  useEffect(() => {
    if (!boundaryBurst) return;
    const t = window.setTimeout(() => setBoundaryBurst(null), 1750);
    return () => window.clearTimeout(t);
  }, [boundaryBurst]);

  useEffect(() => {
    if (!bowlingPlanToast) return;
    const t = window.setTimeout(() => setBowlingPlanToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [bowlingPlanToast]);

  useEffect(() => {
    if (!shakeActive) return;
    const t = window.setTimeout(() => setShakeActive(false), 300);
    return () => window.clearTimeout(t);
  }, [shakeActive]);

  const triggerShake = () => {
    if (soundEngine.getSettings().screenShakeEnabled) {
      setShakeActive(false);
      window.requestAnimationFrame(() => setShakeActive(true));
    }
  };

  const impactUsedFranchiseIds = useMemo(() => {
    const used = new Set<string>();
    for (const inn of [innings1, innings2, innings3, innings4]) {
      if (!inn) continue;
      if (inn.impactSubUsed) used.add(inn.battingFranchiseId);
      if (inn.bowlingImpactSubUsed) used.add(inn.bowlingFranchiseId);
    }
    return Array.from(used);
  }, [innings1, innings2, innings3, innings4]);

  const triggerMatchResult = (
    res: {
      winnerId: string | null;
      isDraw?: boolean;
      resultSummary: string;
    },
    finalInn1: InningsState,
    finalInn2: InningsState,
    finalInn3: InningsState | null = null,
    finalInn4: InningsState | null = null,
  ) => {
    const manOfTheMatch = computeMatchManOfTheMatch(
      firstBattingTeam,
      secondBattingTeam,
      finalInn1,
      finalInn2,
      res.winnerId,
      finalInn3,
      finalInn4,
    );
    setMatchResult({
      ...res,
      manOfTheMatch,
    });
    const outcome: 'WIN' | 'LOSS' =
      res.winnerId === userFranchiseId || res.isDraw ? 'WIN' : 'LOSS';
    setRoastBanner({
      outcome,
      quote: res.isDraw
        ? 'Honours even in a classic red-ball grind — 1 point apiece on the table.'
        : pickRandomRoastQuote(outcome),
      dismissed: false,
    });
    setSpeed('PAUSED');
    soundEngine.playChampionFanfare();
  };

  const activeInnings =
    inningsNum === 1
      ? innings1
      : inningsNum === 2
        ? innings2!
        : inningsNum === 3
          ? innings3!
          : innings4!;
  const isFirstTeamBatting = inningsNum === 1 || inningsNum === 3;
  const battingTeam = isFirstTeamBatting ? firstBattingTeam : secondBattingTeam;
  const bowlingTeam = isFirstTeamBatting ? secondBattingTeam : firstBattingTeam;
  const battingLineup = isFirstTeamBatting
    ? firstBattingLineup
    : secondBattingLineup;
  const bowlingLineup = isFirstTeamBatting
    ? secondBattingLineup
    : firstBattingLineup;
  const target = isTestMatch
    ? inningsNum === 4 && innings2 && innings3
      ? innings1.runs + innings3.runs - innings2.runs + 1
      : null
    : inningsNum === 2
      ? innings1.runs + 1
      : null;

  const userSide: 'BATTING' | 'BOWLING' | null =
    battingTeam.id === userFranchiseId
      ? 'BATTING'
      : bowlingTeam.id === userFranchiseId
        ? 'BOWLING'
        : null;

  const userTeam = userSide === 'BATTING' ? battingTeam : bowlingTeam;
  const userLineup = userSide === 'BATTING' ? battingLineup : bowlingLineup;
  const userSubs: Player[] = userLineup.namedSubIds
    .map((id) => userTeam.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  const isBreakAfter1 =
    !matchResult &&
    inningsNum === 1 &&
    isInningsComplete(innings1, null) &&
    !innings2;
  const isBreakAfter2 =
    !matchResult &&
    isTestMatch &&
    inningsNum === 2 &&
    Boolean(innings2) &&
    isInningsComplete(innings2!, null) &&
    !innings3;
  const isBreakAfter3 =
    !matchResult &&
    isTestMatch &&
    inningsNum === 3 &&
    Boolean(innings2) &&
    Boolean(innings3) &&
    isInningsComplete(innings3!, null) &&
    !isTestInnings3EndsMatch(innings1, innings2!, innings3!) &&
    !innings4;
  const isInningsBreak = isBreakAfter1 || isBreakAfter2 || isBreakAfter3;

  const activeMilestone = milestoneQueue[0] ?? null;
  const currentOverKey = `${inningsNum}_${Math.floor(activeInnings.ballsBowled / 6)}`;
  const awaitingBowlerPick =
    !matchResult &&
    !showMatchIntro &&
    !activeMilestone &&
    !showSubModal &&
    !showOrderModal &&
    !isInningsBreak &&
    userSide === 'BOWLING' &&
    activeInnings.ballsBowled % 6 === 0 &&
    !isInningsComplete(activeInnings, target) &&
    pickedOverKey !== currentOverKey;

  useEffect(() => {
    setBowlerModalDismissed(false);
  }, [currentOverKey]);

  // Auto-assign scheduled bowler from the franchise's active Saved Bowling Plan when valid
  useEffect(() => {
    if (!awaitingBowlerPick) return;
    const modeForTeam =
      bowlingLineup.bowlingSelectionMode ?? bowlingTeam.bowlingSelectionMode ?? 'MANUAL';
    const planOvers =
      bowlingLineup.bowlingPlanOvers ??
      getActiveBowlingPlan(
        bowlingTeam.savedBowlingPlans,
        bowlingLineup.activeBowlingPlanId ?? bowlingTeam.activeBowlingPlanId,
      ).overs;

    if (modeForTeam !== 'PLAN') return;
    const resolved = resolveScheduledBowlerForOver({
      innings: activeInnings,
      mode: modeForTeam,
      planOvers,
      bowlingFranchise: bowlingTeam,
    });
    if (resolved.bowlerId) {
      const chosen = activeInnings.bowlingCard.find(
        (bw) => bw.playerId === resolved.bowlerId,
      );
      const updated = selectNextBowler(activeInnings, resolved.bowlerId);
      setActiveInningsState(updated);
      setPickedOverKey(currentOverKey);
      if (chosen) {
        setBowlingPlanToast(
          `Bowling Plan · Over ${resolved.overNumber}: ${chosen.name}`,
        );
      }
    } else if (resolved.fallbackReason && resolved.fallbackReason !== 'Manual mode active') {
      setBowlingPlanToast(
        `Manual pick needed · ${resolved.fallbackReason}`,
      );
    }
  }, [awaitingBowlerPick, currentOverKey]);

  const startNextInnings = (pauseForSub = false) => {
    const prevInn = activeInnings;
    const syncedSecond = syncLineupAfterImpactSub(
      secondBattingLineup,
      prevInn,
      secondBattingTeam,
    );
    const syncedFirst = syncLineupAfterImpactSub(
      firstBattingLineup,
      prevInn,
      firstBattingTeam,
    );
    setLineupMap((prev) => ({
      ...prev,
      [secondBattingTeam.id]: syncedSecond,
      [firstBattingTeam.id]: syncedFirst,
    }));

    const nextNum: 2 | 3 | 4 = isBreakAfter1 ? 2 : isBreakAfter2 ? 3 : 4;
    const nextBatFirst = nextNum === 3;
    const nextBatTeam = nextBatFirst ? firstBattingTeam : secondBattingTeam;
    const nextBowlTeam = nextBatFirst ? secondBattingTeam : firstBattingTeam;
    const nextBatLineup = nextBatFirst ? syncedFirst : syncedSecond;
    const nextBowlLineup = nextBatFirst ? syncedSecond : syncedFirst;

    const nextInn = createInitialInnings(
      nextBatTeam,
      nextBowlTeam,
      nextBatLineup,
      nextBowlLineup,
      mode,
    );

    if (nextNum === 2) setInnings2(nextInn);
    else if (nextNum === 3) setInnings3(nextInn);
    else setInnings4(nextInn);

    setInningsNum(nextNum);
    setScorecardTab(nextNum);
    setPickedOverKey(null);

    if (pauseForSub && !impactUsedFranchiseIds.includes(userFranchiseId)) {
      setSpeed('PAUSED');
      const nextSide: 'BATTING' | 'BOWLING' | null =
        nextBatTeam.id === userFranchiseId
          ? 'BATTING'
          : nextBowlTeam.id === userFranchiseId
            ? 'BOWLING'
            : null;
      if (nextSide) {
        const nextTeam = nextSide === 'BATTING' ? nextBatTeam : nextBowlTeam;
        const nextTeamLineup = nextSide === 'BATTING' ? nextBatLineup : nextBowlLineup;
        const nextSubs = nextTeamLineup.namedSubIds
          .map((id) => nextTeam.squad.find((s) => s.player.id === id)?.player)
          .filter((p): p is Player => Boolean(p));
        const defaultIn = nextTeamLineup.primaryImpactId ?? nextSubs[0]?.id ?? '';
        const defaultSubObj = nextSubs.find((p) => p.id === defaultIn);
        setSubInId(defaultIn);
        setSubError(null);
        if (nextSide === 'BATTING') {
          const candidateOut = nextInn.battingCard.find(
            (b, idx) =>
              idx !== nextInn.strikerIndex &&
              idx !== nextInn.nonStrikerIndex &&
              !b.subbedOut &&
              b.playerId !== nextTeam.captainId &&
              (b.playerId !== nextTeamLineup.designatedWkId ||
                defaultSubObj?.role === 'WK'),
          );
          setSubOutId(candidateOut?.playerId ?? '');
        } else {
          const candidateOut = nextInn.bowlingCard.find(
            (b) =>
              !b.subbedOut &&
              b.playerId !== nextTeam.captainId &&
              (!(b.isDesignatedWk || b.playerId === nextInn.designatedWkId) ||
                defaultSubObj?.role === 'WK'),
          );
          setSubOutId(candidateOut?.playerId ?? '');
        }
        setShowSubModal(true);
      }
    } else {
      const nextSideIsUser =
        nextBatTeam.id === userFranchiseId ||
        nextBowlTeam.id === userFranchiseId;
      setSpeed(nextSideIsUser ? 'PAUSED' : getPreferredSimSpeed());
    }
  };

  const setActiveInningsState = (updated: InningsState) => {
    if (inningsNum === 1) setInnings1(updated);
    else if (inningsNum === 2) setInnings2(updated);
    else if (inningsNum === 3) setInnings3(updated);
    else setInnings4(updated);
  };

  const handleSelectBowler = (bowlerId: string) => {
    const updated = selectNextBowler(activeInnings, bowlerId);
    setActiveInningsState(updated);
    setPickedOverKey(currentOverKey);
    soundEngine.playButtonTouch();
  };

  const handleAutoSelectBowler = () => {
    const idx = pickAutoEligibleBowlerIndex(activeInnings, {
      bowlingFranchise: bowlingTeam,
      difficulty,
      pitch: venuePitch,
    });
    const chosen = activeInnings.bowlingCard[idx];
    if (chosen) {
      handleSelectBowler(chosen.playerId);
    } else {
      setPickedOverKey(currentOverKey);
    }
  };

  const openTacticalSubModal = () => {
    soundEngine.playButtonTouch();
    if (isInningsBreak) {
      startNextInnings(true);
      return;
    }
    setSpeed('PAUSED');
    setSubError(null);
    const defaultIn = userLineup.primaryImpactId ?? userSubs[0]?.id ?? '';
    const defaultSubObj = userSubs.find((p) => p.id === defaultIn);
    setSubInId(defaultIn);

    const effectiveWkId =
      (userSide === 'BOWLING' ? activeInnings.designatedWkId : null) ??
      userLineup.designatedWkId;

    if (userSide === 'BATTING') {
      const candidateOut = activeInnings.battingCard.find(
        (b, idx) =>
          !b.subbedOut &&
          !(
            !b.out &&
            (idx === activeInnings.strikerIndex ||
              idx === activeInnings.nonStrikerIndex)
          ) &&
          b.playerId !== userTeam.captainId &&
          (b.playerId !== effectiveWkId || defaultSubObj?.role === 'WK'),
      );
      setSubOutId(candidateOut?.playerId ?? '');
    } else {
      const candidateOut = activeInnings.bowlingCard.find(
        (b) =>
          !b.subbedOut &&
          b.playerId !== userTeam.captainId &&
          (!(b.isDesignatedWk || b.playerId === effectiveWkId) ||
            defaultSubObj?.role === 'WK'),
      );
      setSubOutId(candidateOut?.playerId ?? '');
    }
    setShowSubModal(true);
  };

  const handleConfirmSubSwap = () => {
    if (!userSide) return;
    const incoming = userSubs.find((p) => p.id === subInId);
    if (!incoming || !subOutId) {
      setSubError('Choose both an incoming substitute and an outgoing player.');
      return;
    }

    const validation = validateImpactSubSwap(
      activeInnings,
      userSide,
      incoming,
      subOutId,
      userLineup,
      userTeam,
      mode,
      impactUsedFranchiseIds,
    );
    if (!validation.allowed) {
      setSubError(validation.reason ?? 'Invalid substitution.');
      return;
    }

    const updatedInnings =
      userSide === 'BATTING'
        ? applyInteractiveBattingImpactSub(activeInnings, incoming, subOutId)
        : applyInteractiveBowlingImpactSub(activeInnings, incoming, subOutId);

    setActiveInningsState(updatedInnings);

    setLineupMap((prev) => {
      const curr = prev[userTeam.id] ?? userLineup;
      return {
        ...prev,
        [userTeam.id]: {
          ...curr,
          playingIds: curr.playingIds.some((id) => id === subOutId)
            ? curr.playingIds.map((id) => (id === subOutId ? incoming.id : id))
            : [...curr.playingIds, incoming.id],
          designatedWkId:
            curr.designatedWkId === subOutId && incoming.role === 'WK'
              ? incoming.id
              : curr.designatedWkId,
          namedSubIds: curr.namedSubIds.filter((id) => id !== incoming.id),
        },
      };
    });

    soundEngine.playButtonTouch();
    setShowSubModal(false);
    setSpeed(userSide !== null ? 'PAUSED' : getPreferredSimSpeed());
  };

  // Clean up DRS animation timers on unmount
  useEffect(() => {
    return () => {
      drsTimersRef.current.forEach((id) => window.clearTimeout(id));
      drsTimersRef.current = [];
    };
  }, []);

  // 15-second DRS appeal countdown timer (auto-accepts on-field decision at 0s)
  useEffect(() => {
    if (!drsAppeal || drsInProgress) return;
    const id = window.setInterval(() => {
      setDrsAppeal((prev) => {
        if (!prev) return null;
        if (prev.secondsRemaining <= 1) {
          setDecisionBoard(
            createDecisionBoardCall(Date.now(), prev.onFieldOut ? 'OUT' : 'NOT_OUT', {
              headline: prev.onFieldOut ? 'OUT!' : 'NOT OUT',
              subline: `Timer expired · On-field call stands`,
            }),
          );
          return null;
        }
        return { ...prev, secondsRemaining: prev.secondsRemaining - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [drsAppeal, drsInProgress]);

  const userCaptainChem = useMemo(
    () => getCaptainChemistryBonus(userTeam.captainTenureYears ?? 1),
    [userTeam.captainTenureYears],
  );

  const handleAcceptDrs = () => {
    if (!drsAppeal) return;
    soundEngine.playButtonTouch();
    const a = drsAppeal;
    setDrsAppeal(null);
    setDecisionBoard(
      createDecisionBoardCall(Date.now(), a.onFieldOut ? 'OUT' : 'NOT_OUT', {
        headline: a.onFieldOut ? 'OUT!' : 'NOT OUT',
        subline: `Accepted on-field · ${a.batterName}`,
      }),
    );
  };

  const handleRequestDrsReview = () => {
    if (!drsAppeal || drsInProgress) return;
    soundEngine.playButtonTouch();
    const appeal = drsAppeal;
    const res = resolveDrsReview(appeal, Math.random);
    setDrsAppeal(null);
    setDrsInProgress(true);
    setSpeed('PAUSED');

    const baseId = Date.now();
    // Step 1: REVIEW PENDING + UltraEdge
    setDecisionBoard(
      createDecisionBoardCall(baseId, 'REVIEW_PENDING', {
        headline: 'REVIEW PENDING',
        subline: `${appeal.teamShortCode} DRS · UltraEdge Check`,
        drsTracking: {
          pitching: 'PENDING',
          impact: 'PENDING',
          wickets: 'PENDING',
          ultraEdgeSpike: null,
          verdict: null,
          retainReview: null,
          stage: 'ULTRAEDGE',
        },
      }),
    );

    const t1 = window.setTimeout(() => {
      setDecisionBoard(
        createDecisionBoardCall(baseId + 1, 'REVIEW_PENDING', {
          headline: 'REVIEW PENDING',
          subline: 'Ball-Tracking: Pitching',
          drsTracking: {
            pitching: res.pitching,
            impact: 'PENDING',
            wickets: 'PENDING',
            ultraEdgeSpike: res.ultraEdgeSpike,
            verdict: null,
            retainReview: null,
            stage: 'PITCHING',
          },
        }),
      );
    }, 550);

    const t2 = window.setTimeout(() => {
      setDecisionBoard(
        createDecisionBoardCall(baseId + 2, 'REVIEW_PENDING', {
          headline: 'REVIEW PENDING',
          subline: 'Ball-Tracking: Impact',
          drsTracking: {
            pitching: res.pitching,
            impact: res.impact,
            wickets: 'PENDING',
            ultraEdgeSpike: res.ultraEdgeSpike,
            verdict: null,
            retainReview: null,
            stage: 'IMPACT',
          },
        }),
      );
    }, 1050);

    const t3 = window.setTimeout(() => {
      setDecisionBoard(
        createDecisionBoardCall(baseId + 3, 'REVIEW_PENDING', {
          headline: 'REVIEW PENDING',
          subline: 'Ball-Tracking: Wickets',
          drsTracking: {
            pitching: res.pitching,
            impact: res.impact,
            wickets: res.wickets,
            ultraEdgeSpike: res.ultraEdgeSpike,
            verdict: null,
            retainReview: null,
            stage: 'WICKETS',
          },
        }),
      );
    }, 1550);

    const t4 = window.setTimeout(() => {
      const verdictKind =
        res.verdict === 'UMPIRES_CALL'
          ? 'UMPIRES_CALL'
          : res.verdict === 'OUT'
            ? 'OUT'
            : 'NOT_OUT';
      const verdictHeadline =
        res.verdict === 'UMPIRES_CALL'
          ? "UMPIRE'S CALL"
          : res.verdict === 'OUT'
            ? 'OUT!'
            : 'NOT OUT';

      if (!res.retainReview) {
        setDrsReviewsByInnings((prev) => {
          const cur = prev[inningsNum] ?? {
            bat: MAX_DRS_REVIEWS_PER_INNINGS,
            bowl: MAX_DRS_REVIEWS_PER_INNINGS,
          };
          return {
            ...prev,
            [inningsNum]: {
              bat: appeal.side === 'BATTING' ? Math.max(0, cur.bat - 1) : cur.bat,
              bowl: appeal.side === 'BOWLING' ? Math.max(0, cur.bowl - 1) : cur.bowl,
            },
          };
        });
      }

      setDecisionBoard(
        createDecisionBoardCall(baseId + 4, verdictKind, {
          headline: verdictHeadline,
          subline: res.summaryText,
          drsTracking: {
            pitching: res.pitching,
            impact: res.impact,
            wickets: res.wickets,
            ultraEdgeSpike: res.ultraEdgeSpike,
            verdict: res.verdict,
            retainReview: res.retainReview,
            stage: 'VERDICT',
          },
        }),
      );
      setDrsInProgress(false);
    }, 2150);

    drsTimersRef.current.push(t1, t2, t3, t4);
  };

  const playBallSfx = (next: InningsState, showRunPopup = false) => {
    const latest = next.events[0];
    if (!latest) return;
    const nowId = Date.now();

    // Detect milestone compliments (Century, Half-Century, 5-Wicket Haul, Hat-Trick, Maiden Over)
    const batterLine = next.battingCard.find((b) => b.name === latest.batterName);
    const bowlerLine = next.bowlingCard.find((bw) => bw.name === latest.bowlerName);
    let milestoneShown = false;

    // 1. Maiden Over check
    const lastOver = next.overSummaries[0];
    if (
      lastOver &&
      lastOver.runs === 0 &&
      lastOver.balls.length >= 6 &&
      !seenMilestonesRef.current.has(`maiden_${inningsNum}_${lastOver.overNumber}`)
    ) {
      seenMilestonesRef.current.add(`maiden_${inningsNum}_${lastOver.overNumber}`);
      setDecisionBoard(
        createDecisionBoardCall(nowId, 'MAIDEN_OVER', {
          headline: 'MAIDEN OVER',
          subline: `${lastOver.bowlerName} · Over ${lastOver.overNumber}`,
          compliment: pickMilestoneCompliment('MAIDEN_OVER', lastOver.bowlerName),
          milestoneKind: 'MAIDEN_OVER',
        }),
      );
      milestoneShown = true;
    }

    // 2. Hat-Trick check (3 consecutive wicket deliveries)
    const recent3 = next.events.slice(0, 3);
    if (
      recent3.length === 3 &&
      recent3.every((e) => e.isWicket) &&
      recent3[0].bowlerName === recent3[1].bowlerName &&
      recent3[1].bowlerName === recent3[2].bowlerName
    ) {
      const htKey = `ht_${inningsNum}_${latest.bowlerName}_${next.wickets}`;
      if (!seenMilestonesRef.current.has(htKey)) {
        seenMilestonesRef.current.add(htKey);
        setDecisionBoard(
          createDecisionBoardCall(nowId + 1, 'MILESTONE', {
            headline: 'HAT-TRICK!',
            subline: `${latest.bowlerName} takes 3 in 3!`,
            compliment: pickMilestoneCompliment('HAT_TRICK', latest.bowlerName),
            milestoneKind: 'HAT_TRICK',
          }),
        );
        milestoneShown = true;
      }
    }

    // 3. 5-Wicket Haul
    if (
      !milestoneShown &&
      bowlerLine &&
      bowlerLine.wickets >= 5 &&
      !seenMilestonesRef.current.has(`5w_${inningsNum}_${bowlerLine.playerId}`)
    ) {
      seenMilestonesRef.current.add(`5w_${inningsNum}_${bowlerLine.playerId}`);
      setDecisionBoard(
        createDecisionBoardCall(nowId + 2, 'MILESTONE', {
          headline: '5-WICKET HAUL!',
          subline: `${bowlerLine.name} · ${bowlerLine.wickets}/${bowlerLine.runsConceded}`,
          compliment: pickMilestoneCompliment('FIVE_WICKET_HAUL', bowlerLine.name),
          milestoneKind: 'FIVE_WICKET_HAUL',
        }),
      );
      milestoneShown = true;
    }

    // 4. Century (100+) / Half-Century (50+)
    if (
      !milestoneShown &&
      batterLine &&
      batterLine.runs >= 100 &&
      !seenMilestonesRef.current.has(`100_${inningsNum}_${batterLine.playerId}`)
    ) {
      seenMilestonesRef.current.add(`100_${inningsNum}_${batterLine.playerId}`);
      setDecisionBoard(
        createDecisionBoardCall(nowId + 3, 'MILESTONE', {
          headline: 'CENTURY (100)!',
          subline: `${batterLine.name} · ${batterLine.runs} (${batterLine.balls})`,
          compliment: pickMilestoneCompliment('CENTURY', batterLine.name),
          milestoneKind: 'CENTURY',
        }),
      );
      milestoneShown = true;
    } else if (
      !milestoneShown &&
      batterLine &&
      batterLine.runs >= 50 &&
      !seenMilestonesRef.current.has(`50_${inningsNum}_${batterLine.playerId}`)
    ) {
      seenMilestonesRef.current.add(`50_${inningsNum}_${batterLine.playerId}`);
      setDecisionBoard(
        createDecisionBoardCall(nowId + 4, 'MILESTONE', {
          headline: 'FIFTY (50)!',
          subline: `${batterLine.name} · ${batterLine.runs} (${batterLine.balls})`,
          compliment: pickMilestoneCompliment('HALF_CENTURY', batterLine.name),
          milestoneKind: 'HALF_CENTURY',
        }),
      );
      milestoneShown = true;
    }

    // Queue dedicated full-card Milestone Celebration Screens (50, 100, 3W, 5W, Hat-Trick, Triple Burst, Maiden Wicket Over)
    const triggeredMilestones = detectNewlyTriggeredMilestones(
      next,
      inningsNum,
      seenOverlayMilestonesRef.current,
    );
    if (triggeredMilestones.length > 0) {
      const mappedEvents: MilestoneCelebrationEvent[] = triggeredMilestones.map((m) => {
        const team = m.isWicketMilestone ? bowlingTeam : battingTeam;
        const squadMatch = team.squad.find((s) => s.player.id === m.playerId)?.player;
        const memePlayer = effectiveRules.memeLordsEnabled
          ? getMemePlayerByIdOrName(m.playerName)
          : null;
        return {
          id: `${m.dedupeKey}_${nowId}`,
          kind: m.kind,
          playerId: m.playerId,
          playerName: m.playerName,
          headline: m.headline,
          subline: m.subline,
          statLabel: m.statLabel,
          teamCode: team.shortCode,
          teamAccentHex: team.accentHex,
          isWicketMilestone: m.isWicketMilestone,
          playerVisual: squadMatch
            ? {
                id: squadMatch.id,
                name: squadMatch.name,
                previousTeam: squadMatch.previousTeam,
                skinTone: squadMatch.skinTone,
                bodyBuild: squadMatch.bodyBuild,
                isMemePlayer: Boolean(squadMatch.isMemePlayer || memePlayer),
                currentTeamId: team.id,
                jerseyNumber: squadMatch.jerseyNumber,
                jerseyNumberLabel: squadMatch.jerseyNumberLabel,
                appearance: squadMatch.appearance,
              }
            : {
                id: m.playerId,
                name: m.playerName,
                previousTeam: team.shortCode,
                isMemePlayer: Boolean(memePlayer),
                currentTeamId: team.id,
              },
          customJerseyKit: team.customJerseyKit ?? null,
          forceHelmet: Boolean(squadMatch?.isMemePlayer || memePlayer),
        };
      });
      if (preMilestoneSpeedRef.current === null) {
        preMilestoneSpeedRef.current = speed;
      }
      setSpeed('PAUSED');
      setMilestoneQueue((prev) => [...prev, ...mappedEvents]);
      const celebEvent = triggeredMilestones
        .map((m) => createCelebrationFromMilestone(m, performance.now()))
        .find((c): c is ActiveCelebrationState => c !== null);
      if (celebEvent) {
        setActiveCelebration(celebEvent);
      }
    }

    const memeBatter = effectiveRules.memeLordsEnabled
      ? getMemePlayerByIdOrName(latest.batterName)
      : null;
    const memeBowler = effectiveRules.memeLordsEnabled
      ? getMemePlayerByIdOrName(latest.bowlerName)
      : null;

    // Bash Boost halfway bonus point check at 50% mark of 2nd innings (ONLY when rule is ON)
    if (
      effectiveRules.bashBoost &&
      !isTestMatch &&
      inningsNum === 2 &&
      !bashBoostEvaluatedRef.current &&
      innings1 &&
      next.ballsBowled >= Math.max(6, Math.floor((mode.oversPerInnings * 6) / 2))
    ) {
      bashBoostEvaluatedRef.current = true;
      const halfBalls = Math.max(6, Math.floor((mode.oversPerInnings * 6) / 2));
      const inn1AtHalf = Math.round(
        innings1.runs * (halfBalls / Math.max(1, innings1.maxOvers * 6)),
      );
      const winnerTeamId =
        next.runs > inn1AtHalf
          ? next.battingFranchiseId
          : inn1AtHalf > next.runs
            ? next.bowlingFranchiseId
            : null;
      if (winnerTeamId) {
        setBashBoostWinnerId(winnerTeamId);
        const bbTeam =
          winnerTeamId === homeFranchise.id ? homeFranchise : awayFranchise;
        setDecisionBoard(
          createDecisionBoardCall(nowId + 10, 'MILESTONE', {
            headline: 'BASH BOOST +1!',
            subline: `${bbTeam.shortCode} leads at halfway (${next.runs} vs ${inn1AtHalf})`,
            compliment: `${bbTeam.name} claims +1 Standings Bonus Point!`,
          }),
        );
        milestoneShown = true;
      }
    }

    if (latest.isWicket) {
      matchSfx.playWicket();
      triggerShake();
      setEventCallout({
        id: nowId,
        kind: 'WICKET',
        headline: 'WICKET!',
        subline: `${latest.bowlerName} dismisses ${latest.batterName}`,
      });
      if (!milestoneShown) {
        setDecisionBoard(
          createDecisionBoardCall(nowId, 'OUT', {
            headline: 'OUT!',
            subline: `${latest.batterName} b ${latest.bowlerName}`,
            compliment: memeBowler?.quote,
          }),
        );
      }
    } else if (latest.isBoundarySix) {
      matchSfx.playSix();
      triggerShake();
      setBoundaryBurst({
        id: nowId,
        runs: 6,
        batterName: latest.batterName,
        teamShortCode: battingTeam.shortCode,
        teamAccentHex: battingTeam.accentHex,
        teamSecondaryHex: battingTeam.secondaryHex,
      });
      setEventCallout({
        id: nowId,
        kind: 'SIX',
        headline: 'SIX!',
        subline: `${latest.batterName} launches ${latest.bowlerName} over the ropes`,
      });
      if (!milestoneShown) {
        setDecisionBoard(
          createDecisionBoardCall(nowId, 'SIX', {
            headline: 'SIX!',
            subline: `${latest.batterName} clears the rope`,
            compliment: memeBatter?.quote,
          }),
        );
      }
    } else if (latest.isBoundaryFour) {
      matchSfx.playFour();
      setBoundaryBurst({
        id: nowId,
        runs: 4,
        batterName: latest.batterName,
        teamShortCode: battingTeam.shortCode,
        teamAccentHex: battingTeam.accentHex,
        teamSecondaryHex: battingTeam.secondaryHex,
      });
      setEventCallout({
        id: nowId,
        kind: 'FOUR',
        headline: 'FOUR!',
        subline: `${latest.batterName} pierces the boundary`,
      });
      if (!milestoneShown) {
        setDecisionBoard(
          createDecisionBoardCall(nowId, 'FOUR', {
            headline: 'FOUR!',
            subline: `${latest.batterName} finds the gap`,
            compliment: memeBatter?.quote,
          }),
        );
      }
    } else if (latest.isNoBall) {
      soundEngine.playNoBall();
      triggerShake();
      setEventCallout({
        id: nowId,
        kind: 'RUN',
        headline: 'NO BALL!',
        subline: 'FREE HIT next ball! (+1 extra)',
      });
      if (!milestoneShown) {
        setDecisionBoard(
          createDecisionBoardCall(nowId, 'NO_BALL', {
            headline: 'NO BALL',
            subline: 'FREE HIT next ball (+1 extra)',
          }),
        );
      }
    } else if (latest.isFreeHit && !milestoneShown) {
      setDecisionBoard(
        createDecisionBoardCall(nowId, 'FREE_HIT', {
          headline: 'FREE HIT',
          subline: 'No bowler dismissal allowed',
        }),
      );
    } else if (showRunPopup && latest.runs > 0) {
      setEventCallout({
        id: nowId,
        kind: 'RUN',
        headline: `${latest.runs}`,
        subline: latest.isExtra
          ? `WIDE! +${latest.runs} extra${latest.isFreeHit ? ' · FREE HIT remains!' : ''}`
          : `${latest.batterName} completes ${latest.runs} run${latest.runs > 1 ? 's' : ''}`,
      });
    }

    // Trigger close DRS appeal window for user franchise when reviews remain
    if (!drsAppeal && !drsInProgress && userSide && !superOverState) {
      const innRevs = drsReviewsByInnings[inningsNum] ?? {
        bat: MAX_DRS_REVIEWS_PER_INNINGS,
        bowl: MAX_DRS_REVIEWS_PER_INNINGS,
      };
      const reviewsRemaining = userSide === 'BATTING' ? innRevs.bat : innRevs.bowl;
      const appeal = maybeCreateCloseDrsAppeal({
        id: nowId,
        commentary: latest.commentary,
        isWicket: latest.isWicket,
        runs: latest.runs,
        isExtra: latest.isExtra,
        batterName: latest.batterName,
        bowlerName: latest.bowlerName,
        userSide,
        reviewsRemaining,
        teamShortCode: userTeam.shortCode,
        pitch: venuePitch,
        difficulty,
        rng: Math.random,
      });
      if (appeal) {
        setSpeed('PAUSED');
        setDrsAppeal(appeal);
      }
    }
  };

  const clearInteractivePlay = useCallback(() => {
    interactiveTimersRef.current.forEach((id) => window.clearTimeout(id));
    interactiveTimersRef.current = [];
    runningStateRef.current = null;
    setRunningHudActive(false);
    setThrowWarningActive(false);
    setActiveDelivery(null);
    setInteractivePhase('AIMING');
  }, []);

  useEffect(() => clearInteractivePlay, [clearInteractivePlay]);

  const advanceOneBall = (
    interactive?: InteractiveBallOptions,
    showRunPopup = false,
  ) => {
    if (
      matchResult ||
      showMatchIntro ||
      activeMilestone ||
      superOverState ||
      showSubModal ||
      showOrderModal ||
      awaitingBowlerPick ||
      drsAppeal ||
      drsInProgress
    ) {
      return;
    }
    const baseInteractive: InteractiveBallOptions =
      interactive ??
      (userSide === 'BOWLING' && selectedDelivery
        ? { deliveryType: selectedDelivery }
        : {});
    const effectiveInteractive: InteractiveBallOptions = {
      ...baseInteractive,
      fixtureStage: baseInteractive.fixtureStage ?? fixture.stage,
    };

    setLastShotIntent(effectiveInteractive?.shotIntent ?? null);
    setLastSuperHit(Boolean(effectiveInteractive?.superHitActive));

    if (inningsNum === 1) {
      if (isInningsComplete(innings1, null)) {
        setSpeed('PAUSED');
        return;
      }
      const next = simulateNextBall(
        innings1,
        1,
        firstBattingTeam,
        secondBattingTeam,
        firstBattingLineup,
        null,
        Math.random,
        true,
        venuePitch,
        difficulty,
        userFranchiseId,
        effectiveInteractive,
      );
      playBallSfx(next, showRunPopup);
      setInnings1({
        ...next,
        events: stampBallLedgerProvenance(next.events, simulationMode),
      });
      if (isInningsComplete(next, null)) {
        setSpeed('PAUSED');
      }
    } else if (inningsNum === 2 && innings2) {
      if (isInningsComplete(innings2, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
        } else if (isTiedWhiteBallMatch(innings1, innings2, false)) {
          setSpeed('PAUSED');
          soundEngine.playSuperOverTension();
          setSuperOverState(
            createSuperOverSetup(
              firstBattingTeam,
              secondBattingTeam,
              firstBattingLineup,
              secondBattingLineup,
              1,
            ),
          );
        } else {
          const res = computeMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
          );
          triggerMatchResult(res, innings1, innings2);
        }
        return;
      }
      const next = simulateNextBall(
        innings2,
        2,
        secondBattingTeam,
        firstBattingTeam,
        secondBattingLineup,
        target,
        Math.random,
        true,
        venuePitch,
        difficulty,
        userFranchiseId,
        effectiveInteractive,
      );
      playBallSfx(next, showRunPopup);
      setInnings2({
        ...next,
        events: stampBallLedgerProvenance(next.events, simulationMode),
      });
      if (isInningsComplete(next, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
        } else if (isTiedWhiteBallMatch(innings1, next, false)) {
          setSpeed('PAUSED');
          soundEngine.playSuperOverTension();
          setSuperOverState(
            createSuperOverSetup(
              firstBattingTeam,
              secondBattingTeam,
              firstBattingLineup,
              secondBattingLineup,
              1,
            ),
          );
        } else {
          const res = computeMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            next,
          );
          triggerMatchResult(res, innings1, next);
        }
      }
    } else if (inningsNum === 3 && innings2 && innings3) {
      if (isInningsComplete(innings3, null)) {
        if (isTestInnings3EndsMatch(innings1, innings2, innings3)) {
          const res = computeTestMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
            innings3,
            null,
            fixture.stage !== 'LEAGUE',
          );
          triggerMatchResult(res, innings1, innings2, innings3, null);
        } else {
          setSpeed('PAUSED');
        }
        return;
      }
      const next = simulateNextBall(
        innings3,
        3,
        firstBattingTeam,
        secondBattingTeam,
        firstBattingLineup,
        null,
        Math.random,
        true,
        venuePitch,
        difficulty,
        userFranchiseId,
        effectiveInteractive,
      );
      playBallSfx(next, showRunPopup);
      setInnings3({
        ...next,
        events: stampBallLedgerProvenance(next.events, simulationMode),
      });
      if (isInningsComplete(next, null)) {
        if (isTestInnings3EndsMatch(innings1, innings2, next)) {
          const res = computeTestMatchResult(
            firstBattingTeam,
            secondBattingTeam,
            innings1,
            innings2,
            next,
            null,
            fixture.stage !== 'LEAGUE',
          );
          triggerMatchResult(res, innings1, innings2, next, null);
        } else {
          setSpeed('PAUSED');
        }
      }
    } else if (inningsNum === 4 && innings2 && innings3 && innings4) {
      if (isInningsComplete(innings4, target)) {
        const res = computeTestMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          innings2,
          innings3,
          innings4,
          fixture.stage !== 'LEAGUE',
        );
        triggerMatchResult(res, innings1, innings2, innings3, innings4);
        return;
      }
      const next = simulateNextBall(
        innings4,
        4,
        secondBattingTeam,
        firstBattingTeam,
        secondBattingLineup,
        target,
        Math.random,
        true,
        venuePitch,
        difficulty,
        userFranchiseId,
        effectiveInteractive,
      );
      playBallSfx(next, showRunPopup);
      setInnings4(next);
      if (isInningsComplete(next, target)) {
        const res = computeTestMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          innings1,
          innings2,
          innings3,
          next,
          fixture.stage !== 'LEAGUE',
        );
        triggerMatchResult(res, innings1, innings2, innings3, next);
      }
    }
  };

  const handleInstantResult = () => {
    clearInteractivePlay();
    soundEngine.playButtonTouch();
    setSpeed('PAUSED');
    setBoundaryBurst(null);
    setMilestoneQueue([]);
    preMilestoneSpeedRef.current = null;

    // Innings-aware INSTANT: In 1st innings (or earlier Test innings), finish ONLY the current innings and stop at Innings Break!
    if (inningsNum === 1) {
      const finalInn1 = isInningsComplete(innings1, null)
        ? innings1
        : simulateFullInnings(
            innings1,
            1,
            firstBattingTeam,
            secondBattingTeam,
            firstBattingLineup,
            null,
            Math.random,
            venuePitch,
            difficulty,
            userFranchiseId,
          );
      setInnings1(finalInn1);
      setInnings2(null);
      setInningsNum(1);
      setScorecardTab(1);
      return;
    }

    const finalInn1 = isInningsComplete(innings1, null)
      ? innings1
      : simulateFullInnings(
          innings1,
          1,
          firstBattingTeam,
          secondBattingTeam,
          firstBattingLineup,
          null,
          Math.random,
          venuePitch,
          difficulty,
          userFranchiseId,
        );
    const syncedSecond = syncLineupAfterImpactSub(
      secondBattingLineup,
      finalInn1,
      secondBattingTeam,
    );
    const syncedFirst = syncLineupAfterImpactSub(
      firstBattingLineup,
      finalInn1,
      firstBattingTeam,
    );
    const startInn2 =
      innings2 ??
      createInitialInnings(
        secondBattingTeam,
        firstBattingTeam,
        syncedSecond,
        syncedFirst,
        mode,
      );
    const inn2Target = isTestMatch ? null : finalInn1.runs + 1;
    const finalInn2 = isInningsComplete(startInn2, inn2Target)
      ? startInn2
      : simulateFullInnings(
          startInn2,
          2,
          secondBattingTeam,
          firstBattingTeam,
          syncedSecond,
          inn2Target,
          Math.random,
          venuePitch,
          difficulty,
          userFranchiseId,
          fixture.stage,
        );

    if (isTestMatch && inningsNum === 2) {
      setInnings1(finalInn1);
      setInnings2(finalInn2);
      setInnings3(null);
      setInningsNum(2);
      setScorecardTab(2);
      return;
    }

    if (isTestMatch && inningsNum === 3) {
      const startInn3 =
        innings3 ??
        createInitialInnings(
          firstBattingTeam,
          secondBattingTeam,
          syncedFirst,
          syncedSecond,
          mode,
        );
      const finalInn3 = isInningsComplete(startInn3, null)
        ? startInn3
        : simulateFullInnings(
            startInn3,
            3,
            firstBattingTeam,
            secondBattingTeam,
            syncedFirst,
            null,
            Math.random,
            venuePitch,
            difficulty,
            userFranchiseId,
          );
      setInnings1(finalInn1);
      setInnings2(finalInn2);
      setInnings3(finalInn3);
      setInningsNum(3);
      setScorecardTab(3);
      if (isTestInnings3EndsMatch(finalInn1, finalInn2, finalInn3)) {
        const res = computeTestMatchResult(
          firstBattingTeam,
          secondBattingTeam,
          finalInn1,
          finalInn2,
          finalInn3,
          null,
          fixture.stage !== 'LEAGUE',
        );
        triggerMatchResult(res, finalInn1, finalInn2, finalInn3, null);
      }
      return;
    }

    if (isTestMatch) {
      const startInn3 =
        innings3 ??
        createInitialInnings(
          firstBattingTeam,
          secondBattingTeam,
          syncedFirst,
          syncedSecond,
          mode,
        );
      const finalInn3 = isInningsComplete(startInn3, null)
        ? startInn3
        : simulateFullInnings(
            startInn3,
            3,
            firstBattingTeam,
            secondBattingTeam,
            syncedFirst,
            null,
            Math.random,
            venuePitch,
            difficulty,
            userFranchiseId,
          );

      let finalInn4: InningsState | null = null;
      if (!isTestInnings3EndsMatch(finalInn1, finalInn2, finalInn3)) {
        const target4 = finalInn1.runs + finalInn3.runs - finalInn2.runs + 1;
        const startInn4 =
          innings4 ??
          createInitialInnings(
            secondBattingTeam,
            firstBattingTeam,
            syncedSecond,
            syncedFirst,
            mode,
          );
        finalInn4 = isInningsComplete(startInn4, target4)
          ? startInn4
          : simulateFullInnings(
              startInn4,
              4,
              secondBattingTeam,
              firstBattingTeam,
              syncedSecond,
              target4,
              Math.random,
              venuePitch,
              difficulty,
              userFranchiseId,
            );
      }

      setInnings1(finalInn1);
      setInnings2(finalInn2);
      setInnings3(finalInn3);
      setInnings4(finalInn4);
      const finalTab: 3 | 4 = finalInn4 ? 4 : 3;
      setInningsNum(finalTab);
      setScorecardTab(finalTab);

      const res = computeTestMatchResult(
        firstBattingTeam,
        secondBattingTeam,
        finalInn1,
        finalInn2,
        finalInn3,
        finalInn4,
        fixture.stage !== 'LEAGUE',
      );
      triggerMatchResult(res, finalInn1, finalInn2, finalInn3, finalInn4);
      return;
    }

    setInnings1(finalInn1);
    setInnings2(finalInn2);
    setInningsNum(2);
    setScorecardTab(2);

    if (isTiedWhiteBallMatch(finalInn1, finalInn2, false)) {
      setSpeed('PAUSED');
      soundEngine.playSuperOverTension();
      setSuperOverState(
        createSuperOverSetup(
          firstBattingTeam,
          secondBattingTeam,
          syncedFirst,
          syncedSecond,
          1,
        ),
      );
      return;
    }

    const res = computeMatchResult(
      firstBattingTeam,
      secondBattingTeam,
      finalInn1,
      finalInn2,
    );
    triggerMatchResult(res, finalInn1, finalInn2);
  };

  useEffect(() => {
    if (
      speed === 'PAUSED' ||
      showMatchIntro ||
      activeMilestone ||
      matchResult ||
      superOverState ||
      showSubModal ||
      showOrderModal ||
      awaitingBowlerPick ||
      isInningsBreak
    ) {
      return;
    }
    const intervalMs = speed === '0.75X' ? 1000 : 1500;
    const id = window.setInterval(() => advanceOneBall(), intervalMs);
    return () => window.clearInterval(id);
  });

  const striker = activeInnings.battingCard[activeInnings.strikerIndex];
  const nonStriker = activeInnings.battingCard[activeInnings.nonStrikerIndex];
  const currentBowler =
    activeInnings.bowlingCard[activeInnings.currentBowlerIndex];
  const batterVsBowlerH2H = useMemo(
    () =>
      computeBatterVsBowlerH2H(
        [innings1, innings2, innings3, innings4],
        striker?.playerId,
        currentBowler?.playerId,
      ),
    [
      innings1,
      innings2,
      innings3,
      innings4,
      striker?.playerId,
      currentBowler?.playerId,
    ],
  );
  const franchiseSeasonH2H = useMemo(
    () =>
      computeFranchiseSeasonH2H(
        seasonFixtures,
        battingTeam.id,
        battingTeam.shortCode,
        bowlingTeam.id,
        bowlingTeam.shortCode,
      ),
    [
      seasonFixtures,
      battingTeam.id,
      battingTeam.shortCode,
      bowlingTeam.id,
      bowlingTeam.shortCode,
    ],
  );
  const crr =
    activeInnings.ballsBowled > 0
      ? ((activeInnings.runs / activeInnings.ballsBowled) * 6).toFixed(2)
      : '0.00';

  const runsNeeded =
    target !== null ? Math.max(0, target - activeInnings.runs) : 0;
  const ballsLeft = Math.max(
    0,
    activeInnings.maxOvers * 6 - activeInnings.ballsBowled,
  );
  const rrr =
    target !== null && ballsLeft > 0
      ? ((runsNeeded / ballsLeft) * 6).toFixed(2)
      : '0.00';

  const battingMomentumPct = useMemo(() => {
    if (matchResult) {
      if (matchResult.winnerId === battingTeam.id) return 96;
      if (matchResult.winnerId === bowlingTeam.id) return 4;
      return 50;
    }
    if (target !== null && target > 0) {
      const crrNum = Number(crr);
      const rrrNum = Number(rrr);
      const wicketsLeft = Math.max(0, activeInnings.maxWickets - activeInnings.wickets);
      const raw = 50 + (crrNum - rrrNum) * 4 + (wicketsLeft - 5) * 3;
      return Math.max(8, Math.min(92, Math.round(raw)));
    }
    const parRunRate = 8.5;
    const raw =
      50 + (Number(crr) - parRunRate) * 3 - activeInnings.wickets * 3;
    return Math.max(15, Math.min(85, Math.round(raw)));
  }, [
    matchResult,
    battingTeam.id,
    bowlingTeam.id,
    target,
    crr,
    rrr,
    activeInnings.maxWickets,
    activeInnings.wickets,
  ]);

  const testStatus = isTestMatch
    ? computeTestMatchLiveStatus(
        firstBattingTeam,
        secondBattingTeam,
        innings1,
        innings2,
        innings3,
        innings4,
      )
    : null;

  const chasePillFull = matchResult
    ? matchResult.resultSummary.toUpperCase()
    : isTestMatch && testStatus
      ? inningsNum === 4 && target !== null
        ? `REQUIRED: ${runsNeeded} RUNS FROM ${ballsLeft} BALLS · RRR ${rrr}`
        : `TEST (${inningsNum}/4) · ${testStatus.statusText.toUpperCase()}`
      : inningsNum === 2 && target !== null
        ? `REQUIRED: ${runsNeeded} RUNS FROM ${ballsLeft} BALLS · RRR ${rrr}`
        : `1ST INNINGS · TARGET SETTING · CRR ${crr}`;

  const chasePillCompact = matchResult
    ? matchResult.resultSummary.toUpperCase()
    : isTestMatch && testStatus
      ? inningsNum === 4 && target !== null
        ? `REQ: ${runsNeeded} RUNS · ${ballsLeft} BALLS`
        : `TEST ${inningsNum}/4 · ${testStatus.statusText.toUpperCase()}`
      : inningsNum === 2 && target !== null
        ? `REQ: ${runsNeeded} RUNS · ${ballsLeft} BALLS`
        : `1ST INN · CRR ${crr} · MAX ${activeInnings.maxOvers} OV`;

  const endedOnExactOverBoundary =
    Boolean(matchResult) &&
    activeInnings.currentOverBalls.length === 0 &&
    activeInnings.overSummaries.length > 0;
  const activeOverBalls = endedOnExactOverBoundary
    ? activeInnings.overSummaries[0].balls
    : activeInnings.currentOverBalls;
  const stripOverRuns = endedOnExactOverBoundary
    ? activeInnings.overSummaries[0].runs
    : activeInnings.currentOverRuns;
  const legalCountInCurrentOver = activeOverBalls.filter((b) => b !== 'WD' && b !== 'NB').length;
  const remainingDots = Math.max(0, 6 - legalCountInCurrentOver);
  const displayStripSlots: Array<{ label: string; filled: boolean }> = [
    ...activeOverBalls.map((b) => ({ label: b, filled: true })),
    ...Array.from({ length: remainingDots }, () => ({ label: '', filled: false })),
  ];

  const finalizeAndExit = () => {
    soundEngine.playButtonTouch();
    if (!matchResult || !innings2) return;
    onMatchComplete(
      stampMatchSummaryProvenance(
        {
          ...fixture,
          isTestMatch,
          completed: true,
          isDraw: Boolean(matchResult.isDraw),
          winnerId: matchResult.winnerId,
          bashBoostWinnerId: effectiveRules.bashBoost ? bashBoostWinnerId : null,
          resultSummary: matchResult.resultSummary,
          manOfTheMatch: matchResult.manOfTheMatch,
          innings1,
          innings2,
          innings3,
          innings4,
          superOver: superOverState ?? undefined,
        },
        simulationMode,
      ),
    );
  };

  // Impact Player Rule is ON by default in Rulebook and fully disabled/hidden when OFF
  const canTriggerUserSub =
    effectiveRules.impactPlayer &&
    !matchResult &&
    !superOverState &&
    userSide !== null &&
    userSubs.length > 0 &&
    !impactUsedFranchiseIds.includes(userTeam.id);
  const currentOverOneBased = Math.floor(activeInnings.ballsBowled / 6) + 1;
  const blazeOverActive =
    effectiveRules.blazeOver &&
    blazeOverNumByInn[inningsNum] === currentOverOneBased;
  const canTriggerBlazeOver =
    effectiveRules.blazeOver &&
    !matchResult &&
    !superOverState &&
    userSide === 'BATTING' &&
    !blazeOverUsedByInn[inningsNum];
  const handleTriggerBlazeOver = () => {
    if (!canTriggerBlazeOver) return;
    soundEngine.playButtonTouch();
    setBlazeOverUsedByInn((prev) => ({ ...prev, [inningsNum]: true }));
    setBlazeOverNumByInn((prev) => ({ ...prev, [inningsNum]: currentOverOneBased }));
    setDecisionBoard(
      createDecisionBoardCall(Date.now(), 'MILESTONE', {
        headline: 'BLAZE OVER!',
        subline: `Over ${currentOverOneBased} · Elevated Boundary Energy`,
        compliment: 'Double wicket-impact reward active!',
      }),
    );
  };

  const unbattedEligibleBatters = useMemo(() => {
    if (userSide !== 'BATTING' || matchResult || isInningsBreak || superOverState)
      return [];
    return activeInnings.battingCard.filter(
      (b, idx) =>
        idx !== activeInnings.strikerIndex &&
        idx !== activeInnings.nonStrikerIndex &&
        !b.out &&
        !b.subbedOut &&
        b.balls === 0,
    );
  }, [userSide, matchResult, isInningsBreak, superOverState, activeInnings]);

  const canChangeBattingOrder = unbattedEligibleBatters.length >= 2;

  const eligibleOrderIds = useMemo(
    () => unbattedEligibleBatters.map((b) => b.playerId),
    [unbattedEligibleBatters],
  );

  const liveOrderDrag = useDragReorder({
    itemIds: eligibleOrderIds,
    onReorder: (fromIdx, toIdx) => {
      const movedId = eligibleOrderIds[fromIdx];
      if (!movedId || fromIdx === toIdx) return;
      soundEngine.playButtonTouch();
      setActiveInningsState(
        reorderUnbattedBatterToSlot(activeInnings, movedId, toIdx),
      );
    },
    defaultRowHeight: 56,
    maxSwipeLeftPx: 128,
  });

  const currentStrikerPlayer = useMemo(() => {
    if (!striker) return null;
    return (
      battingTeam.squad.find((s) => s.player.id === striker.playerId)?.player ??
      null
    );
  }, [battingTeam.squad, striker]);

  const currentBowlerPlayer = useMemo(() => {
    if (!currentBowler) return null;
    return (
      bowlingTeam.squad.find((s) => s.player.id === currentBowler.playerId)
        ?.player ?? null
    );
  }, [bowlingTeam.squad, currentBowler]);

  const liveChemistry = useMemo(
    () =>
      computeMatchChemistry({
        pitch: venuePitch,
        inningsNumber: inningsNum,
        oversCompleted: activeInnings.ballsBowled / 6,
        maxOvers: activeInnings.maxOvers,
        bowlerOversBalls: currentBowler?.oversBalls ?? 0,
        batterBallsFaced: striker?.balls ?? 0,
      }),
    [
      venuePitch,
      inningsNum,
      activeInnings.ballsBowled,
      activeInnings.maxOvers,
      currentBowler?.oversBalls,
      striker?.balls,
    ],
  );

  const liveMatchup = useMemo(
    () =>
      resolveArchetypeMatchup({
        batter: currentStrikerPlayer,
        bowler: currentBowlerPlayer,
        overNumber: Math.floor(activeInnings.ballsBowled / 6),
        maxOvers: activeInnings.maxOvers,
        chemistry: liveChemistry,
      }),
    [
      currentStrikerPlayer,
      currentBowlerPlayer,
      activeInnings.ballsBowled,
      activeInnings.maxOvers,
      liveChemistry,
    ],
  );

  const liveTelemetry = useMemo(
    () =>
      computeDeliveryTelemetry({
        bowler: currentBowlerPlayer,
        deliveryType: activeDelivery?.deliveryType ?? null,
        chemistry: liveChemistry,
        matchupLabel: liveMatchup.matchupLabel,
      }),
    [currentBowlerPlayer, activeDelivery?.deliveryType, liveChemistry, liveMatchup.matchupLabel],
  );

  const currentNonStrikerPlayer = useMemo(() => {
    if (!nonStriker) return null;
    return (
      battingTeam.squad.find((s) => s.player.id === nonStriker.playerId)?.player ??
      null
    );
  }, [battingTeam.squad, nonStriker]);

  const currentWicketKeeperPlayer = useMemo(() => {
    const wkId = bowlingLineup.designatedWkId;
    if (wkId) {
      const byId = bowlingTeam.squad.find((s) => s.player.id === wkId)?.player;
      if (byId) return byId;
    }
    return (
      bowlingTeam.squad.find((s) => s.player.role === 'WK')?.player ??
      bowlingTeam.squad[0]?.player ??
      null
    );
  }, [bowlingLineup.designatedWkId, bowlingTeam.squad]);

  const currentFieldingPlayers = useMemo(() => {
    const activeIds = bowlingLineup.playingIds?.length
      ? bowlingLineup.playingIds
      : bowlingTeam.squad.map((s) => s.player.id);
    const exclude = new Set<string>();
    if (currentBowler?.playerId) exclude.add(currentBowler.playerId);
    if (currentWicketKeeperPlayer?.id) exclude.add(currentWicketKeeperPlayer.id);
    const xiPlayers = activeIds
      .map((id: string) => bowlingTeam.squad.find((s) => s.player.id === id)?.player ?? null)
      .filter((p): p is NonNullable<typeof p> => Boolean(p) && !exclude.has(p!.id));
    if (xiPlayers.length > 0) return xiPlayers;
    return bowlingTeam.squad
      .map((s) => s.player)
      .filter((p) => !exclude.has(p.id));
  }, [
    bowlingLineup.playingIds,
    bowlingTeam.squad,
    currentBowler?.playerId,
    currentWicketKeeperPlayer?.id,
  ]);

  const allowedDeliveries = useMemo(() => {
    return getAllowedDeliveriesForBowler(
      currentBowlerPlayer ?? {
        name: currentBowler?.name ?? '',
        abilities: [],
      },
    );
  }, [currentBowlerPlayer, currentBowler?.name]);

  const botPlan = useMemo(() => {
    return selectAdaptiveBotFieldAndPlan({
      bowler: currentBowlerPlayer ?? {
        name: currentBowler?.name ?? 'Bowler',
        bowlingStyle: allowedDeliveries[0]?.style ?? 'PACE',
        abilities: [],
      },
      oversBowled: Math.floor(activeInnings.ballsBowled / 6),
      maxOvers: activeInnings.maxOvers,
      pitch: venuePitch,
      difficulty,
      batterHeatmap: batterHeatmaps,
      batterId: striker?.playerId ?? '',
      ballIndex: activeInnings.ballsBowled,
      bowlerSide: 'OVER',
    });
  }, [
    currentBowlerPlayer,
    currentBowler?.name,
    allowedDeliveries,
    activeInnings.ballsBowled,
    activeInnings.maxOvers,
    venuePitch,
    difficulty,
    batterHeatmaps,
    striker?.playerId,
  ]);

  const effectiveFieldPresetId: FieldPresetId =
    userSide === 'BOWLING' ? fieldPresetId : botPlan.presetId;
  const effectiveDynamicPlacements =
    userSide === 'BOWLING' ? null : botPlan.placements;
  const effectiveBotPlanTag =
    userSide === 'BOWLING' ? null : botPlan.reasonTag;

  useEffect(() => {
    if (
      allowedDeliveries.length > 0 &&
      (!selectedDelivery ||
        !allowedDeliveries.some((d) => d.id === selectedDelivery))
    ) {
      setSelectedDelivery(allowedDeliveries[0].id);
    }
  }, [allowedDeliveries, selectedDelivery]);

  const strikerSetMeter = striker
    ? (activeInnings.batterSetMeters?.[striker.playerId] ?? 20)
    : 20;
  const superHitReady = striker
    ? canBatterUseSuperHit(activeInnings, striker.playerId)
    : false;
  const superHitAlreadyUsed = striker
    ? (activeInnings.superHitUsedIds ?? []).includes(striker.playerId)
    : false;


  const shotProbabilityMap = useMemo(() => {
    const readouts = computeShotIntentHitProbabilities(
      currentStrikerPlayer ?? {
        name: striker?.name ?? 'Batter',
        role: striker?.role ?? 'BAT',
      },
      currentBowlerPlayer ?? {
        name: currentBowler?.name ?? 'Bowler',
        role: currentBowler?.role ?? 'BOWL',
      },
      {
        overNumber: Math.floor(activeInnings.ballsBowled / 6) + 1,
        maxOvers: activeInnings.maxOvers,
        inningsNumber: inningsNum === 1 || inningsNum === 3 ? 1 : 2,
        pitch: venuePitch,
        batterSetMeter: strikerSetMeter,
        deliveryType: selectedDelivery ?? undefined,
        difficulty,
      },
    );
    const map: Record<string, number> = {};
    for (const r of readouts) {
      map[r.intent] = r.hitProbabilityPct;
    }
    return map;
  }, [
    currentStrikerPlayer,
    currentBowlerPlayer,
    striker?.name,
    striker?.role,
    currentBowler?.name,
    currentBowler?.role,
    activeInnings.ballsBowled,
    activeInnings.maxOvers,
    inningsNum,
    venuePitch,
    strikerSetMeter,
    selectedDelivery,
    difficulty,
  ]);

  const deliveryProbabilityMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const del of allowedDeliveries) {
      map[del.id] = computeDeliveryExecutionProbability(
        currentBowlerPlayer ?? {
          name: currentBowler?.name ?? 'Bowler',
          role: currentBowler?.role ?? 'BOWL',
        },
        currentStrikerPlayer ?? {
          name: striker?.name ?? 'Batter',
          role: striker?.role ?? 'BAT',
        },
        del.id,
        {
          overNumber: Math.floor(activeInnings.ballsBowled / 6) + 1,
          maxOvers: activeInnings.maxOvers,
          pitch: venuePitch,
          batterSetMeter: strikerSetMeter,
        },
      );
    }
    return map;
  }, [
    allowedDeliveries,
    currentBowlerPlayer,
    currentStrikerPlayer,
    currentBowler?.name,
    currentBowler?.role,
    striker?.name,
    striker?.role,
    activeInnings.ballsBowled,
    activeInnings.maxOvers,
    venuePitch,
    strikerSetMeter,
  ]);

  const isBattingControlsActive =
    !matchResult &&
    !superOverState &&
    !isInningsBreak &&
    !showSubModal &&
    !showOrderModal &&
    !showFieldModal &&
    !awaitingBowlerPick &&
    userSide === 'BATTING' &&
    interactivePhase === 'AIMING';

  const isBowlingControlsActive =
    !matchResult &&
    !superOverState &&
    !isInningsBreak &&
    !showSubModal &&
    !showOrderModal &&
    !showFieldModal &&
    !awaitingBowlerPick &&
    userSide === 'BOWLING' &&
    interactivePhase === 'AIMING';

  const currentBowlingStyle = allowedDeliveries[0]?.style ?? 'PACE';

  // Oscillating batting timing needle driven via RAF + ref (no 60Hz React setState)
  useEffect(() => {
    if (!isBattingControlsActive) return;
    let rafId = 0;
    const t0 = performance.now();
    let lastPaint = 0;
    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      const pos = 0.5 + 0.46 * Math.sin(elapsed * 3.15);
      timingPosRef.current = pos;
      if (timingNeedleRef.current && now - lastPaint >= 24) {
        lastPaint = now;
        timingNeedleRef.current.style.left = `${(pos * 100).toFixed(1)}%`;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isBattingControlsActive]);

  // Oscillating bowling speedometer needle driven via RAF + ref
  useEffect(() => {
    if (!isBowlingControlsActive) return;
    let rafId = 0;
    const t0 = performance.now();
    let lastPaint = 0;
    let lastSpeedKmh = -1;
    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      const pos = 0.5 + 0.46 * Math.sin(elapsed * 2.85);
      speedNeedlePosRef.current = pos;
      if (now - lastPaint >= 45) {
        lastPaint = now;
        if (speedNeedleRef.current) {
          speedNeedleRef.current.style.top = `${((1 - pos) * 100).toFixed(1)}%`;
        }
        if (speedReadoutRef.current) {
          const reading = computeBowlingSpeedometerReading({
            needlePos01: pos,
            style: currentBowlingStyle,
            bowler: currentBowlerPlayer,
          });
          if (reading.speedKmh !== lastSpeedKmh) {
            lastSpeedKmh = reading.speedKmh;
            speedReadoutRef.current.textContent = `${reading.speedKmh} KM/H`;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isBowlingControlsActive, currentBowlingStyle, currentBowlerPlayer]);

  // Running Between Wickets 60FPS Shuttle Loop (updates canvas runnerStateRef + mini-bar dots)
  useEffect(() => {
    if (!runningHudActive) return;
    let rafId = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const rs = runningStateRef.current;
      if (rs) {
        const sprintSpeed = 1.48; // ~0.68s per 22-yard run
        if (rs.direction === 1) {
          rs.shuttleProgress += sprintSpeed * dt;
          if (rs.shuttleProgress >= 1) {
            rs.runsCompleted = Math.min(3, rs.runsCompleted + 1);
            soundEngine.playRunCompleted(rs.runsCompleted);
            setRunningRunsDisplay(rs.runsCompleted);
            if (rs.runsCompleted < rs.requestedRuns && rs.runsCompleted < 3) {
              rs.shuttleProgress = 0;
            } else {
              rs.shuttleProgress = 0;
              rs.direction = 0;
              setRunningStatusLabel(
                rs.runsCompleted >= 3 ? 'MAX 3 RUNS SAFE' : 'SAFE IN CREASE',
              );
            }
          }
        } else if (rs.direction === -1) {
          rs.shuttleProgress -= sprintSpeed * 1.1 * dt;
          if (rs.shuttleProgress <= 0) {
            rs.shuttleProgress = 0;
            rs.direction = 0;
            setRunningStatusLabel('BACK SAFE');
          }
        }

        const odd = rs.runsCompleted % 2 === 1;
        const posA = odd ? 1 - rs.shuttleProgress : rs.shuttleProgress;
        const posB = 1 - posA;
        if (runnerDotARef.current) {
          runnerDotARef.current.style.left = `${(10 + posA * 80).toFixed(1)}%`;
        }
        if (runnerDotBRef.current) {
          runnerDotBRef.current.style.left = `${(10 + posB * 80).toFixed(1)}%`;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [runningHudActive]);

  const launchInteractiveBallSequence = (params: {
    interactiveOpts: InteractiveBallOptions;
    powerMode: ShotPowerMode;
    deliveryShotAngle: number;
    targetX: number;
    targetY01: number;
    swingDirDeg: number;
    bSide: BowlerSide;
    timingQualityForSfx: number;
  }) => {
    const {
      interactiveOpts,
      powerMode,
      deliveryShotAngle,
      targetX,
      targetY01,
      swingDirDeg,
      bSide,
      timingQualityForSfx,
    } = params;

    clearInteractivePlay();
    setSpeed('PAUSED');

    const preview = previewInteractiveDeliveryResolution(
      activeInnings,
      inningsNum,
      battingTeam,
      bowlingTeam,
      target,
      Math.random,
      venuePitch,
      difficulty,
      userFranchiseId,
      interactiveOpts,
    );

    if (preview.isNoBall) {
      advanceOneBall({ ...interactiveOpts, forceNoBall: true }, true);
      return;
    }

    if (preview.isWide) {
      advanceOneBall(interactiveOpts, true);
      return;
    }

    const plan = simulateBallTrajectoryAndFielding({
      outcome: preview.outcome,
      shotAngleDeg: deliveryShotAngle,
      powerMode,
      timingQuality: timingQualityForSfx,
      presetId: effectiveFieldPresetId,
      pitch: venuePitch,
      dewLevel: liveChemistry.dewLevel,
      overridePlacements: effectiveDynamicPlacements,
    });

    if (striker?.playerId && preview.outcome !== 'W') {
      const scoredRuns = Number(preview.outcome) || 0;
      setBatterHeatmaps((prev) =>
        recordShotIntoHeatmap(
          prev,
          striker.playerId,
          deliveryShotAngle,
          scoredRuns,
          preview.outcome === '4',
          preview.outcome === '6',
        ),
      );
    }

    const delDurationMs = 580;
    const animKey = Date.now();
    setActiveDelivery({
      key: animKey,
      isInteractive: true,
      phaseStartedAt: performance.now(),
      deliveryDurationMs: delDurationMs,
      bowlerSide: bSide,
      targetX,
      targetY01,
      swingDirDeg,
      deliveryType: interactiveOpts.deliveryType ?? null,
      powerMode,
      shotAngleDeg: deliveryShotAngle,
      isSuperHit: Boolean(interactiveOpts.superHitActive),
      isWicket: preview.outcome === 'W',
      isFour: preview.outcome === '4',
      isSix: preview.outcome === '6',
      runs: preview.outcome === 'W' ? 0 : Number(preview.outcome),
      plan,
    });
    setInteractivePhase('DELIVERING');

    const tBounce = window.setTimeout(() => {
      soundEngine.playPitchBounce();
    }, 360);

    const tContact = window.setTimeout(() => {
      if (preview.outcome === 'W' && plan.kind === 'WICKET_STUMPS') {
        matchSfx.playWicket();
      } else if (powerMode === 'DEFENSIVE') {
        soundEngine.playBatContact('BLOCK');
      } else if (timingQualityForSfx >= 0.8) {
        soundEngine.playBatContact('PERFECT');
      } else if (timingQualityForSfx >= 0.5) {
        soundEngine.playBatContact('GOOD');
      } else {
        soundEngine.playBatContact('EDGE');
      }

      setInteractivePhase('BALL_IN_PLAY');

      const enableRunningHud =
        plan.allowsRunningHud && userSide === 'BATTING' && !isInningsComplete(activeInnings, target);

      if (enableRunningHud) {
        const autoFirstRun = plan.naturalRuns > 0;
        runningStateRef.current = {
          runsCompleted: 0,
          shuttleProgress: 0,
          direction: autoFirstRun ? 1 : 0,
          requestedRuns: autoFirstRun ? 1 : 0,
          isCancelled: false,
        };
        setRunningRunsDisplay(0);
        setRunningStatusLabel(autoFirstRun ? 'SPRINTING 1ST RUN' : 'TAP RUN TO STEAL');
        setThrowWarningActive(false);
        setRunningHudActive(true);

        const tThrowWarn = window.setTimeout(() => {
          setThrowWarningActive(true);
        }, plan.chaseDurationMs);

        const tResolve = window.setTimeout(() => {
          const rs = runningStateRef.current;
          const result = rs
            ? resolveRunningOutcomeAtThrowImpact(rs)
            : {
                outcome: preview.outcome,
                isRunOut: false,
                runsAwarded: plan.naturalRuns,
              };
          soundEngine.playThrowAndStumpHit(result.isRunOut);
          advanceOneBall(
            {
              ...interactiveOpts,
              skipWideCheck: true,
              overrideOutcome: result.outcome,
              dismissalTextOverride: result.isRunOut
                ? 'run out (Fielding)'
                : undefined,
            },
            true,
          );
          clearInteractivePlay();
        }, plan.chaseDurationMs + plan.throwTimeMs);

        interactiveTimersRef.current.push(tThrowWarn, tResolve);
      } else {
        const finishDelay =
          plan.kind === 'WICKET_STUMPS'
            ? 700
            : Math.min(1350, plan.chaseDurationMs + plan.throwTimeMs * 0.45);
        const tFinish = window.setTimeout(() => {
          advanceOneBall(
            {
              ...interactiveOpts,
              skipWideCheck: true,
              overrideOutcome: preview.outcome,
            },
            true,
          );
          clearInteractivePlay();
        }, finishDelay);
        interactiveTimersRef.current.push(tFinish);
      }
    }, delDurationMs);

    interactiveTimersRef.current.push(tBounce, tContact);
  };

  const handleTriggerBattingShot = (powerMode: ShotPowerMode) => {
    soundEngine.playButtonTouch();
    if (interactivePhase !== 'AIMING' || awaitingBowlerPick) return;
    setSelectedPowerMode(powerMode);

    const mapped = mapBattingControlsToEngine({
      powerMode,
      timingPos01: timingPosRef.current,
      shotAngleDeg,
      creaseOffset,
      batter: currentStrikerPlayer,
      fieldPresetId: effectiveFieldPresetId,
      superHitAvailable: superHitReady && !superHitAlreadyUsed,
      difficulty,
      isFreeHit: Boolean(activeInnings.freeHitActive),
    });

    setLastTimingTag({
      zone: mapped.timingZone,
      label:
        mapped.timingZone === 'PERFECT'
          ? 'PERFECT!'
          : mapped.timingZone === 'EARLY'
            ? 'EARLY'
            : 'LATE',
    });

    launchInteractiveBallSequence({
      interactiveOpts: {
        shotIntent: mapped.shotIntent,
        timingQuality: mapped.timingQuality,
        superHitActive: powerMode === 'SUPER_HIT' && superHitReady,
        deliveryType: botPlan.deliveryType,
      },
      powerMode,
      deliveryShotAngle: shotAngleDeg,
      targetX: botPlan.targetX,
      targetY01: botPlan.targetY01,
      swingDirDeg: botPlan.swingAngleDeg,
      bSide: 'OVER',
      timingQualityForSfx: mapped.timingQuality,
    });
  };

  const handleReleaseBowlingOk = () => {
    soundEngine.playButtonTouch();
    if (interactivePhase !== 'AIMING' || awaitingBowlerPick) return;

    const mapped = mapBowlingControlsToEngine({
      bowler: currentBowlerPlayer ?? {
        name: currentBowler?.name ?? 'Bowler',
        bowlingStyle: currentBowlingStyle,
      },
      targetX: bowlTargetX,
      targetY01: bowlTargetY01,
      swingAngleDeg,
      needlePos01: speedNeedlePosRef.current,
      selectedDelivery,
    });

    setSelectedDelivery(mapped.deliveryType);
    const botShotAngle = (Math.floor(Math.random() * 8) * 45) % 360;

    launchInteractiveBallSequence({
      interactiveOpts: {
        deliveryType: mapped.deliveryType,
        speedZone: mapped.speedZone,
        timingQuality: Math.max(0.2, 1.15 - mapped.accuracyQuality * 0.55),
      },
      powerMode: 'STROKE',
      deliveryShotAngle: botShotAngle,
      targetX: bowlTargetX,
      targetY01: bowlTargetY01,
      swingDirDeg: swingAngleDeg,
      bSide: bowlerSide,
      timingQualityForSfx: 0.65,
    });
  };

  const handleTapRunButton = () => {
    const rs = runningStateRef.current;
    if (!rs) return;
    if (rs.direction === -1) {
      rs.direction = 1;
      rs.isCancelled = false;
      setRunningStatusLabel(`PUSHING RUN ${rs.runsCompleted + 1}`);
      return;
    }
    if (rs.requestedRuns < 3) {
      rs.requestedRuns = Math.min(3, Math.max(rs.runsCompleted + 1, rs.requestedRuns + 1));
      if (rs.direction === 0 && rs.runsCompleted < rs.requestedRuns) {
        rs.direction = 1;
        rs.shuttleProgress = 0;
      }
      setRunningStatusLabel(`CALLING FOR ${rs.requestedRuns}`);
    }
  };

  const handleTapCancelRun = () => {
    const rs = runningStateRef.current;
    if (!rs) return;
    if (rs.direction === 1) {
      rs.direction = -1;
      rs.isCancelled = true;
      rs.requestedRuns = rs.runsCompleted;
      setRunningStatusLabel('TURNING BACK!');
    } else if (rs.direction === 0) {
      rs.requestedRuns = rs.runsCompleted;
      setRunningStatusLabel('STAYING SAFE');
    }
  };

  const displayInnings =
    scorecardTab === 4 && innings4
      ? innings4
      : scorecardTab === 3 && innings3
        ? innings3
        : scorecardTab === 2 && innings2
          ? innings2
          : innings1;
  const displayFirstBatting = scorecardTab === 1 || scorecardTab === 3;
  const displayBattingTeam = displayFirstBatting
    ? firstBattingTeam
    : secondBattingTeam;
  const displayBowlingTeam = displayFirstBatting
    ? secondBattingTeam
    : firstBattingTeam;

  const activeAndDismissedBatters = displayInnings.battingCard.filter(
    (b, idx) =>
      b.balls > 0 ||
      b.out ||
      b.isImpactSubIn ||
      (scorecardTab === inningsNum &&
        !b.subbedOut &&
        (idx === displayInnings.strikerIndex ||
          idx === displayInnings.nonStrikerIndex)),
  );
  const yetToBat = displayInnings.battingCard.filter(
    (b) =>
      !b.subbedOut &&
      !activeAndDismissedBatters.some((shown) => shown.playerId === b.playerId),
  );
  const bowlersUsed = displayInnings.bowlingCard.filter(
    (bw, idx) =>
      bw.oversBalls > 0 ||
      (scorecardTab === inningsNum &&
        idx === displayInnings.currentBowlerIndex &&
        !bw.isDesignatedWk),
  );

  const bowlerEligibility = getBowlerEligibility(activeInnings);

  useEffect(() => {
    if (!awaitingBowlerPick) return;
    const stillValid = bowlerEligibility.some(
      (item) => item.eligible && item.bowler.playerId === pendingBowlerId,
    );
    if (!stillValid) {
      const firstEligible = bowlerEligibility.find((item) => item.eligible);
      setPendingBowlerId(firstEligible?.bowler.playerId ?? null);
    }
  }, [awaitingBowlerPick, bowlerEligibility, pendingBowlerId]);


  const handleDrawerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
  };

  const handleDrawerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = dragStartYRef.current - e.clientY;
    dragStartYRef.current = null;
    if (Math.abs(delta) > 28) {
      soundEngine.playCardSlide();
      setDrawerOpen(delta > 0);
    } else {
      soundEngine.playCardSlide();
      setDrawerOpen((prev) => !prev);
    }
  };

  const soTeam1Obj = superOverState
    ? superOverState.firstBattingTeamId === homeFranchise.id
      ? homeFranchise
      : awayFranchise
    : null;
  const soTeam2Obj = superOverState
    ? superOverState.secondBattingTeamId === homeFranchise.id
      ? homeFranchise
      : awayFranchise
    : null;
  const allMatchFranchises = [homeFranchise, awayFranchise];

  return (
    <main
      className={`relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#070812] text-slate-100 select-none ${
        shakeActive ? 'animate-stadium-shake' : ''
      }`}
    >
      {/* LAYER 0: OBSIDIAN-PURPLE FLOODLIT STADIUM HERO */}
      <img
        src={matchStadiumHero}
        alt="Floodlit night cricket stadium"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,8,18,0.72) 0%, rgba(22,12,48,0.28) 38%, rgba(16,10,36,0.32) 64%, rgba(7,8,18,0.88) 100%)',
        }}
      />

      {/* LAYER 0.5: UNOBSTRUCTED 2.5D LIVE PITCH & STADIUM CANVAS (No backdrop-blur over Canvas) */}
      <div
        className={`${
          simulationMode === 'unreal' && !isInningsBreak && !matchResult
            ? 'pointer-events-auto fixed inset-0 z-40'
            : simulationMode === 'unreal'
              ? 'pointer-events-none fixed inset-x-0 top-[46px] bottom-[56px] z-10'
              : 'pointer-events-none fixed inset-x-0 top-[46px] bottom-[56px] z-10'
        } flex items-center justify-center overflow-hidden`}
      >
        <div
          className="w-full h-full transition-transform duration-500 ease-out"
          style={{
            transform: boundaryBurst && simulationMode !== 'unreal'
              ? 'scale(1.035) translate3d(0, -4px, 0)'
              : interactivePhase === 'BALL_IN_PLAY' && simulationMode !== 'unreal'
                ? 'scale(1.02) translate3d(0, 0, 0)'
                : 'scale(1) translate3d(0, 0, 0)',
          }}
        >
          {simulationMode === 'unreal' ? (
            <ClassicPitchTextView
              title="My Auction Squad"
              matchTitle={`${battingTeam.name.toUpperCase()} vs ${bowlingTeam.name.toUpperCase()}`}
              battingTeamName={battingTeam.name}
              bowlingTeamName={bowlingTeam.name}
              battingShortCode={battingTeam.shortCode}
              bowlingShortCode={bowlingTeam.shortCode}
              battingColorHex={battingTeam.accentHex}
              bowlingColorHex={bowlingTeam.accentHex}
              runs={activeInnings.runs}
              wickets={activeInnings.wickets}
              balls={activeInnings.ballsBowled}
              maxOvers={mode.oversPerInnings}
              target={
                isTestMatch
                  ? innings4 && innings2 && innings3
                    ? innings1.runs + innings3.runs - innings2.runs + 1
                    : null
                  : innings2
                    ? innings1.runs + 1
                    : null
              }
              crr={crr}
              rrr={rrr}
              runsNeeded={runsNeeded}
              ballsLeft={ballsLeft}
              strikerName={currentStrikerPlayer?.name ?? striker?.name ?? 'Striker'}
              nonStrikerName={currentNonStrikerPlayer?.name ?? nonStriker?.name ?? 'Non-Striker'}
              bowlerName={currentBowlerPlayer?.name ?? currentBowler?.name ?? 'Bowler'}
              strikerStats={
                striker
                  ? {
                      name: striker.name,
                      runs: striker.runs,
                      balls: striker.balls,
                      fours: striker.fours,
                      sixes: striker.sixes,
                      out: striker.out,
                      dismissalText: striker.dismissalText,
                    }
                  : null
              }
              nonStrikerStats={
                nonStriker
                  ? {
                      name: nonStriker.name,
                      runs: nonStriker.runs,
                      balls: nonStriker.balls,
                      fours: nonStriker.fours,
                      sixes: nonStriker.sixes,
                      out: nonStriker.out,
                      dismissalText: nonStriker.dismissalText,
                    }
                  : null
              }
              bowlerStats={
                currentBowler
                  ? {
                      name: currentBowler.name,
                      oversBalls: currentBowler.oversBalls,
                      maidens: currentBowler.maidens,
                      runsConceded: currentBowler.runsConceded,
                      wickets: currentBowler.wickets,
                    }
                  : null
              }
              battingXI={activeInnings.battingCard.map((b) => b.name)}
              bowlingXI={activeInnings.bowlingCard.map((bw) => bw.name)}
              winProbPct={battingMomentumPct}
              overPoints={activeInnings.overSummaries.map((ov) => ({
                overNumber: ov.overNumber,
                runs: ov.runs,
                wickets: ov.wickets,
              }))}
              battingScorecard={activeInnings.battingCard
                .filter((b) => b.balls > 0 || b.out || b.playerId === striker?.playerId || b.playerId === nonStriker?.playerId)
                .map((b) => ({
                  name: b.name,
                  runs: b.runs,
                  balls: b.balls,
                  fours: b.fours,
                  sixes: b.sixes,
                  out: b.out,
                  dismissalText: b.dismissalText,
                }))}
              bowlingScorecard={activeInnings.bowlingCard
                .filter((bw) => bw.oversBalls > 0 || bw.playerId === currentBowler?.playerId)
                .map((bw) => ({
                  name: bw.name,
                  oversBalls: bw.oversBalls,
                  maidens: bw.maidens,
                  runsConceded: bw.runsConceded,
                  wickets: bw.wickets,
                }))}
              lastOutcomeText={
                activeInnings.events[0]?.commentary ??
                'Classic simulation ready — awaiting next delivery.'
              }
              commentaryFeed={activeInnings.events.slice(0, 12).map((ev) => ev.commentary)}
              recentBalls={activeInnings.events
                .slice(0, 8)
                .reverse()
                .map((ev) => ({
                  label: ev.isWicket
                    ? 'W'
                    : ev.isExtra
                      ? ev.runs > 0
                        ? `${ev.runs}e`
                        : '•'
                      : ev.runs === 0
                        ? '•'
                        : String(ev.runs),
                  isWicket: Boolean(ev.isWicket),
                  isBoundary: !ev.isWicket && (ev.runs === 4 || ev.runs === 6),
                }))}
              currentOverBalls={(() => {
                const ballsInCurrOver = activeInnings.ballsBowled % 6;
                const count = ballsInCurrOver === 0 && activeInnings.ballsBowled > 0 ? 6 : ballsInCurrOver;
                return activeInnings.events
                  .slice(0, Math.max(0, count))
                  .reverse()
                  .map((ev) => ({
                    label: ev.isWicket
                      ? 'W'
                      : ev.isExtra
                        ? ev.runs > 0
                          ? `${ev.runs}e`
                          : '•'
                        : ev.runs === 0
                          ? '•'
                          : String(ev.runs),
                    isWicket: Boolean(ev.isWicket),
                    isBoundary: !ev.isWicket && (ev.runs === 4 || ev.runs === 6),
                  }));
              })()}
              previousOverSummary={
                activeInnings.overSummaries.length > 0
                  ? (() => {
                      const prev = activeInnings.overSummaries[0];
                      return `Prev Ov ${prev.overNumber}: ${prev.runs}/${prev.wickets}`;
                    })()
                  : null
              }
              activeSpeed={speed}
              onSelectSpeed={(nextSp) => setSpeed(nextSp)}
              onStartMatch={() => setSpeed('0.50X')}
              onInstantResult={handleInstantResult}
              onBack={() => {
                soundEngine.playButtonTouch();
                setSpeed('PAUSED');
                onBackToHub?.();
              }}
            />
          ) : (
            <MatchPitchCanvas
              pitch={venuePitch}
              latestEvent={activeInnings.events[0] ?? null}
              ballSequenceKey={
                activeInnings.ballsBowled + activeInnings.events.length
              }
              lastShotIntent={lastShotIntent}
              lastSuperHit={lastSuperHit}
              battingTeamColor={battingTeam.accentHex}
              bowlingTeamColor={bowlingTeam.accentHex}
              battingTeamShortCode={battingTeam.shortCode}
              bowlingTeamShortCode={bowlingTeam.shortCode}
              battingCustomJerseyKit={battingTeam.customJerseyKit ?? null}
              bowlingCustomJerseyKit={bowlingTeam.customJerseyKit ?? null}
              strikerPlayer={currentStrikerPlayer}
              nonStrikerPlayer={currentNonStrikerPlayer}
              bowlerPlayer={currentBowlerPlayer}
              wicketKeeperPlayer={currentWicketKeeperPlayer}
              fieldingPlayers={currentFieldingPlayers}
              userSide={userSide}
              interactivePhase={interactivePhase}
              fieldPresetId={effectiveFieldPresetId}
              dynamicPlacements={effectiveDynamicPlacements}
              botTargetPreview={
                userSide !== 'BOWLING'
                  ? {
                      targetX: botPlan.targetX,
                      targetY01: botPlan.targetY01,
                      label: botPlan.deliveryLabel,
                    }
                  : null
              }
              bowlerSide={bowlerSide}
              creaseOffset={creaseOffset}
              bowlTargetX={bowlTargetX}
              bowlTargetY01={bowlTargetY01}
              shotAngleDeg={shotAngleDeg}
              activeDelivery={activeDelivery}
              runningStateRef={runningStateRef}
              chemistry={liveChemistry}
              activeCelebration={activeCelebration}
              simulationMode={simulationMode}
            />
          )}
        </div>
      </div>

      {/* LAYER 1: SINGLE 42PX BROADCAST SCOREBUG STRIP */}
      <div className="relative z-30 shrink-0 px-2.5 pt-1.5 sm:px-5">
        <header
          aria-label="Live Match Broadcast Header"
          className="relative z-40 mx-auto flex h-[42px] max-w-[1280px] flex-nowrap items-center justify-between gap-2 rounded-xl border border-purple-300/20 bg-[#070B18]/92 px-2.5 sm:px-4 shadow-[0_8px_28px_rgba(3,4,12,0.7),inset_0_1px_0_rgba(255,255,255,0.12)]"
        >
          {/* Left: Back + Crest + Teams + Venue */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setSpeed('PAUSED');
                onBackToHub?.();
              }}
              aria-label="Back to Tournament Hub"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-purple-300/20 bg-purple-950/45 text-white hover:bg-purple-900/55 active:scale-95 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>

            <BrandLogo
              className="h-5 w-5 rounded-md object-cover shrink-0 border border-[#F5B82E]/50"
              alt="My Auction Squad"
            />

            <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/55 bg-rose-600/35 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-rose-100">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              <span>LIVE</span>
            </span>

            <div className="flex items-center gap-1 text-[10px] font-bold shrink-0">
              <span
                className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white"
                style={{ backgroundColor: battingTeam.accentHex }}
              >
                {battingTeam.shortCode}
              </span>
              <span className="text-slate-400">vs</span>
              <span
                className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white"
                style={{ backgroundColor: bowlingTeam.accentHex }}
              >
                {bowlingTeam.shortCode}
              </span>
            </div>

            <span className="hidden xl:inline-flex items-center gap-1 rounded-full border border-purple-300/20 bg-purple-950/45 px-2 py-0.5 text-[10px] font-semibold text-purple-100 truncate max-w-[180px]">
              <MapPin className="h-2.5 w-2.5 text-[#F5B82E] shrink-0" />
              <span className="truncate">{venuePitch.name}</span>
            </span>
          </div>

          {/* Center: Scorebug Runs / Overs / CRR / Chase Status */}
          <div
            aria-label="Live Match Scorecard Banner"
            title={chasePillFull}
            className="flex flex-nowrap items-center justify-center gap-1.5 sm:gap-3 min-w-0"
          >
            <h1 className="hidden md:block font-display text-sm sm:text-base font-extrabold text-white truncate max-w-[165px]">
              {battingTeam.name}
            </h1>
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="font-mono-num text-base sm:text-xl font-extrabold text-white leading-none">
                {activeInnings.runs}/{activeInnings.wickets}
              </span>
              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-slate-300">
                ({formatOvers(activeInnings.ballsBowled)}/{activeInnings.maxOvers})
              </span>
            </div>
            <span className="hidden sm:inline font-mono-num text-[10px] font-bold text-[#00E5FF] whitespace-nowrap">
              CRR {crr}
            </span>
            {target !== null && (
              <span className="font-mono-num text-[10px] font-extrabold text-[#F5B82E] whitespace-nowrap">
                TGT {target} · RRR {rrr}
              </span>
            )}
            <span className="hidden lg:inline truncate max-w-[230px] rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono-num text-[10px] font-bold text-purple-100">
              {chasePillCompact}
            </span>
            {activeInnings.freeHitActive && (
              <span
                data-free-hit-pill="true"
                className="inline-flex items-center rounded-full border border-[#FDE047] bg-gradient-to-r from-amber-500/90 to-rose-500/90 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#070812] shadow-[0_0_16px_rgba(253,224,71,0.75)] animate-pulse whitespace-nowrap shrink-0"
              >
                FREE HIT
              </span>
            )}
          </div>

          {/* Right: Dynasty Upgrades, Audio, Trophy History, Match Menu */}
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
            {onOpenDynastyHub && (
              <button
                type="button"
                data-match-open-dynasty-hub="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setSpeed('PAUSED');
                  onOpenDynastyHub();
                }}
                aria-label="Open Chairperson Upgrades Hub"
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#F5B041]/55 bg-[#F5B041]/15 px-2 text-[10px] font-extrabold text-[#F5B041] hover:bg-[#F5B041]/25 transition whitespace-nowrap"
              >
                <span>Upgrades</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-purple-300/20 bg-purple-950/45 text-white hover:bg-purple-900/55 transition"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-300" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#00E5FF]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setSeasons(loadLeagueHistory());
                setMenuOpen(false);
                setHistoryOpen(true);
              }}
              aria-label="Open League History"
              className="relative inline-flex h-7 w-7 items-center justify-center rounded-lg border border-purple-300/20 bg-purple-950/45 text-[#F5B82E] hover:bg-purple-900/55 transition"
            >
              <Trophy className="h-3.5 w-3.5" />
              {seasons.length > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#F5B82E] px-0.5 font-mono-num text-[8px] font-extrabold text-[#090D1A]">
                  {seasons.length}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Open Match Menu"
                aria-expanded={menuOpen}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setMenuOpen((v) => !v);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-purple-300/20 bg-purple-950/45 text-white hover:bg-purple-900/55 transition"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Live Match Menu"
                  className="absolute right-0 mt-2 w-52 rounded-2xl border border-purple-300/25 bg-[#0B0D1C]/96 p-1.5 space-y-1 shadow-2xl z-50"
                >
                  {canSaveCurrentGame && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setSpeed('PAUSED');
                        setMenuOpen(false);
                        openSaveLoadModal('SAVE');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[#F5B82E] hover:bg-white/10"
                    >
                      <Save className="h-3.5 w-3.5 shrink-0" />
                      <span>Save Game</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSpeed('PAUSED');
                      setMenuOpen(false);
                      openSaveLoadModal(canSaveCurrentGame ? 'SAVE' : 'LOAD');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#00E5FF] hover:bg-white/10"
                  >
                    <Database className="h-3.5 w-3.5 shrink-0" />
                    <span>Data / Save &amp; Load</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSeasons(loadLeagueHistory());
                      setMenuOpen(false);
                      setHistoryOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-white/10"
                  >
                    <Trophy className="h-3.5 w-3.5 shrink-0 text-[#F5B82E]" />
                    <span>League History</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-white/10"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0" />
                    <span>Audio &amp; Sim Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    data-menu-main-menu="true"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSpeed('PAUSED');
                      setMenuOpen(false);
                      returnToMainMenu();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#F5B82E] border-t border-white/10 mt-1 pt-2.5 hover:bg-white/10"
                  >
                    <Home className="h-3.5 w-3.5 shrink-0" />
                    <span>MAIN MENU</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Compact unboxed read-only ball telemetry strip (tabular numerals, zero shift to HUD buttons) */}
        <div
          data-testid="live-telemetry-strip"
          aria-label="Live delivery telemetry"
          className="pointer-events-none mx-auto mt-1 flex max-w-[1280px] items-center justify-center gap-x-2 text-[10px] font-medium tracking-wide text-slate-200/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
        >
          <span className="font-mono-num tabular-nums text-[#F5B82E]">
            {liveTelemetry.speedKmh.toFixed(1)} km/h
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num tabular-nums">
            {liveTelemetry.rpm.toLocaleString()} RPM
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num tabular-nums">
            {liveTelemetry.turnOrDriftDeg.toFixed(1)}° {liveTelemetry.movementKind}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num tabular-nums">
            {liveTelemetry.bounceVarianceCm >= 0 ? '+' : ''}
            {liveTelemetry.bounceVarianceCm.toFixed(1)} cm
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-500">·</span>
          <span className="hidden sm:inline text-slate-300/80">
            {liveTelemetry.matchupTag}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num text-[9.5px] font-bold uppercase text-[#F5B041]">
            {simulationMode === 'real' ? 'Real Mode' : 'Unreal Sim'}
          </span>
        </div>
      </div>

      {/* LAYER 2: UPPER-CORNER FLOATING PLAYER HUDS + CENTERED RESULT / SUPER OVER DIALOGS */}
      <div
        className={`relative z-20 flex-1 min-h-0 flex px-2 sm:px-4 overflow-hidden pointer-events-none ${
          matchResult || isInningsBreak || superOverState
            ? 'items-center justify-center'
            : 'items-stretch pt-1 lg:pt-2'
        }`}
      >
        {matchResult ? (
          <div className="pointer-events-auto w-full max-w-2xl max-h-full overflow-y-auto neu-scroll space-y-2.5 py-2">
            {roastBanner && !roastBanner.dismissed && (
              <section
                role="status"
                aria-label="Post-Match Roast Banner"
                className={`rounded-2xl border px-4 py-3 shadow-2xl ${
                  roastBanner.outcome === 'WIN'
                    ? 'border-[#F5B82E]/60 bg-[#0B0D1C]/94'
                    : 'border-rose-500/60 bg-rose-950/92'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Flame
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        roastBanner.outcome === 'WIN'
                          ? 'text-[#F5B82E]'
                          : 'text-rose-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-[10px] font-extrabold uppercase tracking-widest mb-0.5 ${
                          roastBanner.outcome === 'WIN'
                            ? 'text-[#F5B82E]'
                            : 'text-rose-300'
                        }`}
                      >
                        {roastBanner.outcome === 'WIN'
                          ? 'Post-Match Reality Check · Savage Victory Disclaimer'
                          : 'Post-Match Reality Check · Brutal Defeat Verdict'}
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                        &ldquo;{roastBanner.quote}&rdquo;
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setRoastBanner((prev) =>
                        prev ? { ...prev, dismissed: true } : prev,
                      )
                    }
                    aria-label="Dismiss roast banner"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-slate-200 hover:bg-white/20"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-[#F5B82E]/50 bg-[#0B0D1C]/94 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xl">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#F5B82E]">
                  Final Result{superOverState ? ' · Decided via Super Over' : ''}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {matchResult.resultSummary}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={finalizeAndExit}
                  className="gold-metallic-btn neu-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold"
                >
                <Play className="h-4 w-4 fill-current" />
                <span>Save Result &amp; Return to Hub</span>
                </button>
              </div>
            </section>

            {matchResult.manOfTheMatch && (
              <section
                aria-label="Man of the Match"
                className="rounded-2xl border border-purple-300/25 bg-[#0B0D1C]/94 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xl"
              >
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#F5B82E]">
                    <Award className="h-4 w-4" />
                    <span>MAN OF THE MATCH</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-extrabold text-white"
                      style={{
                        backgroundColor:
                          matchResult.manOfTheMatch.franchiseAccentHex,
                      }}
                    >
                      {matchResult.manOfTheMatch.franchiseShortCode}
                    </span>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                      {matchResult.manOfTheMatch.playerName}
                    </h2>
                  </div>
                  <p className="font-mono-num text-xs font-semibold text-[#00E5FF]">
                    {matchResult.manOfTheMatch.primaryFigures}
                  </p>
                </div>

                <div className="rounded-xl border border-purple-300/20 bg-black/45 px-4 py-2 text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Impact Score
                  </div>
                  <div className="font-mono-num text-2xl font-extrabold gold-metallic-text">
                    {matchResult.manOfTheMatch.impactPoints.toFixed(1)} pts
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : superOverState && soTeam1Obj && soTeam2Obj ? (
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Super Over Tie-Breaker"
            className="pointer-events-auto w-full max-w-2xl max-h-full overflow-y-auto neu-scroll rounded-3xl border-2 border-[#FDE047]/80 bg-[radial-gradient(circle_at_50%_0%,rgba(225,29,72,0.28),rgba(11,13,28,0.97)_58%)] p-4 sm:p-5 space-y-3.5 shadow-[0_0_60px_rgba(245,184,46,0.35),0_20px_50px_rgba(3,4,12,0.92)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5B82E]/30 pb-2.5">
              <div>
                <div className="inline-flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-[#FDE047]">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                      Super Over{superOverState.tieCount > 1 ? ` #${superOverState.tieCount}` : ''} Tie-Breaker
                    </span>
                  </span>
                  <span className="rounded-full border border-rose-400/65 bg-rose-600/30 px-2 py-0.5 text-[8.5px] font-extrabold text-rose-100">
                    2-WICKET LIMIT
                  </span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {superOverState.summaryText}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  if (!innings2) return;
                  const resolvedSo = resolveSuperOverInstant(
                    firstBattingTeam,
                    secondBattingTeam,
                    firstBattingLineup,
                    secondBattingLineup,
                    venuePitch,
                    difficulty,
                  );
                  setSuperOverState(resolvedSo);
                  const res = computeMatchResult(
                    firstBattingTeam,
                    secondBattingTeam,
                    innings1,
                    innings2,
                    resolvedSo,
                  );
                  triggerMatchResult(res, innings1, innings2);
                }}
                className="neu-inset neu-press inline-flex items-center gap-1.5 border border-[#00E5FF]/50 px-3 py-1.5 text-xs font-bold text-[#00E5FF]"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>Instant Resolve Super Over</span>
              </button>
            </div>

            {superOverState.phase === 'SETUP' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    {
                      team: soTeam1Obj,
                      isTeam1: true,
                      batIds: superOverState.team1BatIds,
                      bowlerId: superOverState.team1BowlerId,
                    },
                    {
                      team: soTeam2Obj,
                      isTeam1: false,
                      batIds: superOverState.team2BatIds,
                      bowlerId: superOverState.team2BowlerId,
                    },
                  ].map(({ team, isTeam1, batIds, bowlerId }) => {
                    const isUserSoTeam = team.id === userFranchiseId;
                    const teamLineup =
                      team.id === firstBattingTeam.id
                        ? firstBattingLineup
                        : secondBattingLineup;
                    const eligiblePool = team.squad.map((s) => s.player);
                    const nonWkBowlPool = eligiblePool.filter(
                      (p) => p.role !== 'WK' && p.id !== teamLineup.designatedWkId,
                    );
                    return (
                      <div key={team.id} className="neu-inset p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span
                            className="rounded px-2 py-0.5 font-display text-xs font-extrabold text-white"
                            style={{ backgroundColor: team.accentHex }}
                          >
                            {team.shortCode} · {isTeam1 ? '1st Bat' : '2nd Bat'}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {isUserSoTeam ? 'Your Lineup' : 'AI Selected'}
                          </span>
                        </div>

                        {isUserSoTeam ? (
                          <>
                            <div>
                              <div className="text-[10px] font-bold uppercase text-[#00E5FF] mb-1">
                                3 Batters ({batIds.length}/3)
                              </div>
                              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto neu-scroll">
                                {eligiblePool.slice(0, 11).map((p) => {
                                  const checked = batIds.includes(p.id);
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => {
                                        soundEngine.playButtonTouch();
                                        setSuperOverState((prev) => {
                                          if (!prev) return prev;
                                          const cur = isTeam1
                                            ? prev.team1BatIds
                                            : prev.team2BatIds;
                                          const nextIds = checked
                                            ? cur.length > 1
                                              ? cur.filter((id) => id !== p.id)
                                              : cur
                                            : cur.length < 3
                                              ? [...cur, p.id]
                                              : [...cur.slice(1), p.id];
                                          return isTeam1
                                            ? { ...prev, team1BatIds: nextIds }
                                            : { ...prev, team2BatIds: nextIds };
                                        });
                                      }}
                                      className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                                        checked
                                          ? 'border-[#F5B82E] bg-[#F5B82E]/25 text-[#FDE047]'
                                          : 'border-white/15 bg-black/30 text-slate-300'
                                      }`}
                                    >
                                      {p.name}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-[#F5B82E] mb-1">
                                1 Bowler
                              </label>
                              <select
                                aria-label={`${team.shortCode} Super Over Bowler`}
                                value={bowlerId}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSuperOverState((prev) =>
                                    prev
                                      ? isTeam1
                                        ? { ...prev, team1BowlerId: val }
                                        : { ...prev, team2BowlerId: val }
                                      : prev,
                                  );
                                }}
                                className="w-full rounded-lg border border-purple-300/25 bg-[#070812] px-2.5 py-1.5 text-xs font-bold text-white"
                              >
                                {(nonWkBowlPool.length > 0 ? nonWkBowlPool : eligiblePool).map(
                                  (p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({p.role})
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                          </>
                        ) : (
                          <div className="space-y-1 text-[11px] text-slate-300">
                            <div>
                              <strong className="text-white">Batters:</strong>{' '}
                              {batIds
                                .map(
                                  (id) =>
                                    team.squad.find((s) => s.player.id === id)
                                      ?.player.name ?? id,
                                )
                                .join(', ')}
                            </div>
                            <div>
                              <strong className="text-[#F5B82E]">Bowler:</strong>{' '}
                              {team.squad.find((s) => s.player.id === bowlerId)
                                ?.player.name ?? 'Lead Bowler'}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSuperOverState((prev) =>
                        prev
                          ? startSuperOverPlay(prev, allMatchFranchises)
                          : prev,
                      );
                    }}
                    className="gold-metallic-btn neu-press inline-flex min-h-[40px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Start Super Over</span>
                  </button>
                </div>
              </div>
            )}

            {(superOverState.phase === 'INNINGS_1' ||
              superOverState.phase === 'INNINGS_2') && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="neu-inset p-3 flex items-center justify-between">
                    <span className="font-bold text-white">
                      {soTeam1Obj.shortCode} (1st)
                    </span>
                    <span className="font-mono-num text-lg font-extrabold text-[#00E5FF]">
                      {superOverState.innings1
                        ? `${superOverState.innings1.runs}/${superOverState.innings1.wickets} (${formatOvers(superOverState.innings1.ballsBowled)})`
                        : '0/0 (0.0)'}
                    </span>
                  </div>
                  <div className="neu-inset p-3 flex items-center justify-between">
                    <span className="font-bold text-white">
                      {soTeam2Obj.shortCode} (2nd)
                    </span>
                    <span className="font-mono-num text-lg font-extrabold text-[#F5B82E]">
                      {superOverState.innings2
                        ? `${superOverState.innings2.runs}/${superOverState.innings2.wickets} (${formatOvers(superOverState.innings2.ballsBowled)})`
                        : 'Waiting'}
                    </span>
                  </div>
                </div>

                {(() => {
                  const activeSoInn =
                    superOverState.phase === 'INNINGS_1'
                      ? superOverState.innings1
                      : superOverState.innings2;
                  if (!activeSoInn) return null;
                  return (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {activeSoInn.currentOverBalls.map((b, i) => (
                          <span
                            key={`so-b-${i}`}
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border font-mono-num text-[11px] font-extrabold ${ballBadgeStyle(b)}`}
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                      {activeSoInn.events[0] && (
                        <p className="text-xs text-slate-200">
                          {activeSoInn.events[0].commentary}
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSuperOverState((prev) => {
                        if (!prev) return prev;
                        const nextSo = simulateSuperOverBall(
                          prev,
                          allMatchFranchises,
                          venuePitch,
                          difficulty,
                          userFranchiseId,
                        );
                        const inn =
                          nextSo.phase === 'INNINGS_1'
                            ? nextSo.innings1
                            : nextSo.innings2 ?? nextSo.innings1;
                        if (inn) playBallSfx(inn);
                        return nextSo;
                      });
                    }}
                    className="gold-metallic-btn neu-press inline-flex min-h-[40px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold"
                  >
                    <StepForward className="h-3.5 w-3.5" />
                    <span>Play Super Over Ball</span>
                  </button>
                </div>
              </div>
            )}

            {superOverState.phase === 'COMPLETE' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-sm font-bold text-[#FDE047]">
                  {superOverState.summaryText}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    if (!innings2) return;
                    const res = computeMatchResult(
                      firstBattingTeam,
                      secondBattingTeam,
                      innings1,
                      innings2,
                      superOverState,
                    );
                    triggerMatchResult(res, innings1, innings2);
                  }}
                  className="gold-metallic-btn neu-press inline-flex min-h-[40px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Confirm Super Over Result</span>
                </button>
              </div>
            )}
          </section>
        ) : isInningsBreak ? (
          <section
            aria-label="Innings Break"
            className="pointer-events-auto w-full max-w-xl rounded-3xl border border-purple-300/35 bg-[#0B0D1C]/95 p-5 space-y-4 text-center shadow-[0_16px_44px_rgba(3,4,12,0.75)]"
          >
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                Innings Break · {isBreakAfter1 ? '1st' : isBreakAfter2 ? '2nd' : '3rd'} Innings Complete
              </div>
              <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                {isBreakAfter1 && !isTestMatch
                  ? `${secondBattingTeam.name} require ${innings1.runs + 1} runs in ${mode.oversPerInnings} overs`
                  : isBreakAfter1 && isTestMatch
                    ? `${secondBattingTeam.name} 1st Innings up next (${firstBattingTeam.shortCode} ${innings1.runs}/${innings1.wickets})`
                    : isBreakAfter2 && testStatus
                      ? `${firstBattingTeam.name} 2nd Innings · ${testStatus.statusText}`
                      : testStatus && testStatus.fourthInningsTarget !== null
                        ? `${secondBattingTeam.name} require ${testStatus.fourthInningsTarget} runs in 4th Innings`
                        : `${secondBattingTeam.name} 2nd Innings up next`}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {canTriggerUserSub && (
                <button
                  type="button"
                  onClick={() => startNextInnings(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#F5B82E]/60 bg-[#F5B82E]/20 px-4 py-2 text-xs font-extrabold text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#090D1A] transition"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>Tactical Impact Sub</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  startNextInnings(false);
                }}
                className="gold-metallic-btn neu-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-extrabold"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  Start {isBreakAfter1 ? '2nd' : isBreakAfter2 ? '3rd' : '4th'} Innings
                </span>
              </button>
            </div>
          </section>
        ) : simulationMode === 'unreal' ? (
          <div
            aria-label="Classic Simulation Controls"
            data-unreal-sim-controls="true"
            className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 px-2 py-1.5"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  clearInteractivePlay();
                  setSpeed(speed === 'PAUSED' ? '0.50X' : 'PAUSED');
                }}
                className="min-h-[40px] rounded-lg border border-white/20 bg-[#141418] px-3 text-[11px] font-bold text-white hover:border-[#F5B041]/60 whitespace-nowrap"
              >
                {speed === 'PAUSED' ? 'Resume 0.50x' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearInteractivePlay();
                  setSpeed('0.50X');
                }}
                className={`min-h-[40px] rounded-lg border px-2.5 text-[11px] font-bold whitespace-nowrap ${
                  speed === '0.50X'
                    ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                    : 'border-white/15 bg-[#141418] text-slate-300'
                }`}
              >
                0.50x
              </button>
              <button
                type="button"
                onClick={() => {
                  clearInteractivePlay();
                  setSpeed('0.75X');
                }}
                className={`min-h-[40px] rounded-lg border px-2.5 text-[11px] font-bold whitespace-nowrap ${
                  speed === '0.75X'
                    ? 'border-[#F5B041] bg-[#F5B041]/20 text-[#F5B041]'
                    : 'border-white/15 bg-[#141418] text-slate-300'
                }`}
              >
                1x
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  clearInteractivePlay();
                  advanceOneBall();
                }}
                className="min-h-[40px] rounded-lg border border-[#38BDF8]/55 bg-[#38BDF8]/15 px-3 text-[11px] font-extrabold text-[#BAE6FD] whitespace-nowrap"
              >
                Next Ball
              </button>
              <button
                type="button"
                onClick={handleInstantResult}
                className="min-h-[40px] gold-metallic-btn rounded-lg px-3.5 text-[11px] font-extrabold text-[#0B0B0D] whitespace-nowrap"
              >
                Instant Sim
              </button>
            </div>
          </div>
        ) : (
          <MatchControlHud
            userSide={userSide}
            interactivePhase={interactivePhase}
            awaitingBowlerPick={awaitingBowlerPick}
            isDisabled={Boolean(matchResult || isInningsBreak || superOverState)}
            difficulty={difficulty}
            isFreeHit={Boolean(activeInnings.freeHitActive)}
            fieldPresetId={effectiveFieldPresetId}
            dynamicFieldPlacements={effectiveDynamicPlacements}
            botAdaptivePlanTag={effectiveBotPlanTag}
            bowlerSide={bowlerSide}
            onChangeBowlerSide={setBowlerSide}
            onOpenFieldModal={() => {
              setSpeed('PAUSED');
              setShowFieldModal(true);
            }}
            creaseOffset={creaseOffset}
            onChangeCreaseOffset={setCreaseOffset}
            shotAngleDeg={shotAngleDeg}
            onChangeShotAngle={setShotAngleDeg}
            selectedPowerMode={selectedPowerMode}
            onTriggerShot={handleTriggerBattingShot}
            superHitReady={superHitReady}
            superHitUsed={superHitAlreadyUsed}
            shotProbabilities={shotProbabilityMap}
            timingNeedleRef={timingNeedleRef}
            lastTimingFeedback={lastTimingTag}
            runningHudActive={runningHudActive}
            runningRunsDisplay={runningRunsDisplay}
            runningStatusLabel={runningStatusLabel}
            runnerDotARef={runnerDotARef}
            runnerDotBRef={runnerDotBRef}
            throwWarningActive={throwWarningActive}
            onTapRun={handleTapRunButton}
            onTapCancelRun={handleTapCancelRun}
            bowlingStyle={currentBowlingStyle}
            bowlTargetX={bowlTargetX}
            bowlTargetY01={bowlTargetY01}
            onChangeBowlTarget={(x, y01) => {
              setBowlTargetX(x);
              setBowlTargetY01(y01);
            }}
            swingAngleDeg={swingAngleDeg}
            onChangeSwingAngle={setSwingAngleDeg}
            speedNeedleRef={speedNeedleRef}
            speedReadoutRef={speedReadoutRef}
            selectedDeliveryLabel={
              allowedDeliveries.find((d) => d.id === selectedDelivery)?.shortLabel ??
              allowedDeliveries[0]?.shortLabel ??
              'Stock'
            }
            selectedDeliveryExecPct={
              selectedDelivery ? (deliveryProbabilityMap[selectedDelivery] ?? 65) : 65
            }
            onReleaseBowl={handleReleaseBowlingOk}
            allowedDeliveries={allowedDeliveries}
            selectedDeliveryId={selectedDelivery}
            onSelectDeliveryId={setSelectedDelivery}
            overBallSlots={displayStripSlots}
            overRuns={stripOverRuns}
            speed={speed}
            onSetSpeed={(s) => {
              if (s !== 'PAUSED') clearInteractivePlay();
              setSpeed(s);
            }}
            onNextBall={() => {
              clearInteractivePlay();
              advanceOneBall();
            }}
            onInstantResult={handleInstantResult}
            canChangeBattingOrder={canChangeBattingOrder}
            onOpenOrderModal={() => setShowOrderModal(true)}
            canTriggerImpactSub={canTriggerUserSub}
            onOpenImpactSubModal={openTacticalSubModal}
            canTriggerBlazeOver={canTriggerBlazeOver}
            blazeOverActive={blazeOverActive}
            onTriggerBlazeOver={handleTriggerBlazeOver}
            bowlerLabel={currentBowler ? currentBowler.name : 'Bowler'}
            bowlerFigures={
              currentBowler
                ? `${formatOvers(currentBowler.oversBalls)}-${currentBowler.runsConceded}-${currentBowler.wickets}`
                : '0.0-0-0'
            }
            strikerLabel={striker ? striker.name : 'Batter'}
            strikerFigures={striker ? `${striker.runs}(${striker.balls})` : '0(0)'}
          />
        )}
      </div>

      {/* Floating Reopen Pill when Bowler Selection Modal is dismissed */}
      {awaitingBowlerPick && bowlerModalDismissed && (
        <div className="fixed bottom-[64px] left-1/2 z-40 -translate-x-1/2">
          <button
            type="button"
            data-reopen-bowler-modal="true"
            onClick={() => {
              soundEngine.playButtonTouch();
              setBowlerModalDismissed(false);
            }}
            className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-full border border-[#FDE047]/70 px-4 py-1.5 text-[11px] font-extrabold tracking-wide shadow-[0_6px_22px_rgba(245,184,46,0.45)]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>SELECT BOWLER (OV {Math.floor(activeInnings.ballsBowled / 6) + 1})</span>
          </button>
        </div>
      )}

      {/* Stadium LED Decision Board beside sightscreen (top-center on active calls, zero control overlap) */}
      {!matchResult && !isInningsBreak && decisionBoard && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[48px] z-30 hidden sm:block">
          <StadiumDecisionBoard
            decision={decisionBoard}
            captionChemistryBadge={userCaptainChem.badgeLabel}
          />
        </div>
      )}

      {/* Interactive DRS Appeal Modal (15s timer + live odds) */}
      {drsAppeal && (
        <DrsAppealModal
          appeal={drsAppeal}
          onRequestReview={handleRequestDrsReview}
          onAcceptOnField={handleAcceptDrs}
        />
      )}

      {/* Non-blocking Center Broadcast Popup (1, 2, WICKET!, NO BALL!) — hidden during team-tinted 4/6 Boundary Burst */}
      {eventCallout && !boundaryBurst && !activeMilestone && !showMatchIntro && (
        <div
          key={eventCallout.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[54px] z-40 flex justify-center px-4"
        >
          <div
            className={`animate-callout-pop rounded-2xl border-2 px-5 py-1.5 text-center shadow-2xl ${
              eventCallout.kind === 'SIX'
                ? 'border-[#F5B82E] bg-[#1c1306]/95'
                : eventCallout.kind === 'WICKET'
                  ? 'border-rose-400 bg-rose-950/95'
                  : eventCallout.kind === 'FOUR'
                    ? 'border-[#00E5FF] bg-[#0B1E4A]/95'
                    : 'border-blue-400/70 bg-[#0A1433]/95'
            }`}
          >
            <div
              className={`font-display text-xl sm:text-2xl font-extrabold tracking-widest ${
                eventCallout.kind === 'SIX'
                  ? 'gold-metallic-text'
                  : eventCallout.kind === 'WICKET'
                    ? 'text-rose-300'
                    : eventCallout.kind === 'FOUR'
                      ? 'text-[#00E5FF]'
                      : 'text-[#FDE047]'
              }`}
            >
              {eventCallout.headline}
            </div>
            <div className="text-[11px] font-semibold text-white">
              {eventCallout.subline}
            </div>
          </div>
        </div>
      )}

      {/* LAYER 3: 34PX BOTTOM BROADCAST SCORE STRIP (Hidden in Unreal Mode to prevent overlap) */}
      {simulationMode !== 'unreal' && (
      <div className="relative z-30 shrink-0 px-2 sm:px-5 pb-[24px]">
        <div
          aria-label="Bottom Broadcast Score Strip"
          className="mx-auto flex h-[34px] max-w-[1280px] flex-nowrap items-center justify-between gap-2 rounded-t-xl border-t border-x border-blue-400/25 bg-[#070B18]/94 px-3 font-mono-num tabular-nums text-[10px] sm:text-[11px] font-bold text-white shadow-[0_-6px_22px_rgba(2,4,14,0.85)] overflow-hidden"
        >
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <span className="font-extrabold text-[#FDE047] tabular-nums">
              {activeInnings.runs}/{activeInnings.wickets}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-200 tabular-nums">
              {formatOvers(activeInnings.ballsBowled)}/{activeInnings.maxOvers} Ov
            </span>
            {target !== null && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300 tabular-nums">
                  Need {Math.max(0, target - activeInnings.runs)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 truncate tabular-nums">
            <span className="truncate text-[#FDE047]">
              {striker ? `${striker.name}* ${striker.runs} (${striker.balls})` : 'BAT1* 0 (0)'}
            </span>
            <span className="hidden sm:inline text-slate-500">·</span>
            <span className="hidden sm:inline truncate text-slate-200">
              {nonStriker ? `${nonStriker.name} ${nonStriker.runs} (${nonStriker.balls})` : 'BAT2 0 (0)'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums">
            <span
              data-h2h-badge="true"
              className="hidden sm:inline-flex items-center rounded-md border border-[#F5B82E]/35 bg-[#F5B82E]/10 px-1.5 py-0.5 text-[9px] lg:text-[9.5px] font-bold text-[#FDE047] whitespace-nowrap"
              title={
                franchiseSeasonH2H.played > 0
                  ? `${batterVsBowlerH2H.label} · Season ${franchiseSeasonH2H.label}`
                  : batterVsBowlerH2H.label
              }
            >
              {batterVsBowlerH2H.label}
              {franchiseSeasonH2H.played > 0
                ? ` · ${franchiseSeasonH2H.label}`
                : ''}
            </span>
            <span className="text-slate-500 hidden md:inline">·</span>
            <span className="font-extrabold text-[#00E5FF]">
              {target !== null ? `REQ RR ${rrr}` : `CRR ${crr}`}
            </span>
          </div>
        </div>
      </div>
      )}

      {/* LAYER 4: SWIPE-UP LIQUID GLASS BOTTOM DRAWER (Hidden in Unreal Mode to eliminate duplicate SWIPE UP bar) */}
      {simulationMode !== 'unreal' && (
      <aside
        aria-label="Live Stats, Squads and Worm Progression Drawer"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-5xl rounded-t-2xl border-t border-x border-purple-300/25 bg-[#0B0D1C]/96 shadow-[0_-12px_40px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.16)] flex flex-col transition-transform duration-300 ease-out h-[78dvh]"
        style={{
          transform: drawerOpen
            ? 'translateY(0)'
            : 'translateY(calc(100% - 22px))',
        }}
      >
        {/* Drag / Tap 22px Handle Bar */}
        <div
          role="button"
          tabIndex={0}
          aria-expanded={drawerOpen}
          aria-label="Swipe up for live stats, squads and graph"
          onPointerDown={handleDrawerPointerDown}
          onPointerUp={handleDrawerPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              soundEngine.playCardSlide();
              setDrawerOpen((v) => !v);
            }
          }}
          className="shrink-0 h-[22px] flex items-center justify-center gap-1.5 px-4 cursor-pointer select-none border-b border-white/15"
        >
          {drawerOpen ? (
            <ChevronDown className="h-3 w-3 text-[#00E5FF]" />
          ) : (
            <ChevronUp className="h-3 w-3 text-[#00E5FF]" />
          )}
          <span className="text-[9.5px] font-extrabold uppercase tracking-widest text-white truncate">
            {drawerOpen
              ? 'TAP OR DRAG DOWN TO RETURN TO STADIUM'
              : 'SWIPE UP FOR LIVE STATS, SQUADS & GRAPH'}
          </span>
        </div>

        {/* Scrollable 3-Card Liquid Glass Body */}
        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3.5 sm:p-5 space-y-4">
          {/* CARD 1: LIVE SQUAD & BATTING LINEUPS */}
          <section
            aria-label="Live Squad and Batting Lineups"
            className="rounded-2xl border border-white/20 bg-[#11162B]/90 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold tracking-wide text-white">
                Live Squad &amp; Batting Lineups
              </h2>

              <div className="flex flex-wrap items-center gap-1.5">
                {canChangeBattingOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSpeed('PAUSED');
                      setShowOrderModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2.5 py-1 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#090D1A]"
                  >
                    <ListOrdered className="h-3 w-3" />
                    <span>CHANGE BATTING ORDER</span>
                  </button>
                )}
                {canTriggerUserSub && (
                  <button
                    type="button"
                    onClick={openTacticalSubModal}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-2.5 py-1 text-[11px] font-bold text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>Impact Sub</span>
                  </button>
                )}
              </div>
            </div>

            {innings2 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setScorecardTab(1);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                    scorecardTab === 1
                      ? 'bg-[#00E5FF] text-[#090D1A]'
                      : 'border border-white/15 bg-black/30 text-slate-300'
                  }`}
                >
                  1st Inn · {firstBattingTeam.shortCode} ({innings1.runs}/{innings1.wickets})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setScorecardTab(2);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                    scorecardTab === 2
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'border border-white/15 bg-black/30 text-slate-300'
                  }`}
                >
                  2nd Inn · {secondBattingTeam.shortCode} ({innings2.runs}/{innings2.wickets})
                </button>
                {innings3 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setScorecardTab(3);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                      scorecardTab === 3
                        ? 'bg-[#00E5FF] text-[#090D1A]'
                        : 'border border-white/15 bg-black/30 text-slate-300'
                    }`}
                  >
                    3rd Inn · {firstBattingTeam.shortCode} ({innings3.runs}/{innings3.wickets})
                  </button>
                )}
                {innings4 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setScorecardTab(4);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                      scorecardTab === 4
                        ? 'bg-[#F5B82E] text-[#090D1A]'
                        : 'border border-white/15 bg-black/30 text-slate-300'
                    }`}
                  >
                    4th Inn · {secondBattingTeam.shortCode} ({innings4.runs}/{innings4.wickets})
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 overflow-x-auto">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00E5FF] mb-2">
                  {displayBattingTeam.name} Batting
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-400">
                      <th className="py-1.5 pr-3">Batter</th>
                      <th className="py-1.5 pr-3">Status</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">R</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">B</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">4s</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">6s</th>
                      <th className="pl-1.5 py-1.5 text-right whitespace-nowrap">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAndDismissedBatters.map((b) => {
                      const isStrikerRow =
                        scorecardTab === inningsNum &&
                        displayInnings.battingCard[displayInnings.strikerIndex]
                          ?.playerId === b.playerId &&
                        !b.out;
                      const atCrease =
                        scorecardTab === inningsNum &&
                        !b.out &&
                        (isStrikerRow ||
                          displayInnings.battingCard[
                            displayInnings.nonStrikerIndex
                          ]?.playerId === b.playerId);
                      const isCaptain =
                        b.playerId === displayBattingTeam.captainId;
                      const sr =
                        b.balls > 0
                          ? ((b.runs / b.balls) * 100).toFixed(1)
                          : '0.0';
                      return (
                        <tr
                          key={b.playerId}
                          className={`border-b border-white/10 ${
                            atCrease
                              ? 'text-white font-semibold'
                              : 'text-slate-300'
                          }`}
                        >
                          <td className="py-1.5 pr-3 whitespace-nowrap">
                            {b.name}
                            {isCaptain ? ' [C]' : ''}
                            {isStrikerRow ? '*' : ''}
                            {b.isImpactSubIn ? ' (Impact)' : ''}
                          </td>
                          <td className="py-1.5 pr-3 text-slate-400">
                            {b.dismissalText}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num font-bold whitespace-nowrap">
                            {b.runs}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                            {b.balls}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                            {b.fours}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                            {b.sixes}
                          </td>
                          <td className="pl-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                            {sr}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {yetToBat.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-slate-300">
                    Yet to bat:{' '}
                    {yetToBat
                      .map((b) =>
                        b.playerId === displayBattingTeam.captainId
                          ? `${b.name} [C]`
                          : b.name,
                      )
                      .join(', ')}
                  </p>
                )}
              </div>

              <div className="lg:col-span-5 overflow-x-auto border-t lg:border-t-0 lg:border-l border-white/15 pt-3 lg:pt-0 lg:pl-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5B82E] mb-2">
                  {displayBowlingTeam.name} Bowling
                </h3>
                {bowlersUsed.length === 0 ? (
                  <p className="text-xs text-slate-400">No overs bowled yet.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/15 text-slate-400">
                        <th className="py-1.5 pr-3">Bowler</th>
                        <th className="px-1.5 py-1.5 text-right whitespace-nowrap">O</th>
                        <th className="px-1.5 py-1.5 text-right whitespace-nowrap">M</th>
                        <th className="px-1.5 py-1.5 text-right whitespace-nowrap">R</th>
                        <th className="px-1.5 py-1.5 text-right whitespace-nowrap">W</th>
                        <th className="pl-1.5 py-1.5 text-right whitespace-nowrap">ECON</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bowlersUsed.map((bw) => {
                        const econ =
                          bw.oversBalls > 0
                            ? ((bw.runsConceded / bw.oversBalls) * 6).toFixed(2)
                            : '0.00';
                        const isCurrent =
                          scorecardTab === inningsNum &&
                          bw.playerId === currentBowler?.playerId;
                        const isCaptain =
                          bw.playerId === displayBowlingTeam.captainId;
                        return (
                          <tr
                            key={bw.playerId}
                            className={`border-b border-white/10 ${
                              isCurrent
                                ? 'text-[#00E5FF] font-semibold'
                                : 'text-slate-300'
                            }`}
                          >
                            <td className="py-1.5 pr-3 whitespace-nowrap">
                              {bw.name}
                              {isCaptain ? ' [C]' : ''}
                            </td>
                            <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                              {formatOvers(bw.oversBalls)}
                            </td>
                            <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                              {bw.maidens}
                            </td>
                            <td className="px-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                              {bw.runsConceded}
                            </td>
                            <td className="px-1.5 py-1.5 text-right font-mono-num font-bold whitespace-nowrap">
                              {bw.wickets}
                            </td>
                            <td className="pl-1.5 py-1.5 text-right font-mono-num whitespace-nowrap">
                              {econ}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>

          {/* CARD 1B: LAST 2 OVERS & HEAD-TO-HEAD */}
          <section
            aria-label="Last 2 Overs"
            data-last-2-overs="true"
            className="rounded-2xl border border-white/20 bg-[#11162B]/90 p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white">
                Last 2 Overs
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-[#F5B82E]/45 bg-[#F5B82E]/12 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#FDE047]">
                  {batterVsBowlerH2H.label}
                </span>
                {franchiseSeasonH2H.played > 0 && (
                  <span className="rounded-md border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#00E5FF]">
                    Season: {franchiseSeasonH2H.label}
                  </span>
                )}
              </div>
            </div>

            {displayInnings.overSummaries.length === 0 ? (
              <p className="text-xs text-slate-400">
                No completed overs yet in this innings.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {displayInnings.overSummaries.slice(0, 2).map((ov) => (
                  <div
                    key={`ov-summary-${ov.overNumber}`}
                    className="rounded-xl border border-white/15 bg-black/35 px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-white truncate">
                        Over {ov.overNumber} · {ov.bowlerName}
                      </span>
                      <span className="font-mono-num font-extrabold text-[#FDE047] shrink-0">
                        {ov.runs} run{ov.runs === 1 ? '' : 's'}
                        {ov.wickets > 0 ? ` • ${ov.wickets} wkt` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ov.balls.map((b, bIdx) => (
                        <span
                          key={`ov-${ov.overNumber}-b-${bIdx}`}
                          className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-full border px-1 font-mono-num text-[10px] font-extrabold ${ballBadgeStyle(b)}`}
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* CARD 2: LIVE WINNING CHANCES (DUAL-COLOR GLOWING BAR) */}
          <section
            aria-label="Live Winning Chances"
            className="rounded-2xl border border-white/20 bg-[#11162B]/90 p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold tracking-wide text-white">
                Live Winning Chances
              </h2>
              <span className="text-[11px] font-semibold text-slate-300">
                {venuePitch.name} · {pitchBadges[0]?.label ?? venuePitch.tagline}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1.5 text-[#00E5FF]">
                <span>{battingTeam.shortCode}</span>
                <span className="font-mono-num">{battingMomentumPct}%</span>
              </span>
              <span className="flex items-center gap-1.5 text-[#F5B82E]">
                <span className="font-mono-num">{100 - battingMomentumPct}%</span>
                <span>{bowlingTeam.shortCode}</span>
              </span>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full border border-white/20 bg-black/50 flex shadow-inner">
              <div
                className="h-full transition-all duration-300 shadow-[0_0_16px_rgba(0,229,255,0.65)]"
                style={{
                  width: `${battingMomentumPct}%`,
                  background: `linear-gradient(90deg, ${battingTeam.accentHex}, #00E5FF)`,
                }}
              />
              <div
                className="h-full flex-1 transition-all duration-300"
                style={{
                  background: `linear-gradient(90deg, #F5B82E, ${bowlingTeam.accentHex})`,
                }}
              />
            </div>
          </section>

          {/* CARD 3: TEAM RUN PROGRESSION GRAPH (DUAL-LINE WORM CHART) */}
          <section
            aria-label="Team Run Progression Graph"
            className="rounded-2xl border border-white/20 bg-[#11162B]/90 p-3.5 sm:p-4 space-y-2"
          >
            <h2 className="font-display text-lg font-extrabold tracking-wide text-white">
              Team Run Progression Graph
            </h2>
            <ProgressionWormChart
              innings1={innings1}
              innings2={innings2}
              innings3={innings3}
              innings4={innings4}
              firstTeam={firstBattingTeam}
              secondTeam={secondBattingTeam}
              maxOvers={activeInnings.maxOvers}
              target={
                isTestMatch
                  ? innings4 && innings2 && innings3
                    ? innings1.runs + innings3.runs - innings2.runs + 1
                    : null
                  : innings2
                    ? innings1.runs + 1
                    : null
              }
              isTestMatch={isTestMatch}
            />
          </section>
        </div>
      </aside>
      )}

      {/* Interactive Horizontal Broadcast Bowler Selection Sheet */}
      {awaitingBowlerPick && !bowlerModalDismissed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Next Bowler"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-sm p-3 sm:p-4"
        >
          <div className="neu-card-highlight w-full max-w-4xl max-h-[90dvh] flex flex-col p-4 sm:p-5 space-y-3">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-b border-blue-400/20 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#00E5FF]">
                  Over {Math.floor(activeInnings.ballsBowled / 6) + 1} of{' '}
                  {activeInnings.maxOvers} · Max {activeInnings.maxOversPerBowler} Ov/Bowler
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  Select Next Bowler
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canTriggerUserSub && (
                  <button
                    type="button"
                    onClick={openTacticalSubModal}
                    className="neu-inset neu-press inline-flex items-center gap-1.5 border border-[#F5B82E]/50 px-3 py-2 text-xs font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Impact Sub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAutoSelectBowler}
                  className="rcpl-sapphire-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Auto-Pick</span>
                </button>
                <button
                  type="button"
                  disabled={!pendingBowlerId}
                  onClick={() => {
                    if (pendingBowlerId) handleSelectBowler(pendingBowlerId);
                  }}
                  className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-40"
                >
                  <span>✓ CONFIRM BOWLER</span>
                </button>
                <button
                  type="button"
                  aria-label="Cancel Bowler Selection"
                  data-bowler-modal-cancel="true"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setBowlerModalDismissed(true);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/[0.06] text-slate-200 hover:bg-rose-500/25 hover:border-rose-400/55 hover:text-white transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto neu-scroll">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-blue-400/25 bg-[#0F295C]/65 text-[10px] font-extrabold uppercase tracking-wider text-blue-100">
                    <th className="px-3 py-2">Name</th>
                    <th className="px-2 py-2 text-center">Accuracy</th>
                    <th className="px-2 py-2 text-center">Move / Turn</th>
                    <th className="px-2 py-2 text-center">Type</th>
                    <th className="px-3 py-2">Ability Tag</th>
                    <th className="px-2 py-2 text-center">Overs (O-R-W)</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bowlerEligibility.map(({ bowler, eligible, lockReason }) => {
                    const playerObj =
                      bowlingTeam.squad.find((s) => s.player.id === bowler.playerId)
                        ?.player ?? {
                        name: bowler.name,
                        role: bowler.role,
                        abilities: [],
                      };
                    const tac = getBowlerTacticalProfile(playerObj);
                    const rowDisabled = !eligible || !tac.isValidBowler;
                    const isSelected = pendingBowlerId === bowler.playerId;
                    const officialTag = getOfficialAbilityTag(playerObj);
                    return (
                      <tr
                        key={bowler.playerId}
                        onClick={() => {
                          if (!rowDisabled) {
                            soundEngine.playButtonTouch();
                            setPendingBowlerId(bowler.playerId);
                          }
                        }}
                        onDoubleClick={() => {
                          if (!rowDisabled) {
                            handleSelectBowler(bowler.playerId);
                          }
                        }}
                        className={`border-b border-white/[0.06] transition ${
                          rowDisabled
                            ? 'opacity-45 cursor-not-allowed bg-[#050712]'
                            : isSelected
                              ? 'cursor-pointer bg-[#2C1D12]/80 ring-1 ring-inset ring-[#F5B82E]'
                              : 'cursor-pointer hover:bg-[#0F295C]/45'
                        }`}
                      >
                        <td className="px-3 py-2.5 font-bold text-white whitespace-nowrap">
                          {bowler.name}
                          {bowler.playerId === bowlingTeam.captainId ? ' [C]' : ''}
                          {bowler.isOverseas ? (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#00E5FF]">
                              OVS
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono-num font-bold text-white">
                          {tac.accuracy}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono-num font-bold text-[#00E5FF]">
                          {tac.movementOrTurn}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono-num font-extrabold">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              tac.bowlingCode === 'NO'
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-[#1D4ED8]/45 text-blue-100'
                            }`}
                          >
                            {tac.bowlingCode}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {officialTag ? (
                            <span className="rounded border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE047]">
                              {officialTag.title}
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono-num text-slate-200 whitespace-nowrap">
                          {formatOvers(bowler.oversBalls)}-{bowler.runsConceded}-{bowler.wickets}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {lockReason ? (
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                lockReason === 'WK - Cannot Bowl'
                                  ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                                  : lockReason.startsWith('Max ')
                                    ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                                    : 'border-slate-600 bg-slate-800 text-slate-300'
                              }`}
                            >
                              {lockReason}
                            </span>
                          ) : !tac.isValidBowler ? (
                            <span className="rounded-md border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                              Non-Bowler
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectBowler(bowler.playerId);
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold ${
                                isSelected
                                  ? 'bg-[#F5B82E] text-[#070812]'
                                  : 'border border-[#00E5FF]/50 text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#070812]'
                              }`}
                            >
                              {isSelected ? 'SELECTED' : 'SELECT'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Tactical Impact Sub Modal */}
      {showSubModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Interactive Impact Substitution"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4"
        >
          <div className="neu-card-gold w-full max-w-lg max-h-[90dvh] overflow-y-auto neu-scroll p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Tactical Impact Substitution ({userSide})
              </h2>
              <p className="text-xs text-slate-400">
                1 Impact Sub per team per match. Season Captain [C] is locked; Designated WK requires a WK sub. Used bowlers ({mode.maxOversPerBowler} ov done) &amp; dismissed batters are eligible.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-2">
                  1. Substitute Entering Match
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {userSubs.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setSubInId(sub.id);
                        setSubError(null);
                      }}
                      className={`px-3.5 py-2.5 text-left text-xs ${
                        subInId === sub.id
                          ? 'neu-card-highlight text-white font-bold'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      {sub.name} · {sub.role} · {sub.nationality}
                      {sub.isOverseas ? ' (Overseas)' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#F5B82E] mb-2">
                  2. Active Player Replaced (Max {mode.maxOverseasPlaying} Overseas)
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto neu-scroll pr-1">
                  {(() => {
                    const selectedIncoming = userSubs.find((p) => p.id === subInId);
                    const effectiveWkId =
                      (userSide === 'BOWLING' ? activeInnings.designatedWkId : null) ??
                      userLineup.designatedWkId;

                    const items =
                      userSide === 'BATTING'
                        ? activeInnings.battingCard
                            .filter((b) => !b.subbedOut)
                            .map((b) => {
                              const idx = activeInnings.battingCard.findIndex(
                                (row) => row.playerId === b.playerId && !row.subbedOut,
                              );
                              const isCapt = b.playerId === userTeam.captainId;
                              const isAtCrease =
                                !b.out &&
                                (idx === activeInnings.strikerIndex ||
                                  idx === activeInnings.nonStrikerIndex);
                              const isWkLocked =
                                b.playerId === effectiveWkId &&
                                selectedIncoming?.role !== 'WK';
                              const disabled = isCapt || isAtCrease || isWkLocked;
                              const tag = isCapt
                                ? ' [C - Locked]'
                                : isAtCrease
                                  ? ' [At Crease - Locked]'
                                  : isWkLocked
                                    ? ' [WK - Needs WK Sub]'
                                    : b.playerId === effectiveWkId
                                      ? ' [WK · Eligible]'
                                      : b.out
                                        ? ` [Out (${b.runs} R) · Eligible]`
                                        : ' · Eligible';
                              return {
                                id: b.playerId,
                                disabled,
                                label: `${b.name} (${b.role}${b.isOverseas ? ', OVS' : ''})${tag}`,
                              };
                            })
                        : activeInnings.bowlingCard
                            .filter((bw) => !bw.subbedOut)
                            .map((bw) => {
                              const isCapt = bw.playerId === userTeam.captainId;
                              const isWk =
                                bw.isDesignatedWk || bw.playerId === effectiveWkId;
                              const isWkLocked =
                                isWk && selectedIncoming?.role !== 'WK';
                              const quotaDone =
                                bw.oversBalls >= mode.maxOversPerBowler * 6;
                              const disabled = isCapt || isWkLocked;
                              const tag = isCapt
                                ? ' [C - Locked]'
                                : isWkLocked
                                  ? ' [WK - Needs WK Sub]'
                                  : isWk
                                    ? ' [WK · Eligible]'
                                    : quotaDone
                                      ? ' [Overs Done · Eligible]'
                                      : ' · Eligible';
                              return {
                                id: bw.playerId,
                                disabled,
                                label: `${bw.name} (${bw.isOverseas ? 'OVS, ' : ''}${formatOvers(bw.oversBalls)} ov, ${bw.wickets} wkts)${tag}`,
                              };
                            });

                    return items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          setSubOutId(item.id);
                          setSubError(null);
                        }}
                        className={`px-3.5 py-2 text-left text-xs ${
                          item.disabled
                            ? 'neu-inset text-slate-500 opacity-50 cursor-not-allowed'
                            : subOutId === item.id
                              ? 'neu-card-gold text-white font-bold'
                              : 'neu-inset text-slate-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    ));
                  })()}
                </div>
              </div>
            </div>

            {subError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200"
              >
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                <span>{subError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowSubModal(false);
                  if (!awaitingBowlerPick) {
                    setSpeed(userSide !== null ? 'PAUSED' : getPreferredSimSpeed());
                  }
                }}
                className="neu-inset neu-press px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubSwap}
                className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold"
              >
                Execute Substitution
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mid-Innings Live Batting Order Editor Modal */}
      {showOrderModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Change Batting Order"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4"
        >
          <div className="neu-card-highlight w-full max-w-md p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
                  Live Tactical Order · {battingTeam.shortCode}
                </div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Change Batting Order
                </h2>
                <p className="text-xs text-slate-400">
                  Reorder unbatted squad batters dynamically. Current crease pair and dismissed batters stay locked.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Batting Order Editor"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowOrderModal(false);
                }}
                className="neu-inset neu-press inline-flex h-8 w-8 items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {unbattedEligibleBatters.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No unbatted batters remaining to reorder in this innings.
              </p>
            ) : (
              <div
                ref={liveOrderDrag.containerRef}
                className="space-y-2 max-h-72 overflow-y-auto overflow-x-hidden neu-scroll pr-1 py-1"
              >
                {unbattedEligibleBatters.map((bat, idx) => {
                  const { style: dragStyle, isDragging, isSwipedOpen } =
                    liveOrderDrag.getRowTransform(idx, bat.playerId);
                  return (
                    <div
                      key={bat.playerId}
                      data-drag-row="true"
                      className="relative rounded-xl overflow-hidden border border-white/[0.06] bg-[#060916]/75"
                    >
                      {/* Slide-out Quick Slot Drawer */}
                      <div
                        aria-hidden={!isSwipedOpen}
                        data-no-drag="true"
                        className={`absolute inset-y-0 right-0 flex items-center gap-1 bg-gradient-to-l from-[#1C1232] via-[#131D3D] to-[#0B1226] pl-5 pr-2 z-0 transition-opacity duration-150 ${
                          isSwipedOpen || liveOrderDrag.dragState.swipeActiveId === bat.playerId
                            ? 'opacity-100 pointer-events-auto'
                            : 'opacity-0 pointer-events-none'
                        }`}
                      >
                        {[
                          { slot: 0, label: '#1' },
                          {
                            slot: Math.min(
                              1,
                              Math.max(0, unbattedEligibleBatters.length - 1),
                            ),
                            label: '#2',
                          },
                          {
                            slot: Math.max(0, unbattedEligibleBatters.length - 1),
                            label: `#${unbattedEligibleBatters.length}`,
                          },
                        ]
                          .filter(
                            (preset, i, arr) =>
                              arr.findIndex((x) => x.slot === preset.slot) === i,
                          )
                          .map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              data-no-drag="true"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                setActiveInningsState(
                                  reorderUnbattedBatterToSlot(
                                    activeInnings,
                                    bat.playerId,
                                    preset.slot,
                                  ),
                                );
                                liveOrderDrag.closeSwipe();
                              }}
                              className={`rounded-md border px-2 py-1 text-[10px] font-extrabold ${
                                idx === preset.slot
                                  ? 'border-[#F5B82E] bg-[#F5B82E] text-[#070812]'
                                  : 'border-sky-400/40 bg-sky-950/85 text-sky-200 hover:border-[#F5B82E]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                      </div>

                      {/* Draggable Batter Row Card */}
                      <div
                        onPointerDown={(e) =>
                          liveOrderDrag.startPointer(e, idx, bat.playerId, false)
                        }
                        onPointerMove={liveOrderDrag.movePointer}
                        onPointerUp={liveOrderDrag.endPointer}
                        onPointerCancel={liveOrderDrag.endPointer}
                        style={{
                          ...dragStyle,
                          touchAction: 'pan-y',
                        }}
                        className={`spring-reorder-item relative z-10 flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 select-none cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'is-dragging bg-[#15295B]'
                            : 'bg-[#0B1226] hover:bg-[#111C38]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            aria-label={`Drag ${bat.name} to reorder`}
                            onPointerDown={(e) =>
                              liveOrderDrag.startPointer(e, idx, bat.playerId, true)
                            }
                            onPointerMove={liveOrderDrag.movePointer}
                            onPointerUp={liveOrderDrag.endPointer}
                            onPointerCancel={liveOrderDrag.endPointer}
                            className="inline-flex h-7 w-4 items-center justify-center text-slate-400 hover:text-[#F5B82E] cursor-grab active:cursor-grabbing touch-none shrink-0"
                          >
                            <GripVertical className="h-3.5 w-3.5" />
                          </button>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              <span className="font-mono-num text-[#F5B82E] mr-2">
                                #{idx + 1}
                              </span>
                              {bat.name}
                              {bat.playerId === battingTeam.captainId ? ' [C]' : ''}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {bat.role}
                              {bat.isOverseas ? ' · Overseas' : ''} ·{' '}
                              {getBattingSlotTag(
                                idx + 1,
                                unbattedEligibleBatters.length,
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Quick slot options for ${bat.name}`}
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              liveOrderDrag.toggleSwipeLeft(bat.playerId);
                            }}
                            className={`neu-card neu-press inline-flex h-8 w-6 items-center justify-center text-slate-300 hover:text-[#F5B82E] ${
                              isSwipedOpen ? 'border-[#F5B82E] text-[#F5B82E]' : ''
                            }`}
                          >
                            <ChevronLeft
                              className={`h-3.5 w-3.5 transition-transform ${
                                isSwipedOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move ${bat.name} up`}
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setActiveInningsState(
                                reorderUnbattedBatter(activeInnings, bat.playerId, 'UP'),
                              );
                            }}
                            className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center text-slate-200 hover:text-[#00E5FF] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === unbattedEligibleBatters.length - 1}
                            aria-label={`Move ${bat.name} down`}
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setActiveInningsState(
                                reorderUnbattedBatter(activeInnings, bat.playerId, 'DOWN'),
                              );
                            }}
                            className="neu-card neu-press inline-flex h-8 w-8 items-center justify-center text-slate-200 hover:text-[#00E5FF] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowOrderModal(false);
                  if (!awaitingBowlerPick && !isInningsBreak) {
                    setSpeed(userSide !== null ? 'PAUSED' : getPreferredSimSpeed());
                  }
                }}
                className="gold-metallic-btn neu-press rounded-xl px-5 py-2 text-xs font-extrabold"
              >
                Done &amp; Resume
              </button>
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <HistoryDrawer
          seasons={seasons}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {showFieldModal && (
        <MatchFieldSetupModal
          presetId={fieldPresetId}
          bowlerSide={bowlerSide}
          onSelectPreset={setFieldPresetId}
          onClose={() => setShowFieldModal(false)}
        />
      )}

      {settingsOpen && (
        <ArcadeSettingsModal onClose={() => setSettingsOpen(false)} />
      )}

      {/* Subtle Auto-Bowling Plan / Fallback Status Banner */}
      {bowlingPlanToast && !showMatchIntro && !activeMilestone && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[52px] z-40 -translate-x-1/2 rounded-lg border border-[#F5B041]/55 bg-[#0B0B0D]/92 px-3.5 py-1.5 text-[11px] font-bold text-[#F5B041] shadow-xl backdrop-blur-sm whitespace-nowrap max-w-[92vw] truncate"
        >
          {bowlingPlanToast}
        </div>
      )}

      {/* Team-Colored Dynamic Boundary Celebration Burst (4s & 6s) */}
      {boundaryBurst && !activeMilestone && !showMatchIntro && !matchResult && (
        <BoundaryCelebrationOverlay event={boundaryBurst} />
      )}

      {/* Dedicated Milestone Celebration Card (50, 100, 3W, 5W, Hat-Trick, Triple Burst, Maiden Wicket Over) */}
      {activeMilestone && !matchResult && (
        <MilestoneCelebrationOverlay
          event={activeMilestone}
          durationMs={3000}
          onDismiss={() => {
            setMilestoneQueue((prev) => {
              const next = prev.slice(1);
              if (next.length === 0 && preMilestoneSpeedRef.current) {
                const restore = preMilestoneSpeedRef.current;
                preMilestoneSpeedRef.current = null;
                setSpeed(restore);
              }
              return next;
            });
          }}
        />
      )}

      {/* Pre-Match Broadcast Intro Screen (3.5s auto-advance + Skip) */}
      {showMatchIntro && !matchResult && (
        <MatchIntroOverlay
          fixture={fixture}
          homeFranchise={homeFranchise}
          awayFranchise={awayFranchise}
          homeLineup={lineupMap[homeFranchise.id] ?? homeLineup}
          awayLineup={lineupMap[awayFranchise.id] ?? awayLineup}
          pitch={venuePitch}
          durationMs={3500}
          onComplete={() => setShowMatchIntro(false)}
        />
      )}
    </main>
  );
};
