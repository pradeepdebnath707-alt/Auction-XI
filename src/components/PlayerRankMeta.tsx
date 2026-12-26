import React from 'react';
import {
  getOfficialAbilityTag,
  getPlayerRankProfile,
} from '../engine/ballResolutionEngine';
import { getMemeClassByName } from '../engine/memePlayers';
import { Player, RankTierCode } from '../engine/types';

export type StatsViewMode = '2026' | 'CAREER';

const RANK_BADGE_CLASSES: Record<RankTierCode, string> = {
  S: 'rank-badge-s',
  A: 'rank-badge-a',
  B: 'rank-badge-b',
  C: 'rank-badge-c',
};

export const RankOvrPill: React.FC<{
  player: Player;
  showTitle?: boolean;
  compact?: boolean;
  showOvrMode?: boolean;
  playerRatings?: Record<string, number>;
}> = ({ player, showTitle = false, compact = false, showOvrMode = false, playerRatings }) => {
  const profile = getPlayerRankProfile(player);
  const officialTag = getOfficialAbilityTag(player);
  const tier = player.rank ?? player.rankTier ?? profile.rankTier;
  const displayTier = player.customClassLabel ?? tier;
  const memeClass = player.isMemePlayer ? getMemeClassByName(player.name) : null;
  const ovr =
    playerRatings?.[player.id] ??
    player.currentFranchiseOVR ??
    player.ovr ??
    profile.ovr;
  const title = officialTag?.title ?? '';
  const badgeClass =
    player.customClassLabel === 'D'
      ? 'border border-slate-500/60 bg-slate-800/85 text-slate-300'
      : RANK_BADGE_CLASSES[tier] ?? RANK_BADGE_CLASSES.C;
  const ovrModeLabel = showOvrMode ? player.ovrModeLabel : undefined;

  return (
    <span className="inline-flex flex-nowrap items-center gap-1.5 shrink-0">
      <span
        data-live-ovr={ovr}
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${
          compact ? 'text-[9px] lg:text-[10px]' : 'text-[11px]'
        } ${badgeClass}`}
      >
        {memeClass ? (
          <>
            <span>Class {memeClass}</span>
            <span className="opacity-70">·</span>
            <span>OVR {ovr}</span>
          </>
        ) : compact ? (
          <>
            <span className="lg:hidden">{displayTier} · {ovr}</span>
            <span className="hidden lg:inline">
              {player.customClassLabel ? `CLASS ${displayTier}` : `RANK ${displayTier}`} · OVR {ovr}
            </span>
          </>
        ) : (
          <>
            <span>{player.customClassLabel ? `CLASS ${displayTier}` : `RANK ${displayTier}`}</span>
            <span className="opacity-70">·</span>
            <span>OVR {ovr}</span>
          </>
        )}
      </span>
      {ovrModeLabel && !player.isMemePlayer && (
        <span
          data-ovr-mode-badge="true"
          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono-num font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${
            player.ovrMode === 'PEAK'
              ? 'border-[#FDE047]/65 bg-[#F5B82E]/20 text-[#FDE047]'
              : player.ovrMode === 'AVG'
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
          } ${compact ? 'text-[8px] lg:text-[9px]' : 'text-[9.5px]'}`}
        >
          {ovrModeLabel}
        </span>
      )}
      {showTitle && title && !player.isMemePlayer && (
        <span
          className={`rounded-md border border-purple-400/25 bg-[#191130]/90 px-2 py-0.5 font-semibold text-purple-200 ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          {title}
        </span>
      )}
    </span>
  );
};

export function getPlayerDisplayStatLines(
  player: Player,
  statsView: StatsViewMode,
): Array<{ label: string; value: string }> {
  // Meme players never display fake/default past career records
  if (player.isMemePlayer) {
    if (statsView === '2026') return [];
    const c = player.careerSaveStats;
    if (!c || c.matches <= 0) return [];
  }

  if (statsView === 'CAREER') {
    const c = player.careerSaveStats;
    const matches = c?.matches ?? 0;
    const runs = c?.runs ?? 0;
    const balls = c?.balls ?? 0;
    const sr = balls > 0 ? ((runs / balls) * 100).toFixed(1) : '0.0';
    const wickets = c?.wickets ?? 0;
    const overs = c && c.oversBalls > 0 ? c.oversBalls / 6 : 0;
    const econ = overs > 0 ? (c!.runsConceded / overs).toFixed(2) : '0.00';

    if (player.role === 'BOWL') {
      return [
        { label: 'Seasons', value: String(c?.seasonsPlayed ?? 0) },
        { label: 'Matches', value: String(matches) },
        { label: 'Wickets', value: String(wickets) },
        { label: 'Economy', value: econ },
      ];
    }
    if (player.role === 'WK') {
      return [
        { label: 'Seasons', value: String(c?.seasonsPlayed ?? 0) },
        { label: 'Matches', value: String(matches) },
        { label: 'Runs', value: String(runs) },
        { label: 'Strike Rate', value: sr },
        { label: 'Dismissals', value: String((c?.catches ?? 0) + (c?.stumpings ?? 0)) },
      ];
    }
    if (player.role === 'AR') {
      return [
        { label: 'Seasons', value: String(c?.seasonsPlayed ?? 0) },
        { label: 'Matches', value: String(matches) },
        { label: 'Runs', value: String(runs) },
        { label: 'Wickets', value: String(wickets) },
        { label: 'Economy', value: econ },
      ];
    }
    return [
      { label: 'Seasons', value: String(c?.seasonsPlayed ?? 0) },
      { label: 'Matches', value: String(matches) },
      { label: 'Runs', value: String(runs) },
      { label: 'Strike Rate', value: sr },
      { label: 'High Score', value: String(c?.highestScore ?? 0) },
    ];
  }

  const s = player.base2026Stats ?? player.publicStats;
  if (!s || (s.matches === undefined && s.runs === undefined && s.wickets === undefined)) {
    return [];
  }
  const matches = s.matches ?? 0;
  const runs = s.runs ?? 0;
  const wickets = s.wickets ?? 0;
  const computedAvg =
    s.average !== undefined
      ? s.average
      : player.role === 'BOWL'
        ? wickets > 0
          ? Math.round(((matches * 26) / wickets) * 10) / 10
          : 0
        : Math.round((runs / Math.max(1, matches * 0.85)) * 10) / 10;

  const matchesLine = { label: 'MATCHES', value: String(matches) };
  if (player.role === 'BAT') {
    return [
      matchesLine,
      { label: 'RUNS', value: String(runs) },
      { label: 'SR', value: (s.strikeRate ?? 0).toFixed(1) },
      { label: 'AVG', value: computedAvg.toFixed(1) },
    ];
  }
  if (player.role === 'BOWL') {
    return [
      matchesLine,
      { label: 'WKTS', value: String(wickets) },
      { label: 'ECON', value: (s.economy ?? 0).toFixed(2) },
      { label: 'AVG', value: computedAvg.toFixed(1) },
    ];
  }
  if (player.role === 'WK') {
    return [
      matchesLine,
      { label: 'RUNS', value: String(runs) },
      { label: 'SR', value: (s.strikeRate ?? 0).toFixed(1) },
      { label: 'AVG', value: computedAvg.toFixed(1) },
    ];
  }
  return [
    matchesLine,
    { label: 'RUNS', value: String(runs) },
    { label: 'SR', value: (s.strikeRate ?? 0).toFixed(1) },
    { label: 'WKTS', value: String(wickets) },
    { label: 'ECON', value: (s.economy ?? 0).toFixed(2) },
  ];
}
