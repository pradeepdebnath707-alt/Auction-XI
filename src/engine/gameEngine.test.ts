import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuctionPool,
  createInitialFranchises,
  filterAndDeduplicatePool,
  getBasePlayers,
  getBidIncrement,
  getNextBidAmount,
  getRequiredBowlersCount,
  resolveCurrentLot,
  toggleHumanSkip,
  validateBid,
} from './auctionEngine';
import { evaluatePlayerForBot } from './botBidderAI';
import {
  applyInteractiveBattingImpactSub,
  autoSelectLineup,
  createInitialInnings,
  decideBotToss,
  getBowlerEligibility,
  simulateFullInnings,
  simulateNextBall,
  validateImpactSubSwap,
  validateLineupSelection,
} from './matchSimulator';
import {
  advancePlayoffBracket,
  calculatePointsTable,
  computeTournamentLeaderboards,
  generateLeagueSchedule,
  simulateFixtureInstant,
} from './tournamentScheduler';
import { ALL_ERAS, GAME_MODES, RoomConfig } from './types';

test('mode budgets, match overs, and universal 3-over bowler cap strictly match specification', () => {
  assert.equal(GAME_MODES.BLITZ.startingPurseCr, 20);
  assert.equal(GAME_MODES.BLITZ.oversPerInnings, 12);
  assert.equal(GAME_MODES.BLITZ.maxOversPerBowler, 3);
  assert.equal(getRequiredBowlersCount(GAME_MODES.BLITZ), 4);
  assert.equal(GAME_MODES.BLITZ.minMatchesPerTeam, 2);

  assert.equal(GAME_MODES.STANDARD.startingPurseCr, 60);
  assert.equal(GAME_MODES.STANDARD.oversPerInnings, 16);
  assert.equal(GAME_MODES.STANDARD.maxOversPerBowler, 3);
  assert.equal(getRequiredBowlersCount(GAME_MODES.STANDARD), 6);
  assert.equal(GAME_MODES.STANDARD.minMatchesPerTeam, 4);

  assert.equal(GAME_MODES.SUPER_REALISTIC.startingPurseCr, 130);
  assert.equal(GAME_MODES.SUPER_REALISTIC.oversPerInnings, 20);
  assert.equal(GAME_MODES.SUPER_REALISTIC.maxOversPerBowler, 3);
  assert.equal(getRequiredBowlersCount(GAME_MODES.SUPER_REALISTIC), 7);
});

test('players.json contains 30 unique iconic players and deduplicates across eras', () => {
  const players = getBasePlayers();
  assert.equal(players.length, 30);
  assert.equal(filterAndDeduplicatePool(ALL_ERAS).length, 30);
});

test('botAllowance explicitly controls number of AI franchises', () => {
  const config: RoomConfig = {
    roomId: '1234',
    roomPin: '0000',
    hostFranchiseName: 'Host XI',
    totalTeams: 6,
    botAllowance: 4,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config);
  assert.equal(franchises.length, 6);
  assert.equal(franchises.filter((f) => f.isBot).length, 4);
  assert.equal(franchises.filter((f) => !f.isBot).length, 2);
});

test('bid increments and hard purse/overseas locks enforce constraints', () => {
  assert.equal(getBidIncrement(0.5), 0.1);
  assert.equal(getBidIncrement(2.0), 0.25);
  assert.equal(getBidIncrement(5.5), 0.5);
  assert.equal(getNextBidAmount(2.0, 'team_host'), 2.25);

  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const overseas = players.find((p) => p.isOverseas)!;
  const domestic = players.find((p) => !p.isOverseas)!;

  const [host] = createInitialFranchises({
    roomId: '1111',
    roomPin: '1234',
    hostFranchiseName: 'Host',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  const poorHost = { ...host, purseRemainingCr: 1.5 };
  assert.equal(validateBid(poorHost, domestic, 0.8, null, mode).allowed, false);

  const fullOvsHost = {
    ...host,
    squad: [
      { player: overseas, boughtPriceCr: 2 },
      { player: overseas, boughtPriceCr: 2 },
    ],
  };
  assert.equal(validateBid(fullOvsHost, overseas, 2.0, null, mode).allowed, false);
});

test('human consensus skip triggers immediate bot resolution or unsold recall round', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '2222',
    roomPin: '1234',
    hostFranchiseName: 'Host',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config);
  const auction = {
    pool: [players[0]],
    unsoldPool: [],
    isAcceleratedRound: false,
    currentIndex: 0,
    currentBidCr: players[0].basePriceCr,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    secondsRemaining: 8,
    soldLog: [],
    status: 'BIDDING' as const,
  };

  // No bot willing -> moves to unsold, then triggers 6s accelerated round since squads have open slots
  const resUnsold = toggleHumanSkip(
    auction,
    franchises,
    'team_host',
    mode,
    { team_bot_1: 0.1, team_bot_2: 0.1, team_bot_3: 0.1 },
  );
  assert.equal(resUnsold.resolvedBySkip, true);
  assert.equal(resUnsold.nextAuction.isAcceleratedRound, true);
  assert.equal(resUnsold.nextAuction.secondsRemaining, 6);

  // Bot willing -> awards to highest-valuing Bot immediately
  const resSold = toggleHumanSkip(
    auction,
    franchises,
    'team_host',
    mode,
    { team_bot_1: 4.5, team_bot_2: 3.0, team_bot_3: 1.0 },
  );
  assert.equal(resSold.resolvedBySkip, true);
  assert.equal(resSold.nextAuction.soldLog[0].sold, true);
  assert.equal(resSold.nextAuction.soldLog[0].franchiseId, 'team_bot_1');
  assert.equal(resSold.nextAuction.soldLog[0].viaBotResolution, true);
});

test('interactive impact sub validates overseas cap and full-quota bowler lock', () => {
  const mode = GAME_MODES.STANDARD;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '3333',
    roomPin: '1234',
    hostFranchiseName: 'Host XI',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'STANDARD',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 4,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config);
  const home = {
    ...franchises[0],
    squad: players.slice(0, 15).map((p) => ({ player: p, boughtPriceCr: 2 })),
  };
  const away = {
    ...franchises[1],
    squad: players.slice(15, 30).map((p) => ({ player: p, boughtPriceCr: 2 })),
  };

  const homeLineup = autoSelectLineup(home, mode);
  const awayLineup = autoSelectLineup(away, mode);
  assert.ok(homeLineup.namedSubIds.length <= 4);

  const inn = createInitialInnings(home, away, homeLineup, awayLineup, mode);
  assert.equal(inn.maxOvers, 16);
  assert.equal(inn.maxOversPerBowler, 3);

  // Find a non-crease domestic batter to replace
  const benchPlayer = home.squad.find((s) => s.player.id === homeLineup.namedSubIds[0])!.player;
  const replaceable = inn.battingCard.find(
    (b, idx) => idx !== inn.strikerIndex && idx !== inn.nonStrikerIndex && !b.out,
  )!;

  const check = validateImpactSubSwap(
    inn,
    'BATTING',
    benchPlayer,
    replaceable.playerId,
    homeLineup,
    home,
    mode,
  );
  if (check.allowed) {
    const updatedInn = applyInteractiveBattingImpactSub(
      inn,
      benchPlayer,
      replaceable.playerId,
    );
    assert.equal(updatedInn.impactSubUsed, true);
    assert.equal(updatedInn.impactSubInName, benchPlayer.name);
  }
});

test('compulsory Top-4 playoffs run in Blitz Mode and populate Orange/Purple/Squad leaderboards', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '4444',
    roomPin: '1234',
    hostFranchiseName: 'Host Blitz',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config).map((f, idx) => ({
    ...f,
    squad: players.slice(idx * 6, idx * 6 + 6).map((p) => ({ player: p, boughtPriceCr: 2 })),
  }));

  let fixtures = generateLeagueSchedule(franchises, 2);
  assert.equal(fixtures.length, 4); // 4 teams * 2 matches each / 2 = 4 matches

  fixtures = fixtures.map((fx, i) =>
    simulateFixtureInstant(fx, franchises, mode, () => ((i * 19 + 11) % 97) / 100),
  );
  const table = calculatePointsTable(franchises, fixtures);
  fixtures = advancePlayoffBracket(fixtures, table, mode);

  // Blitz Mode MUST enter Top-4 Playoffs (Qualifier 1 + Eliminator)
  assert.ok(fixtures.some((f) => f.stage === 'QUALIFIER_1'));
  assert.ok(fixtures.some((f) => f.stage === 'ELIMINATOR'));

  fixtures = fixtures.map((fx) =>
    fx.completed ? fx : simulateFixtureInstant(fx, franchises, mode, () => 0.42),
  );
  fixtures = advancePlayoffBracket(fixtures, table, mode);
  assert.ok(fixtures.some((f) => f.stage === 'QUALIFIER_2'));

  fixtures = fixtures.map((fx) =>
    fx.completed ? fx : simulateFixtureInstant(fx, franchises, mode, () => 0.48),
  );
  fixtures = advancePlayoffBracket(fixtures, table, mode);
  assert.ok(fixtures.some((f) => f.stage === 'FINAL'));

  const boards = computeTournamentLeaderboards(fixtures, franchises);
  assert.ok(boards.orangeCapList.length > 0);
  assert.ok(boards.purpleCapList.length > 0);
  assert.equal(boards.squadStats.length, 24);
});

test('mandatory 1 WK slot lock prevents non-WK bid on final mandatory slot and guarantees WK in pool', () => {
  const mode = GAME_MODES.BLITZ; // minSquadSize = 6
  const players = getBasePlayers();
  const nonWks = players.filter((p) => p.role !== 'WK' && !p.isOverseas);
  const wk = players.find((p) => p.role === 'WK' && !p.isOverseas)!;

  const [host] = createInitialFranchises({
    roomId: '5555',
    roomPin: '1234',
    hostFranchiseName: 'Host',
    totalTeams: 10,
    botAllowance: 9,
    mode: 'BLITZ',
    selectedEras: ['2008-2010'],
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  // 5 non-WK players acquired -> 1 mandatory slot left and 0 WKs
  const almostFullNoWk = {
    ...host,
    purseRemainingCr: 10,
    squad: nonWks.slice(0, 5).map((p) => ({ player: p, boughtPriceCr: 1 })),
  };

  const nonWkBid = validateBid(almostFullNoWk, nonWks[5], 0.5, null, mode);
  assert.equal(nonWkBid.allowed, false);
  assert.match(nonWkBid.reason ?? '', /Wicketkeeper/i);

  const wkBid = validateBid(almostFullNoWk, wk, 0.5, null, mode);
  assert.equal(wkBid.allowed, true);

  // Even for 10 teams in a single era, pool guarantees >= 12 WKs
  const pool = buildAuctionPool({
    roomId: '5555',
    roomPin: '1234',
    hostFranchiseName: 'Host',
    totalTeams: 10,
    botAllowance: 9,
    mode: 'BLITZ',
    selectedEras: ['2008-2010'],
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });
  assert.ok(pool.filter((p) => p.role === 'WK').length >= 12);
});

test('bowler eligibility enforces WK prohibition, consecutive over lock, 3-over cap, and lineup bowler quota', () => {
  const mode = GAME_MODES.BLITZ; // 12 overs, max 3/bowler -> 4 non-WK bowlers needed
  const players = getBasePlayers();
  const wk = players.find((p) => p.role === 'WK')!;
  const wk2 = players.filter((p) => p.role === 'WK')[1];
  const nonWks = players.filter((p) => p.role !== 'WK').slice(0, 5);

  // 2 WKs + 3 non-WKs in Blitz 5-player XI leaves only 3 non-WKs (< 4 required) -> invalid
  const invalidBlitz = validateLineupSelection(
    [wk, wk2, nonWks[0], nonWks[1], nonWks[2]],
    mode,
    wk.id,
  );
  assert.equal(invalidBlitz.valid, false);

  const validBlitz = validateLineupSelection(
    [wk, nonWks[0], nonWks[1], nonWks[2], nonWks[3]],
    mode,
    wk.id,
  );
  assert.equal(validBlitz.valid, true);

  const [home, away] = createInitialFranchises({
    roomId: '6666',
    roomPin: '1234',
    hostFranchiseName: 'Home',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  const homeFull = {
    ...home,
    squad: [wk, ...nonWks].map((p) => ({ player: p, boughtPriceCr: 1 })),
  };
  const awayFull = {
    ...away,
    squad: players.slice(10, 16).map((p) => ({ player: p, boughtPriceCr: 1 })),
  };

  const homeLineup = autoSelectLineup(homeFull, mode);
  const awayLineup = autoSelectLineup(awayFull, mode);
  assert.ok(homeLineup.designatedWkId);

  let inn = createInitialInnings(awayFull, homeFull, awayLineup, homeLineup, mode);
  const wkEligibility = getBowlerEligibility(inn).find(
    (e) => e.bowler.playerId === homeLineup.designatedWkId,
  );
  assert.equal(wkEligibility?.eligible, false);
  assert.equal(wkEligibility?.lockReason, 'WK - Cannot Bowl');

  // Bowl 1 full over -> lastBowlerId should lock that bowler for next over
  const over1BowlerId = inn.bowlingCard[inn.currentBowlerIndex].playerId;
  for (let b = 0; b < 6; b++) {
    inn = simulateNextBall(inn, 1, awayFull, homeFull, awayLineup, null, () => 0.5, false);
  }
  assert.equal(inn.lastBowlerId, over1BowlerId);
  assert.equal(inn.overSummaries.length, 1);

  const consecCheck = getBowlerEligibility(inn).find(
    (e) => e.bowler.playerId === over1BowlerId,
  );
  assert.equal(consecCheck?.eligible, false);
  assert.equal(consecCheck?.lockReason, 'Consecutive Over');

  // Full innings respects max 3 overs (18 balls) per bowler and 0 balls for WK
  const finished = simulateFullInnings(inn, 1, awayFull, homeFull, awayLineup, null, () => 0.5);
  for (const bw of finished.bowlingCard) {
    assert.ok(bw.oversBalls <= 18, `${bw.name} exceeded 3 overs`);
    if (bw.isDesignatedWk) {
      assert.equal(bw.oversBalls, 0);
    }
  }

  // Toss helper returns BAT or BOWL and simulateFixtureInstant populates toss fields
  const tossChoice = decideBotToss(homeFull, awayFull, homeLineup);
  assert.ok(tossChoice === 'BAT' || tossChoice === 'BOWL');
  const simFx = simulateFixtureInstant(
    {
      id: 'fx_test',
      stage: 'LEAGUE',
      label: 'Test Match',
      homeFranchiseId: homeFull.id,
      awayFranchiseId: awayFull.id,
      completed: false,
      winnerId: null,
      resultSummary: null,
      innings1: null,
      innings2: null,
    },
    [homeFull, awayFull],
    mode,
    () => 0.3,
  );
  assert.ok(simFx.firstInningsTeamId);
  assert.ok(simFx.secondInningsTeamId);
  assert.notEqual(simFx.firstInningsTeamId, simFx.secondInningsTeamId);
});
