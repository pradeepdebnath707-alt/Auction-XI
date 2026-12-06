import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialFranchises,
  filterAndDeduplicatePool,
  getBasePlayers,
  getBidIncrement,
  getNextBidAmount,
  validateBid,
} from './auctionEngine';
import { evaluatePlayerForBot, pickBotBidder } from './botBidderAI';
import {
  autoSelectLineup,
  createInitialInnings,
  simulateFullInnings,
  simulateNextBall,
} from './matchSimulator';
import {
  advancePlayoffBracket,
  calculatePointsTable,
  computeTournamentCaps,
  generateLeagueSchedule,
  simulateFixtureInstant,
} from './tournamentScheduler';
import { ALL_ERAS, GAME_MODES, RoomConfig } from './types';

test('players.json contains 30 unique iconic players with dual-layer stats', () => {
  const players = getBasePlayers();
  assert.equal(players.length, 30);
  const ids = new Set(players.map((p) => p.id));
  assert.equal(ids.size, 30);

  for (const p of players) {
    assert.ok(p.publicStats);
    assert.ok(p.hiddenEngine);
    assert.ok(p.hiddenEngine.hittingRate >= 0 && p.hiddenEngine.hittingRate <= 1);
    assert.ok(p.hiddenEngine.boundaryBias >= 0 && p.hiddenEngine.boundaryBias <= 1);
    assert.ok(p.hiddenEngine.wicketAccuracy >= 0 && p.hiddenEngine.wicketAccuracy <= 1);
    assert.ok(p.hiddenEngine.economyControl >= 0 && p.hiddenEngine.economyControl <= 1);
    assert.ok(p.hiddenEngine.fieldingImpact >= 0 && p.hiddenEngine.fieldingImpact <= 1);
  }
});

test('era pool filter deduplicates multi-era players', () => {
  const all = filterAndDeduplicatePool(ALL_ERAS);
  assert.equal(all.length, 30);

  const early = filterAndDeduplicatePool(['2008-2010']);
  assert.ok(early.some((p) => p.name === 'Sachin Tendulkar'));
  assert.ok(!early.some((p) => p.name === 'Jasprit Bumrah'));
});

test('bid increments follow exact Cr tier thresholds', () => {
  assert.equal(getBidIncrement(0.2), 0.1);
  assert.equal(getBidIncrement(0.9), 0.1);
  assert.equal(getBidIncrement(1.0), 0.25);
  assert.equal(getBidIncrement(4.75), 0.25);
  assert.equal(getBidIncrement(5.0), 0.5);
  assert.equal(getBidIncrement(12.5), 0.5);

  assert.equal(getNextBidAmount(2.0, null), 2.0);
  assert.equal(getNextBidAmount(2.0, 'team_host'), 2.25);
  assert.equal(getNextBidAmount(5.0, 'team_host'), 5.5);
});

test('hard validation locks enforce purse reserve and overseas cap', () => {
  const mode = GAME_MODES.BLITZ; // minSquad 6, maxOverseas 2, purse 40 Cr
  const players = getBasePlayers();
  const overseasStar = players.find((p) => p.isOverseas)!;
  const domesticStar = players.find((p) => !p.isOverseas)!;

  const config: RoomConfig = {
    roomId: '1234',
    roomPin: '0000',
    hostFranchiseName: 'Test XI',
    totalTeams: 4,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const [host] = createInitialFranchises(config);

  // Reserve check: 0 slots filled, buying 1 leaves 5 mandatory slots * 0.20 = 1.00 Cr reserve
  const poorHost = { ...host, purseRemainingCr: 1.5 };
  const badReserve = validateBid(poorHost, domesticStar, 0.8, null, mode);
  assert.equal(badReserve.allowed, false);
  assert.match(badReserve.reason ?? '', /Must keep/);

  // Overseas cap check: already has 2 overseas
  const fullOvsHost = {
    ...host,
    squad: [
      { player: overseasStar, boughtPriceCr: 2 },
      { player: overseasStar, boughtPriceCr: 2 },
    ],
  };
  const badOvs = validateBid(fullOvsHost, overseasStar, 2.0, null, mode);
  assert.equal(badOvs.allowed, false);
  assert.match(badOvs.reason ?? '', /overseas/i);
});

test('bot bidder AI applies +30% boost when lacking WK and respects locks', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const wkPlayer = players.find((p) => p.role === 'WK')!;
  const batPlayer = players.find((p) => p.role === 'BAT')!;

  const config: RoomConfig = {
    roomId: '4321',
    roomPin: '1111',
    hostFranchiseName: 'Host',
    totalTeams: 4,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config);
  const bot = franchises[1];

  const evalWithoutWk = evaluatePlayerForBot(bot, wkPlayer, mode, 1.0);
  assert.equal(evalWithoutWk.roleBoostApplied, true);

  const botWithWk = {
    ...bot,
    squad: [{ player: wkPlayer, boughtPriceCr: 2.0 }],
  };
  const evalWithWk = evaluatePlayerForBot(botWithWk, wkPlayer, mode, 1.0);
  assert.equal(evalWithWk.roleBoostApplied, false);
  assert.ok(evalWithoutWk.fairValueCr > evalWithWk.fairValueCr);

  const decision = pickBotBidder(
    franchises,
    batPlayer,
    batPlayer.basePriceCr,
    'team_host',
    mode,
    { [bot.id]: 10 },
    () => 0.1,
  );
  assert.ok(decision !== null);
  assert.equal(decision?.bidAmountCr, 2.25);
});

test('match simulator triggers Impact Sub at 14th over or collapse and completes innings', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '9999',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Mavericks',
    totalTeams: 4,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config);
  // Assign 6 players to each of first 2 teams
  const home = {
    ...franchises[0],
    squad: players.slice(0, 6).map((p) => ({ player: p, boughtPriceCr: 2 })),
  };
  const away = {
    ...franchises[1],
    squad: players.slice(6, 12).map((p) => ({ player: p, boughtPriceCr: 2 })),
  };

  const homeLineup = autoSelectLineup(home, mode);
  const awayLineup = autoSelectLineup(away, mode);
  assert.equal(homeLineup.playingIds.length, 5);
  assert.ok(homeLineup.impactPlayerId !== null);

  let inn = createInitialInnings(home, away, homeLineup, awayLineup, 20);
  inn = simulateFullInnings(inn, 1, home, away, homeLineup, null, () => 0.45);

  assert.equal(inn.impactSubUsed, true);
  assert.ok(inn.impactSubInName !== null);
  assert.ok(inn.ballsBowled > 0 && inn.ballsBowled <= 120);

  // Also test single ball advance
  const fresh = createInitialInnings(home, away, homeLineup, awayLineup, 20);
  const afterOne = simulateNextBall(fresh, 1, home, away, homeLineup, null, () => 0.99);
  assert.equal(afterOne.ballsBowled, 1);
});

test('tournament scheduler computes NRR, playoffs, and Orange/Purple caps', () => {
  const mode = GAME_MODES.SUPER_REALISTIC;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '5555',
    roomPin: '2222',
    hostFranchiseName: 'Host Titans',
    totalTeams: 4,
    mode: 'SUPER_REALISTIC',
    selectedEras: ALL_ERAS,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config).map((f, idx) => ({
    ...f,
    squad: players
      .slice((idx * 6) % 18, ((idx * 6) % 18) + 12)
      .map((p) => ({ player: p, boughtPriceCr: 2 })),
  }));

  let fixtures = generateLeagueSchedule(franchises, 1);
  assert.equal(fixtures.length, 6);

  fixtures = fixtures.map((fx, i) =>
    simulateFixtureInstant(fx, franchises, mode, () => ((i * 17 + 31) % 97) / 100),
  );

  const table = calculatePointsTable(franchises, fixtures);
  assert.equal(table.length, 4);
  assert.ok(table[0].points >= table[1].points);

  // Super Realistic advances to Qualifier 1 + Eliminator
  fixtures = advancePlayoffBracket(fixtures, table, mode);
  assert.ok(fixtures.some((f) => f.stage === 'QUALIFIER_1'));
  assert.ok(fixtures.some((f) => f.stage === 'ELIMINATOR'));

  // Simulate Q1 & Eliminator -> Qualifier 2
  fixtures = fixtures.map((fx) =>
    fx.completed ? fx : simulateFixtureInstant(fx, franchises, mode, () => 0.4),
  );
  fixtures = advancePlayoffBracket(fixtures, table, mode);
  assert.ok(fixtures.some((f) => f.stage === 'QUALIFIER_2'));

  // Simulate Q2 -> Final
  fixtures = fixtures.map((fx) =>
    fx.completed ? fx : simulateFixtureInstant(fx, franchises, mode, () => 0.45),
  );
  fixtures = advancePlayoffBracket(fixtures, table, mode);
  assert.ok(fixtures.some((f) => f.stage === 'FINAL'));

  const caps = computeTournamentCaps(fixtures, franchises);
  assert.ok(caps.orangeCap !== null);
  assert.ok(caps.purpleCap !== null);
});
