import {
  autoSelectLineup,
  computeMatchResult,
  createInitialInnings,
  simulateFullInnings,
} from './matchSimulator';
import {
  Franchise,
  GameModeSpec,
  InningsState,
  MatchFixture,
  PointsRow,
} from './types';

export function generateLeagueSchedule(
  franchises: Franchise[],
  rounds: 1 | 2,
): MatchFixture[] {
  const fixtures: MatchFixture[] = [];
  let matchNum = 1;

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < franchises.length; i++) {
      for (let j = i + 1; j < franchises.length; j++) {
        const home = r % 2 === 0 ? franchises[i] : franchises[j];
        const away = r % 2 === 0 ? franchises[j] : franchises[i];
        fixtures.push({
          id: `match_${matchNum}`,
          stage: 'LEAGUE',
          label: `Match ${matchNum}`,
          homeFranchiseId: home.id,
          awayFranchiseId: away.id,
          completed: false,
          winnerId: null,
          resultSummary: null,
          innings1: null,
          innings2: null,
        });
        matchNum++;
      }
    }
  }
  return fixtures;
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
      // Official cricket NRR rule: if all out, full quota of 120 balls counts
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

    applyInnings(fx.innings1);
    applyInnings(fx.innings2);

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

export function advancePlayoffBracket(
  fixtures: MatchFixture[],
  pointsTable: PointsRow[],
  mode: GameModeSpec,
): MatchFixture[] {
  const leagueFixtures = fixtures.filter((f) => f.stage === 'LEAGUE');
  if (leagueFixtures.some((f) => !f.completed)) {
    return fixtures;
  }

  const next = [...fixtures];

  if (!mode.hasFullPlayoffs) {
    // Blitz & Standard: Top 2 meet in Final
    const hasFinal = next.some((f) => f.stage === 'FINAL');
    if (!hasFinal && pointsTable.length >= 2) {
      next.push({
        id: 'match_final',
        stage: 'FINAL',
        label: 'Grand Final',
        homeFranchiseId: pointsTable[0].franchiseId,
        awayFranchiseId: pointsTable[1].franchiseId,
        completed: false,
        winnerId: null,
        resultSummary: null,
        innings1: null,
        innings2: null,
      });
    }
    return next;
  }

  // Super Realistic Mode: Qualifier 1 (1v2), Eliminator (3v4), Qualifier 2, Final
  const q1 = next.find((f) => f.stage === 'QUALIFIER_1');
  const elim = next.find((f) => f.stage === 'ELIMINATOR');

  if (!q1 && !elim && pointsTable.length >= 4) {
    next.push(
      {
        id: 'match_q1',
        stage: 'QUALIFIER_1',
        label: 'Qualifier 1',
        homeFranchiseId: pointsTable[0].franchiseId,
        awayFranchiseId: pointsTable[1].franchiseId,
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
): MatchFixture {
  const home = franchises.find((f) => f.id === fixture.homeFranchiseId);
  const away = franchises.find((f) => f.id === fixture.awayFranchiseId);
  if (!home || !away) return fixture;

  const homeLineup = autoSelectLineup(home, mode);
  const awayLineup = autoSelectLineup(away, mode);

  const inn1Init = createInitialInnings(home, away, homeLineup, awayLineup, 20);
  const inn1 = simulateFullInnings(
    inn1Init,
    1,
    home,
    away,
    homeLineup,
    null,
    rng,
  );

  const inn2Init = createInitialInnings(away, home, awayLineup, homeLineup, 20);
  const inn2 = simulateFullInnings(
    inn2Init,
    2,
    away,
    home,
    awayLineup,
    inn1.runs + 1,
    rng,
  );

  const res = computeMatchResult(home, away, inn1, inn2);
  return {
    ...fixture,
    completed: true,
    winnerId: res.winnerId,
    resultSummary: res.resultSummary,
    innings1: inn1,
    innings2: inn2,
  };
}

export interface CapLeader {
  playerId: string;
  playerName: string;
  franchiseName: string;
  total: number;
}

export function computeTournamentCaps(
  fixtures: MatchFixture[],
  franchises: Franchise[],
): { orangeCap: CapLeader | null; purpleCap: CapLeader | null } {
  const runsMap = new Map<string, { name: string; franchiseName: string; total: number }>();
  const wicketsMap = new Map<string, { name: string; franchiseName: string; total: number }>();

  const getFranchiseName = (id: string) =>
    franchises.find((f) => f.id === id)?.name ?? 'Franchise';

  for (const fx of fixtures) {
    if (!fx.completed) continue;
    for (const inn of [fx.innings1, fx.innings2]) {
      if (!inn) continue;
      const batTeam = getFranchiseName(inn.battingFranchiseId);
      const bowlTeam = getFranchiseName(inn.bowlingFranchiseId);

      for (const b of inn.battingCard) {
        const prev = runsMap.get(b.playerId) ?? {
          name: b.name,
          franchiseName: batTeam,
          total: 0,
        };
        prev.total += b.runs;
        runsMap.set(b.playerId, prev);
      }

      for (const bw of inn.bowlingCard) {
        const prev = wicketsMap.get(bw.playerId) ?? {
          name: bw.name,
          franchiseName: bowlTeam,
          total: 0,
        };
        prev.total += bw.wickets;
        wicketsMap.set(bw.playerId, prev);
      }
    }
  }

  let orangeCap: CapLeader | null = null;
  for (const [playerId, v] of runsMap.entries()) {
    if (!orangeCap || v.total > orangeCap.total) {
      orangeCap = {
        playerId,
        playerName: v.name,
        franchiseName: v.franchiseName,
        total: v.total,
      };
    }
  }

  let purpleCap: CapLeader | null = null;
  for (const [playerId, v] of wicketsMap.entries()) {
    if (!purpleCap || v.total > purpleCap.total) {
      purpleCap = {
        playerId,
        playerName: v.name,
        franchiseName: v.franchiseName,
        total: v.total,
      };
    }
  }

  return { orangeCap, purpleCap };
}
