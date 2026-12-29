import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FastForward,
  Pause,
  Play,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';
import unrealStadiumPitchImg from '../assets/images/unreal_stadium_pitch_1798539077065.jpg';
import { formatBallsToOvers } from '../engine/pvpEngine';

export interface ClassicPitchBallChip {
  label: string;
  isWicket?: boolean;
  isBoundary?: boolean;
}

export interface ClassicPitchBatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out?: boolean;
  dismissalText?: string;
}

export interface ClassicPitchBowlerStat {
  name: string;
  oversBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
}

export interface ClassicPitchOverPoint {
  overNumber: number;
  runs: number;
  wickets: number;
}

export interface ClassicPitchTextViewProps {
  title?: string;
  matchTitle?: string;
  battingTeamName?: string;
  bowlingTeamName?: string;
  battingShortCode: string;
  bowlingShortCode: string;
  battingColorHex?: string;
  bowlingColorHex?: string;
  runs: number;
  wickets: number;
  balls: number;
  maxOvers: number;
  target?: number | null;
  crr?: string;
  rrr?: string;
  runsNeeded?: number;
  ballsLeft?: number;
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
  strikerStats?: ClassicPitchBatterStat | null;
  nonStrikerStats?: ClassicPitchBatterStat | null;
  bowlerStats?: ClassicPitchBowlerStat | null;
  battingXI?: string[];
  bowlingXI?: string[];
  partnershipText?: string;
  winProbPct?: number;
  overPoints?: ClassicPitchOverPoint[];
  battingScorecard?: ClassicPitchBatterStat[];
  bowlingScorecard?: ClassicPitchBowlerStat[];
  lastOutcomeText: string;
  commentaryFeed?: string[];
  recentBalls: ClassicPitchBallChip[];
  currentOverBalls?: ClassicPitchBallChip[];
  previousOverSummary?: string | null;
  activeSpeed?: '0.50X' | '0.75X' | '1X' | 'PAUSED';
  onSelectSpeed?: (speed: '0.50X' | '0.75X' | 'PAUSED') => void;
  onStartMatch?: () => void;
  onInstantResult?: () => void;
  onBack?: () => void;
  embedded?: boolean;
  className?: string;
}

type BottomNavTab = 'LIVE' | 'SQUADS' | 'SCORECARD' | 'FANTASY_XI' | 'STATS';

function calcSR(runs: number, balls: number): string {
  if (balls <= 0) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
}

function calcEcon(runs: number, oversBalls: number): string {
  if (oversBalls <= 0) return '0.00';
  return ((runs * 6) / oversBalls).toFixed(2);
}

function shortPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name.toUpperCase();
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`.toUpperCase();
}

/**
 * Clean Silhouette Icons matching the glowing overhead broadcast pitch markers.
 */
const BatterSilhouette: React.FC<{ color: string }> = ({ color }) => (
  <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
    <circle cx="20" cy="9" r="3.6" fill={color} />
    <path
      d="M17.5 14 L22.5 14 L25 22 L29 18.5 L31 20.5 L24 27.5 L23 35 L19.5 35 L19.2 26 L16.2 35 L13 34.2 L16.2 23 L14.5 18.5 Z"
      fill={color}
    />
    <path d="M27.5 17.5 L34.5 9.5" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

const BowlerSilhouette: React.FC<{ color: string }> = ({ color }) => (
  <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
    <circle cx="21" cy="8.5" r="3.5" fill={color} />
    <path
      d="M19 13.5 L24 14.5 L26 22 L31 12 L33.5 13.2 L26.5 26.5 L27 35 L23.5 35 L22.5 26.5 L16 34.5 L13.2 32.8 L19.2 23.5 L13 19.5 L14.5 17 L19.5 19.5 Z"
      fill={color}
    />
    <circle cx="32.5" cy="9.5" r="2.2" fill="#FFFFFF" />
  </svg>
);

export const ClassicPitchTextView: React.FC<ClassicPitchTextViewProps> = ({
  title = 'My Auction Squad',
  matchTitle,
  battingTeamName,
  bowlingTeamName,
  battingShortCode,
  bowlingShortCode,
  battingColorHex = '#38BDF8',
  bowlingColorHex = '#F5B041',
  runs,
  wickets,
  balls,
  maxOvers,
  target,
  crr,
  rrr,
  runsNeeded,
  ballsLeft,
  strikerName,
  nonStrikerName,
  bowlerName,
  strikerStats,
  nonStrikerStats,
  bowlerStats,
  battingXI = [],
  bowlingXI = [],
  partnershipText,
  winProbPct,
  overPoints = [],
  battingScorecard = [],
  bowlingScorecard = [],
  lastOutcomeText,
  commentaryFeed = [],
  recentBalls,
  currentOverBalls,
  previousOverSummary,
  activeSpeed,
  onSelectSpeed,
  onStartMatch,
  onInstantResult,
  onBack,
  embedded = false,
  className = '',
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<BottomNavTab>('LIVE');
  const touchStartYRef = useRef<number | null>(null);

  const computedCrr =
    crr ?? (balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00');
  const computedBallsLeft =
    typeof ballsLeft === 'number'
      ? ballsLeft
      : Math.max(0, maxOvers * 6 - balls);
  const computedRunsNeeded =
    typeof runsNeeded === 'number'
      ? runsNeeded
      : typeof target === 'number' && target > 0
        ? Math.max(0, target - runs)
        : 0;
  const computedRrr =
    rrr ??
    (typeof target === 'number' && target > 0 && computedBallsLeft > 0
      ? ((computedRunsNeeded / computedBallsLeft) * 6).toFixed(2)
      : '0.00');

  const effectiveWinPct = useMemo(() => {
    if (typeof winProbPct === 'number') {
      return Math.max(5, Math.min(95, Math.round(winProbPct)));
    }
    if (typeof target === 'number' && target > 0) {
      const diff = Number(computedCrr) - Number(computedRrr);
      return Math.max(8, Math.min(92, Math.round(50 + diff * 4 + (5 - wickets) * 3)));
    }
    return Math.max(15, Math.min(85, Math.round(50 + (Number(computedCrr) - 8.5) * 3 - wickets * 3)));
  }, [winProbPct, target, computedCrr, computedRrr, wickets]);

  const cumulativeGraph = useMemo(() => {
    const ordered = [...overPoints].sort((a, b) => a.overNumber - b.overNumber);
    let sum = 0;
    const pts = ordered.map((o) => {
      sum += o.runs;
      return { over: o.overNumber, total: sum, wickets: o.wickets };
    });
    if (pts.length === 0) {
      return [{ over: 0, total: 0, wickets: 0 }, { over: 1, total: runs, wickets }];
    }
    return [{ over: 0, total: 0, wickets: 0 }, ...pts];
  }, [overPoints, runs, wickets]);

  const maxGraphRuns = Math.max(10, ...cumulativeGraph.map((p) => p.total));
  const maxGraphOver = Math.max(1, ...cumulativeGraph.map((p) => p.over));

  // Ranked top match performers for FANTASY XI tab
  const fantasyPerformers = useMemo(() => {
    const map = new Map<string, { name: string; team: string; points: number; detail: string }>();
    for (const b of battingScorecard) {
      const pts = b.runs + b.fours * 1 + b.sixes * 2 + (b.runs >= 50 ? 8 : 0) + (b.runs >= 100 ? 16 : 0);
      map.set(b.name, {
        name: b.name,
        team: battingShortCode,
        points: pts,
        detail: `${b.runs}(${b.balls}) · ${b.fours}×4 ${b.sixes}×6`,
      });
    }
    for (const bw of bowlingScorecard) {
      const econ = bw.oversBalls > 0 ? (bw.runsConceded * 6) / bw.oversBalls : 8;
      const econBonus = bw.oversBalls >= 6 ? (econ < 6 ? 6 : econ < 7.5 ? 4 : econ > 10 ? -2 : 0) : 0;
      const bowlPts = bw.wickets * 25 + bw.maidens * 12 + econBonus;
      const existing = map.get(bw.name);
      if (existing) {
        existing.points += bowlPts;
        existing.detail += ` | ${bw.wickets}/${bw.runsConceded}`;
      } else {
        map.set(bw.name, {
          name: bw.name,
          team: bowlingShortCode,
          points: bowlPts,
          detail: `${bw.wickets}/${bw.runsConceded} (${formatBallsToOvers(bw.oversBalls)} ov)`,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.points - a.points)
      .slice(0, 11);
  }, [battingScorecard, bowlingScorecard, battingShortCode, bowlingShortCode]);

  const effectivePartnership =
    partnershipText ??
    (strikerStats && nonStrikerStats
      ? `PARTNERSHIP: ${strikerStats.runs + nonStrikerStats.runs} RUNS (${strikerStats.balls + nonStrikerStats.balls} BALLS)`
      : `PARTNERSHIP: ${runs} RUNS (${balls} BALLS)`);

  const displayTitle =
    matchTitle ??
    (battingTeamName && bowlingTeamName
      ? `${battingTeamName.toUpperCase()} vs ${bowlingTeamName.toUpperCase()}`
      : `${battingShortCode} vs ${bowlingShortCode}`);

  const squadA = battingXI.length > 0 ? battingXI : battingScorecard.map((b) => b.name);
  const squadB = bowlingXI.length > 0 ? bowlingXI : bowlingScorecard.map((b) => b.name);

  const handleSelectNav = (nav: BottomNavTab) => {
    setActiveNav(nav);
    if (nav === 'LIVE') {
      setDrawerOpen(false);
    } else {
      setDrawerOpen(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const deltaY = touchStartYRef.current - (e.changedTouches[0]?.clientY ?? touchStartYRef.current);
    touchStartYRef.current = null;
    if (Math.abs(deltaY) > 26) {
      if (deltaY > 0) {
        setDrawerOpen(true);
        if (activeNav === 'LIVE') setActiveNav('SQUADS');
      } else {
        setDrawerOpen(false);
        setActiveNav('LIVE');
      }
    }
  };

  return (
    <section
      aria-label="My Auction Squad Live Simulation"
      data-unreal-classic-pitch="true"
      className={`relative flex w-full flex-col overflow-hidden bg-[#060911] text-[#F8F6F0] ${
        embedded ? 'h-full min-h-[380px]' : 'h-[100dvh]'
      } ${className}`}
    >
      {/* Dedicated Generated Overhead Night Cricket Stadium Backdrop */}
      <img
        src={unrealStadiumPitchImg}
        alt="Floodlit overhead night cricket stadium pitch"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-95"
      />
      {/* Subtle broadcast contrast vignettes for crisp text legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,18,0.82) 0%, rgba(6,10,18,0.22) 26%, rgba(6,10,18,0.16) 54%, rgba(6,10,18,0.88) 84%, rgba(6,9,17,0.98) 100%)',
        }}
      />

      {/* 1. CLEAN TITLE BAR (Live Match Title + LIVE badge + back nav) */}
      {!embedded && (
        <header className="relative z-20 shrink-0 px-3 pt-2 safe-area-pt">
          <div className="mx-auto flex h-11 max-w-xl items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0c1420]/82 px-2.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Back to Tournament Hub"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <h1 className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-white truncate">
                {displayTitle || title}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-600/85 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-white shadow">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
            </div>
          </div>
        </header>
      )}

      {/* 2. TOP COMPACT GLASS MATCH STATUS CARD (Score / Overs / Target / CRR / RRR / Required) */}
      <div className="relative z-20 shrink-0 px-3 pt-1.5">
        <div className="mx-auto max-w-xl rounded-2xl border border-white/18 bg-[#121c28]/76 px-3 py-2 text-center backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.4)] space-y-1">
          <div className="font-mono-num text-[10.5px] sm:text-xs font-semibold text-slate-200 tabular-nums">
            {battingShortCode}: <span className="font-extrabold text-white">{runs}/{wickets}</span> ({formatBallsToOvers(balls)} / {maxOvers} OV)
            {typeof target === 'number' && target > 0 ? ` · TARGET: ${target}` : ''}
            {` · CRR: ${computedCrr}`}
            {typeof target === 'number' && target > 0 ? ` · RRR: ${computedRrr}` : ''}
          </div>
          <div className="flex justify-center">
            {typeof target === 'number' && target > 0 ? (
              <span className="inline-flex items-center rounded-full border border-rose-400/55 bg-rose-900/80 px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-wider text-rose-50 tabular-nums">
                REQUIRED: {computedRunsNeeded} RUNS FROM {computedBallsLeft} BALLS
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#F5B041]/45 bg-[#0b1320]/80 px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-wider text-[#F5B041] tabular-nums">
                1ST INNINGS · {lastOutcomeText.length > 42 ? `${lastOutcomeText.slice(0, 42)}…` : lastOutcomeText}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. CENTRAL STADIUM PITCH STAGE (3 Non-Overlapping Glowing Circular Markers + Partnership Pill) */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-3 py-2">
        <div className="mx-auto w-full max-w-xl flex flex-col items-center justify-center gap-4 sm:gap-5">
          {/* Upper Row: Striker (Left) & Non-Striker (Right) */}
          <div className="grid w-full grid-cols-2 gap-3 items-start">
            {/* STRIKER MARKER (Left) */}
            <div className="flex flex-col items-center text-center min-w-0">
              <div className="mb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-cyan-200 drop-shadow">
                STRIKER
              </div>
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-cyan-200/85 bg-[radial-gradient(circle_at_35%_30%,rgba(125,211,252,0.55),rgba(14,116,144,0.45)_68%,rgba(8,47,73,0.75))] shadow-[0_0_24px_rgba(56,189,248,0.65),inset_0_0_12px_rgba(255,255,255,0.35)]">
                <BatterSilhouette color="#E0F2FE" />
              </div>
              <div className="mt-1.5 font-display text-[11.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate max-w-full">
                {shortPlayerName(strikerName)}*{strikerStats ? ` · ${strikerStats.runs} (${strikerStats.balls})` : ''}
              </div>
              {strikerStats && (
                <div className="font-mono-num text-[9.5px] sm:text-[10px] font-semibold text-slate-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
                  SR: {calcSR(strikerStats.runs, strikerStats.balls)} · 4s: {strikerStats.fours} | 6s: {strikerStats.sixes}
                </div>
              )}
            </div>

            {/* NON-STRIKER MARKER (Right) */}
            <div className="flex flex-col items-center text-center min-w-0">
              <div className="mb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-200 drop-shadow">
                NON-STRIKER
              </div>
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-amber-200/85 bg-[radial-gradient(circle_at_35%_30%,rgba(253,224,71,0.52),rgba(180,83,9,0.42)_68%,rgba(69,26,3,0.72))] shadow-[0_0_24px_rgba(245,176,65,0.6),inset_0_0_12px_rgba(255,255,255,0.35)]">
                <BatterSilhouette color="#FEF3C7" />
              </div>
              <div className="mt-1.5 font-display text-[11.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate max-w-full">
                {shortPlayerName(nonStrikerName)}{nonStrikerStats ? ` · ${nonStrikerStats.runs} (${nonStrikerStats.balls})` : ''}
              </div>
              {nonStrikerStats && (
                <div className="font-mono-num text-[9.5px] sm:text-[10px] font-semibold text-slate-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
                  SR: {calcSR(nonStrikerStats.runs, nonStrikerStats.balls)} · 4s: {nonStrikerStats.fours} | 6s: {nonStrikerStats.sixes}
                </div>
              )}
            </div>
          </div>

          {/* Center-Bottom: Bowler Marker */}
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="mb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-200 drop-shadow">
              BOWLER
            </div>
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-emerald-200/85 bg-[radial-gradient(circle_at_35%_30%,rgba(110,231,183,0.52),rgba(15,118,110,0.48)_68%,rgba(4,47,46,0.78))] shadow-[0_0_24px_rgba(52,211,153,0.6),inset_0_0_12px_rgba(255,255,255,0.35)]">
              <BowlerSilhouette color="#D1FAE5" />
            </div>
            <div className="mt-1.5 font-display text-[11.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate max-w-full">
              {shortPlayerName(bowlerName)}
              {bowlerStats
                ? ` · ${formatBallsToOvers(bowlerStats.oversBalls)}-${bowlerStats.maidens}-${bowlerStats.runsConceded}-${bowlerStats.wickets}`
                : ''}
            </div>
            {bowlerStats && (
              <div className="font-mono-num text-[9.5px] sm:text-[10px] font-semibold text-slate-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
                ECON: {calcEcon(bowlerStats.runsConceded, bowlerStats.oversBalls)}
              </div>
            )}
          </div>

          {/* Live Partnership Pill underneath Bowler Marker */}
          <div className="rounded-full border border-white/20 bg-[#121923]/84 px-3 py-0.5 font-mono-num text-[10px] font-bold tracking-wider text-slate-100 backdrop-blur-sm shadow tabular-nums">
            {effectivePartnership}
          </div>

          {/* Pre-match START MATCH Button (shown before ball 1 while paused) */}
          {!embedded && balls === 0 && activeSpeed === 'PAUSED' && (onStartMatch || onSelectSpeed) && (
            <button
              type="button"
              data-unreal-start-match="true"
              onClick={() => {
                if (onStartMatch) onStartMatch();
                else onSelectSpeed?.('0.50X');
              }}
              className="gold-metallic-btn inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-6 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0D] shadow-[0_8px_24px_rgba(245,176,65,0.35)]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Match</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Live Simulation Control Row (Speed + Current Over Balls + Prev Over Summary) */}
      {!embedded && (balls > 0 || activeSpeed !== 'PAUSED') && onSelectSpeed && (
        <div
          data-unreal-live-controls="true"
          className="relative z-20 mx-auto w-full max-w-xl shrink-0 px-2 pb-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-[#0b1320]/88 px-2 py-1.5 backdrop-blur-md">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={activeSpeed === 'PAUSED' ? 'Resume simulation' : 'Pause simulation'}
                onClick={() => onSelectSpeed(activeSpeed === 'PAUSED' ? '0.50X' : 'PAUSED')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white"
              >
                {activeSpeed === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onSelectSpeed('0.50X')}
                className={`h-8 rounded-lg border px-2 font-mono-num text-[10.5px] font-extrabold ${
                  activeSpeed === '0.50X'
                    ? 'border-[#F5B041] bg-[#F5B041]/25 text-[#F5B041]'
                    : 'border-white/15 bg-white/5 text-slate-200'
                }`}
              >
                0.50x
              </button>
              <button
                type="button"
                onClick={() => onSelectSpeed('0.75X')}
                className={`h-8 rounded-lg border px-2 font-mono-num text-[10.5px] font-extrabold ${
                  activeSpeed === '0.75X' || activeSpeed === '1X'
                    ? 'border-[#38BDF8] bg-[#38BDF8]/25 text-[#BAE6FD]'
                    : 'border-white/15 bg-white/5 text-slate-200'
                }`}
              >
                1x
              </button>
              {onInstantResult && (
                <button
                  type="button"
                  onClick={onInstantResult}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F5B041] px-2.5 text-[10.5px] font-extrabold text-[#0B0B0D] whitespace-nowrap"
                >
                  <FastForward className="h-3 w-3" />
                  <span>Instant</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 min-w-0 ml-auto">
              <div className="flex items-center gap-1">
                {(currentOverBalls && currentOverBalls.length > 0 ? currentOverBalls : recentBalls).slice(-6).map((chip, i) => (
                  <span
                    key={`${chip.label}_${i}`}
                    className={`inline-flex h-6 min-w-[22px] items-center justify-center rounded-full px-1 font-mono-num text-[9.5px] font-extrabold tabular-nums ${
                      chip.isWicket
                        ? 'bg-rose-600 text-white'
                        : chip.isBoundary
                          ? 'bg-[#F5B041] text-[#0B0B0D]'
                          : 'border border-white/25 bg-white/10 text-white'
                    }`}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
              {previousOverSummary && (
                <span className="hidden sm:inline-flex font-mono-num text-[9.5px] font-semibold text-slate-300 whitespace-nowrap tabular-nums">
                  {previousOverSummary}
                </span>
              )}
            </div>
          </div>
          {previousOverSummary && (
            <div className="sm:hidden mt-0.5 text-right font-mono-num text-[9.5px] font-semibold text-slate-200 drop-shadow tabular-nums">
              {previousOverSummary}
            </div>
          )}
        </div>
      )}

      {/* 4. SINGLE COMPACT SWIPE-UP BOTTOM SHEET DRAWER (Minimized When Collapsed for Full Pitch View) */}
      <div
        data-unreal-bottom-sheet="true"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative z-20 mx-auto w-full max-w-xl shrink-0 px-2"
      >
        {/* Single Compact Drag Handle Bar */}
        <button
          type="button"
          data-unreal-drawer-handle="true"
          onClick={() => {
            const next = !drawerOpen;
            setDrawerOpen(next);
            if (next && activeNav === 'LIVE') setActiveNav('SQUADS');
            if (!next) setActiveNav('LIVE');
          }}
          className="mb-1 flex w-full items-center justify-center gap-1.5 rounded-t-xl border-t border-x border-white/20 bg-[#0d1522]/90 py-1.5 text-[10px] font-extrabold tracking-wider text-slate-100 backdrop-blur-md shadow"
        >
          {drawerOpen ? <ChevronDown className="h-3.5 w-3.5 text-[#F5B041]" /> : <ChevronUp className="h-3.5 w-3.5 text-[#F5B041]" />}
          <span>{drawerOpen ? 'COLLAPSE DRAWER' : 'SWIPE UP FOR LIVE STATS, SQUADS & GRAPH'}</span>
        </button>

        {/* Drawer Panel (Collapsed to 0px so pitch, Striker, Non-Striker & Bowler stay 100% clear) */}
        <div
          className={`bg-[#0b1320]/96 backdrop-blur-md shadow-[0_-10px_28px_rgba(0,0,0,0.55)] transition-all duration-200 overflow-hidden ${
            drawerOpen
              ? 'max-h-[42dvh] border-x border-t border-white/18 flex flex-col'
              : 'max-h-0 pointer-events-none'
          }`}
        >

          {/* Expanded Drawer Body */}
          {drawerOpen && (
            <div className="min-h-0 flex-1 overflow-y-auto neu-scroll p-3 text-xs space-y-3">
              {/* SQUADS */}
              {activeNav === 'SQUADS' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#38BDF8]/30 bg-white/5 p-2.5 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-[#38BDF8]">
                      {battingTeamName ?? battingShortCode} XI
                    </div>
                    {squadA.length > 0 ? (
                      squadA.map((p, i) => (
                        <div key={`${p}_${i}`} className="truncate text-[11px] font-semibold text-slate-100">
                          {p}
                        </div>
                      ))
                    ) : (
                      <div className="text-[11px] text-slate-300">{strikerName}, {nonStrikerName}</div>
                    )}
                  </div>
                  <div className="rounded-xl border border-[#F5B041]/30 bg-white/5 p-2.5 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-[#F5B041]">
                      {bowlingTeamName ?? bowlingShortCode} XI
                    </div>
                    {squadB.length > 0 ? (
                      squadB.map((p, i) => (
                        <div key={`${p}_${i}`} className="truncate text-[11px] font-semibold text-slate-100">
                          {p}
                        </div>
                      ))
                    ) : (
                      <div className="text-[11px] text-slate-300">{bowlerName}</div>
                    )}
                  </div>
                </div>
              )}

              {/* SCORECARD */}
              {activeNav === 'SCORECARD' && (
                <div className="space-y-3">
                  {battingScorecard.length > 0 && (
                    <table className="w-full text-[11px] font-mono-num tabular-nums">
                      <thead>
                        <tr className="border-b border-white/10 text-left text-[9.5px] uppercase text-slate-400">
                          <th className="pb-1 font-sans">Batter</th>
                          <th className="pb-1 text-right">R</th>
                          <th className="pb-1 text-right">B</th>
                          <th className="pb-1 text-right">4s</th>
                          <th className="pb-1 text-right">6s</th>
                          <th className="pb-1 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody>
                        {battingScorecard.map((b, i) => (
                          <tr key={`${b.name}_${i}`} className="border-b border-white/5">
                            <td className="py-1 font-sans font-semibold text-white truncate max-w-[140px]">
                              {b.name}{!b.out && b.balls > 0 ? '*' : ''}
                            </td>
                            <td className="py-1 text-right font-bold text-[#F5B041]">{b.runs}</td>
                            <td className="py-1 text-right text-slate-300">{b.balls}</td>
                            <td className="py-1 text-right text-slate-300">{b.fours}</td>
                            <td className="py-1 text-right text-slate-300">{b.sixes}</td>
                            <td className="py-1 text-right text-slate-300">{calcSR(b.runs, b.balls)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {bowlingScorecard.length > 0 && (
                    <table className="w-full text-[11px] font-mono-num tabular-nums">
                      <thead>
                        <tr className="border-b border-white/10 text-left text-[9.5px] uppercase text-slate-400">
                          <th className="pb-1 font-sans">Bowler</th>
                          <th className="pb-1 text-right">O</th>
                          <th className="pb-1 text-right">M</th>
                          <th className="pb-1 text-right">R</th>
                          <th className="pb-1 text-right">W</th>
                          <th className="pb-1 text-right">Econ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bowlingScorecard.map((bw, i) => (
                          <tr key={`${bw.name}_${i}`} className="border-b border-white/5">
                            <td className="py-1 font-sans font-semibold text-white truncate max-w-[140px]">
                              {bw.name}
                            </td>
                            <td className="py-1 text-right text-slate-300">{formatBallsToOvers(bw.oversBalls)}</td>
                            <td className="py-1 text-right text-slate-300">{bw.maidens}</td>
                            <td className="py-1 text-right text-slate-300">{bw.runsConceded}</td>
                            <td className="py-1 text-right font-bold text-[#38BDF8]">{bw.wickets}</td>
                            <td className="py-1 text-right text-slate-300">{calcEcon(bw.runsConceded, bw.oversBalls)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* FANTASY XI: Top Match Performers List */}
              {activeNav === 'FANTASY_XI' && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F5B041]">
                    Top Match Performers (Live Impact)
                  </div>
                  {fantasyPerformers.length > 0 ? (
                    fantasyPerformers.map((pf, idx) => (
                      <div
                        key={pf.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">
                            {idx + 1}. {pf.name}{' '}
                            <span className="text-[10px] text-slate-400">({pf.team})</span>
                          </div>
                          <div className="font-mono-num text-[10px] text-slate-300 tabular-nums">
                            {pf.detail}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-[#F5B041]/15 border border-[#F5B041]/40 px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[#F5B041] tabular-nums">
                          {Math.round(pf.points)} pts
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl bg-white/5 p-3 text-center text-slate-300">
                      Live performers appear once balls are bowled.
                    </div>
                  )}
                </div>
              )}

              {/* STATS: Win %, Run Graph, Speed Controls & Commentary Feed */}
              {activeNav === 'STATS' && (
                <div className="space-y-3">
                  {/* Winning Chances */}
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold">
                      <span style={{ color: battingColorHex }}>{battingShortCode} {effectiveWinPct}%</span>
                      <span style={{ color: bowlingColorHex }}>{bowlingShortCode} {100 - effectiveWinPct}%</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-white/10 flex">
                      <div style={{ width: `${effectiveWinPct}%`, backgroundColor: battingColorHex }} />
                      <div style={{ width: `${100 - effectiveWinPct}%`, backgroundColor: bowlingColorHex }} />
                    </div>
                  </div>

                  {/* Team Run Graph */}
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                      <span>Team Run Graph · {battingShortCode}</span>
                      <span className="font-mono-num text-[#F5B041]">{runs}/{wickets}</span>
                    </div>
                    <svg viewBox="0 0 360 110" className="w-full h-auto">
                      <line x1="26" y1="92" x2="348" y2="92" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                      <line x1="26" y1="12" x2="26" y2="92" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                      <polyline
                        fill="none"
                        stroke={battingColorHex}
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={cumulativeGraph
                          .map((p) => {
                            const x = 26 + (p.over / maxGraphOver) * 316;
                            const y = 90 - (p.total / maxGraphRuns) * 74;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' ')}
                      />
                      {cumulativeGraph
                        .filter((p) => p.wickets > 0)
                        .map((p, idx) => {
                          const x = 26 + (p.over / maxGraphOver) * 316;
                          const y = 90 - (p.total / maxGraphRuns) * 74;
                          return <circle key={idx} cx={x} cy={y} r="3.5" fill="#EF4444" stroke="#fff" strokeWidth="1" />;
                        })}
                      <text x="4" y="18" fill="#94a3b8" fontSize="9">{maxGraphRuns}</text>
                      <text x="10" y="94" fill="#94a3b8" fontSize="9">0</text>
                      <text x="320" y="106" fill="#94a3b8" fontSize="9">Ov {maxGraphOver}</text>
                    </svg>
                  </div>

                  {/* Speed Controls */}
                  {onSelectSpeed && (
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectSpeed(activeSpeed === 'PAUSED' ? '0.50X' : 'PAUSED')}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-[11px] font-bold text-white"
                        >
                          {activeSpeed === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                          <span>{activeSpeed === 'PAUSED' ? 'Resume' : 'Pause'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectSpeed('0.50X')}
                          className={`h-9 rounded-lg border px-2.5 font-mono-num text-[11px] font-extrabold ${
                            activeSpeed === '0.50X' ? 'border-[#F5B041] bg-[#F5B041]/25 text-[#F5B041]' : 'border-white/15 bg-white/5 text-slate-300'
                          }`}
                        >
                          0.50x
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectSpeed('0.75X')}
                          className={`h-9 rounded-lg border px-2.5 font-mono-num text-[11px] font-extrabold ${
                            activeSpeed === '0.75X' ? 'border-[#38BDF8] bg-[#38BDF8]/25 text-[#BAE6FD]' : 'border-white/15 bg-white/5 text-slate-300'
                          }`}
                        >
                          1x
                        </button>
                      </div>
                      {onInstantResult && (
                        <button
                          type="button"
                          onClick={onInstantResult}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#F5B041] px-3 text-[11px] font-extrabold text-[#0B0B0D]"
                        >
                          <FastForward className="h-3.5 w-3.5" />
                          <span>Instant Sim</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Commentary */}
                  {commentaryFeed.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[9.5px] font-bold uppercase text-slate-400">Latest Commentary</div>
                      {commentaryFeed.slice(0, 6).map((line, i) => (
                        <div key={i} className="rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200">
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. PINNED 5-TAB BOTTOM NAVIGATION BAR (≥44px Touch Targets) */}
      {!embedded && (
        <nav
          aria-label="Unreal Mode Match Navigation"
          data-unreal-bottom-nav="true"
          className="relative z-30 shrink-0 border-t border-white/15 bg-[#09111c]/98 px-1 pb-safe safe-area-pb"
        >
          <div className="mx-auto grid max-w-xl grid-cols-5">
            {([
              { id: 'LIVE', label: 'LIVE', Icon: Radio },
              { id: 'SQUADS', label: 'SQUADS', Icon: Users },
              { id: 'SCORECARD', label: 'SCORECARD', Icon: ClipboardList },
              { id: 'FANTASY_XI', label: 'FANTASY XI', Icon: Trophy },
              { id: 'STATS', label: 'STATS', Icon: BarChart3 },
            ] as const).map(({ id, label, Icon }) => {
              const active = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-unreal-nav={id}
                  onClick={() => handleSelectNav(id)}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[9.5px] font-extrabold tracking-wide transition-colors ${
                    active ? 'text-[#38BDF8]' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </section>
  );
};
