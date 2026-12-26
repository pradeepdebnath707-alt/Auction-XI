import {
  addCr,
  roundCr,
  subCr,
} from './auctionEngine';
import { getPlayerRankProfile } from './ballResolutionEngine';
import { computePlayerStarRating } from './botBidderAI';
import { assignHomePitchesToFranchises } from './pitchDatabase';
import {
  buildDynamicBalancedDeck,
  filterAndDeduplicatePlayers,
  generateDomesticRookiePlayer,
  generateSeasonalRookieBatch,
  initializePlayerMetadata,
  loadCuratedPlayers,
} from './playerLoader';
import { generateLeagueSchedule } from './tournamentScheduler';
import {
  AcquiredPlayer,
  AuctionDeckMode,
  AuctionState,
  CareerSaveStats,
  CareerState,
  CareerYearArchive,
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  MatchFixture,
  MatchLineup,
  OFFICIAL_IPL_FRANCHISES,
  Player,
  PlayerSeasonPerformance,
  RoomConfig,
  TradeOffer,
  TradeOfferType,
  resolveModeSpec,
} from './types';

export const CAREER_MAX_YEARS = 50;
export const CAREER_STORAGE_KEY = 'auction_xi_career_v1';

export function isMegaAuctionTriggerYear(completedYear: number): boolean {
  return (
    completedYear > 0 &&
    completedYear < CAREER_MAX_YEARS &&
    completedYear % 3 === 0
  );
}

export function getMaxRetentionSlots(mode: GameModeSpec): number {
  if (mode.id === 'BLITZ') return 2;
  if (mode.id === 'STANDARD') return 4;
  if (mode.id === 'SUPER_REALISTIC') return 6;
  return Math.min(6, Math.max(2, Math.floor(mode.minSquadSize * 0.3)));
}

export function calculateRetentionCostCr(boughtPriceCr: number): number {
  return roundCr(Math.max(0.4, boughtPriceCr * 1.2));
}

function shuffleArr<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialCareerState(): CareerState {
  return {
    careerId: `career_${Date.now().toString(36)}`,
    currentYear: 1,
    maxYears: CAREER_MAX_YEARS,
    phase: 'SEASON',
    completedCycles: [],
    expansionLog: [],
  };
}

function emptyCareerSaveStats(): CareerSaveStats {
  return {
    seasonsPlayed: 0,
    matches: 0,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    highestScore: 0,
    wickets: 0,
    oversBalls: 0,
    runsConceded: 0,
    catches: 0,
    stumpings: 0,
    mvpAwards: 0,
  };
}

/**
 * Accumulates season match numbers strictly into `player.careerSaveStats` without ever
 * overwriting the locked `player.base2026Stats` baseline record.
 */
export function recordSeasonIntoCareerPlayerStats(
  franchises: Franchise[],
  fixtures: MatchFixture[],
): Franchise[] {
  const byPlayer = new Map<
    string,
    {
      matches: Set<string>;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      hs: number;
      wickets: number;
      oversBalls: number;
      runsConceded: number;
      catches: number;
      stumpings: number;
      mvpAwards: number;
    }
  >();

  const ensure = (id: string) => {
    let rec = byPlayer.get(id);
    if (!rec) {
      rec = {
        matches: new Set<string>(),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        hs: 0,
        wickets: 0,
        oversBalls: 0,
        runsConceded: 0,
        catches: 0,
        stumpings: 0,
        mvpAwards: 0,
      };
      byPlayer.set(id, rec);
    }
    return rec;
  };

  for (const fx of fixtures) {
    if (!fx.completed) continue;
    if (fx.manOfTheMatch?.playerId) {
      ensure(fx.manOfTheMatch.playerId).mvpAwards += 1;
    }
    for (const inn of [fx.innings1, fx.innings2, fx.innings3, fx.innings4]) {
      if (!inn) continue;
      for (const b of inn.battingCard) {
        const r = ensure(b.playerId);
        r.matches.add(fx.id);
        r.runs += b.runs;
        r.balls += b.balls;
        r.fours += b.fours;
        r.sixes += b.sixes;
        if (b.runs > r.hs) r.hs = b.runs;
      }
      for (const bw of inn.bowlingCard) {
        const r = ensure(bw.playerId);
        r.matches.add(fx.id);
        r.wickets += bw.wickets;
        r.oversBalls += bw.oversBalls;
        r.runsConceded += bw.runsConceded;
        r.catches += bw.catches ?? 0;
        r.stumpings += bw.stumpings ?? 0;
      }
    }
  }

  return franchises.map((f) => ({
    ...f,
    squad: f.squad.map((slot) => {
      const p = initializePlayerMetadata(slot.player);
      const prev = p.careerSaveStats ?? emptyCareerSaveStats();
      const delta = byPlayer.get(p.id);
      if (!delta) {
        return { ...slot, player: p };
      }
      const nextCareer: CareerSaveStats = {
        seasonsPlayed: prev.seasonsPlayed + 1,
        matches: prev.matches + delta.matches.size,
        runs: prev.runs + delta.runs,
        balls: prev.balls + delta.balls,
        fours: prev.fours + delta.fours,
        sixes: prev.sixes + delta.sixes,
        highestScore: Math.max(prev.highestScore, delta.hs),
        wickets: prev.wickets + delta.wickets,
        oversBalls: prev.oversBalls + delta.oversBalls,
        runsConceded: prev.runsConceded + delta.runsConceded,
        catches: prev.catches + delta.catches,
        stumpings: prev.stumpings + delta.stumpings,
        mvpAwards: prev.mvpAwards + delta.mvpAwards,
      };
      return {
        ...slot,
        player: {
          ...p,
          careerSaveStats: nextCareer,
        },
      };
    }),
  }));
}

/**
 * Applies mean-reverting seasonal form (preventing runaway dynasty snowballing)
 * and advances player aging / retirements (age >= 40 retires gracefully).
 */
export function advanceFranchiseSeasonLifecycle(
  franchises: Franchise[],
  completedYear: number,
  _userFranchiseId: string,
  rng: () => number = Math.random,
): { franchises: Franchise[]; retiredNames: string[] } {
  const retiredNames: string[] = [];
  let rookieIdx = completedYear * 100 + 1;
  const usedIds = new Set<string>(
    franchises.flatMap((f) => f.squad.map((s) => s.player.id)),
  );

  const nextFranchises = franchises.map((f) => {
    const prevForm = f.seasonalFormFactor ?? 1.0;
    const regressed = 1.0 + (prevForm - 1.0) * 0.25 + (rng() - 0.5) * 0.1;
    const nextForm = Math.round(Math.max(0.94, Math.min(1.06, regressed)) * 1000) / 1000;

    const keptSquad: AcquiredPlayer[] = [];
    for (const s of f.squad) {
      const nextAge = (s.player.age ?? 26) + 1;
      if (nextAge >= 40 && f.squad.length - retiredNames.length > 2) {
        retiredNames.push(`${s.player.name} (${f.shortCode})`);
        continue;
      }
      keptSquad.push({
        ...s,
        player: {
          ...initializePlayerMetadata(s.player),
          age: nextAge,
        },
      });
    }

    // Ensure every franchise still has at least 2 players after retirements via Rank C rookie
    while (keptSquad.length < 2) {
      const rookie = generateDomesticRookiePlayer({
        index: rookieIdx++,
        roleHint: keptSquad.some((s) => s.player.role === 'WK') ? 'AR' : 'WK',
        year: completedYear + 1,
        existingIds: usedIds,
      });
      usedIds.add(rookie.id);
      keptSquad.push({ player: rookie, boughtPriceCr: 0.2 });
    }

    const captainStillThere =
      f.captainId && keptSquad.some((s) => s.player.id === f.captainId);

    return {
      ...f,
      seasonalFormFactor: nextForm,
      captainId: captainStillThere ? f.captainId : keptSquad[0]?.player.id ?? null,
      squad: keptSquad,
    };
  });

  return { franchises: nextFranchises, retiredNames };
}

/**
 * Releases a single player from a franchise during Off-Season, refunding 100% of their
 * contract price back into the franchise's remaining purse for Mini-Auction & Trades.
 */
export function releasePlayerFromSquad(
  franchises: Franchise[],
  franchiseId: string,
  playerId: string,
): { franchises: Franchise[]; releasedPlayer: Player | null; error: string | null } {
  const target = franchises.find((f) => f.id === franchiseId);
  if (!target) {
    return { franchises, releasedPlayer: null, error: 'Franchise not found.' };
  }
  const slot = target.squad.find((s) => s.player.id === playerId);
  if (!slot) {
    return {
      franchises,
      releasedPlayer: null,
      error: 'Player is not in this squad.',
    };
  }
  if (target.squad.length <= 2) {
    return {
      franchises,
      releasedPlayer: null,
      error: 'Keep at least 2 core players on roster before entering Mini-Auction.',
    };
  }

  const nextFranchises = franchises.map((f) => {
    if (f.id !== franchiseId) return f;
    const nextSquad = f.squad.filter((s) => s.player.id !== playerId);
    const nextCaptainId =
      f.captainId === playerId ? nextSquad[0]?.player.id ?? null : f.captainId;
    return {
      ...f,
      purseRemainingCr: addCr(f.purseRemainingCr, slot.boughtPriceCr),
      captainId: nextCaptainId,
      squad: nextSquad,
    };
  });

  return {
    franchises: nextFranchises,
    releasedPlayer: { ...slot.player, currentTeamId: null },
    error: null,
  };
}

/**
 * AI franchises release 1-2 lower-impact or surplus players in regular off-season
 * so the Mini-Auction pool stays active and competitive.
 */
export function autoReleaseBotPlayersForOffseason(
  franchises: Franchise[],
  userFranchiseId: string,
  mode: GameModeSpec,
  rng: () => number = Math.random,
): { franchises: Franchise[]; releasedPlayers: Player[] } {
  const releasedPlayers: Player[] = [];
  const minKeep = Math.max(3, mode.minSquadSize - 2);

  const nextFranchises = franchises.map((f) => {
    if (f.id === userFranchiseId || !f.isBot) return f;
    if (f.squad.length <= minKeep) return f;

    const wkCount = f.squad.filter((s) => s.player.role === 'WK').length;
    const maxReleases = Math.min(2, f.squad.length - minKeep);
    const sortedCandidates = [...f.squad].sort(
      (a, b) =>
        computePlayerStarRating(a.player) - computePlayerStarRating(b.player) ||
        a.boughtPriceCr - b.boughtPriceCr,
    );

    const toDropIds = new Set<string>();
    let wkDropped = 0;
    for (const s of sortedCandidates) {
      if (toDropIds.size >= maxReleases) break;
      if (s.player.id === f.captainId) continue;
      if (s.player.role === 'WK' && wkCount - wkDropped <= 1) continue;
      if (rng() < 0.72) {
        toDropIds.add(s.player.id);
        releasedPlayers.push(s.player);
        if (s.player.role === 'WK') wkDropped++;
      }
    }

    if (toDropIds.size === 0) return f;
    const refund = f.squad
      .filter((s) => toDropIds.has(s.player.id))
      .reduce((acc, s) => addCr(acc, s.boughtPriceCr), 0);

    return {
      ...f,
      purseRemainingCr: addCr(f.purseRemainingCr, refund),
      squad: f.squad.filter((s) => !toDropIds.has(s.player.id)),
    };
  });

  return { franchises: nextFranchises, releasedPlayers };
}

function getDesiredRoleForBot(bot: Franchise): Player['role'] {
  const wk = bot.squad.filter((s) => s.player.role === 'WK').length;
  const bowl = bot.squad.filter((s) => s.player.role === 'BOWL').length;
  const ar = bot.squad.filter((s) => s.player.role === 'AR').length;
  if (wk === 0) return 'WK';
  if (bowl < 3) return 'BOWL';
  if (ar < 2) return 'AR';
  return 'BAT';
}

/**
 * Validates that a trade leaves BOTH franchises compliant with simplified IPL rules:
 * - At least 1 WK remaining on both teams (whenever that team started with >= 1 WK)
 * - Overseas count <= mode.maxOverseasSquad on both teams
 * - Squad size within [3, mode.maxSquadSize] on both teams
 */
export function validateTradeRosters(
  fromTeam: Franchise,
  toTeam: Franchise,
  fromGivesIds: string[],
  toGivesIds: string[],
  mode: GameModeSpec,
): string | null {
  const fromGiveSet = new Set(fromGivesIds);
  const toGiveSet = new Set(toGivesIds);

  const fromGiving = fromTeam.squad.filter((s) => fromGiveSet.has(s.player.id));
  const toGiving = toTeam.squad.filter((s) => toGiveSet.has(s.player.id));

  const fromNextSquad = [
    ...fromTeam.squad.filter((s) => !fromGiveSet.has(s.player.id)),
    ...toGiving,
  ];
  const toNextSquad = [
    ...toTeam.squad.filter((s) => !toGiveSet.has(s.player.id)),
    ...fromGiving,
  ];

  if (fromNextSquad.length > mode.maxSquadSize) {
    return `${fromTeam.shortCode} exceeds max squad size (${mode.maxSquadSize}).`;
  }
  if (toNextSquad.length > mode.maxSquadSize) {
    return `${toTeam.shortCode} exceeds max squad size (${mode.maxSquadSize}).`;
  }
  if (fromNextSquad.length < 3) {
    return `${fromTeam.shortCode} cannot drop below 3 players.`;
  }
  if (toNextSquad.length < 3) {
    return `${toTeam.shortCode} cannot drop below 3 players.`;
  }

  const fromPrevWk = fromTeam.squad.filter((s) => s.player.role === 'WK').length;
  const fromNextWk = fromNextSquad.filter((s) => s.player.role === 'WK').length;
  if (fromPrevWk >= 1 && fromNextWk < 1) {
    return `${fromTeam.shortCode} must keep at least 1 Wicketkeeper (WK).`;
  }

  const toPrevWk = toTeam.squad.filter((s) => s.player.role === 'WK').length;
  const toNextWk = toNextSquad.filter((s) => s.player.role === 'WK').length;
  if (toPrevWk >= 1 && toNextWk < 1) {
    return `${toTeam.shortCode} must keep at least 1 Wicketkeeper (WK).`;
  }

  const fromNextOvs = fromNextSquad.filter((s) => s.player.isOverseas).length;
  if (fromNextOvs > mode.maxOverseasSquad) {
    return `${fromTeam.shortCode} exceeds max overseas limit (${mode.maxOverseasSquad}).`;
  }

  const toNextOvs = toNextSquad.filter((s) => s.player.isOverseas).length;
  if (toNextOvs > mode.maxOverseasSquad) {
    return `${toTeam.shortCode} exceeds max overseas limit (${mode.maxOverseasSquad}).`;
  }

  return null;
}

/**
 * Computes strictly on-field Season Performance Scores and performance-driven
 * trade market valuations (independent of auction price paid!).
 */
export function computeSeasonPerformanceScores(
  franchises: Franchise[],
  fixtures: MatchFixture[],
): Record<string, PlayerSeasonPerformance> {
  const acc: Record<
    string,
    {
      playerId: string;
      playerName: string;
      franchiseId: string;
      role: Player['role'];
      age: number;
      boughtPriceCr: number;
      matchIds: Set<string>;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      wickets: number;
      oversBalls: number;
      runsConceded: number;
      catches: number;
      stumpings: number;
      mvpAwardsCount: number;
    }
  > = {};

  const ownerById = new Map<string, { franchiseId: string; slot: AcquiredPlayer }>();
  for (const f of franchises) {
    for (const s of f.squad) {
      ownerById.set(s.player.id, { franchiseId: f.id, slot: s });
      acc[s.player.id] = {
        playerId: s.player.id,
        playerName: s.player.name,
        franchiseId: f.id,
        role: s.player.role,
        age: s.player.age ?? 25,
        boughtPriceCr: s.boughtPriceCr,
        matchIds: new Set<string>(),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        oversBalls: 0,
        runsConceded: 0,
        catches: 0,
        stumpings: 0,
        mvpAwardsCount: 0,
      };
    }
  }

  for (const fx of fixtures) {
    if (!fx.completed) continue;
    if (fx.manOfTheMatch?.playerId && acc[fx.manOfTheMatch.playerId]) {
      acc[fx.manOfTheMatch.playerId].mvpAwardsCount += 1;
    }
    const inningsList = [fx.innings1, fx.innings2, fx.innings3, fx.innings4];
    for (const inn of inningsList) {
      if (!inn) continue;
      for (const b of inn.battingCard) {
        const entry = acc[b.playerId];
        if (!entry) continue;
        if (b.balls > 0 || b.runs > 0 || b.out) {
          entry.matchIds.add(fx.id);
        }
        entry.runs += b.runs;
        entry.balls += b.balls;
        entry.fours += b.fours;
        entry.sixes += b.sixes;
      }
      for (const bw of inn.bowlingCard) {
        const entry = acc[bw.playerId];
        if (!entry) continue;
        if (bw.oversBalls > 0 || bw.wickets > 0 || (bw.catches ?? 0) > 0 || (bw.stumpings ?? 0) > 0) {
          entry.matchIds.add(fx.id);
        }
        entry.wickets += bw.wickets;
        entry.oversBalls += bw.oversBalls;
        entry.runsConceded += bw.runsConceded;
        entry.catches += bw.catches ?? 0;
        entry.stumpings += bw.stumpings ?? 0;
      }
    }
  }

  const result: Record<string, PlayerSeasonPerformance> = {};
  for (const entry of Object.values(acc)) {
    const matches = entry.matchIds.size;
    const strikeRate =
      entry.balls > 0 ? Math.round((entry.runs / entry.balls) * 1000) / 10 : 0;
    const overs = entry.oversBalls / 6;
    const economy =
      overs > 0 ? Math.round((entry.runsConceded / overs) * 100) / 100 : 0;

    // Impact points purely from on-field contributions
    const impactPoints = roundCr(
      entry.runs * 0.9 +
        entry.fours * 1.0 +
        entry.sixes * 2.2 +
        entry.wickets * 24 +
        entry.catches * 6 +
        entry.stumpings * 8 +
        entry.mvpAwardsCount * 22 +
        (matches > 0 && entry.balls >= 20 && strikeRate >= 145
          ? (strikeRate - 135) * 0.35
          : 0) +
        (entry.oversBalls >= 12 && economy > 0 && economy < 8.2
          ? (8.5 - economy) * 6
          : 0),
    );

    const perMatchImpact = matches > 0 ? impactPoints / matches : 0;

    // Strictly on-field normalized Season Score (0..100+) — zero auction price input
    const battingComponent =
      matches > 0
        ? Math.min(62, (entry.runs / Math.max(1, matches)) * 1.05 + (entry.balls >= 15 ? Math.max(0, strikeRate - 110) * 0.22 : 0))
        : 0;
    const bowlingComponent =
      matches > 0
        ? Math.min(
            62,
            (entry.wickets / Math.max(1, matches)) * 22 +
              (entry.oversBalls >= 12 && economy > 0
                ? Math.max(0, (9.5 - economy) * 4.2)
                : 0),
          )
        : 0;
    const fieldingComponent = Math.min(14, (entry.catches + entry.stumpings * 1.2) * 2.5);
    const mvpComponent = Math.min(20, entry.mvpAwardsCount * 9);
    const sampleConfidence = matches >= 3 ? 1 : matches === 2 ? 0.92 : matches === 1 ? 0.78 : 0;

    const seasonScore =
      matches === 0
        ? 0
        : Math.round(
            Math.max(
              5,
              Math.min(
                110,
                (Math.max(battingComponent, bowlingComponent) +
                  Math.min(battingComponent, bowlingComponent) * 0.45 +
                  fieldingComponent +
                  mvpComponent +
                  perMatchImpact * 0.14) *
                  sampleConfidence,
              ),
            ) * 10,
          ) / 10;

    // Performance-first market valuation (NO boughtPriceCr input!)
    const roleScarcity =
      entry.role === 'AR' ? 1.12 : entry.role === 'WK' ? 1.08 : 1.0;
    const youthMultiplier =
      entry.age <= 22 ? 1.16 : entry.age <= 25 ? 1.08 : entry.age >= 33 ? 0.9 : 1.0;

    let marketValueCr: number;
    if (matches === 0) {
      const owned = ownerById.get(entry.playerId)?.slot;
      const rating = owned ? computePlayerStarRating(owned.player) : 5;
      const ovr = owned ? getPlayerRankProfile(owned.player).ovr : 68;
      marketValueCr = roundCr(
        Math.max(0.4, (rating * 0.55 + Math.max(0, ovr - 62) * 0.18) * roleScarcity * youthMultiplier),
      );
    } else {
      // Scale market value strictly from seasonScore (rookie scoring 80 gets star-level Cr!)
      const rawValue = Math.pow(Math.max(8, seasonScore) / 22, 1.85) * 1.35;
      marketValueCr = roundCr(
        Math.max(0.4, Math.min(26, rawValue * roleScarcity * youthMultiplier)),
      );
    }

    const isBreakout =
      matches > 0 &&
      ((seasonScore >= 50 && marketValueCr >= entry.boughtPriceCr * 1.45) ||
        seasonScore >= 68 ||
        (entry.boughtPriceCr <= 2.5 && seasonScore >= 42));

    let breakoutTag: string | undefined;
    if (entry.mvpAwardsCount >= 2 && seasonScore >= 60) {
      breakoutTag = 'MVP CONTENDER';
    } else if (isBreakout && entry.boughtPriceCr <= 3.0) {
      breakoutTag = 'BREAKOUT GEM';
    } else if (isBreakout && seasonScore >= 68) {
      breakoutTag = 'ELITE SEASON';
    } else if (isBreakout) {
      breakoutTag = 'VALUE SURGE';
    }

    result[entry.playerId] = {
      playerId: entry.playerId,
      playerName: entry.playerName,
      franchiseId: entry.franchiseId,
      role: entry.role,
      matches,
      runs: entry.runs,
      balls: entry.balls,
      strikeRate,
      wickets: entry.wickets,
      oversBalls: entry.oversBalls,
      economy,
      impactPoints,
      mvpAwardsCount: entry.mvpAwardsCount,
      seasonScore,
      marketValueCr,
      isBreakout,
      breakoutTag,
    };
  }

  return result;
}

function getPerformanceMarketValueCr(
  slot: AcquiredPlayer,
  seasonPerformances?: Record<string, PlayerSeasonPerformance>,
): number {
  const perf = seasonPerformances?.[slot.player.id];
  if (perf && perf.matches > 0) {
    return perf.marketValueCr;
  }
  const rating = computePlayerStarRating(slot.player);
  const ovr = getPlayerRankProfile(slot.player).ovr;
  const roleScarcity = slot.player.role === 'AR' ? 1.12 : slot.player.role === 'WK' ? 1.08 : 1.0;
  return roundCr(
    Math.max(0.4, (rating * 0.55 + Math.max(0, ovr - 62) * 0.18) * roleScarcity),
  );
}

/**
 * Generates performance-driven incoming Trade Offers from rival AI franchises
 * using all 3 IPL structures: ALL_CASH, PLAYER_SWAP (cash=0), and HYBRID_SWAP_CASH.
 * Breakout low-price players automatically attract multiple competing offers above boughtPriceCr.
 */
export function generateIncomingTradeOffers(
  franchises: Franchise[],
  userFranchiseId: string,
  mode: GameModeSpec,
  rng: () => number = Math.random,
  seasonPerformances?: Record<string, PlayerSeasonPerformance>,
): TradeOffer[] {
  const user = franchises.find((f) => f.id === userFranchiseId);
  if (!user || user.squad.length <= 3) return [];

  const bots = shuffleArr(
    franchises.filter((f) => f.id !== userFranchiseId && f.isBot && f.squad.length > 3),
    rng,
  );
  if (bots.length === 0) return [];

  const userWkCount = user.squad.filter((s) => s.player.role === 'WK').length;

  // Strictly rank user targets by Season Performance Score (price doesn't matter!)
  const targetableUserPlayers = user.squad
    .filter((s) => {
      if (s.player.id === user.captainId) return false;
      if (s.player.role === 'WK' && userWkCount <= 1) return false;
      return true;
    })
    .sort((a, b) => {
      const perfA = seasonPerformances?.[a.player.id];
      const perfB = seasonPerformances?.[b.player.id];
      const scoreDiff = (perfB?.seasonScore ?? 0) - (perfA?.seasonScore ?? 0);
      if (Math.abs(scoreDiff) > 0.1) return scoreDiff;
      return (
        getPerformanceMarketValueCr(b, seasonPerformances) -
        getPerformanceMarketValueCr(a, seasonPerformances)
      );
    });

  if (targetableUserPlayers.length === 0) return [];

  const offers: TradeOffer[] = [];
  const offerCountByPlayerId = new Map<string, number>();
  const desiredOfferCount = Math.min(
    Math.max(3, bots.length >= 4 ? 4 : bots.length),
    bots.length,
  );

  for (let bi = 0; bi < bots.length && offers.length < desiredOfferCount; bi++) {
    const bot = bots[bi];
    const botAtMaxSquad = bot.squad.length >= mode.maxSquadSize;
    const desiredRole = getDesiredRoleForBot(bot);

    // Top performers & breakout stars can attract up to 2 competing offers!
    const eligibleTargets = targetableUserPlayers.filter((s) => {
      const perf = seasonPerformances?.[s.player.id];
      const maxOffersForPlayer = perf?.isBreakout || (perf?.seasonScore ?? 0) >= 55 ? 2 : 1;
      if ((offerCountByPlayerId.get(s.player.id) ?? 0) >= maxOffersForPlayer) {
        return false;
      }
      return true;
    });
    if (eligibleTargets.length === 0) continue;

    // Prefer breakout star or top-3 performer (role match acts as gentle tie-breaker)
    const breakoutTargets = eligibleTargets.filter(
      (s) => seasonPerformances?.[s.player.id]?.isBreakout,
    );
    const roleMatches = eligibleTargets.filter((s) => s.player.role === desiredRole);
    const topPool =
      breakoutTargets.length > 0
        ? breakoutTargets
        : eligibleTargets.slice(0, Math.min(3, eligibleTargets.length));
    const requested =
      topPool[0] && (seasonPerformances?.[topPool[0].player.id]?.isBreakout ?? false)
        ? topPool[Math.floor(rng() * topPool.length)]
        : roleMatches.length > 0 && rng() < 0.45
          ? roleMatches[0]
          : topPool[Math.floor(rng() * topPool.length)];

    const reqPerf = seasonPerformances?.[requested.player.id];
    const reqMarketVal = getPerformanceMarketValueCr(requested, seasonPerformances);

    // Competing offer premium for breakout/top performers (always well above low auction price!)
    const premiumMult = reqPerf?.isBreakout
      ? 1.18 + rng() * 0.28
      : 1.04 + rng() * 0.22;
    const fairCash = roundCr(
      Math.max(
        reqPerf?.isBreakout ? requested.boughtPriceCr * 1.45 : 0.4,
        reqMarketVal * premiumMult,
      ),
    );

    const validSwapCandidates = bot.squad
      .filter((bs) => {
        if (bs.player.id === bot.captainId) return false;
        const err = validateTradeRosters(
          bot,
          user,
          [bs.player.id],
          [requested.player.id],
          mode,
        );
        return err === null;
      })
      .sort(
        (a, b) =>
          Math.abs(getPerformanceMarketValueCr(a, seasonPerformances) - reqMarketVal) -
          Math.abs(getPerformanceMarketValueCr(b, seasonPerformances) - reqMarketVal),
      );

    // Mix all 3 IPL deal types across offers
    const preferredSlot = offers.length % 3; // 0: ALL_CASH, 1: HYBRID_SWAP_CASH, 2: PLAYER_SWAP
    const canAllCash =
      !botAtMaxSquad &&
      bot.purseRemainingCr >= fairCash &&
      validateTradeRosters(bot, user, [], [requested.player.id], mode) === null;

    let chosenType: TradeOfferType | null = null;
    if (preferredSlot === 0 && canAllCash) {
      chosenType = 'ALL_CASH';
    } else if (preferredSlot === 1 && validSwapCandidates.length > 0) {
      chosenType = 'HYBRID_SWAP_CASH';
    } else if (preferredSlot === 2 && validSwapCandidates.length > 0) {
      chosenType = 'PLAYER_SWAP';
    } else if (canAllCash) {
      chosenType = 'ALL_CASH';
    } else if (validSwapCandidates.length > 0) {
      chosenType = bot.purseRemainingCr >= 1.0 ? 'HYBRID_SWAP_CASH' : 'PLAYER_SWAP';
    }

    if (!chosenType) continue;

    if (chosenType === 'ALL_CASH') {
      const fairnessBadge: 'STEAL' | 'FAIR' | 'LOWBALL' =
        fairCash >= reqMarketVal * 1.18 ? 'STEAL' : fairCash >= reqMarketVal * 0.92 ? 'FAIR' : 'LOWBALL';
      offerCountByPlayerId.set(
        requested.player.id,
        (offerCountByPlayerId.get(requested.player.id) ?? 0) + 1,
      );
      offers.push({
        id: `offer_${bot.id}_${requested.player.id}_cash`,
        fromFranchiseId: bot.id,
        fromFranchiseName: bot.name,
        fromShortCode: bot.shortCode,
        fromAccentHex: bot.accentHex,
        toFranchiseId: user.id,
        offerType: 'ALL_CASH',
        requestedPlayerId: requested.player.id,
        requestedPlayerName: requested.player.name,
        requestedPlayerRole: requested.player.role,
        requestedPlayerPriceCr: requested.boughtPriceCr,
        cashAmountCr: fairCash,
        fairnessBadge,
        performanceScore: reqPerf?.seasonScore,
        marketValueCr: reqMarketVal,
        breakoutTag: reqPerf?.breakoutTag,
        status: 'PENDING',
        rationale: reqPerf?.isBreakout
          ? `${bot.shortCode} spotted breakout star ${requested.player.name} (Perf ${reqPerf.seasonScore.toFixed(0)}) and submits an all-cash bid of ₹${fairCash.toFixed(2)} Cr (bought for ₹${requested.boughtPriceCr.toFixed(2)} Cr).`
          : `${bot.shortCode} values ${requested.player.name}'s season form and bids ₹${fairCash.toFixed(2)} Cr all-cash.`,
      });
      continue;
    }

    const offered = validSwapCandidates[0];
    const offPerf = seasonPerformances?.[offered.player.id];
    const offMarketVal = getPerformanceMarketValueCr(offered, seasonPerformances);

    if (chosenType === 'PLAYER_SWAP') {
      const swapRatio = offMarketVal / Math.max(0.4, reqMarketVal);
      const fairnessBadge: 'STEAL' | 'FAIR' | 'LOWBALL' =
        swapRatio >= 1.12 ? 'STEAL' : swapRatio >= 0.88 ? 'FAIR' : 'LOWBALL';
      offerCountByPlayerId.set(
        requested.player.id,
        (offerCountByPlayerId.get(requested.player.id) ?? 0) + 1,
      );
      offers.push({
        id: `offer_${bot.id}_${requested.player.id}_swap`,
        fromFranchiseId: bot.id,
        fromFranchiseName: bot.name,
        fromShortCode: bot.shortCode,
        fromAccentHex: bot.accentHex,
        toFranchiseId: user.id,
        offerType: 'PLAYER_SWAP',
        requestedPlayerId: requested.player.id,
        requestedPlayerName: requested.player.name,
        requestedPlayerRole: requested.player.role,
        requestedPlayerPriceCr: requested.boughtPriceCr,
        offeredPlayerId: offered.player.id,
        offeredPlayerName: offered.player.name,
        offeredPlayerRole: offered.player.role,
        offeredPlayerPriceCr: offered.boughtPriceCr,
        offeredPlayerIds: [offered.player.id],
        offeredPlayers: [
          {
            id: offered.player.id,
            name: offered.player.name,
            role: offered.player.role,
            priceCr: offered.boughtPriceCr,
            seasonScore: offPerf?.seasonScore,
          },
        ],
        cashAmountCr: 0, // Straight player swap strictly locks cash at 0
        fairnessBadge,
        performanceScore: reqPerf?.seasonScore,
        marketValueCr: reqMarketVal,
        breakoutTag: reqPerf?.breakoutTag,
        status: 'PENDING',
        rationale: `${bot.shortCode} proposes a straight 1-for-1 swap: ${offered.player.name} for ${requested.player.name}.`,
      });
      continue;
    }

    // HYBRID_SWAP_CASH
    const rawDiff = roundCr(reqMarketVal * 1.05 - offMarketVal);
    const cashTopUp = roundCr(
      Math.max(
        -user.purseRemainingCr * 0.35,
        Math.min(bot.purseRemainingCr, rawDiff === 0 ? 0.5 : rawDiff),
      ),
    );
    if (cashTopUp > bot.purseRemainingCr) continue;
    const totalOffered = offMarketVal + cashTopUp;
    const ratio = totalOffered / Math.max(0.4, reqMarketVal);
    const fairnessBadge: 'STEAL' | 'FAIR' | 'LOWBALL' =
      ratio >= 1.12 ? 'STEAL' : ratio >= 0.90 ? 'FAIR' : 'LOWBALL';

    offerCountByPlayerId.set(
      requested.player.id,
      (offerCountByPlayerId.get(requested.player.id) ?? 0) + 1,
    );
    offers.push({
      id: `offer_${bot.id}_${requested.player.id}_hybrid`,
      fromFranchiseId: bot.id,
      fromFranchiseName: bot.name,
      fromShortCode: bot.shortCode,
      fromAccentHex: bot.accentHex,
      toFranchiseId: user.id,
      offerType: 'HYBRID_SWAP_CASH',
      requestedPlayerId: requested.player.id,
      requestedPlayerName: requested.player.name,
      requestedPlayerRole: requested.player.role,
      requestedPlayerPriceCr: requested.boughtPriceCr,
      offeredPlayerId: offered.player.id,
      offeredPlayerName: offered.player.name,
      offeredPlayerRole: offered.player.role,
      offeredPlayerPriceCr: offered.boughtPriceCr,
      offeredPlayerIds: [offered.player.id],
      offeredPlayers: [
        {
          id: offered.player.id,
          name: offered.player.name,
          role: offered.player.role,
          priceCr: offered.boughtPriceCr,
          seasonScore: offPerf?.seasonScore,
        },
      ],
      cashAmountCr: cashTopUp,
      fairnessBadge,
      performanceScore: reqPerf?.seasonScore,
      marketValueCr: reqMarketVal,
      breakoutTag: reqPerf?.breakoutTag,
      status: 'PENDING',
      rationale: `${bot.shortCode} offers hybrid Swap + Cash: ${offered.player.name}${
        cashTopUp >= 0
          ? ` + ₹${cashTopUp.toFixed(2)} Cr`
          : ` (asks ₹${Math.abs(cashTopUp).toFixed(2)} Cr cash)`
      } for ${requested.player.name}.`,
    });
  }

  // Rare Player Trade Request Appeal (~28% chance per off-season)
  if (offers.length > 0 && rng() < 0.28) {
    const pickIdx = Math.min(offers.length - 1, Math.floor(rng() * offers.length));
    const target = offers[pickIdx];
    offers[pickIdx] = {
      ...target,
      isPlayerRequest: true,
      appealText: `${target.requestedPlayerName} wants a fresh challenge and has requested a transfer to ${target.fromFranchiseName}.`,
      rationale: `${target.requestedPlayerName} wants a fresh challenge and has requested a transfer to ${target.fromFranchiseName}.`,
    };
  }

  return offers;
}

export function respondToTradeOffer(
  offer: TradeOffer,
  accept: boolean,
  franchises: Franchise[],
  offers: TradeOffer[],
  mode: GameModeSpec,
): {
  franchises: Franchise[];
  offers: TradeOffer[];
  accepted: boolean;
  error: string | null;
} {
  if (!accept) {
    return {
      franchises,
      offers: offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'REJECTED' } : o,
      ),
      accepted: false,
      error: null,
    };
  }

  const fromTeam = franchises.find((f) => f.id === offer.fromFranchiseId);
  const toTeam = franchises.find((f) => f.id === offer.toFranchiseId);
  if (!fromTeam || !toTeam) {
    return {
      franchises,
      offers,
      accepted: false,
      error: 'Trade teams no longer valid.',
    };
  }

  const reqSlot = toTeam.squad.find(
    (s) => s.player.id === offer.requestedPlayerId,
  );
  if (!reqSlot) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${offer.requestedPlayerName} is no longer on your squad.`,
    };
  }

  if (offer.offerType === 'ALL_CASH') {
    const rosterError = validateTradeRosters(
      fromTeam,
      toTeam,
      [],
      [reqSlot.player.id],
      mode,
    );
    if (rosterError) {
      return {
        franchises,
        offers,
        accepted: false,
        error: rosterError,
      };
    }
    if (fromTeam.purseRemainingCr < offer.cashAmountCr) {
      return {
        franchises,
        offers,
        accepted: false,
        error: `${fromTeam.shortCode} lacks ₹${offer.cashAmountCr.toFixed(2)} Cr purse.`,
      };
    }

    const updated = franchises.map((f) => {
      if (f.id === fromTeam.id) {
        return {
          ...f,
          purseRemainingCr: subCr(f.purseRemainingCr, offer.cashAmountCr),
          squad: [
            ...f.squad,
            {
              player: { ...reqSlot.player, currentTeamId: fromTeam.shortCode },
              boughtPriceCr: roundCr(offer.cashAmountCr),
            },
          ],
        };
      }
      if (f.id === toTeam.id) {
        const nextSquad = f.squad.filter((s) => s.player.id !== reqSlot.player.id);
        return {
          ...f,
          purseRemainingCr: addCr(f.purseRemainingCr, offer.cashAmountCr),
          captainId:
            f.captainId === reqSlot.player.id
              ? nextSquad[0]?.player.id ?? null
              : f.captainId,
          squad: nextSquad,
        };
      }
      return f;
    });

    return {
      franchises: updated,
      offers: offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'ACCEPTED' } : o,
      ),
      accepted: true,
      error: null,
    };
  }

  // PLAYER_SWAP (cash locked to 0) or HYBRID_SWAP_CASH (player + cash balance)
  const effectiveCash = offer.offerType === 'PLAYER_SWAP' ? 0 : offer.cashAmountCr;
  const offeredIds =
    offer.offeredPlayerIds && offer.offeredPlayerIds.length > 0
      ? offer.offeredPlayerIds
      : offer.offeredPlayerId
        ? [offer.offeredPlayerId]
        : [];
  const offSlots = offeredIds
    .map((id) => fromTeam.squad.find((s) => s.player.id === id))
    .filter((s): s is AcquiredPlayer => Boolean(s));

  if (offSlots.length === 0) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${offer.offeredPlayerName ?? 'Offered player'} is no longer available.`,
    };
  }
  if (effectiveCash > 0 && fromTeam.purseRemainingCr < effectiveCash) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${fromTeam.shortCode} lacks cash adjustment.`,
    };
  }
  if (effectiveCash < 0 && toTeam.purseRemainingCr < Math.abs(effectiveCash)) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `You lack ₹${Math.abs(effectiveCash).toFixed(2)} Cr cash adjustment.`,
    };
  }

  const rosterError = validateTradeRosters(
    fromTeam,
    toTeam,
    offSlots.map((s) => s.player.id),
    [reqSlot.player.id],
    mode,
  );
  if (rosterError) {
    return {
      franchises,
      offers,
      accepted: false,
      error: rosterError,
    };
  }

  const offIdSet = new Set(offSlots.map((s) => s.player.id));
  const updated = franchises.map((f) => {
    if (f.id === fromTeam.id) {
      const baseSquad = f.squad.filter((s) => !offIdSet.has(s.player.id));
      const nextSquad = [
        ...baseSquad,
        { ...reqSlot, player: { ...reqSlot.player, currentTeamId: fromTeam.shortCode } },
      ];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? subCr(f.purseRemainingCr, effectiveCash)
            : addCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId && offIdSet.has(f.captainId)
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    if (f.id === toTeam.id) {
      const baseSquad = f.squad.filter((s) => s.player.id !== reqSlot.player.id);
      const nextSquad = [
        ...baseSquad,
        ...offSlots.map((s) => ({
          ...s,
          player: { ...s.player, currentTeamId: toTeam.shortCode },
        })),
      ];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? addCr(f.purseRemainingCr, effectiveCash)
            : subCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId === reqSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    return f;
  });

  return {
    franchises: updated,
    offers: offers.map((o) =>
      o.id === offer.id ? { ...o, status: 'ACCEPTED' } : o,
    ),
    accepted: true,
    error: null,
  };
}

export interface TradeProposalEvaluation {
  acceptanceProbability: number; // 0..100
  fairnessBadge: 'STEAL' | 'FAIR' | 'LOWBALL';
  requiredTopUpCr: number;
  validationError: string | null;
}

export function evaluateUserTradeProposal(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  offerType: TradeOfferType;
  offeredUserPlayerId?: string;
  offeredUserPlayerIds?: string[];
  cashOfferCr: number;
  mode: GameModeSpec;
  seasonPerformances?: Record<string, PlayerSeasonPerformance>;
}): TradeProposalEvaluation {
  const {
    franchises,
    userFranchiseId,
    targetFranchiseId,
    targetPlayerId,
    offerType,
    offeredUserPlayerId,
    offeredUserPlayerIds,
    cashOfferCr,
    mode,
    seasonPerformances,
  } = params;

  const user = franchises.find((f) => f.id === userFranchiseId);
  const ai = franchises.find((f) => f.id === targetFranchiseId);
  if (!user || !ai) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Franchise not found.',
    };
  }
  const targetSlot = ai.squad.find((s) => s.player.id === targetPlayerId);
  if (!targetSlot) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Target player not found.',
    };
  }

  const targetWorth = getPerformanceMarketValueCr(targetSlot, seasonPerformances);

  if (offerType === 'ALL_CASH') {
    const rosterError = validateTradeRosters(
      user,
      ai,
      [],
      [targetSlot.player.id],
      mode,
    );
    if (rosterError) {
      return {
        acceptanceProbability: 0,
        fairnessBadge: 'LOWBALL',
        requiredTopUpCr: 0,
        validationError: rosterError,
      };
    }
    if (cashOfferCr <= 0 || user.purseRemainingCr < cashOfferCr) {
      return {
        acceptanceProbability: 0,
        fairnessBadge: 'LOWBALL',
        requiredTopUpCr: 0,
        validationError: 'Insufficient purse for this cash bid.',
      };
    }

    const requiredAsk = roundCr(Math.max(0.4, targetWorth * 1.05));
    const ratio = cashOfferCr / Math.max(0.2, requiredAsk);
    const prob = Math.round(Math.max(0, Math.min(99, ratio >= 1 ? 75 + (ratio - 1) * 45 : ratio * 65)));
    const badge: 'STEAL' | 'FAIR' | 'LOWBALL' =
      ratio >= 1.18 ? 'STEAL' : ratio >= 0.92 ? 'FAIR' : 'LOWBALL';
    return {
      acceptanceProbability: prob,
      fairnessBadge: badge,
      requiredTopUpCr: Math.max(0, roundCr(requiredAsk - cashOfferCr)),
      validationError: null,
    };
  }

  const effectiveCash = offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr;
  const offeredIds = Array.from(
    new Set(
      offeredUserPlayerIds && offeredUserPlayerIds.length > 0
        ? offeredUserPlayerIds.slice(0, 2)
        : offeredUserPlayerId
          ? [offeredUserPlayerId]
          : [],
    ),
  );
  const userSlots = offeredIds
    .map((id) => user.squad.find((s) => s.player.id === id))
    .filter((s): s is AcquiredPlayer => Boolean(s));

  if (userSlots.length === 0) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Select 1 or 2 of your squad players to include.',
    };
  }
  if (effectiveCash > 0 && user.purseRemainingCr < effectiveCash) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Insufficient purse for cash component.',
    };
  }
  if (effectiveCash < 0 && ai.purseRemainingCr < Math.abs(effectiveCash)) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: `${ai.shortCode} lacks purse for that cash return.`,
    };
  }

  const rosterError = validateTradeRosters(
    user,
    ai,
    userSlots.map((s) => s.player.id),
    [targetSlot.player.id],
    mode,
  );
  if (rosterError) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: rosterError,
    };
  }

  const aiGetsValue =
    userSlots.reduce(
      (sum, s) => sum + getPerformanceMarketValueCr(s, seasonPerformances),
      0,
    ) + effectiveCash;
  const aiGivesValue = Math.max(0.4, targetWorth);
  const ratio = aiGetsValue / aiGivesValue;
  const prob = Math.round(
    Math.max(5, Math.min(99, ratio >= 0.92 ? 72 + (ratio - 0.92) * 70 : ratio * 62)),
  );
  const badge: 'STEAL' | 'FAIR' | 'LOWBALL' =
    ratio >= 1.15 ? 'STEAL' : ratio >= 0.92 ? 'FAIR' : 'LOWBALL';

  return {
    acceptanceProbability: prob,
    fairnessBadge: badge,
    requiredTopUpCr: Math.max(0, roundCr(aiGivesValue * 0.92 - aiGetsValue)),
    validationError: null,
  };
}

/**
 * Generates live Transfer Block counter-offers from AI clubs for user-listed players.
 */
export function generateTransferBlockCounterOffers(
  franchises: Franchise[],
  userFranchiseId: string,
  listedPlayerIds: string[],
  mode: GameModeSpec,
  rng: () => number = Math.random,
  seasonPerformances?: Record<string, PlayerSeasonPerformance>,
): TradeOffer[] {
  const user = franchises.find((f) => f.id === userFranchiseId);
  if (!user || listedPlayerIds.length === 0) return [];
  const bots = franchises.filter(
    (f) => f.id !== userFranchiseId && f.isBot && f.squad.length > 0,
  );
  if (bots.length === 0) return [];

  const offers: TradeOffer[] = [];
  for (const pid of listedPlayerIds) {
    const reqSlot = user.squad.find((s) => s.player.id === pid);
    if (!reqSlot || reqSlot.player.id === user.captainId) continue;

    const reqPerf = seasonPerformances?.[reqSlot.player.id];
    const reqWorth = getPerformanceMarketValueCr(reqSlot, seasonPerformances);

    const interestedBots = shuffleArr(bots, rng).slice(0, 2);
    for (let bi = 0; bi < interestedBots.length; bi++) {
      const bot = interestedBots[bi];
      const botAtMax = bot.squad.length >= mode.maxSquadSize;

      const roll = rng();
      const fairnessRoll = roll < 0.28 ? 1.2 : roll < 0.72 ? 1.0 : 0.8;
      const fairnessBadge: 'STEAL' | 'FAIR' | 'LOWBALL' =
        fairnessRoll >= 1.15 ? 'STEAL' : fairnessRoll >= 0.92 ? 'FAIR' : 'LOWBALL';

      const swapCandidate = bot.squad.find(
        (bs) =>
          bs.player.id !== bot.captainId &&
          validateTradeRosters(bot, user, [bs.player.id], [reqSlot.player.id], mode) === null,
      );

      if ((botAtMax || roll > 0.4) && swapCandidate) {
        const useHybrid = roll > 0.62;
        const swapWorth = getPerformanceMarketValueCr(swapCandidate, seasonPerformances);
        const cashDiff = useHybrid
          ? roundCr(
              Math.max(
                -user.purseRemainingCr * 0.4,
                Math.min(
                  bot.purseRemainingCr,
                  (reqWorth - swapWorth) * fairnessRoll,
                ),
              ),
            )
          : 0;
        offers.push({
          id: `block_${bot.id}_${reqSlot.player.id}_${useHybrid ? 'hyb' : 'swp'}`,
          fromFranchiseId: bot.id,
          fromFranchiseName: bot.name,
          fromShortCode: bot.shortCode,
          fromAccentHex: bot.accentHex,
          toFranchiseId: user.id,
          offerType: useHybrid ? 'HYBRID_SWAP_CASH' : 'PLAYER_SWAP',
          requestedPlayerId: reqSlot.player.id,
          requestedPlayerName: reqSlot.player.name,
          requestedPlayerRole: reqSlot.player.role,
          requestedPlayerPriceCr: reqSlot.boughtPriceCr,
          offeredPlayerId: swapCandidate.player.id,
          offeredPlayerName: swapCandidate.player.name,
          offeredPlayerRole: swapCandidate.player.role,
          offeredPlayerPriceCr: swapCandidate.boughtPriceCr,
          offeredPlayerIds: [swapCandidate.player.id],
          fairnessBadge,
          performanceScore: reqPerf?.seasonScore,
          marketValueCr: reqWorth,
          breakoutTag: reqPerf?.breakoutTag,
          cashAmountCr: cashDiff,
          status: 'PENDING',
          rationale: useHybrid
            ? `${bot.shortCode} counters with Swap + Cash on your Transfer Block listing (${fairnessBadge}).`
            : `${bot.shortCode} counters with a straight 1-for-1 Swap on ${reqSlot.player.name} (${fairnessBadge}).`,
        });
      } else if (
        !botAtMax &&
        bot.purseRemainingCr >= 0.4 &&
        validateTradeRosters(bot, user, [], [reqSlot.player.id], mode) === null
      ) {
        const cashBid = roundCr(
          Math.min(bot.purseRemainingCr, Math.max(0.4, reqWorth * fairnessRoll)),
        );
        offers.push({
          id: `block_${bot.id}_${reqSlot.player.id}_cash`,
          fromFranchiseId: bot.id,
          fromFranchiseName: bot.name,
          fromShortCode: bot.shortCode,
          fromAccentHex: bot.accentHex,
          toFranchiseId: user.id,
          offerType: 'ALL_CASH',
          requestedPlayerId: reqSlot.player.id,
          requestedPlayerName: reqSlot.player.name,
          requestedPlayerRole: reqSlot.player.role,
          requestedPlayerPriceCr: reqSlot.boughtPriceCr,
          fairnessBadge,
          performanceScore: reqPerf?.seasonScore,
          marketValueCr: reqWorth,
          breakoutTag: reqPerf?.breakoutTag,
          cashAmountCr: cashBid,
          status: 'PENDING',
          rationale: `${bot.shortCode} bids ₹${cashBid.toFixed(2)} Cr cash for ${reqSlot.player.name}.`,
        });
      }
    }
  }
  return offers;
}

/**
 * Evaluates & executes a User-initiated Trade Proposal (BUY rival player)
 * supporting ALL_CASH, PLAYER_SWAP (cash=0), and HYBRID_SWAP_CASH with performance-first valuation.
 */
export function proposeUserTrade(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  offerType: TradeOfferType;
  offeredUserPlayerId?: string;
  offeredUserPlayerIds?: string[];
  cashOfferCr: number; // +ve = user pays AI; negative = AI pays user (in hybrid)
  mode: GameModeSpec;
  seasonPerformances?: Record<string, PlayerSeasonPerformance>;
}): {
  accepted: boolean;
  message: string;
  franchises: Franchise[];
} {
  const {
    franchises,
    userFranchiseId,
    targetFranchiseId,
    targetPlayerId,
    offerType,
    offeredUserPlayerId,
    offeredUserPlayerIds,
    cashOfferCr,
    mode,
    seasonPerformances,
  } = params;

  const user = franchises.find((f) => f.id === userFranchiseId);
  const ai = franchises.find((f) => f.id === targetFranchiseId);
  if (!user || !ai) {
    return { accepted: false, message: 'Franchise not found.', franchises };
  }
  const targetSlot = ai.squad.find((s) => s.player.id === targetPlayerId);
  if (!targetSlot) {
    return { accepted: false, message: 'Target player not found.', franchises };
  }

  const targetWorth = getPerformanceMarketValueCr(targetSlot, seasonPerformances);

  if (offerType === 'ALL_CASH') {
    const rosterError = validateTradeRosters(
      user,
      ai,
      [],
      [targetSlot.player.id],
      mode,
    );
    if (rosterError) {
      return { accepted: false, message: rosterError, franchises };
    }
    if (cashOfferCr <= 0 || user.purseRemainingCr < cashOfferCr) {
      return {
        accepted: false,
        message: 'Insufficient purse for this cash offer.',
        franchises,
      };
    }

    const requiredAskCr = roundCr(Math.max(0.4, targetWorth * 1.05));
    if (cashOfferCr < requiredAskCr * 0.92) {
      return {
        accepted: false,
        message: `${ai.shortCode} rejected your ₹${cashOfferCr.toFixed(2)} Cr bid. Wants ~₹${requiredAskCr.toFixed(2)} Cr for ${targetSlot.player.name}.`,
        franchises,
      };
    }

    const updated = franchises.map((f) => {
      if (f.id === user.id) {
        return {
          ...f,
          purseRemainingCr: subCr(f.purseRemainingCr, cashOfferCr),
          squad: [
            ...f.squad,
            { player: targetSlot.player, boughtPriceCr: roundCr(cashOfferCr) },
          ],
        };
      }
      if (f.id === ai.id) {
        const nextSquad = f.squad.filter((s) => s.player.id !== targetSlot.player.id);
        return {
          ...f,
          purseRemainingCr: addCr(f.purseRemainingCr, cashOfferCr),
          captainId:
            f.captainId === targetSlot.player.id
              ? nextSquad[0]?.player.id ?? null
              : f.captainId,
          squad: nextSquad,
        };
      }
      return f;
    });

    return {
      accepted: true,
      message: `Trade Completed! ${targetSlot.player.name} joins ${user.shortCode} for ₹${cashOfferCr.toFixed(2)} Cr.`,
      franchises: updated,
    };
  }

  // PLAYER_SWAP (cash locked to 0) or HYBRID_SWAP_CASH (1-for-1 / 2-for-1 + Cash)
  const effectiveCash = offerType === 'PLAYER_SWAP' ? 0 : cashOfferCr;
  const offeredIds = Array.from(
    new Set(
      offeredUserPlayerIds && offeredUserPlayerIds.length > 0
        ? offeredUserPlayerIds.slice(0, 2)
        : offeredUserPlayerId
          ? [offeredUserPlayerId]
          : [],
    ),
  );
  const userSlots = offeredIds
    .map((id) => user.squad.find((s) => s.player.id === id))
    .filter((s): s is AcquiredPlayer => Boolean(s));

  if (userSlots.length === 0) {
    return {
      accepted: false,
      message: 'Select 1 or 2 of your players to swap.',
      franchises,
    };
  }
  if (effectiveCash > 0 && user.purseRemainingCr < effectiveCash) {
    return {
      accepted: false,
      message: 'Insufficient purse for cash component.',
      franchises,
    };
  }
  if (effectiveCash < 0 && ai.purseRemainingCr < Math.abs(effectiveCash)) {
    return {
      accepted: false,
      message: `${ai.shortCode} lacks cash to match that adjustment.`,
      franchises,
    };
  }

  const rosterError = validateTradeRosters(
    user,
    ai,
    userSlots.map((s) => s.player.id),
    [targetSlot.player.id],
    mode,
  );
  if (rosterError) {
    return { accepted: false, message: rosterError, franchises };
  }

  const aiGetsValue =
    userSlots.reduce(
      (sum, s) => sum + getPerformanceMarketValueCr(s, seasonPerformances),
      0,
    ) + effectiveCash;

  if (aiGetsValue < targetWorth * 0.92) {
    return {
      accepted: false,
      message: `${ai.shortCode} declined — values ${targetSlot.player.name} at ~₹${targetWorth.toFixed(2)} Cr based on performance.`,
      franchises,
    };
  }

  const offeredIdSet = new Set(userSlots.map((s) => s.player.id));
  const updated = franchises.map((f) => {
    if (f.id === user.id) {
      const base = f.squad.filter((s) => !offeredIdSet.has(s.player.id));
      const nextSquad = [...base, targetSlot];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? subCr(f.purseRemainingCr, effectiveCash)
            : addCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId && offeredIdSet.has(f.captainId)
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    if (f.id === ai.id) {
      const base = f.squad.filter((s) => s.player.id !== targetSlot.player.id);
      const nextSquad = [...base, ...userSlots];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? addCr(f.purseRemainingCr, effectiveCash)
            : subCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId === targetSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    return f;
  });

  const sentNames = userSlots.map((s) => s.player.name).join(' + ');
  const cashSuffix =
    offerType === 'HYBRID_SWAP_CASH' && effectiveCash !== 0
      ? effectiveCash > 0
        ? ` + ₹${effectiveCash.toFixed(2)} Cr`
        : ` (Received ₹${Math.abs(effectiveCash).toFixed(2)} Cr)`
      : '';
  return {
    accepted: true,
    message: `${offerType === 'HYBRID_SWAP_CASH' ? 'Hybrid Trade' : 'Swap Deal'} Done! ${targetSlot.player.name} joins ${user.shortCode} for ${sentNames}${cashSuffix}.`,
    franchises: updated,
  };
}

/**
 * Evaluates a user-initiated SELL offer (offering user's own player to a rival franchise)
 * supporting ALL_CASH, PLAYER_SWAP (cash=0), and HYBRID_SWAP_CASH.
 */
export function evaluateUserSellProposal(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  buyerFranchiseId: string;
  sellPlayerId: string;
  offerType: TradeOfferType;
  requestedRivalPlayerIds?: string[];
  cashAskCr: number; // +ve = user receives from rival; -ve = user pays rival (in hybrid)
  mode: GameModeSpec;
  seasonPerformances?: Record<string, PlayerSeasonPerformance>;
}): TradeProposalEvaluation {
  const {
    franchises,
    userFranchiseId,
    buyerFranchiseId,
    sellPlayerId,
    offerType,
    requestedRivalPlayerIds,
    cashAskCr,
    mode,
    seasonPerformances,
  } = params;

  const user = franchises.find((f) => f.id === userFranchiseId);
  const buyer = franchises.find((f) => f.id === buyerFranchiseId);
  if (!user || !buyer) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Franchise not found.',
    };
  }
  const sellSlot = user.squad.find((s) => s.player.id === sellPlayerId);
  if (!sellSlot) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Select a player from your squad to sell.',
    };
  }

  const sellWorth = getPerformanceMarketValueCr(sellSlot, seasonPerformances);

  if (offerType === 'ALL_CASH') {
    const rosterError = validateTradeRosters(
      user,
      buyer,
      [sellSlot.player.id],
      [],
      mode,
    );
    if (rosterError) {
      return {
        acceptanceProbability: 0,
        fairnessBadge: 'LOWBALL',
        requiredTopUpCr: 0,
        validationError: rosterError,
      };
    }
    if (cashAskCr <= 0) {
      return {
        acceptanceProbability: 0,
        fairnessBadge: 'LOWBALL',
        requiredTopUpCr: 0,
        validationError: 'Asking price must be positive.',
      };
    }
    if (buyer.purseRemainingCr < cashAskCr) {
      return {
        acceptanceProbability: 0,
        fairnessBadge: 'LOWBALL',
        requiredTopUpCr: 0,
        validationError: `${buyer.shortCode} only has ₹${buyer.purseRemainingCr.toFixed(2)} Cr left.`,
      };
    }
    const maxBuyerPay = roundCr(sellWorth * 1.15);
    const ratio = maxBuyerPay / Math.max(0.2, cashAskCr);
    const prob = Math.round(Math.max(5, Math.min(99, ratio >= 1 ? 76 + (ratio - 1) * 38 : ratio * 65)));
    const badge: 'STEAL' | 'FAIR' | 'LOWBALL' =
      ratio >= 1.18 ? 'STEAL' : ratio >= 0.92 ? 'FAIR' : 'LOWBALL';
    return {
      acceptanceProbability: prob,
      fairnessBadge: badge,
      requiredTopUpCr: Math.max(0, roundCr(cashAskCr - maxBuyerPay)),
      validationError: null,
    };
  }

  const effectiveCash = offerType === 'PLAYER_SWAP' ? 0 : cashAskCr;
  const reqIds = Array.from(new Set((requestedRivalPlayerIds ?? []).slice(0, 2)));
  const rivalSlots = reqIds
    .map((id) => buyer.squad.find((s) => s.player.id === id))
    .filter((s): s is AcquiredPlayer => Boolean(s));
  if (rivalSlots.length === 0) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'Select 1 or 2 rival player(s) to receive in swap.',
    };
  }
  if (effectiveCash > 0 && buyer.purseRemainingCr < effectiveCash) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: `${buyer.shortCode} lacks ₹${effectiveCash.toFixed(2)} Cr purse.`,
    };
  }
  if (effectiveCash < 0 && user.purseRemainingCr < Math.abs(effectiveCash)) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: 'You lack purse for that cash sweetener.',
    };
  }
  const rosterError = validateTradeRosters(
    user,
    buyer,
    [sellSlot.player.id],
    rivalSlots.map((s) => s.player.id),
    mode,
  );
  if (rosterError) {
    return {
      acceptanceProbability: 0,
      fairnessBadge: 'LOWBALL',
      requiredTopUpCr: 0,
      validationError: rosterError,
    };
  }

  // From buyer's perspective: value they get vs value they surrender
  const buyerGets = sellWorth + (effectiveCash < 0 ? Math.abs(effectiveCash) : 0);
  const buyerGives =
    rivalSlots.reduce(
      (sum, s) => sum + getPerformanceMarketValueCr(s, seasonPerformances),
      0,
    ) + (effectiveCash > 0 ? effectiveCash : 0);
  const ratio = buyerGets / Math.max(0.4, buyerGives);
  const prob = Math.round(
    Math.max(5, Math.min(99, ratio >= 0.92 ? 72 + (ratio - 0.92) * 70 : ratio * 62)),
  );
  const badge: 'STEAL' | 'FAIR' | 'LOWBALL' =
    ratio >= 1.15 ? 'STEAL' : ratio >= 0.92 ? 'FAIR' : 'LOWBALL';
  return {
    acceptanceProbability: prob,
    fairnessBadge: badge,
    requiredTopUpCr: Math.max(0, roundCr(buyerGives * 0.92 - buyerGets)),
    validationError: null,
  };
}

/**
 * Executes a user-initiated SELL deal to a chosen rival AI franchise.
 */
export function proposeUserSellOffer(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  buyerFranchiseId: string;
  sellPlayerId: string;
  offerType: TradeOfferType;
  requestedRivalPlayerIds?: string[];
  cashAskCr: number;
  mode: GameModeSpec;
  seasonPerformances?: Record<string, PlayerSeasonPerformance>;
}): {
  accepted: boolean;
  message: string;
  franchises: Franchise[];
} {
  const evaluation = evaluateUserSellProposal(params);
  if (evaluation.validationError) {
    return {
      accepted: false,
      message: evaluation.validationError,
      franchises: params.franchises,
    };
  }

  const {
    franchises,
    userFranchiseId,
    buyerFranchiseId,
    sellPlayerId,
    offerType,
    requestedRivalPlayerIds,
    cashAskCr,
  } = params;

  const user = franchises.find((f) => f.id === userFranchiseId)!;
  const buyer = franchises.find((f) => f.id === buyerFranchiseId)!;
  const sellSlot = user.squad.find((s) => s.player.id === sellPlayerId)!;

  if (evaluation.fairnessBadge === 'LOWBALL' && evaluation.acceptanceProbability < 55) {
    return {
      accepted: false,
      message: `${buyer.shortCode} declined your asking price for ${sellSlot.player.name}. Lower the cash ask or adjust players.`,
      franchises,
    };
  }

  const effectiveCash = offerType === 'PLAYER_SWAP' ? 0 : cashAskCr;
  const rivalIds =
    offerType === 'ALL_CASH'
      ? []
      : Array.from(new Set((requestedRivalPlayerIds ?? []).slice(0, 2)));
  const rivalSlots = rivalIds
    .map((id) => buyer.squad.find((s) => s.player.id === id))
    .filter((s): s is AcquiredPlayer => Boolean(s));
  const rivalIdSet = new Set(rivalSlots.map((s) => s.player.id));

  const updated = franchises.map((f) => {
    if (f.id === user.id) {
      const base = f.squad.filter((s) => s.player.id !== sellSlot.player.id);
      const nextSquad = [...base, ...rivalSlots];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? addCr(f.purseRemainingCr, effectiveCash)
            : subCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId === sellSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    if (f.id === buyer.id) {
      const base = f.squad.filter((s) => !rivalIdSet.has(s.player.id));
      const nextSquad = [
        ...base,
        offerType === 'ALL_CASH'
          ? { player: sellSlot.player, boughtPriceCr: roundCr(effectiveCash) }
          : sellSlot,
      ];
      return {
        ...f,
        purseRemainingCr:
          effectiveCash >= 0
            ? subCr(f.purseRemainingCr, effectiveCash)
            : addCr(f.purseRemainingCr, Math.abs(effectiveCash)),
        captainId:
          f.captainId && rivalIdSet.has(f.captainId)
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    return f;
  });

  const msg =
    offerType === 'ALL_CASH'
      ? `Sold! ${sellSlot.player.name} moves to ${buyer.shortCode} for ₹${effectiveCash.toFixed(2)} Cr.`
      : `Deal Done! Traded ${sellSlot.player.name} to ${buyer.shortCode} for ${rivalSlots.map((s) => s.player.name).join(' + ')}${
          effectiveCash !== 0
            ? effectiveCash > 0
              ? ` + ₹${effectiveCash.toFixed(2)} Cr`
              : ` (Paid ₹${Math.abs(effectiveCash).toFixed(2)} Cr)`
            : ''
        }.`;

  return { accepted: true, message: msg, franchises: updated };
}

/**
 * Builds the Mini-Auction pool from unowned free agents + released players
 * so teams can refill gaps while keeping their retained squads and purses.
 */
export function buildMiniAuctionState(
  franchises: Franchise[],
  releasedPlayers: Player[],
  config: RoomConfig,
  rng: () => number = Math.random,
  seasonYear = 1,
): AuctionState {
  const mode = resolveModeSpec(config);
  const ownedIds = new Set<string>();
  for (const f of franchises) {
    for (const s of f.squad) ownedIds.add(s.player.id);
  }

  const allCurated = loadCuratedPlayers();
  const eraCurated = filterAndDeduplicatePlayers(config.selectedEras, allCurated);

  // Mode-Scaled Fresh Rank C Domestic Rookie Batch (Blitz=10, Standard=15, Super Realistic/Freestyle=20)
  const freshRookies = generateSeasonalRookieBatch(
    config.mode,
    ownedIds,
    seasonYear,
    rng,
  );

  const freeReleased = releasedPlayers.filter((p) => !ownedIds.has(p.id));
  const freeEra = eraCurated.filter(
    (p) => !ownedIds.has(p.id) && !freeReleased.some((r) => r.id === p.id),
  );
  const freeOther = allCurated.filter(
    (p) =>
      !ownedIds.has(p.id) &&
      !freeReleased.some((r) => r.id === p.id) &&
      !freeEra.some((e) => e.id === p.id),
  );

  const slotsNeeded = franchises.reduce(
    (acc, f) => acc + Math.max(0, mode.minSquadSize - f.squad.length),
    0,
  );
  const targetPoolSize = Math.max(
    14 + freshRookies.length,
    slotsNeeded + franchises.length * 3 + freshRookies.length,
  );

  const teamsLackingWk = franchises.filter(
    (f) => !f.squad.some((s) => s.player.role === 'WK'),
  ).length;

  const combinedCandidates = [
    ...shuffleArr(freeReleased, rng),
    ...freshRookies,
    ...shuffleArr(freeEra, rng),
    ...shuffleArr(freeOther, rng),
  ];

  const picked: Player[] = [...freshRookies];
  const used = new Set<string>(freshRookies.map((r) => r.id));

  if (teamsLackingWk > 0) {
    for (const p of combinedCandidates) {
      if (picked.filter((x) => x.role === 'WK').length >= teamsLackingWk + 2) break;
      if (p.role === 'WK' && !used.has(p.id)) {
        used.add(p.id);
        picked.push(p);
      }
    }
  }

  for (const p of combinedCandidates) {
    if (picked.length >= targetPoolSize) break;
    if (!used.has(p.id)) {
      used.add(p.id);
      picked.push(p);
    }
  }

  const finalPool = shuffleArr(picked, rng);

  return {
    deckMode: 'BALANCED_SHUFFLE',
    pool: finalPool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: 'BALANCED_SHUFFLE',
    currentIndex: 0,
    currentBidCr: roundCr(finalPool[0]?.basePriceCr ?? 0.2),
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: finalPool.length > 0 ? 'SET_PREVIEW' : 'COMPLETE',
  };
}

/**
 * Every 3rd year (Years 3, 6, ... 48) in a 50-year Dynasty: executes Mega Auction retentions (+20% price),
 * resets purses to startingPurse - retainedCost, triggers Standard Mode +2 expansion (6 -> 8 -> 10),
 * injects fresh mode-scaled Rank C rookies, and generates a brand-new full Mega Auction pool.
 */
/**
 * Builds an exact Mega Auction candidate pool split 60% Returning / Released League Veterans
 * and 40% Fresh New Additions (rookies + unretained alternate prospects), prioritizing Indian players.
 */
export function buildMegaAuction60_40Pool(params: {
  returningPool: Player[];
  newPool: Player[];
  targetSize: number;
  rng?: () => number;
}): {
  pool: Player[];
  returningCount: number;
  newCount: number;
  targetSize: number;
} {
  const { returningPool, newPool, targetSize, rng = Math.random } = params;
  const targetReturning = Math.round(targetSize * 0.6);
  const targetNew = Math.max(0, targetSize - targetReturning);

  const pickIndianFirst = (list: Player[], need: number, used: Set<string>): Player[] => {
    const available = list.filter((p) => !used.has(p.id));
    const ind = shuffleArr(available.filter((p) => !p.isOverseas), rng);
    const ovs = shuffleArr(available.filter((p) => p.isOverseas), rng);
    const wantInd = Math.min(ind.length, Math.round(need * 0.75));
    const picked: Player[] = [];
    for (const p of ind.slice(0, wantInd)) {
      if (picked.length >= need) break;
      used.add(p.id);
      picked.push(p);
    }
    for (const p of ovs) {
      if (picked.length >= need) break;
      if (used.has(p.id)) continue;
      used.add(p.id);
      picked.push(p);
    }
    for (const p of ind.slice(wantInd)) {
      if (picked.length >= need) break;
      if (used.has(p.id)) continue;
      used.add(p.id);
      picked.push(p);
    }
    return picked;
  };

  const used = new Set<string>();
  const retPicked = pickIndianFirst(returningPool, targetReturning, used);
  const newPicked = pickIndianFirst(newPool, targetNew, used);

  // Backfill if one bucket ran short so total stays exact
  const deficit = targetSize - (retPicked.length + newPicked.length);
  if (deficit > 0) {
    const extraFromRet = pickIndianFirst(returningPool, deficit, used);
    retPicked.push(...extraFromRet);
  }
  const deficit2 = targetSize - (retPicked.length + newPicked.length);
  if (deficit2 > 0) {
    const extraFromNew = pickIndianFirst(newPool, deficit2, used);
    newPicked.push(...extraFromNew);
  }

  return {
    pool: [...retPicked, ...newPicked],
    returningCount: retPicked.length,
    newCount: newPicked.length,
    targetSize,
  };
}

export function buildMegaAuctionRetentionState(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  retainedUserPlayerIds: string[];
  config: RoomConfig;
  currentYear?: number;
  deckMode?: AuctionDeckMode;
  rng?: () => number;
}): {
  franchises: Franchise[];
  auctionState: AuctionState;
  error: string | null;
  expandedConfig?: RoomConfig;
  expansionAddedNames?: string[];
  megaPoolBreakdown?: {
    returningCount: number;
    newCount: number;
    targetSize: number;
  };
} {
  const {
    franchises,
    userFranchiseId,
    retainedUserPlayerIds,
    config,
    currentYear = 3,
    deckMode = 'BALANCED_SHUFFLE',
    rng = Math.random,
  } = params;
  const mode = resolveModeSpec(config);
  const maxRetentions = getMaxRetentionSlots(mode);

  const user = franchises.find((f) => f.id === userFranchiseId);
  if (!user) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng, currentYear),
      error: 'User franchise not found.',
    };
  }

  const uniqueUserIds = Array.from(new Set(retainedUserPlayerIds));
  if (uniqueUserIds.length > maxRetentions) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng, currentYear),
      error: `Select up to ${maxRetentions} retentions max.`,
    };
  }

  const retainedUserSlots: AcquiredPlayer[] = [];
  let userRetentionCost = 0;
  for (const pid of uniqueUserIds) {
    const found = user.squad.find((s) => s.player.id === pid);
    if (found) {
      const nextPrice = calculateRetentionCostCr(found.boughtPriceCr);
      retainedUserSlots.push({ player: found.player, boughtPriceCr: nextPrice });
      userRetentionCost = addCr(userRetentionCost, nextPrice);
    }
  }

  const userRemainingMandatory = Math.max(
    0,
    mode.minSquadSize - retainedUserSlots.length,
  );
  const minReserve = userRemainingMandatory * 0.2;
  if (subCr(mode.startingPurseCr, userRetentionCost) < minReserve) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng, currentYear),
      error: `Retention cost (₹${userRetentionCost.toFixed(2)} Cr) leaves insufficient purse for remaining ${userRemainingMandatory} squad slots.`,
    };
  }

  const allRetainedIds = new Set<string>(uniqueUserIds);
  let nextFranchises: Franchise[] = franchises.map((f) => {
    if (f.id === userFranchiseId) {
      return {
        ...f,
        purseRemainingCr: subCr(mode.startingPurseCr, userRetentionCost),
        captainId:
          f.captainId && uniqueUserIds.includes(f.captainId)
            ? f.captainId
            : retainedUserSlots[0]?.player.id ?? null,
        squad: retainedUserSlots,
      };
    }

    const botMaxKeep = Math.min(
      maxRetentions,
      mode.id === 'SUPER_REALISTIC' ? 5 : mode.id === 'STANDARD' ? 4 : 2,
    );
    const candidates = [...f.squad].sort(
      (a, b) => computePlayerStarRating(b.player) - computePlayerStarRating(a.player),
    );
    const botRetained: AcquiredPlayer[] = [];
    let botCost = 0;
    let botOvs = 0;

    for (const s of candidates) {
      if (botRetained.length >= botMaxKeep) break;
      if (s.player.isOverseas && botOvs >= mode.maxOverseasSquad) continue;
      const cost = calculateRetentionCostCr(s.boughtPriceCr);
      const nextCost = addCr(botCost, cost);
      const remSlots = Math.max(0, mode.minSquadSize - (botRetained.length + 1));
      if (subCr(mode.startingPurseCr, nextCost) < remSlots * 0.2 + 2) continue;
      botRetained.push({ player: s.player, boughtPriceCr: cost });
      botCost = nextCost;
      if (s.player.isOverseas) botOvs++;
      allRetainedIds.add(s.player.id);
    }

    return {
      ...f,
      purseRemainingCr: subCr(mode.startingPurseCr, botCost),
      captainId: botRetained[0]?.player.id ?? null,
      squad: botRetained,
    };
  });

  // Standard Mode League Expansion: +2 new AI franchises per Mega Auction (6 -> 8 -> 10 max)
  const expansionAddedNames: string[] = [];
  let expandedConfig: RoomConfig = config;
  if (config.mode === 'STANDARD' && nextFranchises.length < 10) {
    const existingNames = new Set(
      nextFranchises.map((f) => f.name.toLowerCase()),
    );
    const existingCodes = new Set(
      nextFranchises.map((f) => f.shortCode.toLowerCase()),
    );
    const availableOfficial = OFFICIAL_IPL_FRANCHISES.filter(
      (o) =>
        !existingNames.has(o.name.toLowerCase()) &&
        !existingCodes.has(o.shortCode.toLowerCase()),
    );
    const slotsToAdd = Math.min(2, 10 - nextFranchises.length);
    for (let i = 0; i < slotsToAdd; i++) {
      const tmpl = availableOfficial[i];
      if (!tmpl) break;
      const expId = `exp_${currentYear}_${i}_${tmpl.id}`;
      nextFranchises.push({
        id: expId,
        name: tmpl.name,
        shortCode: tmpl.shortCode,
        accentHex: tmpl.primaryHex,
        secondaryHex: tmpl.secondaryHex,
        isBot: true,
        isHost: false,
        purseRemainingCr: mode.startingPurseCr,
        captainId: null,
        seasonalFormFactor: 1.0,
        squad: [],
      });
      expansionAddedNames.push(tmpl.name);
    }
    if (expansionAddedNames.length > 0) {
      nextFranchises = assignHomePitchesToFranchises(
        nextFranchises,
        userFranchiseId,
        user.homePitchId,
      );
      const nextCount = Math.min(10, nextFranchises.length) as 4 | 6 | 8 | 10;
      expandedConfig = {
        ...config,
        totalTeams: nextCount,
        botAllowance: Math.max(0, nextCount - 1),
      };
    }
  }

  // Identify prior-season league players (for 60% Returning / 40% New split)
  const priorLeagueIds = new Set<string>();
  const protectedCaptainIds = new Set<string>();
  for (const f of franchises) {
    if (f.captainId && allRetainedIds.has(f.captainId)) {
      protectedCaptainIds.add(f.captainId);
    }
    for (const s of f.squad) {
      priorLeagueIds.add(s.player.id);
    }
  }
  const excludedIds = new Set<string>([...allRetainedIds, ...protectedCaptainIds]);

  // Build fresh candidate pool excluding retained/captains + fresh seasonal Rank C rookie batch
  const allCurated = loadCuratedPlayers().filter((p) => !excludedIds.has(p.id));
  const eraFiltered = filterAndDeduplicatePlayers(config.selectedEras, allCurated);
  const freshRookies = generateSeasonalRookieBatch(
    config.mode,
    excludedIds,
    currentYear + 1,
    rng,
  );
  const basePool =
    eraFiltered.length >= mode.minSquadSize * nextFranchises.length
      ? eraFiltered
      : allCurated;

  const returningCandidates = basePool.filter((p) => priorLeagueIds.has(p.id));
  const newCandidates = [
    ...freshRookies,
    ...basePool.filter((p) => !priorLeagueIds.has(p.id)),
  ];

  // Strict cap for BALANCED_SHUFFLE Mega Auction: (squadSize * totalTeams) + 10 (60% Returning / 40% New preference)
  const targetMegaSize =
    mode.maxSquadSize * expandedConfig.totalTeams + 10;
  const split60_40 = buildMegaAuction60_40Pool({
    returningPool: returningCandidates,
    newPool: newCandidates,
    targetSize: Math.min(targetMegaSize, returningCandidates.length + newCandidates.length),
    rng,
  });

  // Keep role-rich overflow candidates after the 60/40 slice so BALANCED_SHUFFLE never falls short of role quotas
  const splitIds = new Set(split60_40.pool.map((p) => p.id));
  const overflowPool = [
    ...returningCandidates.filter((p) => !splitIds.has(p.id)),
    ...newCandidates.filter((p) => !splitIds.has(p.id)),
  ];
  const fullRolePool = [...split60_40.pool, ...overflowPool];

  const balancedResult =
    deckMode === 'BALANCED_SHUFFLE'
      ? buildDynamicBalancedDeck(
          expandedConfig,
          expandedConfig.shuffleDeckConfig,
          rng,
          fullRolePool,
        )
      : null;

  const finalPool = balancedResult
    ? balancedResult.deck
    : shuffleArr(
        split60_40.pool.length >= mode.minSquadSize * nextFranchises.length
          ? split60_40.pool
          : fullRolePool,
        rng,
      );

  const returningCountFinal = finalPool.filter((p) => priorLeagueIds.has(p.id)).length;
  const newCountFinal = finalPool.length - returningCountFinal;

  const auctionState: AuctionState = {
    deckMode,
    pool: finalPool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: deckMode === 'BALANCED_SHUFFLE' ? 'BALANCED_SHUFFLE' : 'MARQUEE',
    balancedDeckSpec: balancedResult?.spec,
    currentIndex: 0,
    currentBidCr: roundCr(finalPool[0]?.basePriceCr ?? 0.2),
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: 'SET_PREVIEW',
  };

  return {
    franchises: nextFranchises,
    auctionState,
    error: null,
    expandedConfig,
    expansionAddedNames,
    megaPoolBreakdown: {
      returningCount: returningCountFinal,
      newCount: newCountFinal,
      targetSize: targetMegaSize,
    },
  };
}

export function startNextCareerSeasonSchedule(
  franchises: Franchise[],
  config: RoomConfig,
): { fixtures: MatchFixture[]; teamLineups: Record<string, MatchLineup> } {
  const mode = resolveModeSpec(config);
  const fixtures = generateLeagueSchedule(
    franchises,
    mode.id === 'FREESTYLE' ? mode.minMatchesPerTeam : config.matchesPerTeam,
    Boolean(mode.isTestFormat),
  );
  return { fixtures, teamLineups: {} };
}

export interface CareerSnapshot {
  career: CareerState;
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  fixtures: MatchFixture[];
  teamLineups: Record<string, MatchLineup>;
  difficulty: DifficultyLevel;
  savedAtIso: string;
}

export function saveCareerSnapshot(
  snapshot: CareerSnapshot,
  storage: Pick<Storage, 'setItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(CAREER_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCareerSnapshot(
  storage: Pick<Storage, 'getItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): CareerSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerSnapshot;
    if (!parsed?.career || !parsed?.franchises || !parsed?.config) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearCareerSnapshot(
  storage: Pick<Storage, 'removeItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.removeItem(CAREER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function appendCareerYearArchive(
  career: CareerState,
  archive: CareerYearArchive,
): CareerState {
  const withoutYear = career.completedCycles.filter((c) => c.year !== archive.year);
  return {
    ...career,
    completedCycles: [...withoutYear, archive].sort((a, b) => a.year - b.year),
  };
}
