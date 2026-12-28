import {
  autoSelectLineup,
  calculateMatchImpactBreakdown,
  computeMatchManOfTheMatch,
  computeMatchResult,
  computeTestMatchResult,
  createInitialInnings,
  decideBotToss,
  isTestInnings3EndsMatch,
  isTiedWhiteBallMatch,
  resolveSuperOverInstant,
  simulateFullInnings,
  syncLineupAfterImpactSub,
} from './matchSimulator';
import {
  getPitchById,
  getRandomPitch,
  NEUTRAL_CHAMPIONSHIP_PITCH,
} from './pitchDatabase';
import {
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  InningsState,
  MatchFixture,
  OrangeCapRow,
  PointsRow,
  PurpleCapRow,
  SquadPlayerTournamentStat,
  SuperOverState,
} from './types';

/**
 * Generates league fixtures matching `matchesPerTeam` cleanly across all franchises
 * (e.g. Blitz 2-3 matches/team, Standard min 4 matches/team, Super Realistic full rounds).
 */
export function generateLeagueSchedule(
  franchises: Franchise[],
  matchesPerTeam: number,
  isTestMatch = false,
): MatchFixture[] {
  const n = franchises.length;
  if (n < 2) return [];

  // Standard circle-method round-robin generator (n is always even: 4, 6, 8, 10)
  const fixtures: MatchFixture[] = [];
  const teams = [...franchises];
  const fixed = teams[0];
  let rotating = teams.slice(1);
  let matchNum = 1;

  for (let round = 0; round < matchesPerTeam; round++) {
    const circle = [fixed, ...rotating];
    const half = circle.length / 2;
    for (let i = 0; i < half; i++) {
      const a = circle[i];
      const b = circle[circle.length - 1 - i];
      const home = round % 2 === 0 ? a : b;
      const away = round % 2 === 0 ? b : a;
      fixtures.push({
        id: `match_${matchNum}`,
        stage: 'LEAGUE',
        label: `Match ${matchNum}`,
        homeFranchiseId: home.id,
        awayFranchiseId: away.id,
        pitch: home.homePitchId
          ? getPitchById(home.homePitchId, home.customGround)
          : getRandomPitch(),
        isTestMatch,
        completed: false,
        winnerId: null,
        resultSummary: null,
        innings1: null,
        innings2: null,
      });
      matchNum++;
    }
    // Rotate clockwise
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, -1)];
  }

  return fixtures;
}

/**
 * Returns the ID of the strictly next playable fixture (the first incomplete fixture
 * in schedule order). Returns null once all fixtures are complete.
 */
export function getNextActiveFixtureId(fixtures: MatchFixture[]): string | null {
  const next = fixtures.find((f) => !f.completed);
  return next ? next.id : null;
}

/**
 * Strict sequential match lock check: only the single first incomplete fixture
 * is unlocked for Live Play or single-match Instant Simulate.
 */
export function isFixtureUnlocked(
  fixtures: MatchFixture[],
  fixtureId: string,
): boolean {
  const nextId = getNextActiveFixtureId(fixtures);
  return nextId !== null && nextId === fixtureId;
}

export function calculatePointsTable(
  franchises: Franchise[],
  fixtures: MatchFixture[],
): PointsRow[] {
  const rows = new Map<string, PointsRow>();
  for (const f of franchises) {
    rows.set(f.id, {
      franchiseId: f.id,
      franchiseName: f.name,
      shortCode: f.shortCode,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      bonusPoints: 0,
      runsScored: 0,
      ballsFaced: 0,
      runsConceded: 0,
      ballsBowled: 0,
      nrr: 0,
    });
  }

  for (const fx of fixtures) {
    if (!fx.completed || fx.stage !== 'LEAGUE' || !fx.innings1 || !fx.innings2) {
      continue;
    }

    const applyInnings = (inn: InningsState) => {
      const batRow = rows.get(inn.battingFranchiseId);
      const bowlRow = rows.get(inn.bowlingFranchiseId);
      const effectiveBalls =
        inn.wickets >= inn.maxWickets ? inn.maxOvers * 6 : inn.ballsBowled;

      if (batRow) {
        batRow.runsScored += inn.runs;
        batRow.ballsFaced += Math.max(1, effectiveBalls);
      }
      if (bowlRow) {
        bowlRow.runsConceded += inn.runs;
        bowlRow.ballsBowled += Math.max(1, effectiveBalls);
      }
    };

    for (const inn of [fx.innings1, fx.innings2, fx.innings3, fx.innings4]) {
      if (inn) {
        applyInnings(inn);
      }
    }

    const homeRow = rows.get(fx.homeFranchiseId);
    const awayRow = rows.get(fx.awayFranchiseId);
    if (homeRow) homeRow.played += 1;
    if (awayRow) awayRow.played += 1;

    if (fx.winnerId === fx.homeFranchiseId) {
      if (homeRow) {
        homeRow.won += 1;
        homeRow.points += 2;
      }
      if (awayRow) awayRow.lost += 1;
    } else if (fx.winnerId === fx.awayFranchiseId) {
      if (awayRow) {
        awayRow.won += 1;
        awayRow.points += 2;
      }
      if (homeRow) homeRow.lost += 1;
    } else {
      // Drawn Test Match or Tied match awards 1 point each
      if (homeRow) {
        homeRow.tied += 1;
        homeRow.points += 1;
      }
      if (awayRow) {
        awayRow.tied += 1;
        awayRow.points += 1;
      }
    }

    if (fx.bashBoostWinnerId) {
      const bbRow = rows.get(fx.bashBoostWinnerId);
      if (bbRow) {
        bbRow.points += 1;
        bbRow.bonusPoints = (bbRow.bonusPoints ?? 0) + 1;
      }
    }
  }

  const list = Array.from(rows.values()).map((r) => {
    const forRate = r.ballsFaced > 0 ? r.runsScored / (r.ballsFaced / 6) : 0;
    const againstRate =
      r.ballsBowled > 0 ? r.runsConceded / (r.ballsBowled / 6) : 0;
    return {
      ...r,
      nrr: Math.round((forRate - againstRate) * 1000) / 1000,
    };
  });

  return list.sort(
    (a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won,
  );
}

/**
 * Compulsory Top-4 IPL Playoffs across ALL 3 modes:
 * Qualifier 1 (1st vs 2nd), Eliminator (3rd vs 4th),
 * Qualifier 2 (Loser Q1 vs Winner Eliminator), and Grand Final.
 */
export function advancePlayoffBracket(
  fixtures: MatchFixture[],
  pointsTable: PointsRow[],
  _mode: GameModeSpec,
): MatchFixture[] {
  const leagueFixtures = fixtures.filter((f) => f.stage === 'LEAGUE');
  if (leagueFixtures.some((f) => !f.completed)) {
    return fixtures;
  }

  const next = [...fixtures];
  const q1 = next.find((f) => f.stage === 'QUALIFIER_1');
  const elim = next.find((f) => f.stage === 'ELIMINATOR');

  const isTest = Boolean(_mode.isTestFormat);
  if (!q1 && !elim && pointsTable.length >= 4) {
    next.push(
      {
        id: 'match_q1',
        stage: 'QUALIFIER_1',
        label: 'Qualifier 1',
        homeFranchiseId: pointsTable[0].franchiseId,
        awayFranchiseId: pointsTable[1].franchiseId,
        pitch: NEUTRAL_CHAMPIONSHIP_PITCH,
        isTestMatch: isTest,
        completed: false,
        winnerId: null,
        resultSummary: null,
        innings1: null,
        innings2: null,
      },
      {
        id: 'match_elim',
        stage: 'ELIMINATOR',
        label: 'Eliminator',
        homeFranchiseId: pointsTable[2].franchiseId,
        awayFranchiseId: pointsTable[3].franchiseId,
        pitch: NEUTRAL_CHAMPIONSHIP_PITCH,
        isTestMatch: isTest,
        completed: false,
        winnerId: null,
        resultSummary: null,
        innings1: null,
        innings2: null,
      },
    );
    return next;
  }

  const q2 = next.find((f) => f.stage === 'QUALIFIER_2');
  if (q1?.completed && elim?.completed && !q2 && q1.winnerId && elim.winnerId) {
    const q1Loser =
      q1.winnerId === q1.homeFranchiseId ? q1.awayFranchiseId : q1.homeFranchiseId;
    next.push({
      id: 'match_q2',
      stage: 'QUALIFIER_2',
      label: 'Qualifier 2',
      homeFranchiseId: q1Loser,
      awayFranchiseId: elim.winnerId,
      pitch: NEUTRAL_CHAMPIONSHIP_PITCH,
      isTestMatch: isTest,
      completed: false,
      winnerId: null,
      resultSummary: null,
      innings1: null,
      innings2: null,
    });
    return next;
  }

  const fin = next.find((f) => f.stage === 'FINAL');
  if (q1?.completed && q2?.completed && !fin && q1.winnerId && q2.winnerId) {
    next.push({
      id: 'match_final',
      stage: 'FINAL',
      label: 'Grand Final',
      homeFranchiseId: q1.winnerId,
      awayFranchiseId: q2.winnerId,
      pitch: NEUTRAL_CHAMPIONSHIP_PITCH,
      isTestMatch: isTest,
      completed: false,
      winnerId: null,
      resultSummary: null,
      innings1: null,
      innings2: null,
    });
  }

  return next;
}

export function simulateFixtureInstant(
  fixture: MatchFixture,
  franchises: Franchise[],
  mode: GameModeSpec,
  rng: () => number = Math.random,
  difficulty: DifficultyLevel = 'NORMAL',
  userFranchiseId?: string | null,
): MatchFixture {
  const home = franchises.find((f) => f.id === fixture.homeFranchiseId);
  const away = franchises.find((f) => f.id === fixture.awayFranchiseId);
  if (!home || !away) return fixture;

  const pitch =
    fixture.pitch ??
    (fixture.stage !== 'LEAGUE'
      ? NEUTRAL_CHAMPIONSHIP_PITCH
      : home.homePitchId
        ? getPitchById(home.homePitchId, home.customGround)
        : getRandomPitch());

  const homeLineup = autoSelectLineup(home, mode, pitch, difficulty);
  const awayLineup = autoSelectLineup(away, mode, pitch, difficulty);

  const tossWinner = rng() < 0.5 ? home : away;
  const tossLoser = tossWinner.id === home.id ? away : home;
  const winnerLineup = tossWinner.id === home.id ? homeLineup : awayLineup;
  const tossDecision = decideBotToss(tossWinner, tossLoser, winnerLineup);

  const firstTeam =
    tossDecision === 'BAT' ? tossWinner : tossLoser;
  const secondTeam =
    firstTeam.id === home.id ? away : home;
  const firstLineup = firstTeam.id === home.id ? homeLineup : awayLineup;
  const secondLineup = secondTeam.id === home.id ? homeLineup : awayLineup;

  const inn1Init = createInitialInnings(
    firstTeam,
    secondTeam,
    firstLineup,
    secondLineup,
    mode,
  );
  const inn1 = simulateFullInnings(
    inn1Init,
    1,
    firstTeam,
    secondTeam,
    firstLineup,
    null,
    rng,
    pitch,
    difficulty,
    userFranchiseId,
  );

  const syncedSecondLineup = syncLineupAfterImpactSub(
    secondLineup,
    inn1,
    secondTeam,
  );
  const syncedFirstLineup = syncLineupAfterImpactSub(
    firstLineup,
    inn1,
    firstTeam,
  );

  const isTest = Boolean(mode.isTestFormat || fixture.isTestMatch);

  const inn2Init = createInitialInnings(
    secondTeam,
    firstTeam,
    syncedSecondLineup,
    syncedFirstLineup,
    mode,
  );
  const inn2 = simulateFullInnings(
    inn2Init,
    2,
    secondTeam,
    firstTeam,
    syncedSecondLineup,
    isTest ? null : inn1.runs + 1,
    rng,
    pitch,
    difficulty,
    userFranchiseId,
    fixture.stage,
  );

  if (isTest) {
    const inn3Init = createInitialInnings(
      firstTeam,
      secondTeam,
      syncedFirstLineup,
      syncedSecondLineup,
      mode,
    );
    const inn3 = simulateFullInnings(
      inn3Init,
      3,
      firstTeam,
      secondTeam,
      syncedFirstLineup,
      null,
      rng,
      pitch,
      difficulty,
      userFranchiseId,
    );

    let inn4: InningsState | null = null;
    if (!isTestInnings3EndsMatch(inn1, inn2, inn3)) {
      const target4 = inn1.runs + inn3.runs - inn2.runs + 1;
      const inn4Init = createInitialInnings(
        secondTeam,
        firstTeam,
        syncedSecondLineup,
        syncedFirstLineup,
        mode,
      );
      inn4 = simulateFullInnings(
        inn4Init,
        4,
        secondTeam,
        firstTeam,
        syncedSecondLineup,
        target4,
        rng,
        pitch,
        difficulty,
        userFranchiseId,
      );
    }

    const res = computeTestMatchResult(
      firstTeam,
      secondTeam,
      inn1,
      inn2,
      inn3,
      inn4,
      fixture.stage !== 'LEAGUE',
    );
    const manOfTheMatch = computeMatchManOfTheMatch(
      firstTeam,
      secondTeam,
      inn1,
      inn2,
      res.winnerId,
      inn3,
      inn4,
    );
    return {
      ...fixture,
      isTestMatch: true,
      tossWinnerId: tossWinner.id,
      tossDecision,
      firstInningsTeamId: firstTeam.id,
      secondInningsTeamId: secondTeam.id,
      completed: true,
      isDraw: res.isDraw,
      winnerId: res.winnerId,
      resultSummary: res.resultSummary,
      manOfTheMatch,
      innings1: inn1,
      innings2: inn2,
      innings3: inn3,
      innings4: inn4,
    };
  }

  let superOver: SuperOverState | null = null;
  if (isTiedWhiteBallMatch(inn1, inn2, false)) {
    superOver = resolveSuperOverInstant(
      firstTeam,
      secondTeam,
      syncedFirstLineup,
      syncedSecondLineup,
      pitch,
      difficulty,
      rng,
    );
  }

  const res = computeMatchResult(firstTeam, secondTeam, inn1, inn2, superOver);
  const manOfTheMatch = computeMatchManOfTheMatch(
    firstTeam,
    secondTeam,
    inn1,
    inn2,
    res.winnerId,
  );
  return {
    ...fixture,
    pitch,
    tossWinnerId: tossWinner.id,
    tossDecision,
    firstInningsTeamId: firstTeam.id,
    secondInningsTeamId: secondTeam.id,
    completed: true,
    winnerId: res.winnerId,
    resultSummary: res.resultSummary,
    manOfTheMatch,
    innings1: inn1,
    innings2: inn2,
    superOver,
  };
}

export interface TournamentLeaderboards {
  orangeCapList: OrangeCapRow[];
  purpleCapList: PurpleCapRow[];
  mvpLeaderboard: SquadPlayerTournamentStat[];
  squadStats: SquadPlayerTournamentStat[];
}

export function computeTournamentLeaderboards(
  fixtures: MatchFixture[],
  franchises: Franchise[],
): TournamentLeaderboards {
  const getFranchise = (id: string) => franchises.find((f) => f.id === id);
  const getFranchiseName = (id: string) =>
    getFranchise(id)?.name ?? 'Franchise';
  const getFranchiseShort = (id: string) =>
    getFranchise(id)?.shortCode ?? 'IPL';

  const batMap = new Map<
    string,
    {
      playerName: string;
      franchiseId: string;
      franchiseName: string;
      franchiseShortCode: string;
      matches: Set<string>;
      innings: number;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      highestScore: number;
    }
  >();

  const bowlMap = new Map<
    string,
    {
      playerName: string;
      franchiseId: string;
      franchiseName: string;
      franchiseShortCode: string;
      matches: Set<string>;
      oversBalls: number;
      runsConceded: number;
      wickets: number;
      foursConceded: number;
      sixesConceded: number;
      catches: number;
      stumpings: number;
      bestWickets: number;
      bestRuns: number;
    }
  >();

  const mvpAwardsMap = new Map<string, number>();
  const impactPtsMap = new Map<string, number>();
  const mvpDeltaMap = new Map<string, number>();

  for (const fx of fixtures) {
    if (!fx.completed) continue;

    if (fx.innings1 && fx.innings2) {
      const matchBreakdowns = calculateMatchImpactBreakdown(
        fx.innings1,
        fx.innings2,
        fx.winnerId,
        fx.innings3 ?? null,
        fx.innings4 ?? null,
      );
      for (const bd of matchBreakdowns) {
        impactPtsMap.set(
          bd.playerId,
          Math.round(((impactPtsMap.get(bd.playerId) ?? 0) + bd.impactPoints) * 10) / 10,
        );
      }
      const potm =
        fx.manOfTheMatch ??
        (() => {
          const home = getFranchise(fx.homeFranchiseId);
          const away = getFranchise(fx.awayFranchiseId);
          if (!home || !away) return null;
          return computeMatchManOfTheMatch(
            home,
            away,
            fx.innings1!,
            fx.innings2!,
            fx.winnerId,
            fx.innings3 ?? null,
            fx.innings4 ?? null,
          );
        })();
      if (potm) {
        mvpAwardsMap.set(potm.playerId, (mvpAwardsMap.get(potm.playerId) ?? 0) + 1);
      }
    } else if (fx.manOfTheMatch) {
      mvpAwardsMap.set(
        fx.manOfTheMatch.playerId,
        (mvpAwardsMap.get(fx.manOfTheMatch.playerId) ?? 0) + 1,
      );
    }

    for (const inn of [fx.innings1, fx.innings2, fx.innings3, fx.innings4]) {
      if (!inn) continue;
      const batFranchiseName = getFranchiseName(inn.battingFranchiseId);
      const batFranchiseShort = getFranchiseShort(inn.battingFranchiseId);
      const bowlFranchiseName = getFranchiseName(inn.bowlingFranchiseId);
      const bowlFranchiseShort = getFranchiseShort(inn.bowlingFranchiseId);

      for (const b of inn.battingCard) {
        const entry = batMap.get(b.playerId) ?? {
          playerName: b.name,
          franchiseId: inn.battingFranchiseId,
          franchiseName: batFranchiseName,
          franchiseShortCode: batFranchiseShort,
          matches: new Set<string>(),
          innings: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          highestScore: 0,
        };
        entry.matches.add(fx.id);
        if (b.balls > 0 || b.out) {
          entry.innings += 1;
          // Negative MVP batting penalties (Duck -10, Slow knock <100 SR on >=10 balls -8)
          let batPenalty = 0;
          if (b.runs === 0 && b.out) batPenalty -= 10;
          if (b.balls >= 10 && (b.runs / b.balls) * 100 < 100) batPenalty -= 8;
          if (batPenalty !== 0) {
            mvpDeltaMap.set(b.playerId, (mvpDeltaMap.get(b.playerId) ?? 0) + batPenalty);
          }
        }
        entry.runs += b.runs;
        entry.balls += b.balls;
        entry.fours += b.fours;
        entry.sixes += b.sixes;
        if (b.runs > entry.highestScore) {
          entry.highestScore = b.runs;
        }
        batMap.set(b.playerId, entry);
      }

      for (const bw of inn.bowlingCard) {
        const entry = bowlMap.get(bw.playerId) ?? {
          playerName: bw.name,
          franchiseId: inn.bowlingFranchiseId,
          franchiseName: bowlFranchiseName,
          franchiseShortCode: bowlFranchiseShort,
          matches: new Set<string>(),
          oversBalls: 0,
          runsConceded: 0,
          wickets: 0,
          foursConceded: 0,
          sixesConceded: 0,
          catches: 0,
          stumpings: 0,
          bestWickets: 0,
          bestRuns: 999,
        };
        entry.matches.add(fx.id);
        entry.oversBalls += bw.oversBalls;
        entry.runsConceded += bw.runsConceded;
        entry.wickets += bw.wickets;
        entry.foursConceded += bw.foursConceded ?? 0;
        entry.sixesConceded += bw.sixesConceded ?? 0;
        entry.catches += bw.catches ?? 0;
        entry.stumpings += bw.stumpings ?? 0;

        // Tournament MVP dot-ball bonus (+0.5/dot) & expensive/wicketless bowling penalties
        if (bw.oversBalls > 0) {
          let bowlAdj = 0;
          if ((bw.dotsBowled ?? 0) > 0) {
            bowlAdj += (bw.dotsBowled ?? 0) * 0.5;
          }
          if (bw.oversBalls >= 12) {
            const econ = bw.runsConceded / (bw.oversBalls / 6);
            if (econ > 10.5) bowlAdj -= 12;
            if (bw.wickets === 0 && econ > 9.0) bowlAdj -= 8;
          }
          if (bowlAdj !== 0) {
            mvpDeltaMap.set(bw.playerId, (mvpDeltaMap.get(bw.playerId) ?? 0) + bowlAdj);
          }
        }

        if (
          bw.wickets > entry.bestWickets ||
          (bw.wickets === entry.bestWickets && bw.runsConceded < entry.bestRuns)
        ) {
          entry.bestWickets = bw.wickets;
          entry.bestRuns = bw.runsConceded;
        }
        bowlMap.set(bw.playerId, entry);
      }
    }
  }

  const orangeCapList: OrangeCapRow[] = Array.from(batMap.entries())
    .map(([playerId, v]) => ({
      playerId,
      playerName: v.playerName,
      franchiseId: v.franchiseId,
      franchiseName: v.franchiseName,
      franchiseShortCode: v.franchiseShortCode,
      matches: v.matches.size,
      innings: v.innings,
      runs: v.runs,
      balls: v.balls,
      fours: v.fours,
      sixes: v.sixes,
      highestScore: v.highestScore,
      strikeRate:
        v.balls > 0 ? Math.round((v.runs / v.balls) * 1000) / 10 : 0,
      mvpAwardsCount: mvpAwardsMap.get(playerId) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.runs - a.runs ||
        b.strikeRate - a.strikeRate ||
        b.sixes - a.sixes,
    );

  const purpleCapList: PurpleCapRow[] = Array.from(bowlMap.entries())
    .filter(([, v]) => v.oversBalls > 0)
    .map(([playerId, v]) => ({
      playerId,
      playerName: v.playerName,
      franchiseId: v.franchiseId,
      franchiseName: v.franchiseName,
      franchiseShortCode: v.franchiseShortCode,
      matches: v.matches.size,
      oversBalls: v.oversBalls,
      runsConceded: v.runsConceded,
      wickets: v.wickets,
      economy:
        v.oversBalls > 0
          ? Math.round((v.runsConceded / (v.oversBalls / 6)) * 100) / 100
          : 0,
      foursConceded: v.foursConceded,
      sixesConceded: v.sixesConceded,
      bestWickets: v.bestWickets,
      bestRuns: v.bestRuns === 999 ? 0 : v.bestRuns,
      mvpAwardsCount: mvpAwardsMap.get(playerId) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.wickets - a.wickets ||
        a.economy - b.economy ||
        b.oversBalls - a.oversBalls,
    );

  const squadStats: SquadPlayerTournamentStat[] = [];
  for (const f of franchises) {
    for (const s of f.squad) {
      const bat = batMap.get(s.player.id);
      const bowl = bowlMap.get(s.player.id);
      const runs = bat?.runs ?? 0;
      const balls = bat?.balls ?? 0;
      const fours = bat?.fours ?? 0;
      const sixes = bat?.sixes ?? 0;
      const wickets = bowl?.wickets ?? 0;
      const oversBalls = bowl?.oversBalls ?? 0;
      const foursConceded = bowl?.foursConceded ?? 0;
      const sixesConceded = bowl?.sixesConceded ?? 0;
      const catches = bowl?.catches ?? 0;
      const stumpings = bowl?.stumpings ?? 0;
      const econ =
        oversBalls > 0
          ? Math.round(((bowl?.runsConceded ?? 0) / (oversBalls / 6)) * 100) / 100
          : 0;
      const matchesSet = new Set<string>([
        ...(bat ? Array.from(bat.matches) : []),
        ...(bowl ? Array.from(bowl.matches) : []),
      ]);
      const mvpAwardsCount = mvpAwardsMap.get(s.player.id) ?? 0;
      const computedImpact = impactPtsMap.get(s.player.id);
      const rawMvp =
        computedImpact !== undefined
          ? computedImpact + (mvpDeltaMap.get(s.player.id) ?? 0)
          : runs * 1.0 + wickets * 25 + (mvpDeltaMap.get(s.player.id) ?? 0);
      const mvpPoints = Math.round(Math.min(1000, Math.max(0, rawMvp)) * 10) / 10;

      squadStats.push({
        playerId: s.player.id,
        playerName: s.player.name,
        role: s.player.role,
        isOverseas: s.player.isOverseas,
        franchiseId: f.id,
        franchiseName: f.name,
        franchiseShortCode: f.shortCode,
        matches: matchesSet.size,
        runs,
        balls,
        fours,
        sixes,
        strikeRate: balls > 0 ? Math.round((runs / balls) * 1000) / 10 : 0,
        wickets,
        oversBalls,
        economy: econ,
        foursConceded,
        sixesConceded,
        catches,
        stumpings,
        mvpPoints,
        mvpAwardsCount,
      });
    }
  }

  const mvpLeaderboard = [...squadStats].sort(
    (a, b) =>
      b.mvpPoints - a.mvpPoints ||
      b.mvpAwardsCount - a.mvpAwardsCount ||
      b.runs - a.runs ||
      b.wickets - a.wickets,
  );

  return { orangeCapList, purpleCapList, mvpLeaderboard, squadStats };
}
