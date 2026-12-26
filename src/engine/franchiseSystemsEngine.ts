import {
  Franchise,
  FranchiseLegacyVault,
  LegacyPairTotals,
  LegacyPlayerTotals,
  MatchFixture,
  Player,
  SeasonOvrChange,
  SeasonSquadAudit,
} from './types';
import { computeSeasonPerformanceScores } from './careerEngine';

export const MAX_LIVING_OVR_DELTA = 7;

export function createEmptyLegacyVault(franchiseId: string): FranchiseLegacyVault {
  return {
    franchiseId,
    seasonsTracked: [],
    allTimePlayers: {},
    allTimePairs: {},
    currentSeasonPlayers: {},
    currentSeasonPairs: {},
  };
}

function isSpinBowler(p: { bowlingStyle?: string; role?: string }): boolean {
  const s = (p.bowlingStyle ?? '').toUpperCase();
  return (
    s.includes('SPIN') ||
    s.includes('LEG') ||
    s.includes('OFF') ||
    s.includes('ORTHODOX') ||
    s.includes('CHINAMAN') ||
    s.includes('LB') ||
    s.includes('OB') ||
    s.includes('SLA')
  );
}

function isPaceBowler(p: { bowlingStyle?: string; role?: string }): boolean {
  const s = (p.bowlingStyle ?? '').toUpperCase();
  if (isSpinBowler(p)) return false;
  return (
    s.includes('FAST') ||
    s.includes('PACE') ||
    s.includes('MEDIUM') ||
    s.includes('RF') ||
    s.includes('LF') ||
    s.includes('RMF') ||
    p.role === 'BOWL'
  );
}

function makePairKey(aId: string, bId: string, category: 'BATTING' | 'SPIN' | 'PACE'): string {
  const [x, y] = aId < bId ? [aId, bId] : [bId, aId];
  return `${category}:${x}:${y}`;
}

function addPlayerStat(
  target: Record<string, LegacyPlayerTotals>,
  data: {
    playerId: string;
    playerName: string;
    role: string;
    year: number;
    runs: number;
    balls: number;
    fifties: number;
    hundreds: number;
    wickets: number;
    ballsBowled: number;
    runsConceded: number;
    mvpPoints: number;
    matchPlayed: boolean;
  },
) {
  const prev: LegacyPlayerTotals = target[data.playerId] ?? {
    playerId: data.playerId,
    playerName: data.playerName,
    role: data.role,
    matches: 0,
    runs: 0,
    balls: 0,
    fifties: 0,
    hundreds: 0,
    wickets: 0,
    ballsBowled: 0,
    runsConceded: 0,
    bestBowlingWkts: 0,
    bestBowlingRuns: 999,
    mvpPoints: 0,
    lastYear: data.year,
  };

  let bestWkts = prev.bestBowlingWkts;
  let bestRuns = prev.bestBowlingRuns;
  if (
    data.wickets > bestWkts ||
    (data.wickets === bestWkts && data.wickets > 0 && data.runsConceded < bestRuns)
  ) {
    bestWkts = data.wickets;
    bestRuns = data.runsConceded;
  }

  target[data.playerId] = {
    ...prev,
    playerName: data.playerName,
    role: data.role,
    matches: prev.matches + (data.matchPlayed ? 1 : 0),
    runs: prev.runs + data.runs,
    balls: prev.balls + data.balls,
    fifties: prev.fifties + data.fifties,
    hundreds: prev.hundreds + data.hundreds,
    wickets: prev.wickets + data.wickets,
    ballsBowled: prev.ballsBowled + data.ballsBowled,
    runsConceded: prev.runsConceded + data.runsConceded,
    bestBowlingWkts: bestWkts,
    bestBowlingRuns: bestRuns,
    mvpPoints: Math.round((prev.mvpPoints + data.mvpPoints) * 10) / 10,
    lastYear: Math.max(prev.lastYear, data.year),
  };
}

function addPairStat(
  target: Record<string, LegacyPairTotals>,
  params: {
    category: 'BATTING' | 'SPIN' | 'PACE';
    aId: string;
    aName: string;
    bId: string;
    bName: string;
    runs: number;
    balls: number;
    wickets: number;
    runsConceded: number;
    ballsBowled: number;
  },
) {
  if (params.aId === params.bId) return;
  const key = makePairKey(params.aId, params.bId, params.category);
  const prev: LegacyPairTotals = target[key] ?? {
    key,
    category: params.category,
    playerAId: params.aId < params.bId ? params.aId : params.bId,
    playerAName: params.aId < params.bId ? params.aName : params.bName,
    playerBId: params.aId < params.bId ? params.bId : params.aId,
    playerBName: params.aId < params.bId ? params.bName : params.aName,
    matches: 0,
    partnershipRuns: 0,
    partnershipBalls: 0,
    combinedWickets: 0,
    combinedRunsConceded: 0,
    combinedBallsBowled: 0,
  };
  target[key] = {
    ...prev,
    matches: prev.matches + 1,
    partnershipRuns: prev.partnershipRuns + params.runs,
    partnershipBalls: prev.partnershipBalls + params.balls,
    combinedWickets: prev.combinedWickets + params.wickets,
    combinedRunsConceded: prev.combinedRunsConceded + params.runsConceded,
    combinedBallsBowled: prev.combinedBallsBowled + params.ballsBowled,
  };
}

/**
 * Computes current-season franchise legacy stats and pairs from completed fixtures,
 * and merges into the 50-year cumulative vault if that season year hasn't been committed yet.
 */
export function buildOrUpdateLegacyVault(
  existingVault: FranchiseLegacyVault | null | undefined,
  franchise: Franchise,
  fixtures: MatchFixture[],
  currentYear: number,
  commitSeasonToAllTime: boolean,
): FranchiseLegacyVault {
  const base =
    existingVault && existingVault.franchiseId === franchise.id
      ? existingVault
      : createEmptyLegacyVault(franchise.id);

  const playerLookup = new Map<string, Player>();
  for (const s of franchise.squad) playerLookup.set(s.player.id, s.player);

  const seasonPlayers: Record<string, LegacyPlayerTotals> = {};
  const seasonPairs: Record<string, LegacyPairTotals> = {};

  for (const fx of fixtures) {
    if (!fx.completed) continue;
    if (fx.homeFranchiseId !== franchise.id && fx.awayFranchiseId !== franchise.id) continue;
    const inningsList = [fx.innings1, fx.innings2, fx.innings3, fx.innings4].filter(
      (i): i is NonNullable<typeof i> => Boolean(i),
    );
    const seenInMatch = new Set<string>();

    for (const inn of inningsList) {
      if (inn.battingFranchiseId === franchise.id) {
        const openers = inn.battingCard.slice(0, 2);
        if (openers.length === 2) {
          addPairStat(seasonPairs, {
            category: 'BATTING',
            aId: openers[0].playerId,
            aName: openers[0].name,
            bId: openers[1].playerId,
            bName: openers[1].name,
            runs: openers[0].runs + openers[1].runs,
            balls: openers[0].balls + openers[1].balls,
            wickets: 0,
            runsConceded: 0,
            ballsBowled: 0,
          });
        }
        for (const bat of inn.battingCard) {
          const played = bat.balls > 0 || bat.out || !seenInMatch.has(bat.playerId);
          const firstSeen = !seenInMatch.has(bat.playerId);
          seenInMatch.add(bat.playerId);
          const mvp = bat.runs * 1.0 + bat.fours * 0.5 + bat.sixes * 1.5;
          addPlayerStat(seasonPlayers, {
            playerId: bat.playerId,
            playerName: bat.name,
            role: bat.role,
            year: currentYear,
            runs: bat.runs,
            balls: bat.balls,
            fifties: bat.runs >= 50 && bat.runs < 100 ? 1 : 0,
            hundreds: bat.runs >= 100 ? 1 : 0,
            wickets: 0,
            ballsBowled: 0,
            runsConceded: 0,
            mvpPoints: mvp,
            matchPlayed: firstSeen && played,
          });
        }
      }

      if (inn.bowlingFranchiseId === franchise.id) {
        const activeBowlers = inn.bowlingCard.filter((bw) => bw.oversBalls > 0);
        const spinners = activeBowlers.filter((bw) =>
          isSpinBowler({
            bowlingStyle: playerLookup.get(bw.playerId)?.bowlingStyle,
            role: bw.role,
          }),
        );
        const pacers = activeBowlers.filter((bw) =>
          isPaceBowler({
            bowlingStyle: playerLookup.get(bw.playerId)?.bowlingStyle,
            role: bw.role,
          }),
        );
        if (spinners.length >= 2) {
          const top2 = [...spinners].sort((a, b) => b.oversBalls - a.oversBalls).slice(0, 2);
          addPairStat(seasonPairs, {
            category: 'SPIN',
            aId: top2[0].playerId,
            aName: top2[0].name,
            bId: top2[1].playerId,
            bName: top2[1].name,
            runs: 0,
            balls: 0,
            wickets: top2[0].wickets + top2[1].wickets,
            runsConceded: top2[0].runsConceded + top2[1].runsConceded,
            ballsBowled: top2[0].oversBalls + top2[1].oversBalls,
          });
        }
        if (pacers.length >= 2) {
          const top2 = [...pacers].sort((a, b) => b.oversBalls - a.oversBalls).slice(0, 2);
          addPairStat(seasonPairs, {
            category: 'PACE',
            aId: top2[0].playerId,
            aName: top2[0].name,
            bId: top2[1].playerId,
            bName: top2[1].name,
            runs: 0,
            balls: 0,
            wickets: top2[0].wickets + top2[1].wickets,
            runsConceded: top2[0].runsConceded + top2[1].runsConceded,
            ballsBowled: top2[0].oversBalls + top2[1].oversBalls,
          });
        }

        for (const bw of inn.bowlingCard) {
          const firstSeen = !seenInMatch.has(bw.playerId);
          seenInMatch.add(bw.playerId);
          const mvp = bw.wickets * 14 + (bw.dotsBowled ?? 0) * 0.5;
          addPlayerStat(seasonPlayers, {
            playerId: bw.playerId,
            playerName: bw.name,
            role: bw.role,
            year: currentYear,
            runs: 0,
            balls: 0,
            fifties: 0,
            hundreds: 0,
            wickets: bw.wickets,
            ballsBowled: bw.oversBalls,
            runsConceded: bw.runsConceded,
            mvpPoints: mvp,
            matchPlayed: firstSeen && bw.oversBalls > 0,
          });
        }
      }
    }
  }

  let nextAllTimePlayers = { ...base.allTimePlayers };
  let nextAllTimePairs = { ...base.allTimePairs };
  let nextSeasons = [...base.seasonsTracked];

  if (commitSeasonToAllTime && !nextSeasons.includes(currentYear)) {
    nextSeasons.push(currentYear);
    for (const sp of Object.values(seasonPlayers)) {
      const prev = nextAllTimePlayers[sp.playerId];
      if (!prev) {
        nextAllTimePlayers[sp.playerId] = { ...sp };
      } else {
        const betterBest =
          sp.bestBowlingWkts > prev.bestBowlingWkts ||
          (sp.bestBowlingWkts === prev.bestBowlingWkts &&
            sp.bestBowlingWkts > 0 &&
            sp.bestBowlingRuns < prev.bestBowlingRuns);
        nextAllTimePlayers[sp.playerId] = {
          ...prev,
          playerName: sp.playerName,
          role: sp.role,
          matches: prev.matches + sp.matches,
          runs: prev.runs + sp.runs,
          balls: prev.balls + sp.balls,
          fifties: prev.fifties + sp.fifties,
          hundreds: prev.hundreds + sp.hundreds,
          wickets: prev.wickets + sp.wickets,
          ballsBowled: prev.ballsBowled + sp.ballsBowled,
          runsConceded: prev.runsConceded + sp.runsConceded,
          bestBowlingWkts: betterBest ? sp.bestBowlingWkts : prev.bestBowlingWkts,
          bestBowlingRuns: betterBest ? sp.bestBowlingRuns : prev.bestBowlingRuns,
          mvpPoints: Math.round((prev.mvpPoints + sp.mvpPoints) * 10) / 10,
          lastYear: Math.max(prev.lastYear, sp.lastYear),
        };
      }
    }
    for (const pr of Object.values(seasonPairs)) {
      const prev = nextAllTimePairs[pr.key];
      if (!prev) {
        nextAllTimePairs[pr.key] = { ...pr };
      } else {
        nextAllTimePairs[pr.key] = {
          ...prev,
          matches: prev.matches + pr.matches,
          partnershipRuns: prev.partnershipRuns + pr.partnershipRuns,
          partnershipBalls: prev.partnershipBalls + pr.partnershipBalls,
          combinedWickets: prev.combinedWickets + pr.combinedWickets,
          combinedRunsConceded: prev.combinedRunsConceded + pr.combinedRunsConceded,
          combinedBallsBowled: prev.combinedBallsBowled + pr.combinedBallsBowled,
        };
      }
    }
  }

  return {
    franchiseId: franchise.id,
    seasonsTracked: nextSeasons,
    allTimePlayers: nextAllTimePlayers,
    allTimePairs: nextAllTimePairs,
    currentSeasonPlayers: seasonPlayers,
    currentSeasonPairs: seasonPairs,
  };
}

export interface LegacyVaultView {
  scope: 'SEASON' | 'ALL_TIME';
  hasRecords: boolean;
  seasonsArchivedCount: number;
  mostRuns: LegacyPlayerTotals | null;
  mostWickets: LegacyPlayerTotals | null;
  bestEconomy: LegacyPlayerTotals | null;
  bestAllRounderMvp: LegacyPlayerTotals | null;
  mostMatches: LegacyPlayerTotals | null;
  bestBattingPair: LegacyPairTotals | null;
  bestSpinPair: LegacyPairTotals | null;
  bestPacePair: LegacyPairTotals | null;
  topBatters: LegacyPlayerTotals[];
  topBowlers: LegacyPlayerTotals[];
  leaderboardByRuns: LegacyPlayerTotals[];
  leaderboardByWickets: LegacyPlayerTotals[];
  leaderboardByEconomy: LegacyPlayerTotals[];
  leaderboardByMvp: LegacyPlayerTotals[];
}

export function computeLegacyVaultView(
  vault: FranchiseLegacyVault,
  scope: 'SEASON' | 'ALL_TIME',
): LegacyVaultView {
  // Strict data separation: ALL_TIME never silently falls back to unarchived current-season data.
  const isAllTime = scope === 'ALL_TIME';
  const playersMap = isAllTime ? vault.allTimePlayers : vault.currentSeasonPlayers;
  const pairsMap = isAllTime ? vault.allTimePairs : vault.currentSeasonPairs;

  const players = Object.values(playersMap);
  const pairs = Object.values(pairsMap);

  const byRuns = [...players].sort(
    (a, b) => b.runs - a.runs || b.mvpPoints - a.mvpPoints,
  );
  const byWkts = [...players].sort((a, b) => {
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    return a.runsConceded - b.runsConceded;
  });
  const byEcon = [...players]
    .filter((p) => p.ballsBowled >= 6)
    .sort((a, b) => {
      const econA = (a.runsConceded / a.ballsBowled) * 6;
      const econB = (b.runsConceded / b.ballsBowled) * 6;
      if (Math.abs(econA - econB) > 0.0001) return econA - econB;
      return b.wickets - a.wickets;
    });
  const byMvp = [...players].sort((a, b) => b.mvpPoints - a.mvpPoints);
  const byMatches = [...players].sort(
    (a, b) => b.matches - a.matches || b.mvpPoints - a.mvpPoints,
  );

  const bestBattingPair =
    pairs
      .filter((p) => p.category === 'BATTING')
      .sort(
        (a, b) =>
          b.partnershipRuns / Math.max(1, b.matches) -
          a.partnershipRuns / Math.max(1, a.matches),
      )[0] ?? null;

  const sortBowlPair = (a: LegacyPairTotals, b: LegacyPairTotals) => {
    if (b.combinedWickets !== a.combinedWickets) return b.combinedWickets - a.combinedWickets;
    const econA = a.combinedBallsBowled > 0 ? (a.combinedRunsConceded / a.combinedBallsBowled) * 6 : 99;
    const econB = b.combinedBallsBowled > 0 ? (b.combinedRunsConceded / b.combinedBallsBowled) * 6 : 99;
    return econA - econB;
  };
  const bestSpinPair = pairs.filter((p) => p.category === 'SPIN').sort(sortBowlPair)[0] ?? null;
  const bestPacePair = pairs.filter((p) => p.category === 'PACE').sort(sortBowlPair)[0] ?? null;

  return {
    scope,
    hasRecords: players.length > 0,
    seasonsArchivedCount: vault.seasonsTracked.length,
    mostRuns: byRuns[0]?.runs > 0 ? byRuns[0] : null,
    mostWickets: byWkts[0]?.wickets > 0 ? byWkts[0] : null,
    bestEconomy: byEcon[0] ?? null,
    bestAllRounderMvp: byMvp[0] ?? null,
    mostMatches: byMatches[0] ?? null,
    bestBattingPair,
    bestSpinPair,
    bestPacePair,
    topBatters: byRuns.slice(0, 5),
    topBowlers: byWkts.slice(0, 5),
    leaderboardByRuns: byRuns.filter((p) => p.runs > 0 || p.balls > 0),
    leaderboardByWickets: byWkts.filter((p) => p.wickets > 0 || p.ballsBowled > 0),
    leaderboardByEconomy: byEcon,
    leaderboardByMvp: byMvp,
  };
}

/**
 * System 5: Captaincy Chemistry Bonus based on consecutive seasons as captain.
 */
export interface CaptainChemistryStatus {
  tenureYears: number;
  clutchBonus: 0 | 1 | 2;
  badgeLabel: string | null;
  description: string;
}

export function getCaptainChemistryBonus(tenureYears = 1): CaptainChemistryStatus {
  const safeTenure = Math.max(1, Math.floor(tenureYears));
  if (safeTenure >= 3) {
    return {
      tenureYears: safeTenure,
      clutchBonus: 2,
      badgeLabel: 'CAPTAIN CHEMISTRY +2',
      description: 'Peak leadership: +2 clutch boost in tight chases & knockouts',
    };
  }
  if (safeTenure === 2) {
    return {
      tenureYears: safeTenure,
      clutchBonus: 1,
      badgeLabel: 'CAPTAIN CHEMISTRY +1',
      description: 'Established leader: +1 clutch boost in tight chases & knockouts',
    };
  }
  return {
    tenureYears: safeTenure,
    clutchBonus: 0,
    badgeLabel: null,
    description: 'Year 1 baseline leadership',
  };
}

export function syncCaptainTenure(
  franchise: Franchise,
  nextCaptainId: string | null,
): Franchise {
  if (!nextCaptainId) {
    return { ...franchise, captainId: null, captainTenureYears: 0, lastCaptainId: null };
  }
  if (franchise.lastCaptainId === nextCaptainId || franchise.captainId === nextCaptainId) {
    return {
      ...franchise,
      captainId: nextCaptainId,
      lastCaptainId: nextCaptainId,
      captainTenureYears: Math.max(1, franchise.captainTenureYears ?? 1),
    };
  }
  return {
    ...franchise,
    captainId: nextCaptainId,
    lastCaptainId: nextCaptainId,
    captainTenureYears: 1,
  };
}

export function advanceCaptainTenureEndOfSeason(franchise: Franchise): Franchise {
  if (!franchise.captainId) return franchise;
  const sameCaptain =
    !franchise.lastCaptainId || franchise.lastCaptainId === franchise.captainId;
  return {
    ...franchise,
    lastCaptainId: franchise.captainId,
    captainTenureYears: sameCaptain
      ? Math.max(1, franchise.captainTenureYears ?? 1) + 1
      : 1,
  };
}

/**
 * System 4 & 6: Dynamic Living OVR updates (keeping base2026Stats/yearlyRatings immutable)
 * and End-of-Season Squad Audit card generation.
 */
export function getEffectivePlayerOvr(
  player: Player,
  playerRatings?: Record<string, number>,
): number {
  return playerRatings?.[player.id] ?? player.currentFranchiseOVR ?? player.ovr ?? 72;
}

export function resolveLiveOvr(
  player: Player,
  playerRatings?: Record<string, number>,
): number {
  return getEffectivePlayerOvr(player, playerRatings);
}

export function extractPlayerRatingsMap(
  franchises: Franchise[],
  existing: Record<string, number> = {},
): Record<string, number> {
  const next: Record<string, number> = { ...existing };
  for (const fr of franchises) {
    for (const slot of fr.squad) {
      const p = slot.player;
      next[p.id] = p.currentFranchiseOVR ?? existing[p.id] ?? p.ovr ?? 72;
    }
  }
  return next;
}

export function applyPlayerRatingsMap(
  franchises: Franchise[],
  playerRatings?: Record<string, number>,
): Franchise[] {
  if (!playerRatings || Object.keys(playerRatings).length === 0) return franchises;
  return franchises.map((fr) => ({
    ...fr,
    squad: fr.squad.map((slot) => {
      const live = playerRatings[slot.player.id];
      if (live === undefined || slot.player.currentFranchiseOVR === live) return slot;
      return {
        ...slot,
        player: {
          ...slot.player,
          currentFranchiseOVR: live,
        },
      };
    }),
  }));
}

export function applySeasonLivingOvrAndAudit(
  franchises: Franchise[],
  fixtures: MatchFixture[],
  userFranchiseId: string,
  completedYear: number,
  existingPlayerRatings: Record<string, number> = {},
): {
  franchises: Franchise[];
  userAudit: SeasonSquadAudit;
  changesByPlayerId: Record<string, SeasonOvrChange>;
  playerRatings: Record<string, number>;
} {
  const perfMap = computeSeasonPerformanceScores(franchises, fixtures);
  const teamMatchesMap: Record<string, number> = {};
  for (const fx of fixtures) {
    if (!fx.completed) continue;
    teamMatchesMap[fx.homeFranchiseId] = (teamMatchesMap[fx.homeFranchiseId] ?? 0) + 1;
    teamMatchesMap[fx.awayFranchiseId] = (teamMatchesMap[fx.awayFranchiseId] ?? 0) + 1;
  }

  const changesByPlayerId: Record<string, SeasonOvrChange> = {};
  let userChanges: SeasonOvrChange[] = [];

  const nextFranchises = franchises.map((fr) => {
    const teamGames = teamMatchesMap[fr.id] ?? 0;
    const frChanges: SeasonOvrChange[] = [];

    const nextSquad = fr.squad.map((slot) => {
      const p = slot.player;
      const baseEraOvr = p.baseEraOvr ?? p.ovr ?? 72;
      const prevLiving = p.currentFranchiseOVR ?? baseEraOvr;
      const perf = perfMap[p.id];
      const matchesPlayed = perf?.matches ?? 0;
      const formScore = perf?.seasonScore ?? 0;
      const mvp = perf?.impactPoints ?? 0;
      const runs = perf?.runs ?? 0;
      const wickets = perf?.wickets ?? 0;

      let delta = 0;
      let reason: SeasonOvrChange['reason'] = 'STEADY';
      let note = 'Consistent season output';

      const benchThreshold = teamGames >= 4 ? Math.max(1, Math.floor(teamGames * 0.25)) : 1;
      if (teamGames >= 2 && matchesPlayed < benchThreshold) {
        delta = matchesPlayed === 0 ? -2 : -1;
        reason = 'BENCH_RUST';
        note = `${delta} OVR Bench Rust — Consider Playing or Trading`;
      } else if (matchesPlayed > 0) {
        if (formScore >= 78 || mvp >= 160 || runs >= 220 || wickets >= 10) {
          delta = 4;
          reason = 'HOT_FORM';
          note = 'MVP-Caliber Breakout Season';
        } else if (formScore >= 62 || mvp >= 110 || runs >= 140 || wickets >= 7) {
          delta = 3;
          reason = 'HOT_FORM';
          note = 'Breakout Season';
        } else if (formScore >= 46 || mvp >= 75 || runs >= 90 || wickets >= 4) {
          delta = 2;
          reason = 'HOT_FORM';
          note = 'Strong Campaign';
        } else if (formScore >= 32 || mvp >= 45) {
          delta = 1;
          reason = 'HOT_FORM';
          note = 'Solid Form Boost';
        } else if (formScore < 12 && matchesPlayed >= 2) {
          delta = -3;
          reason = 'COLD_FORM';
          note = 'Severe Form Slump';
        } else if (formScore < 20 && matchesPlayed >= 2) {
          delta = -2;
          reason = 'COLD_FORM';
          note = 'Poor Form';
        } else if (formScore < 26 && matchesPlayed >= 2) {
          delta = -1;
          reason = 'COLD_FORM';
          note = 'Below-Par Output';
        }
      }

      const clampedNext = Math.max(
        Math.max(55, baseEraOvr - MAX_LIVING_OVR_DELTA),
        Math.min(99, baseEraOvr + MAX_LIVING_OVR_DELTA, prevLiving + delta),
      );
      const actualDelta = clampedNext - prevLiving;

      const change: SeasonOvrChange = {
        playerId: p.id,
        playerName: p.name,
        role: p.role,
        previousOvr: prevLiving,
        newOvr: clampedNext,
        delta: actualDelta,
        reason,
        note:
          actualDelta === 0 && reason === 'BENCH_RUST'
            ? 'At OVR floor — Bench Rust alert'
            : reason === 'BENCH_RUST'
              ? `${actualDelta} OVR Bench Rust — Consider Playing or Trading`
              : note,
        matchesPlayed,
        teamMatches: teamGames,
      };
      changesByPlayerId[p.id] = change;
      frChanges.push(change);

      // NEVER mutate base2026Stats or yearlyRatings — only update living OVR field
      return {
        ...slot,
        player: {
          ...p,
          baseEraOvr,
          currentFranchiseOVR: clampedNext,
        },
      };
    });

    if (fr.id === userFranchiseId) {
      userChanges = frChanges;
    }

    return advanceCaptainTenureEndOfSeason({
      ...fr,
      squad: nextSquad,
    });
  });

  const risers = [...userChanges]
    .filter((c) => c.delta > 0)
    .sort((a, b) => b.delta - a.delta || b.newOvr - a.newOvr);
  const droppers = [...userChanges]
    .filter((c) => c.delta < 0 && c.reason !== 'BENCH_RUST')
    .sort((a, b) => a.delta - b.delta || a.newOvr - b.newOvr);
  const allDroppers = [...userChanges]
    .filter((c) => c.delta < 0)
    .sort((a, b) => a.delta - b.delta);
  const benchAlerts = [...userChanges]
    .filter((c) => c.reason === 'BENCH_RUST')
    .sort((a, b) => a.matchesPlayed - b.matchesPlayed || a.delta - b.delta);

  const playerRatings = extractPlayerRatingsMap(nextFranchises, existingPlayerRatings);

  return {
    franchises: nextFranchises,
    changesByPlayerId,
    playerRatings,
    userAudit: {
      year: completedYear,
      biggestRiser: risers[0] ?? null,
      biggestDropper: droppers[0] ?? allDroppers[0] ?? null,
      unusedBenchAlert: benchAlerts[0] ?? null,
      allChanges: userChanges,
    },
  };
}
