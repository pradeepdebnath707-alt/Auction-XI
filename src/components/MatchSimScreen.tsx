import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Award,
  ChevronDown,
  ChevronUp,
  Database,
  FastForward,
  Flame,
  ListOrdered,
  MapPin,
  MoreVertical,
  Pause,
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
import { getPitchBadges, getPitchById } from '../engine/pitchDatabase';
import { pickRandomRoastQuote } from '../engine/roastQuotes';
import {
  WormDataPoint,
  applyInteractiveBattingImpactSub,
  applyInteractiveBowlingImpactSub,
  computeInningsWormPoints,
  computeMatchManOfTheMatch,
  computeMatchResult,
  computeTestMatchLiveStatus,
  computeTestMatchResult,
  createInitialInnings,
  formatOvers,
  getBowlerEligibility,
  isInningsComplete,
  isTestInnings3EndsMatch,
  pickAutoEligibleBowlerIndex,
  reorderUnbattedBatter,
  selectNextBowler,
  simulateFullInnings,
  simulateNextBall,
  syncLineupAfterImpactSub,
  validateImpactSubSwap,
} from '../engine/matchSimulator';
import {
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  InningsState,
  LiveMatchSnapshot,
  ManOfTheMatchAward,
  MatchFixture,
  MatchLineup,
  Player,
} from '../engine/types';
import {
  loadLeagueHistory,
  SavedLeagueSeason,
  subscribeLeagueHistory,
} from '../utils/leagueHistory';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { soundEngine } from '../utils/soundEngine';
import { BrandLogo } from './BrandLogo';
import { ArcadeSettingsModal } from './GameHudChrome';
import { HistoryDrawer } from './HistoryDrawer';

interface MatchSimScreenProps {
  mode: GameModeSpec;
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  userFranchiseId: string;
  difficulty?: DifficultyLevel;
  muted: boolean;
  onToggleMute: () => void;
  initialMatchSnapshot?: LiveMatchSnapshot | null;
  onBackToHub?: () => void;
  onMatchComplete: (completedFixture: MatchFixture) => void;
}

type SimSpeed = '1X' | '5X' | 'PAUSED';

interface BroadcastCallout {
  id: number;
  kind: 'SIX' | 'FOUR' | 'WICKET';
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
  if (symbol === '0') {
    return 'border-white/20 bg-slate-950/60 text-slate-400';
  }
  return 'border-white/30 bg-white/15 text-white';
}

const BatterSilhouetteIcon: React.FC<{ className?: string }> = ({
  className = 'h-6 w-6',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <circle cx="15" cy="6.5" r="2.6" fill="currentColor" opacity="0.95" />
    <path
      d="M11 11.5C11 10.1 12.2 9.2 13.7 9.2H16.6C18.1 9.2 19.2 10.2 19.2 11.6V17.4L21.4 25.5H18.4L16.3 19.5L13.4 25.5H10.4L12.6 18.2V11.5Z"
      fill="currentColor"
      opacity="0.9"
    />
    <path
      d="M18.8 11.4L25.8 5.2L27.2 6.8L20.1 13.4"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

const BowlerSilhouetteIcon: React.FC<{ className?: string }> = ({
  className = 'h-6 w-6',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <circle cx="16.5" cy="6.5" r="2.6" fill="currentColor" opacity="0.95" />
    <path
      d="M13 11.5C13 10.2 14.2 9.3 15.8 9.3H17.8C19.3 9.3 20.4 10.4 20.1 12L18.5 18.4L22.8 25.4H19.6L16 20.2L12.2 25.4H9.1L13.5 17.8L13 11.5Z"
      fill="currentColor"
      opacity="0.9"
    />
    <path
      d="M19.5 10.8L24.5 4.8"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="25.6" cy="4.2" r="1.8" fill="#F43F5E" />
  </svg>
);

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
  difficulty = 'NORMAL',
  muted,
  onToggleMute,
  initialMatchSnapshot = null,
  onBackToHub,
  onMatchComplete,
}) => {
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
  const [speed, setSpeed] = useState<SimSpeed>(() =>
    matchingSnap
      ? 'PAUSED'
      : soundEngine.getSettings().simSpeed === 'FAST'
        ? '5X'
        : '1X',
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
  const [shakeActive, setShakeActive] = useState<boolean>(false);

  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [showOrderModal, setShowOrderModal] = useState<boolean>(false);
  const [subInId, setSubInId] = useState<string>('');
  const [subOutId, setSubOutId] = useState<string>('');
  const [subError, setSubError] = useState<string | null>(null);

  // Liquid Glass Header Menus & Modals + Swipe-up Bottom Drawer
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [seasons, setSeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);

  const { canSaveCurrentGame, openSaveLoadModal, registerLiveMatchProvider } =
    useSaveSystem();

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

  const currentOverKey = `${inningsNum}_${Math.floor(activeInnings.ballsBowled / 6)}`;
  const awaitingBowlerPick =
    !matchResult &&
    !showSubModal &&
    !showOrderModal &&
    !isInningsBreak &&
    userSide === 'BOWLING' &&
    activeInnings.ballsBowled % 6 === 0 &&
    !isInningsComplete(activeInnings, target) &&
    pickedOverKey !== currentOverKey;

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
      setSpeed(soundEngine.getSettings().simSpeed === 'FAST' ? '5X' : '1X');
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
    setSpeed(soundEngine.getSettings().simSpeed === 'FAST' ? '5X' : '1X');
  };

  const playBallSfx = (next: InningsState) => {
    const latest = next.events[0];
    if (!latest) return;
    if (latest.isWicket) {
      soundEngine.playWicket();
      triggerShake();
      setEventCallout({
        id: Date.now(),
        kind: 'WICKET',
        headline: 'WICKET!',
        subline: `${latest.bowlerName} dismisses ${latest.batterName}`,
      });
    } else if (latest.isBoundarySix) {
      soundEngine.playSix();
      triggerShake();
      setEventCallout({
        id: Date.now(),
        kind: 'SIX',
        headline: 'MAXIMUM SIX!',
        subline: `${latest.batterName} launches ${latest.bowlerName} over the ropes`,
      });
    } else if (latest.isBoundaryFour) {
      soundEngine.playFour();
      setEventCallout({
        id: Date.now(),
        kind: 'FOUR',
        headline: 'CRACKING FOUR!',
        subline: `${latest.batterName} finds the boundary`,
      });
    }
  };

  const advanceOneBall = () => {
    if (matchResult || showSubModal || showOrderModal || awaitingBowlerPick) return;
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
      );
      playBallSfx(next);
      setInnings1(next);
      if (isInningsComplete(next, null)) {
        setSpeed('PAUSED');
      }
    } else if (inningsNum === 2 && innings2) {
      if (isInningsComplete(innings2, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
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
      );
      playBallSfx(next);
      setInnings2(next);
      if (isInningsComplete(next, target)) {
        if (isTestMatch) {
          setSpeed('PAUSED');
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
      );
      playBallSfx(next);
      setInnings3(next);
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
      );
      playBallSfx(next);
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
    soundEngine.playButtonTouch();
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
        );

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
      matchResult ||
      showSubModal ||
      showOrderModal ||
      awaitingBowlerPick ||
      isInningsBreak
    ) {
      return;
    }
    const intervalMs = speed === '5X' ? 140 : 750;
    const id = window.setInterval(advanceOneBall, intervalMs);
    return () => window.clearInterval(id);
  });

  const striker = activeInnings.battingCard[activeInnings.strikerIndex];
  const nonStriker = activeInnings.battingCard[activeInnings.nonStrikerIndex];
  const currentBowler =
    activeInnings.bowlingCard[activeInnings.currentBowlerIndex];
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
  const legalCountInCurrentOver = activeOverBalls.filter((b) => b !== 'WD').length;
  const remainingDots = Math.max(0, 6 - legalCountInCurrentOver);
  const displayStripSlots: Array<{ label: string; filled: boolean }> = [
    ...activeOverBalls.map((b) => ({ label: b, filled: true })),
    ...Array.from({ length: remainingDots }, () => ({ label: '', filled: false })),
  ];

  const finalizeAndExit = () => {
    soundEngine.playButtonTouch();
    if (!matchResult || !innings2) return;
    onMatchComplete({
      ...fixture,
      isTestMatch,
      completed: true,
      isDraw: Boolean(matchResult.isDraw),
      winnerId: matchResult.winnerId,
      resultSummary: matchResult.resultSummary,
      manOfTheMatch: matchResult.manOfTheMatch,
      innings1,
      innings2,
      innings3,
      innings4,
    });
  };

  const userTeamUsedImpact = impactUsedFranchiseIds.includes(userFranchiseId);
  const canTriggerUserSub =
    !matchResult &&
    userSide !== null &&
    userSubs.length > 0 &&
    !userTeamUsedImpact;

  const unbattedEligibleBatters = useMemo(() => {
    if (userSide !== 'BATTING' || matchResult || isInningsBreak) return [];
    return activeInnings.battingCard.filter(
      (b, idx) =>
        idx !== activeInnings.strikerIndex &&
        idx !== activeInnings.nonStrikerIndex &&
        !b.out &&
        !b.subbedOut &&
        b.balls === 0,
    );
  }, [userSide, matchResult, isInningsBreak, activeInnings]);

  const canChangeBattingOrder = unbattedEligibleBatters.length >= 2;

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

  const partnershipRuns = activeInnings.partnershipRuns ?? 0;
  const partnershipBalls = activeInnings.partnershipBalls ?? 0;

  const strikerSr =
    striker && striker.balls > 0
      ? ((striker.runs / striker.balls) * 100).toFixed(0)
      : '0';
  const nonStrikerSr =
    nonStriker && nonStriker.balls > 0
      ? ((nonStriker.runs / nonStriker.balls) * 100).toFixed(0)
      : '0';
  const bowlerEcon =
    currentBowler && currentBowler.oversBalls > 0
      ? ((currentBowler.runsConceded / currentBowler.oversBalls) * 6).toFixed(2)
      : '0.00';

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

  return (
    <main
      className={`relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#060B16] text-slate-100 select-none ${
        shakeActive ? 'animate-stadium-shake' : ''
      }`}
    >
      {/* LAYER 0: FULL-SCREEN FLOODLIT STADIUM HERO (~90% Viewport Atmosphere) */}
      <img
        src={matchStadiumHero}
        alt="Floodlit night cricket stadium"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,22,0.58) 0%, rgba(6,10,22,0.12) 38%, rgba(6,10,22,0.16) 64%, rgba(6,10,22,0.78) 100%)',
        }}
      />

      {/* LAYER 1: TOP FLOATING LIQUID GLASS HEADER & SCORECARD */}
      <div className="relative z-30 shrink-0 px-2.5 pt-2 sm:px-6 sm:pt-3 space-y-2">
        <header
          aria-label="Live Match Broadcast Header"
          className="relative z-40 mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-2xl border border-white/25 bg-slate-950/45 px-2.5 py-1.5 sm:px-4 sm:py-2 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                setSpeed('PAUSED');
                onBackToHub?.();
              }}
              aria-label="Back to Tournament Hub"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <BrandLogo
              className="h-6 w-6 rounded-lg object-cover shrink-0 border border-[#F5B82E]/45"
              alt="My Auction Squad"
            />

            <span className="font-display text-[13px] sm:text-xl font-extrabold tracking-normal sm:tracking-wider text-white whitespace-nowrap">
              MY AUCTION SQUAD
            </span>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/60 bg-rose-600/35 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold tracking-wider sm:tracking-widest text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.5)]">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
              <span>LIVE</span>
            </span>

            <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200 truncate max-w-[190px]">
              <MapPin className="h-3 w-3 text-[#F5B82E] shrink-0" />
              <span className="truncate">{venuePitch.name}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 transition"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-300" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#00E5FF]" />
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
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-[#F5B82E] hover:bg-white/20 transition"
            >
              <Trophy className="h-4 w-4" />
              {seasons.length > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#F5B82E] px-0.5 font-mono-num text-[9px] font-extrabold text-[#090D1A]">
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 transition"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Live Match Menu"
                  className="absolute right-0 mt-2 w-52 rounded-2xl border border-white/25 bg-slate-950/90 p-1.5 space-y-1 backdrop-blur-2xl shadow-2xl z-50"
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
                </div>
              )}
            </div>
          </div>
        </header>

        {/* FLOATING LIQUID GLASS SCORECARD + ATTACHED CHASE ALERT PILL */}
        <section
          aria-label="Live Match Scorecard Banner"
          className="relative z-10 mx-auto max-w-3xl rounded-2xl border border-white/25 bg-slate-950/50 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.22)] overflow-hidden"
        >
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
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
                <span className="hidden sm:inline text-slate-300 truncate">
                  · {fixture.label} · Inn {inningsNum}/{isTestMatch ? 4 : 2}
                </span>
              </div>

              <div className="flex items-baseline gap-2 min-w-0">
                <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white truncate">
                  {battingTeam.name}
                </h1>
                {(activeInnings.impactSubUsed || activeInnings.bowlingImpactSubUsed) && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#F5B82E]/50 bg-[#F5B82E]/20 px-2 py-0.5 text-[10px] font-bold text-[#FDE047] shrink-0">
                    <Zap className="h-2.5 w-2.5" />
                    <span>Impact Active</span>
                  </span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="flex items-baseline justify-end gap-1.5">
                <span className="font-mono-num text-2xl sm:text-4xl font-extrabold text-white leading-none">
                  {activeInnings.runs}/{activeInnings.wickets}
                </span>
                <span className="font-mono-num text-xs sm:text-sm font-semibold text-slate-300">
                  ({formatOvers(activeInnings.ballsBowled)}/{activeInnings.maxOvers})
                </span>
              </div>
              <div className="mt-1 flex items-center justify-end gap-2 font-mono-num text-[10px] sm:text-xs text-slate-300">
                {target !== null && (
                  <span className="font-bold text-[#F5B82E]">TGT {target}</span>
                )}
                <span>CRR {crr}</span>
                {target !== null && <span className="text-rose-300">RRR {rrr}</span>}
              </div>
            </div>
          </div>

          {/* Attached Crimson/Amber Chase Alert Pill */}
          <div
            className={`border-t px-3 py-1.5 text-center backdrop-blur-md ${
              target !== null && !matchResult
                ? 'border-rose-400/50 bg-gradient-to-r from-rose-700/50 via-rose-600/40 to-rose-700/50 text-rose-50'
                : matchResult
                  ? 'border-[#F5B82E]/50 bg-gradient-to-r from-amber-600/40 via-amber-500/30 to-amber-600/40 text-amber-50'
                  : 'border-cyan-400/35 bg-gradient-to-r from-cyan-700/35 via-slate-900/50 to-cyan-700/35 text-cyan-50'
            }`}
          >
            <span className="sm:hidden font-mono-num text-[11px] font-extrabold tracking-wide block truncate">
              {chasePillCompact}
            </span>
            <span className="hidden sm:block font-mono-num text-xs font-extrabold tracking-wider truncate">
              {chasePillFull}
            </span>
          </div>
        </section>
      </div>

      {/* LAYER 2: CENTER PITCH ARENA — 3 FLOATING CIRCULAR PLAYER NODES + PARTNERSHIP */}
      <div className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center px-2.5 sm:px-6 overflow-hidden">
        {matchResult ? (
          <div className="w-full max-w-2xl max-h-full overflow-y-auto neu-scroll space-y-2.5 py-2">
            {roastBanner && !roastBanner.dismissed && (
              <section
                role="status"
                aria-label="Post-Match Roast Banner"
                className={`rounded-2xl border backdrop-blur-xl px-4 py-3 shadow-2xl ${
                  roastBanner.outcome === 'WIN'
                    ? 'border-[#F5B82E]/60 bg-slate-950/75'
                    : 'border-rose-500/60 bg-rose-950/75'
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

            <section className="rounded-2xl border border-[#F5B82E]/50 bg-slate-950/70 backdrop-blur-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xl">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#F5B82E]">
                  Final Result
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {matchResult.resultSummary}
                </div>
              </div>
              <button
                type="button"
                onClick={finalizeAndExit}
                className="gold-metallic-btn neu-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Save Result &amp; Return to Hub</span>
              </button>
            </section>

            {matchResult.manOfTheMatch && (
              <section
                aria-label="Man of the Match"
                className="rounded-2xl border border-white/25 bg-slate-950/65 backdrop-blur-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xl"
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

                <div className="rounded-xl border border-white/15 bg-black/35 px-4 py-2 text-right">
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
        ) : isInningsBreak ? (
          <section
            aria-label="Innings Break"
            className="w-full max-w-xl rounded-3xl border border-[#00E5FF]/50 bg-slate-950/65 backdrop-blur-xl p-5 space-y-4 text-center shadow-[0_16px_44px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.22)]"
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
        ) : (
          <div className="w-full max-w-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-4">
            {/* Top Pair: Left-Center Striker + Right-Center Non-Striker (Center pitch open between them) */}
            <div className="w-full flex items-center justify-between sm:justify-around gap-2 px-1 sm:px-6">
              {/* STRIKER CIRCULAR LIQUID GLASS NODE */}
              <div
                aria-label="Striker Node"
                className="h-[118px] w-[118px] sm:h-[144px] sm:w-[144px] rounded-full border border-[#00E5FF]/55 bg-slate-950/45 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.28),0_0_20px_rgba(0,229,255,0.2)] flex flex-col items-center justify-center p-2 text-center"
              >
                <BatterSilhouetteIcon className="h-5 w-5 sm:h-6 sm:w-6 text-[#00E5FF] shrink-0" />
                <div className="mt-0.5 max-w-[96px] sm:max-w-[118px] truncate text-[11px] sm:text-xs font-extrabold text-white">
                  {striker ? `${striker.name}*` : 'Striker*'}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-extrabold text-[#F5B82E] leading-tight">
                  {striker ? `${striker.runs}` : '0'}
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-300 ml-0.5">
                    ({striker?.balls ?? 0})
                  </span>
                </div>
                <div className="font-mono-num text-[9px] sm:text-[10px] text-slate-200/90 whitespace-nowrap">
                  STR {strikerSr} · {striker?.fours ?? 0}x4/{striker?.sixes ?? 0}x6
                </div>
              </div>

              {/* NON-STRIKER CIRCULAR LIQUID GLASS NODE */}
              <div
                aria-label="Non-Striker Node"
                className="h-[112px] w-[112px] sm:h-[136px] sm:w-[136px] rounded-full border border-white/25 bg-slate-950/40 backdrop-blur-xl shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.24)] flex flex-col items-center justify-center p-2 text-center"
              >
                <BatterSilhouetteIcon className="h-5 w-5 sm:h-6 sm:w-6 text-slate-200 shrink-0" />
                <div className="mt-0.5 max-w-[90px] sm:max-w-[112px] truncate text-[11px] sm:text-xs font-bold text-white">
                  {nonStriker ? nonStriker.name : 'Non-Striker'}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-extrabold text-white leading-tight">
                  {nonStriker ? `${nonStriker.runs}` : '0'}
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-300 ml-0.5">
                    ({nonStriker?.balls ?? 0})
                  </span>
                </div>
                <div className="font-mono-num text-[9px] sm:text-[10px] text-slate-300 whitespace-nowrap">
                  SR {nonStrikerSr} · {nonStriker?.fours ?? 0}x4/{nonStriker?.sixes ?? 0}x6
                </div>
              </div>
            </div>

            {/* Lower-Center BOWLER CIRCULAR LIQUID GLASS NODE */}
            <div
              aria-label="Current Bowler Node"
              className="h-[108px] w-[108px] sm:h-[130px] sm:w-[130px] rounded-full border border-[#F5B82E]/45 bg-slate-950/45 backdrop-blur-xl shadow-[0_10px_28px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.24)] flex flex-col items-center justify-center p-2 text-center"
            >
              <BowlerSilhouetteIcon className="h-5 w-5 sm:h-6 sm:w-6 text-[#F5B82E] shrink-0" />
              <div className="mt-0.5 max-w-[88px] sm:max-w-[108px] truncate text-[11px] sm:text-xs font-extrabold text-white">
                {currentBowler ? currentBowler.name : 'Bowler'}
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-extrabold text-[#00E5FF] leading-tight whitespace-nowrap">
                {currentBowler
                  ? `${formatOvers(currentBowler.oversBalls)}-${currentBowler.maidens}-${currentBowler.runsConceded}-${currentBowler.wickets}`
                  : '0.0-0-0-0'}
              </div>
              <div className="font-mono-num text-[9px] sm:text-[10px] text-slate-300 whitespace-nowrap">
                ECON {bowlerEcon}
              </div>
            </div>

            {/* PARTNERSHIP LIQUID GLASS PILL */}
            <div
              aria-label="Current Partnership"
              className="rounded-full border border-white/25 bg-slate-950/50 backdrop-blur-xl px-4 py-1 shadow-[0_6px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)]"
            >
              <span className="font-mono-num text-[11px] sm:text-xs font-extrabold tracking-wider text-white">
                PARTNERSHIP: {partnershipRuns} ({partnershipBalls})
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Non-blocking Broadcast Event Callout Popup */}
      {eventCallout && (
        <div
          key={eventCallout.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[172px] sm:top-[188px] z-40 flex justify-center px-4"
        >
          <div
            className={`animate-callout-pop rounded-2xl border-2 px-5 py-1.5 text-center backdrop-blur-xl shadow-2xl ${
              eventCallout.kind === 'SIX'
                ? 'border-[#F5B82E] bg-amber-950/75'
                : eventCallout.kind === 'WICKET'
                  ? 'border-rose-400 bg-rose-950/80'
                  : 'border-[#00E5FF] bg-cyan-950/75'
            }`}
          >
            <div
              className={`font-display text-xl sm:text-2xl font-extrabold tracking-widest ${
                eventCallout.kind === 'SIX'
                  ? 'gold-metallic-text'
                  : eventCallout.kind === 'WICKET'
                    ? 'text-rose-300'
                    : 'text-[#00E5FF]'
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

      {/* LAYER 3: LIQUID GLASS OVER STRIP + ACTION DOCK (Sits cleanly above collapsed bottom bar) */}
      <div className="relative z-20 shrink-0 px-2.5 pb-[68px] sm:px-6 sm:pb-[74px]">
        <div className="mx-auto max-w-3xl rounded-2xl border border-white/25 bg-slate-950/50 backdrop-blur-xl px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] space-y-2">
          {/* Compact 6-Ball Current Over Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 mr-0.5">
                Over
              </span>
              {displayStripSlots.map((slot, idx) => (
                <span
                  key={`${currentOverKey}-slot-${idx}`}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full border font-mono-num text-[11px] font-extrabold ${
                    slot.filled
                      ? `animate-ball-pop ${ballBadgeStyle(slot.label)}`
                      : 'border-dashed border-white/20 bg-black/30 text-slate-500'
                  }`}
                >
                  {slot.filled ? slot.label : '·'}
                </span>
              ))}
            </div>
            <span className="font-mono-num text-[11px] font-bold text-[#F5B82E] whitespace-nowrap">
              {stripOverRuns} runs
            </span>
          </div>

          {/* Simulation & Lineup Controls */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={Boolean(matchResult) || isInningsBreak}
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setSpeed('PAUSED');
                  advanceOneBall();
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-white/25 disabled:opacity-40 transition"
              >
                <StepForward className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>Next Ball</span>
              </button>

              <div className="inline-flex items-center gap-0.5 rounded-xl border border-white/20 bg-black/35 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    if (isInningsBreak) startNextInnings(false);
                    else setSpeed('1X');
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    speed === '1X'
                      ? 'bg-[#00E5FF] text-[#090D1A]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  1x
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    if (isInningsBreak) startNextInnings(false);
                    setSpeed('5X');
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    speed === '5X'
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  5x
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setSpeed('PAUSED');
                  }}
                  aria-label="Pause simulation"
                  className={`inline-flex items-center justify-center rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    speed === 'PAUSED'
                      ? 'bg-white/25 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Pause className="h-3 w-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleInstantResult}
                disabled={Boolean(matchResult)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#F5B82E]/50 bg-[#F5B82E]/20 px-2.5 py-1 text-[11px] font-extrabold text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#090D1A] disabled:opacity-40 transition"
              >
                <FastForward className="h-3 w-3" />
                <span>Instant</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canChangeBattingOrder && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setSpeed('PAUSED');
                    setShowOrderModal(true);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#00E5FF]/55 bg-[#00E5FF]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#E0FCFF] hover:bg-[#00E5FF] hover:text-[#090D1A] transition"
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline sm:inline">Order</span>
                  <span className="xs:hidden sm:hidden">Order</span>
                </button>
              )}

              {canTriggerUserSub && (
                <button
                  type="button"
                  onClick={openTacticalSubModal}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#F5B82E]/60 bg-[#F5B82E]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#FDE047] hover:bg-[#F5B82E] hover:text-[#090D1A] transition"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Impact</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* LAYER 4: SWIPE-UP LIQUID GLASS BOTTOM DRAWER (~10% PEEK WHEN COLLAPSED) */}
      <aside
        aria-label="Live Stats, Squads and Worm Progression Drawer"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-4xl rounded-t-3xl border-t border-x border-white/25 bg-slate-950/75 backdrop-blur-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.22)] flex flex-col transition-transform duration-300 ease-out h-[78dvh]"
        style={{
          transform: drawerOpen
            ? 'translateY(0)'
            : 'translateY(calc(100% - 60px))',
        }}
      >
        {/* Drag / Tap Handle Bar */}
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
          className="shrink-0 h-[60px] flex flex-col items-center justify-center px-4 cursor-pointer select-none border-b border-white/15"
        >
          <span className="h-1 w-10 rounded-full bg-white/40 mb-1.5" />
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-white">
            {drawerOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#00E5FF]" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-[#00E5FF]" />
            )}
            <span className="truncate">
              {drawerOpen
                ? 'TAP OR DRAG DOWN TO RETURN TO STADIUM'
                : 'SWIPE UP FOR LIVE STATS, SQUADS & GRAPH'}
            </span>
          </div>
        </div>

        {/* Scrollable 3-Card Liquid Glass Body */}
        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3.5 sm:p-5 space-y-4">
          {/* CARD 1: LIVE SQUAD & BATTING LINEUPS */}
          <section
            aria-label="Live Squad and Batting Lineups"
            className="rounded-2xl border border-white/20 bg-white/[0.06] backdrop-blur-xl p-3.5 sm:p-4 space-y-3"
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

          {/* CARD 2: LIVE WINNING CHANCES (DUAL-COLOR GLOWING BAR) */}
          <section
            aria-label="Live Winning Chances"
            className="rounded-2xl border border-white/20 bg-white/[0.06] backdrop-blur-xl p-3.5 sm:p-4 space-y-2.5"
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
            className="rounded-2xl border border-white/20 bg-white/[0.06] backdrop-blur-xl p-3.5 sm:p-4 space-y-2"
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

      {/* Interactive Select Next Bowler Sheet */}
      {awaitingBowlerPick && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Next Bowler"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
        >
          <div className="neu-card-highlight w-full max-w-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
                  Over {Math.floor(activeInnings.ballsBowled / 6) + 1} of{' '}
                  {activeInnings.maxOvers} · Max {activeInnings.maxOversPerBowler} Ov/Bowler
                </p>
                <h2 className="font-display text-2xl font-bold text-white">
                  Select Next Bowler
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canTriggerUserSub && (
                  <button
                    type="button"
                    onClick={openTacticalSubModal}
                    className="neu-inset neu-press inline-flex items-center gap-1.5 border border-[#F5B82E]/50 px-3.5 py-2 text-xs font-bold text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Tactical Impact Sub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAutoSelectBowler}
                  className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Auto-Select Bowler</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto neu-scroll pr-1">
              {bowlerEligibility.map(({ bowler, eligible, lockReason }) => (
                <button
                  key={bowler.playerId}
                  type="button"
                  disabled={!eligible}
                  onClick={() => handleSelectBowler(bowler.playerId)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs ${
                    eligible
                      ? 'neu-card neu-press text-white hover:border-[#00E5FF]'
                      : 'neu-inset text-slate-500 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold">
                      {bowler.name}
                      {bowler.playerId === bowlingTeam.captainId ? ' [C]' : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {bowler.role}
                      {bowler.isOverseas ? ' · Overseas' : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-xs font-semibold text-slate-300">
                      {formatOvers(bowler.oversBalls)} - {bowler.runsConceded} -{' '}
                      {bowler.wickets}
                    </span>
                    {lockReason && (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          lockReason === 'WK - Cannot Bowl'
                            ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                            : lockReason.startsWith('Max ')
                              ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                              : 'border-slate-600 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lockReason}
                      </span>
                    )}
                  </div>
                </button>
              ))}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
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
                    setSpeed(
                      soundEngine.getSettings().simSpeed === 'FAST'
                        ? '5X'
                        : '1X',
                    );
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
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
              <div className="space-y-2 max-h-72 overflow-y-auto neu-scroll pr-1">
                {unbattedEligibleBatters.map((bat, idx) => (
                  <div
                    key={bat.playerId}
                    className="neu-inset flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        <span className="font-mono-num text-[#F5B82E] mr-2">
                          #{idx + 1}
                        </span>
                        {bat.name}
                        {bat.playerId === battingTeam.captainId ? ' [C]' : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {bat.role}
                        {bat.isOverseas ? ' · Overseas' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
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
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setShowOrderModal(false);
                  if (!awaitingBowlerPick && !isInningsBreak) {
                    setSpeed(
                      soundEngine.getSettings().simSpeed === 'FAST'
                        ? '5X'
                        : '1X',
                    );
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

      {settingsOpen && (
        <ArcadeSettingsModal onClose={() => setSettingsOpen(false)} />
      )}
    </main>
  );
};
