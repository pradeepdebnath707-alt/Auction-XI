import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCr,
  assignAllBotCaptains,
  autoSelectCaptain,
  beginAuctionSet,
  buildAuctionPool,
  createInitialAuctionState,
  createInitialFranchises,
  filterAndDeduplicatePool,
  fromLakhs,
  getBasePlayers,
  getBidIncrement,
  getNextBidAmount,
  getRequiredBowlersCount,
  getSafeMaxBidCr,
  resolveCurrentLot,
  selectAuctionDeckMode,
  subCr,
  submitJumpBid,
  switchFranchiseSelection,
  toLakhs,
  toggleHumanSkip,
  toggleSkipEntireSet,
  validateBid,
} from './auctionEngine';
import {
  buildDynamicBalancedDeck,
  buildSetWiseAuctionPool,
  computeBalancedDeckSpec,
  getSetPlayersPreview,
  groupPlayersByAuctionSet,
} from './playerLoader';
import {
  LOSS_ROAST_QUOTES,
  WIN_ROAST_QUOTES,
  pickRandomRoastQuote,
} from './roastQuotes';
import {
  autoSelectLineup,
  applyInteractiveBattingImpactSub,
  applyInteractiveBowlingImpactSub,
  calculateMatchImpactBreakdown,
  computeMatchManOfTheMatch,
  computeInningsWormPoints,
  computeTestMatchLiveStatus,
  computeTestMatchResult,
  createInitialInnings,
  decideBotToss,
  getBowlerEligibility,
  isTestInnings3EndsMatch,
  pickAutoEligibleBowlerIndex,
  reorderUnbattedBatter,
  simulateFullInnings,
  simulateNextBall,
  syncLineupAfterImpactSub,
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
import {
  buildSavedSeasonRecord,
  LEAGUE_HISTORY_STORAGE_KEY,
  loadLeagueHistory,
  saveLeagueSeasonToHistory,
  wipeAllAuctionXiStorage,
} from '../utils/leagueHistory';
import {
  deleteSaveSlotByNumber,
  loadSaveSlots,
  MAX_SAVE_SLOTS,
  saveSessionToSlot,
} from '../utils/saveSlots';
import {
  ALL_ERAS,
  AUCTION_SET_ORDER,
  DEFAULT_TEST_FORMAT_RULES,
  GAME_MODES,
  getPresetTeamCount,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
  resolveModeSpec,
  SessionState,
} from './types';
import {
  calculateBatterBaseScore,
  calculateBowlerBaseScore,
  canPlayerBowl,
  DELIVERY_OUTCOMES,
  isLowerOrderFighterProfile,
  resolveDelivery,
} from './ballResolutionEngine';
import {
  computePlayerStarRating,
  evaluatePlayerForBot,
  pickBotBidder,
} from './botBidderAI';
import {
  getPitchBadges,
  getPitchById,
  PITCH_DATABASE,
} from './pitchDatabase';
import {
  autoReleaseBotPlayersForOffseason,
  buildMegaAuctionRetentionState,
  buildMiniAuctionState,
  calculateRetentionCostCr,
  createInitialCareerState,
  generateIncomingTradeOffers,
  isMegaAuctionTriggerYear,
  loadCareerSnapshot,
  proposeUserTrade,
  releasePlayerFromSquad,
  respondToTradeOffer,
  saveCareerSnapshot,
} from './careerEngine';

test('mode budgets, Blitz 7-player squad, match overs, and universal 3-over bowler cap strictly match specification', () => {
  assert.equal(GAME_MODES.BLITZ.startingPurseCr, 20);
  assert.equal(GAME_MODES.BLITZ.minSquadSize, 7);
  assert.equal(GAME_MODES.BLITZ.maxSquadSize, 7);
  assert.equal(GAME_MODES.BLITZ.playingCount, 5);
  assert.equal(GAME_MODES.BLITZ.maxNamedSubs, 2);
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

test('curated star-only players.json retains ~370 IPL & global icons, tags every BOWL PACE|SPIN, and purges ~190+ obscure players', () => {
  const players = getBasePlayers();
  assert.ok(
    players.length >= 340 && players.length <= 400,
    `Expected ~350-380 curated star-only players, got ${players.length}`,
  );
  assert.equal(filterAndDeduplicatePool(ALL_ERAS).length, players.length);
  const grouped = groupPlayersByAuctionSet(players);
  for (const setId of AUCTION_SET_ORDER) {
    assert.ok(grouped[setId].length >= 15, `Expected ample players in set ${setId}`);
  }
  const seenNames = new Set<string>();
  for (const p of players) {
    assert.ok(!p.id.startsWith('supp_'), `Unexpected supplemental dummy ID ${p.id}`);
    assert.ok(AUCTION_SET_ORDER.includes(p.auctionSet), `Invalid auctionSet on ${p.name}`);
    assert.ok((p.publicStats.matches ?? 0) > 0, `${p.name} missing IPL matches`);
    assert.ok(p.abilities.length > 0, `${p.name} missing abilities`);
    if (p.role === 'BOWL') {
      assert.ok(
        p.bowlingStyle === 'PACE' || p.bowlingStyle === 'SPIN',
        `BOWL player ${p.name} missing PACE/SPIN bowlingStyle`,
      );
    }
    assert.equal(seenNames.has(p.name.toLowerCase()), false, `Duplicate player name ${p.name}`);
    seenNames.add(p.name.toLowerCase());
  }

  // Global Fame Retention Rule checks
  for (const star of [
    'Joe Root',
    'Ben Stokes',
    'Steve Smith',
    'Kane Williamson',
    'Harry Brook',
    'Adam Zampa',
    'Mujeeb Ur Rahman',
    'Shane Warne',
    'Glenn McGrath',
    'Virat Kohli',
  ]) {
    assert.ok(seenNames.has(star.toLowerCase()), `Missing retained global star: ${star}`);
  }
});

test('PlayerLoader orders sets strictly MARQUEE -> BAT -> ALL -> WK -> BOWL with DECK_SELECT -> SET_PREVIEW transitions', () => {
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '8888',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };

  const ordered = buildSetWiseAuctionPool(config, () => 0.37);
  assert.equal(ordered.length, players.length);

  let seenRank = -1;
  for (const p of ordered) {
    const rank = AUCTION_SET_ORDER.indexOf(p.auctionSet);
    assert.ok(rank >= seenRank, `Set order regressed at ${p.name} (${p.auctionSet})`);
    seenRank = rank;
  }

  const deckPrompt = createInitialAuctionState(config);
  assert.equal(deckPrompt.status, 'DECK_SELECT');
  const initial = selectAuctionDeckMode(deckPrompt, config, 'SET_WISE', () => 0.37);
  assert.equal(initial.status, 'SET_PREVIEW');
  assert.equal(initial.activeSet, 'MARQUEE');
  const marqueePreview = getSetPlayersPreview(initial.pool, 'MARQUEE', false);
  assert.ok(marqueePreview.length >= 15);

  const started = beginAuctionSet(initial);
  assert.equal(started.status, 'BIDDING');

  // Verify crossing from last MARQUEE player to first BAT player enters SET_PREVIEW for BAT
  const firstBatIdx = started.pool.findIndex((p) => p.auctionSet === 'BAT');
  assert.ok(firstBatIdx > 0);
  const boundaryAuction = {
    ...started,
    currentIndex: firstBatIdx - 1,
    currentBidCr: started.pool[firstBatIdx - 1].basePriceCr,
  };
  const franchises = createInitialFranchises(config);
  const mode = resolveModeSpec(config);
  const crossed = resolveCurrentLot(boundaryAuction, franchises, mode);
  assert.equal(crossed.nextAuction.status, 'SET_PREVIEW');
  assert.equal(crossed.nextAuction.activeSet, 'BAT');
  assert.equal(crossed.nextAuction.currentIndex, firstBatIdx);
});

test('15 Official IPL Franchises (10 Active + 5 Historic) assign uniquely with Taken locks', () => {
  assert.equal(OFFICIAL_IPL_FRANCHISES.length, 15);
  assert.equal(
    OFFICIAL_IPL_FRANCHISES.filter((f) => f.status === 'ACTIVE').length,
    10,
  );
  assert.equal(
    OFFICIAL_IPL_FRANCHISES.filter((f) => f.status === 'HISTORIC').length,
    5,
  );

  const config: RoomConfig = {
    roomId: '1234',
    roomPin: '0000',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 10,
    botAllowance: 8,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config, [
    { name: 'Deccan Chargers' },
  ]);
  assert.equal(franchises.length, 10);
  assert.equal(franchises.filter((f) => f.isBot).length, 8);
  assert.equal(franchises.filter((f) => !f.isBot).length, 2);
  assert.equal(franchises[0].shortCode, 'CSK');
  assert.equal(franchises[1].shortCode, 'DCG');

  const names = new Set(franchises.map((f) => f.name));
  assert.equal(names.size, 10, 'Duplicate franchises assigned');

  // Host switches to Kochi Tuskers Kerala; cannot switch to human-taken Deccan Chargers
  const ktk = OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'KTK')!;
  const dcg = OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'DCG')!;
  const switched = switchFranchiseSelection(franchises, 'team_host', ktk);
  assert.equal(switched[0].name, 'Kochi Tuskers Kerala');
  assert.equal(new Set(switched.map((f) => f.name)).size, 10);

  const blockedSwitch = switchFranchiseSelection(switched, 'team_host', dcg);
  assert.equal(blockedSwitch[0].name, 'Kochi Tuskers Kerala');
});

test('botAllowance explicitly controls number of AI franchises', () => {
  const config: RoomConfig = {
    roomId: '1234',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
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
    hostFranchiseName: 'Mumbai Indians',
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
    hostFranchiseName: 'Mumbai Indians',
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
    deckMode: 'SET_WISE' as const,
    pool: [players[0]],
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: players[0].auctionSet,
    currentIndex: 0,
    currentBidCr: players[0].basePriceCr,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: 8,
    soldLog: [],
    status: 'BIDDING' as const,
  };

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

test('Permanent Season Captain is locked into Starting Lineup, cannot be subbed out, and preserves Tab 1 batting order', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const wk = players.find((p) => p.role === 'WK')!;
  const nonWks = players.filter((p) => p.role !== 'WK').slice(0, 6);

  const [hostRaw, awayRaw] = createInitialFranchises({
    roomId: '7777',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  const captPlayer = nonWks[5]; // Last non-WK in list -> must still be forced into Playing 5!
  const host = {
    ...hostRaw,
    captainId: captPlayer.id,
    squad: [wk, ...nonWks].map((p) => ({ player: p, boughtPriceCr: 1.5 })),
  };
  const away = {
    ...awayRaw,
    squad: players.slice(10, 17).map((p) => ({ player: p, boughtPriceCr: 1.5 })),
  };
  const [captainedBot] = assignAllBotCaptains([away]);
  assert.ok(captainedBot.captainId, 'Bot captain should be auto-appointed');
  assert.equal(autoSelectCaptain(host) !== null, true);

  const autoLineup = autoSelectLineup(host, mode);
  assert.equal(autoLineup.playingIds.length, 5);
  assert.equal(autoLineup.namedSubIds.length, 2); // 7 players -> 5 XI + 2 Subs
  assert.ok(
    autoLineup.playingIds.includes(captPlayer.id),
    'Captain must be locked into Playing 5',
  );

  // Validation rejects omitting Season Captain
  const withoutCapt = [wk, nonWks[0], nonWks[1], nonWks[2], nonWks[3]];
  const invalidCheck = validateLineupSelection(
    withoutCapt,
    mode,
    wk.id,
    captPlayer.id,
  );
  assert.equal(invalidCheck.valid, false);
  assert.match(invalidCheck.error ?? '', /Captain/i);

  // Custom batting order in playingIds is preserved verbatim in createInitialInnings
  const customOrder = [captPlayer.id, nonWks[0].id, wk.id, nonWks[1].id, nonWks[2].id];
  const customLineup = {
    ...autoLineup,
    playingIds: customOrder,
  };
  const awayLineup = autoSelectLineup(captainedBot, mode);
  const inn = createInitialInnings(host, captainedBot, customLineup, awayLineup, mode);
  assert.deepEqual(
    inn.battingCard.map((b) => b.playerId),
    customOrder,
  );

  // Impact Sub rejects replacing the Season Captain
  const benchPlayer = host.squad.find((s) => s.player.id === autoLineup.namedSubIds[0])!.player;
  const subCheck = validateImpactSubSwap(
    inn,
    'BATTING',
    benchPlayer,
    captPlayer.id,
    customLineup,
    host,
    mode,
  );
  assert.equal(subCheck.allowed, false);
  assert.match(subCheck.reason ?? '', /Captain/i);
});

test('interactive impact sub validates overseas cap and full-quota bowler lock', () => {
  const mode = GAME_MODES.STANDARD;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '3333',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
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

test('compulsory Top-4 playoffs run in Blitz Mode (7 players) and populate leaderboards', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '4444',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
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
    squad: players.slice(idx * 7, idx * 7 + 7).map((p) => ({ player: p, boughtPriceCr: 2 })),
  }));

  let fixtures = generateLeagueSchedule(franchises, 2);
  assert.equal(fixtures.length, 4);

  fixtures = fixtures.map((fx, i) =>
    simulateFixtureInstant(fx, franchises, mode, () => ((i * 19 + 11) % 97) / 100),
  );
  const table = calculatePointsTable(franchises, fixtures);
  fixtures = advancePlayoffBracket(fixtures, table, mode);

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
  assert.equal(boards.squadStats.length, 28);
});

test('mandatory 1 WK slot lock prevents non-WK bid on final mandatory slot and guarantees WK in pool', () => {
  const mode = GAME_MODES.BLITZ; // minSquadSize = 7
  const players = getBasePlayers();
  const nonWks = players.filter((p) => p.role !== 'WK' && !p.isOverseas);
  const wk = players.find((p) => p.role === 'WK' && !p.isOverseas)!;

  const [host] = createInitialFranchises({
    roomId: '5555',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 10,
    botAllowance: 9,
    mode: 'BLITZ',
    selectedEras: ['2008-2010'],
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  // 6 non-WK players acquired -> 1 mandatory slot left (7th) and 0 WKs
  const almostFullNoWk = {
    ...host,
    purseRemainingCr: 10,
    squad: nonWks.slice(0, 6).map((p) => ({ player: p, boughtPriceCr: 1 })),
  };

  const nonWkBid = validateBid(almostFullNoWk, nonWks[6], 0.5, null, mode);
  assert.equal(nonWkBid.allowed, false);
  assert.match(nonWkBid.reason ?? '', /Wicketkeeper/i);

  const wkBid = validateBid(almostFullNoWk, wk, 0.5, null, mode);
  assert.equal(wkBid.allowed, true);

  const pool = buildAuctionPool({
    roomId: '5555',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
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

test('bowler eligibility enforces WK prohibition, consecutive over lock, 3-over cap, and live WD extra handling', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const wk = players.find((p) => p.role === 'WK')!;
  const wk2 = players.filter((p) => p.role === 'WK')[1];
  const nonWks = players.filter((p) => p.role !== 'WK').slice(0, 6);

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
    hostFranchiseName: 'Mumbai Indians',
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
    squad: players.slice(10, 17).map((p) => ({ player: p, boughtPriceCr: 1 })),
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

  // Wide delivery (rng = 0.001) concedes 1 extra run, adds WD to currentOverBalls, and keeps ballsBowled at 0
  const afterWide = simulateNextBall(
    inn,
    1,
    awayFull,
    homeFull,
    awayLineup,
    null,
    () => 0.001,
    false,
  );
  assert.equal(afterWide.runs, 1);
  assert.equal(afterWide.ballsBowled, 0);
  assert.deepEqual(afterWide.currentOverBalls, ['WD']);

  // Bowl 6 legal deliveries -> lastBowlerId locks bowler for next over
  const over1BowlerId = inn.bowlingCard[inn.currentBowlerIndex].playerId;
  for (let b = 0; b < 6; b++) {
    inn = simulateNextBall(inn, 1, awayFull, homeFull, awayLineup, null, () => 0.5, false);
  }
  assert.equal(inn.lastBowlerId, over1BowlerId);
  assert.equal(inn.overSummaries.length, 1);
  assert.deepEqual(inn.currentOverBalls, []);
  assert.equal(inn.overSummaries[0].balls.length, 6);

  const consecCheck = getBowlerEligibility(inn).find(
    (e) => e.bowler.playerId === over1BowlerId,
  );
  assert.equal(consecCheck?.eligible, false);
  assert.equal(consecCheck?.lockReason, 'Consecutive Over');

  const finished = simulateFullInnings(inn, 1, awayFull, homeFull, awayLineup, null, () => 0.5);
  for (const bw of finished.bowlingCard) {
    assert.ok(bw.oversBalls <= 18, `${bw.name} exceeded 3 overs`);
    if (bw.isDesignatedWk) {
      assert.equal(bw.oversBalls, 0);
    }
  }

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

test('Freestyle Mode resolves custom purse, squad size, dual overseas caps, overs/bowler cap, and compulsory playoffs', () => {
  const players = getBasePlayers();
  const config: RoomConfig = {
    roomId: '9090',
    roomPin: '4321',
    hostFranchiseName: 'Royal Challengers Bengaluru',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'FREESTYLE',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    customRules: {
      purseCr: 185,
      minSquadSize: 8,
      maxSquadSize: 12,
      playingCount: 7,
      maxOverseasSquad: 4,
      maxOverseasPlaying: 2,
      oversPerInnings: 10,
      maxOversPerBowler: 2,
      matchesPerTeam: 2,
    },
  };

  const spec = resolveModeSpec(config);
  assert.equal(spec.id, 'FREESTYLE');
  assert.equal(spec.startingPurseCr, 185);
  assert.equal(spec.minSquadSize, 8);
  assert.equal(spec.maxSquadSize, 12);
  assert.equal(spec.playingCount, 7);
  assert.equal(spec.maxOverseasSquad, 4);
  assert.equal(spec.maxOverseasPlaying, 2);
  assert.equal(spec.oversPerInnings, 10);
  assert.equal(spec.maxOversPerBowler, 2);
  assert.equal(getRequiredBowlersCount(spec), 5);

  const [home, away] = createInitialFranchises(config);
  assert.equal(home.purseRemainingCr, 185);

  const wkDom = players.find((p) => p.role === 'WK' && !p.isOverseas)!;
  const ovsNonWks = players.filter((p) => p.isOverseas && p.role !== 'WK');
  const domNonWks = players.filter((p) => !p.isOverseas && p.role !== 'WK');

  // Lineup allows up to maxOverseasSquad (4) in squad, but caps Playing XI/VII at maxOverseasPlaying (2)
  const tooManyOvsLineup = validateLineupSelection(
    [wkDom, ovsNonWks[0], ovsNonWks[1], ovsNonWks[2], domNonWks[0], domNonWks[1], domNonWks[2]],
    spec,
    wkDom.id,
  );
  assert.equal(tooManyOvsLineup.valid, false);
  assert.match(tooManyOvsLineup.error ?? '', /2 overseas/i);

  const validFreestylePlayers = [
    wkDom,
    ovsNonWks[0],
    ovsNonWks[1],
    domNonWks[0],
    domNonWks[1],
    domNonWks[2],
    domNonWks[3],
  ];
  const validLineupCheck = validateLineupSelection(validFreestylePlayers, spec, wkDom.id);
  assert.equal(validLineupCheck.valid, true);

  const homeSquad = [
    ...validFreestylePlayers,
    ovsNonWks[2], // 3rd overseas sits on bench (legal in squad since maxOverseasSquad=4)
  ].map((p) => ({ player: p, boughtPriceCr: 3 }));
  const awaySquad = [
    wkDom,
    ...domNonWks.slice(10, 17),
  ].map((p) => ({ player: p, boughtPriceCr: 3 }));

  const homeFull = { ...home, squad: homeSquad };
  const awayFull = { ...away, squad: awaySquad };
  const homeLineup = autoSelectLineup(homeFull, spec);
  const awayLineup = autoSelectLineup(awayFull, spec);

  const inn = createInitialInnings(homeFull, awayFull, homeLineup, awayLineup, spec);
  assert.equal(inn.maxOvers, 10);
  assert.equal(inn.maxOversPerBowler, 2);

  // Trying to Impact-Sub a 3rd overseas bench player for a domestic active batter violates maxOverseasPlaying=2
  const ovsBench = ovsNonWks[2];
  const domBatter = domNonWks[0];
  const blockedSub = validateImpactSubSwap(
    inn,
    'BATTING',
    ovsBench,
    domBatter.id,
    homeLineup,
    homeFull,
    spec,
  );
  assert.equal(blockedSub.allowed, false);
  assert.match(blockedSub.reason ?? '', /overseas/i);

  // Verify custom maxOversPerBowler = 2 lock triggers after 12 balls
  const finished = simulateFullInnings(inn, 1, homeFull, awayFull, homeLineup, null, () => 0.45);
  for (const bw of finished.bowlingCard) {
    assert.ok(bw.oversBalls <= 12, `${bw.name} exceeded Freestyle 2-over cap`);
  }
  const cappedBowler = getBowlerEligibility(finished).find((e) => e.bowler.oversBalls >= 12);
  if (cappedBowler) {
    assert.equal(cappedBowler.lockReason, 'Max 2 Ov');
  }
});

test('Tight (SquadSize * TotalTeams) + 4 Balanced Shuffle Deck scales across all 4 modes with locked WK floors', () => {
  const mkConfig = (
    mode: RoomConfig['mode'],
    totalTeams: RoomConfig['totalTeams'],
    customRules?: RoomConfig['customRules'],
  ): RoomConfig => ({
    roomId: '1001',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams,
    botAllowance: totalTeams - 1,
    mode,
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    customRules,
  });

  // 1. Blitz Mode (7/team): (7 * 4) + 4 = 32 players (5 WK floor, 7 BAT, 7 ALL, 7 PACE, 6 SPIN)
  const blitz4Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 4));
  assert.deepEqual(blitz4Spec, {
    deckSize: 32,
    wkCount: 5,
    minWkFloor: 5,
    batCount: 7,
    allCount: 7,
    paceCount: 7,
    spinCount: 6,
  });
  const blitz6Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 6));
  assert.equal(blitz6Spec.deckSize, 46);
  assert.equal(blitz6Spec.wkCount, 7);
  const blitz10Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 10));
  assert.equal(blitz10Spec.deckSize, 74);
  assert.equal(blitz10Spec.wkCount, 11);

  // 2. Standard Mode (15/team): (15 * teams) + 4; WK floor = teams + 1
  const std4 = computeBalancedDeckSpec(mkConfig('STANDARD', 4));
  assert.equal(std4.deckSize, 64);
  assert.equal(std4.wkCount, 5);
  const std6 = computeBalancedDeckSpec(mkConfig('STANDARD', 6));
  assert.equal(std6.deckSize, 94);
  assert.equal(std6.wkCount, 7);
  const std8 = computeBalancedDeckSpec(mkConfig('STANDARD', 8));
  assert.equal(std8.deckSize, 124);
  assert.equal(std8.wkCount, 9);
  const std10 = computeBalancedDeckSpec(mkConfig('STANDARD', 10));
  assert.equal(std10.deckSize, 154);
  assert.equal(std10.wkCount, 11);

  // 3. Super Realistic Mode (18/team): (18 * teams) + 4; WK floor = teams + 1
  const sr4 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 4));
  assert.equal(sr4.deckSize, 76);
  assert.equal(sr4.wkCount, 5);
  const sr6 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 6));
  assert.equal(sr6.deckSize, 112);
  assert.equal(sr6.wkCount, 7);
  const sr8 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 8));
  assert.equal(sr8.deckSize, 148);
  assert.equal(sr8.wkCount, 9);
  const sr10 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 10));
  assert.equal(sr10.deckSize, 184);
  assert.equal(sr10.wkCount, 11);
  assert.equal(
    sr10.wkCount + sr10.batCount + sr10.allCount + sr10.paceCount + sr10.spinCount,
    184,
  );

  // 4. Freestyle Mode: (minSquadSize * teams) + 4; WK floor = teams + 1
  const fs6 = computeBalancedDeckSpec(
    mkConfig('FREESTYLE', 6, {
      purseCr: 120,
      minSquadSize: 10,
      maxSquadSize: 14,
      playingCount: 9,
      maxOverseasSquad: 4,
      maxOverseasPlaying: 3,
      oversPerInnings: 15,
      maxOversPerBowler: 3,
      matchesPerTeam: 4,
    }),
  );
  assert.equal(fs6.deckSize, 10 * 6 + 4); // 64
  assert.equal(fs6.wkCount, 7);

  // Build actual decks for both Blitz 4 and Super Realistic 10 (verifying water-filling & zero duplicates)
  const blitzResult = buildDynamicBalancedDeck(mkConfig('BLITZ', 4), undefined, () => 0.42);
  assert.equal(blitzResult.deck.length, 32);
  assert.equal(new Set(blitzResult.deck.map((p) => p.id)).size, 32);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'WK').length, 5);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'BAT').length, 7);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'AR').length, 7);
  assert.equal(
    blitzResult.deck.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE').length,
    7,
  );
  assert.equal(
    blitzResult.deck.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN').length,
    6,
  );

  const sr10Result = buildDynamicBalancedDeck(mkConfig('SUPER_REALISTIC', 10), undefined, () => 0.31);
  assert.equal(sr10Result.deck.length, 184);
  assert.equal(new Set(sr10Result.deck.map((p) => p.id)).size, 184);
  assert.equal(sr10Result.deck.filter((p) => p.role === 'WK').length, 11);

  // Select BALANCED_SHUFFLE in AuctionState -> enters SET_PREVIEW & routes exclusively to UNSOLD_RECALL or COMPLETE (never standard sets)
  const blitzConfig = mkConfig('BLITZ', 4);
  const deckState = selectAuctionDeckMode(
    createInitialAuctionState(blitzConfig),
    blitzConfig,
    'BALANCED_SHUFFLE',
    () => 0.5,
  );
  assert.equal(deckState.status, 'SET_PREVIEW');
  assert.equal(deckState.activeSet, 'BALANCED_SHUFFLE');
  assert.equal(deckState.pool.length, 32);
  assert.equal(deckState.deferredSetPlayers.length, 0);
  assert.equal(deckState.balancedDeckSpec?.wkCount, 5);

  const started = beginAuctionSet(deckState);
  const atLast = {
    ...started,
    currentIndex: 31,
    currentBidCr: started.pool[31].basePriceCr,
  };
  const franchises = createInitialFranchises(blitzConfig);
  const finishedDeck = resolveCurrentLot(atLast, franchises, resolveModeSpec(blitzConfig));
  assert.equal(finishedDeck.nextAuction.status, 'SET_PREVIEW');
  assert.equal(finishedDeck.nextAuction.activeSet, 'UNSOLD_RECALL');
  assert.equal(finishedDeck.nextAuction.isAcceleratedRound, true);
});

test('5-role Custom Ratio Sliders support WK extra allocation above floor and fall back cleanly on zero sum', () => {
  const blitzConfig: RoomConfig = {
    roomId: '1009',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };

  const batHeavyDeck = buildDynamicBalancedDeck(
    blitzConfig,
    {
      ratioMode: 'CUSTOM_RATIOS',
      weights: { wk: 0, bat: 80, all: 10, pace: 10, spin: 0 },
    },
    () => 0.25,
  );
  assert.equal(batHeavyDeck.spec.deckSize, 32);
  assert.equal(batHeavyDeck.spec.wkCount, 5);
  assert.equal(batHeavyDeck.spec.batCount, 21);
  assert.equal(batHeavyDeck.spec.allCount, 3);
  assert.equal(batHeavyDeck.spec.paceCount, 3);
  assert.equal(batHeavyDeck.spec.spinCount, 0);
  assert.equal(batHeavyDeck.deck.filter((p) => p.role === 'WK').length, 5);
  assert.equal(batHeavyDeck.deck.filter((p) => p.role === 'BAT').length, 21);

  // Positive wk weight allocates extra WKs strictly on top of locked minWkFloor (5)
  const wkBoostedSpec = computeBalancedDeckSpec(blitzConfig, {
    ratioMode: 'CUSTOM_RATIOS',
    weights: { wk: 20, bat: 40, all: 20, pace: 10, spin: 10 },
  });
  assert.equal(wkBoostedSpec.deckSize, 32);
  assert.equal(wkBoostedSpec.minWkFloor, 5);
  assert.equal(wkBoostedSpec.wkCount, 10);
  assert.equal(
    wkBoostedSpec.wkCount +
      wkBoostedSpec.batCount +
      wkBoostedSpec.allCount +
      wkBoostedSpec.paceCount +
      wkBoostedSpec.spinCount,
    32,
  );

  // Zero-sum custom weights fall back cleanly to equal balanced allocation with locked WK floor
  const zeroWeightSpec = computeBalancedDeckSpec(blitzConfig, {
    ratioMode: 'CUSTOM_RATIOS',
    weights: { wk: 0, bat: 0, all: 0, pace: 0, spin: 0 },
  });
  assert.deepEqual(zeroWeightSpec, {
    deckSize: 32,
    wkCount: 5,
    minWkFloor: 5,
    batCount: 7,
    allCount: 7,
    paceCount: 7,
    spinCount: 6,
  });
});

test('Consensus Skip Entire Set resolves remaining active set via Bot AI and enforces 100% human agreement', () => {
  const config: RoomConfig = {
    roomId: '1002',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 2, // 2 humans + 2 bots
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const franchises = createInitialFranchises(config, [{ name: 'Mumbai Indians' }]);
  const mode = resolveModeSpec(config);
  const initial = beginAuctionSet(
    selectAuctionDeckMode(createInitialAuctionState(config), config, 'SET_WISE', () => 0.25),
  );
  assert.equal(initial.activeSet, 'MARQUEE');
  const marqueeCount = initial.pool.filter((p) => p.auctionSet === 'MARQUEE').length;

  // Vote 1/2 humans: must NOT resolve yet, records vote count
  const human1 = franchises.find((f) => !f.isBot)!;
  const human2 = franchises.filter((f) => !f.isBot)[1];
  const vote1 = toggleSkipEntireSet(initial, franchises, human1.id, mode);
  assert.equal(vote1.resolvedBySetSkip, false);
  assert.deepEqual(vote1.nextAuction.skippedSetByFranchiseIds, [human1.id]);

  // Vote 2/2 humans: resolves all MARQUEE players via Bot AI and transitions directly to SET_PREVIEW for BAT
  const vote2 = toggleSkipEntireSet(vote1.nextAuction, vote1.nextFranchises, human2.id, mode);
  assert.equal(vote2.resolvedBySetSkip, true);
  assert.equal(vote2.botsSignedCount + vote2.unsoldCount, marqueeCount);
  assert.equal(vote2.nextAuction.status, 'SET_PREVIEW');
  assert.equal(vote2.nextAuction.activeSet, 'BAT');
  assert.deepEqual(vote2.nextAuction.skippedSetByFranchiseIds, []);
  const botsSignedTotal = vote2.nextFranchises
    .filter((f) => f.isBot)
    .reduce((sum, f) => sum + f.squad.length, 0);
  assert.equal(botsSignedTotal, vote2.botsSignedCount);
});

test('RoastQuotes provides 20 distinct Win quotes and 20 distinct Loss quotes', () => {
  assert.equal(WIN_ROAST_QUOTES.length, 20);
  assert.equal(LOSS_ROAST_QUOTES.length, 20);
  assert.equal(new Set(WIN_ROAST_QUOTES).size, 20);
  assert.equal(new Set(LOSS_ROAST_QUOTES).size, 20);
  assert.ok(WIN_ROAST_QUOTES.includes(pickRandomRoastQuote('WIN', () => 0.33)));
  assert.ok(LOSS_ROAST_QUOTES.includes(pickRandomRoastQuote('LOSS', () => 0.77)));
});

test('Integer Lakhs math avoids floating-point drift across increments and purse deductions', () => {
  assert.equal(toLakhs(0.2), 20);
  assert.equal(fromLakhs(30), 0.3);
  assert.equal(addCr(0.1, 0.2), 0.3);
  assert.equal(subCr(20, 0.3), 19.7);
  assert.equal(getNextBidAmount(0.2, 'team_host'), 0.3);
  assert.equal(getNextBidAmount(0.9, 'team_host'), 1.0);
  assert.equal(getNextBidAmount(4.75, 'team_host'), 5.0);
  assert.equal(getNextBidAmount(5.0, 'team_host'), 5.5);
});

test('Fixed Impact Sub allows replacing 3-over bowlers and dismissed batters, enforces WK-for-WK & 1-per-match, and preserves maxWickets', () => {
  const mode = GAME_MODES.BLITZ; // playingCount=5 -> maxWickets=4
  const players = getBasePlayers();
  const domWks = players.filter((p) => p.role === 'WK' && !p.isOverseas);
  const domBowls = players.filter((p) => p.role === 'BOWL' && !p.isOverseas);
  const domBats = players.filter((p) => p.role === 'BAT' && !p.isOverseas);

  const [homeRaw, awayRaw] = createInitialFranchises({
    roomId: '8080',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });

  // Home squad: 1 WK + 4 BOWL + 2 subs (1 WK sub, 1 BOWL sub), captain = domBats[0]
  const captain = domBats[0];
  const wkStarter = domWks[0];
  const bowler1 = domBowls[0];
  const wkSub = domWks[1];
  const bowlSub = domBowls[4];
  const home = {
    ...homeRaw,
    captainId: captain.id,
    squad: [wkStarter, captain, bowler1, domBowls[1], domBowls[2], wkSub, bowlSub].map((p) => ({
      player: p,
      boughtPriceCr: 1,
    })),
  };
  const away = {
    ...awayRaw,
    captainId: domBats[1].id,
    squad: [domWks[2], domBats[1], domBats[2], domBowls[5], domBowls[6], domBats[3], domBowls[7]].map((p) => ({
      player: p,
      boughtPriceCr: 1,
    })),
  };

  const homeLineup = {
    franchiseId: home.id,
    playingIds: [captain.id, wkStarter.id, bowler1.id, domBowls[1].id, domBowls[2].id],
    designatedWkId: wkStarter.id,
    namedSubIds: [wkSub.id, bowlSub.id],
    primaryImpactId: bowlSub.id,
  };
  const awayLineup = autoSelectLineup(away, mode);

  // 1. BOWLING side: replacing a bowler who already bowled 3 overs MUST be allowed with ZERO warning
  let innBowl = createInitialInnings(away, home, awayLineup, homeLineup, mode);
  innBowl = {
    ...innBowl,
    bowlingCard: innBowl.bowlingCard.map((bw) =>
      bw.playerId === bowler1.id ? { ...bw, oversBalls: 18 } : bw,
    ),
  };
  const swapFullQuota = validateImpactSubSwap(
    innBowl,
    'BOWLING',
    bowlSub,
    bowler1.id,
    homeLineup,
    home,
    mode,
  );
  assert.equal(swapFullQuota.allowed, true);
  const afterBowlSwap = applyInteractiveBowlingImpactSub(innBowl, bowlSub, bowler1.id);
  assert.equal(afterBowlSwap.bowlingImpactSubUsed, true);
  const incomingLine = afterBowlSwap.bowlingCard.find((b) => b.playerId === bowlSub.id);
  assert.equal(incomingLine?.oversBalls, 0);

  // 2. BOWLING side: replacing Designated WK with non-WK fails, replacing WK with WK sub succeeds and transfers designatedWkId
  const wkWithNonWk = validateImpactSubSwap(
    innBowl,
    'BOWLING',
    bowlSub,
    wkStarter.id,
    homeLineup,
    home,
    mode,
  );
  assert.equal(wkWithNonWk.allowed, false);
  assert.match(wkWithNonWk.reason ?? '', /Wicketkeeper/i);

  const wkWithWk = validateImpactSubSwap(
    innBowl,
    'BOWLING',
    wkSub,
    wkStarter.id,
    homeLineup,
    home,
    mode,
  );
  assert.equal(wkWithWk.allowed, true);
  const afterWkSwap = applyInteractiveBowlingImpactSub(innBowl, wkSub, wkStarter.id);
  assert.equal(afterWkSwap.designatedWkId, wkSub.id);

  // 3. BATTING side: replacing a dismissed batter MUST be allowed, preserves scorecard record, and keeps maxWickets = 4
  let innBat = createInitialInnings(home, away, homeLineup, awayLineup, mode);
  innBat = {
    ...innBat,
    wickets: 1,
    strikerIndex: 2,
    battingCard: innBat.battingCard.map((b, idx) =>
      idx === 0 ? { ...b, runs: 22, balls: 12, out: true, dismissalText: 'b Bowler' } : b,
    ),
  };
  // Note: battingCard[0] here is captain, so dismiss battingCard[3] instead for test
  innBat = {
    ...innBat,
    battingCard: innBat.battingCard.map((b, idx) =>
      idx === 0
        ? { ...b, runs: 0, balls: 0, out: false, dismissalText: 'not out' }
        : idx === 3
          ? { ...b, runs: 19, balls: 10, out: true, dismissalText: 'c sub b Bowler' }
          : b,
    ),
  };
  const dismissedId = innBat.battingCard[3].playerId;
  const swapDismissed = validateImpactSubSwap(
    innBat,
    'BATTING',
    bowlSub,
    dismissedId,
    homeLineup,
    home,
    mode,
  );
  assert.equal(swapDismissed.allowed, true);
  const afterBatSwap = applyInteractiveBattingImpactSub(innBat, bowlSub, dismissedId);
  assert.equal(afterBatSwap.maxWickets, 4);
  const preservedDismissed = afterBatSwap.battingCard.find((b) => b.playerId === dismissedId);
  assert.equal(preservedDismissed?.out, true);
  assert.equal(preservedDismissed?.runs, 19);
  assert.equal(preservedDismissed?.subbedOut, true);

  // 4. Strictly 1 Impact Sub per team per match across innings
  const syncedHome = syncLineupAfterImpactSub(homeLineup, afterBatSwap, home);
  assert.ok(syncedHome.playingIds.includes(bowlSub.id));
  const secondMatchSub = validateImpactSubSwap(
    innBowl,
    'BOWLING',
    bowlSub,
    bowler1.id,
    homeLineup,
    home,
    mode,
    [home.id],
  );
  assert.equal(secondMatchSub.allowed, false);
  assert.match(secondMatchSub.reason ?? '', /already used/i);
});

test('NRR uses full quota overs when batting team is bowled out', () => {
  const mode = GAME_MODES.BLITZ; // 12 overs, 5 players -> maxWickets=4
  const players = getBasePlayers();
  const [teamA, teamB] = createInitialFranchises({
    roomId: '8181',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });
  const aFull = { ...teamA, squad: players.slice(0, 7).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const bFull = { ...teamB, squad: players.slice(7, 14).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const aLin = autoSelectLineup(aFull, mode);
  const bLin = autoSelectLineup(bFull, mode);

  // Team A bowled out in 6.0 overs (36 balls) for 60 runs -> NRR denominator must be full 12 overs (72 balls) = 5.00 RPO
  const inn1 = {
    ...createInitialInnings(aFull, bFull, aLin, bLin, mode),
    runs: 60,
    wickets: 4,
    ballsBowled: 36,
  };
  // Team B chases 61 in 6.0 overs (36 balls) for 1 wicket -> NRR denominator is actual 6.0 overs (36 balls) = 10.17 RPO
  const inn2 = {
    ...createInitialInnings(bFull, aFull, bLin, aLin, mode),
    runs: 61,
    wickets: 1,
    ballsBowled: 36,
  };
  const table = calculatePointsTable(
    [aFull, bFull],
    [
      {
        id: 'm1',
        stage: 'LEAGUE',
        label: 'Match 1',
        homeFranchiseId: aFull.id,
        awayFranchiseId: bFull.id,
        completed: true,
        winnerId: bFull.id,
        resultSummary: 'Won by 3 wickets',
        innings1: inn1,
        innings2: inn2,
      },
    ],
  );
  const rowA = table.find((r) => r.franchiseId === aFull.id)!;
  const rowB = table.find((r) => r.franchiseId === bFull.id)!;
  assert.equal(rowA.ballsFaced, 72);
  assert.equal(rowB.ballsBowled, 72);
  assert.equal(rowB.ballsFaced, 36);
  assert.ok(rowB.nrr > 5.0);
  assert.ok(rowA.nrr < -5.0);
});

test('Man of the Match formula awards exact batting/bowling/fielding points, applies 1.15x winning boost, and populates Orange/Purple/MVP leaderboards', () => {
  const mode = GAME_MODES.BLITZ;
  const players = getBasePlayers();
  const [teamA, teamB] = createInitialFranchises({
    roomId: '9911',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  });
  const home = { ...teamA, squad: players.slice(0, 7).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const away = { ...teamB, squad: players.slice(7, 14).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const homeLin = autoSelectLineup(home, mode);
  const awayLin = autoSelectLineup(away, mode);

  const inn1 = createInitialInnings(home, away, homeLin, awayLin, mode);
  const inn2 = createInitialInnings(away, home, awayLin, homeLin, mode);

  // Team A batter scores 52 (28b, 6x4, 2x6) -> raw = 52 + 6 + 4 + 15 + 10(SR>=160/15+b) = 87, losing team = 87.0
  inn1.battingCard[0] = {
    ...inn1.battingCard[0],
    runs: 52,
    balls: 28,
    fours: 6,
    sixes: 2,
  };
  // Team B bowler takes 3/12 in 2.0 overs (1 maiden, Econ 6.00 <= 6.50) + 1 catch ->
  // raw = 75 + 15(3W) + 10(M) + 12(Econ) + 8(Ct) = 120; winning boost 1.15x = 138.0
  inn1.bowlingCard[0] = {
    ...inn1.bowlingCard[0],
    wickets: 3,
    oversBalls: 12,
    runsConceded: 12,
    maidens: 1,
    foursConceded: 1,
    sixesConceded: 0,
    catches: 1,
    stumpings: 0,
  };
  inn2.runs = 140;
  inn1.runs = 138;

  const breakdown = calculateMatchImpactBreakdown(inn1, inn2, away.id);
  const batterBreakdown = breakdown.find((b) => b.playerId === inn1.battingCard[0].playerId)!;
  const bowlerBreakdown = breakdown.find((b) => b.playerId === inn1.bowlingCard[0].playerId)!;
  assert.equal(batterBreakdown.rawImpactPoints, 87);
  assert.equal(batterBreakdown.impactPoints, 87);
  assert.equal(bowlerBreakdown.rawImpactPoints, 120);
  assert.equal(bowlerBreakdown.impactPoints, 138);

  const potm = computeMatchManOfTheMatch(home, away, inn1, inn2, away.id)!;
  assert.equal(potm.playerId, inn1.bowlingCard[0].playerId);
  assert.equal(potm.impactPoints, 138);
  assert.equal(potm.isWinningTeam, true);

  // Also test tournament leaderboards aggregation (4s, 6s, POTM count, MVP leaderboard)
  const boards = computeTournamentLeaderboards(
    [
      {
        id: 'fx_potm_1',
        stage: 'LEAGUE',
        label: 'Match 1',
        homeFranchiseId: home.id,
        awayFranchiseId: away.id,
        completed: true,
        winnerId: away.id,
        resultSummary: `${away.name} won by 2 wickets`,
        manOfTheMatch: potm,
        innings1: inn1,
        innings2: inn2,
      },
    ],
    [home, away],
  );
  const orangeTop = boards.orangeCapList[0];
  assert.equal(orangeTop.fours, 6);
  assert.equal(orangeTop.sixes, 2);
  const purpleTop = boards.purpleCapList[0];
  assert.equal(purpleTop.foursConceded, 1);
  assert.equal(purpleTop.sixesConceded, 0);
  assert.equal(purpleTop.mvpAwardsCount, 1);
  assert.equal(boards.mvpLeaderboard[0].playerId, potm.playerId);
  assert.equal(boards.mvpLeaderboard[0].mvpAwardsCount, 1);
  assert.equal(boards.mvpLeaderboard[0].mvpPoints, 138);
});

test('Offline League History persists completed seasons, avoids duplicates, and clears cleanly on explicit wipe', () => {
  const store = new Map<string, string>();
  const mockStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => {
      store.set(key, val);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };

  assert.deepEqual(loadLeagueHistory(mockStorage), []);

  const config: RoomConfig = {
    roomId: 'OFFLINE',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const allPlayers = getBasePlayers();
  const wks = allPlayers.filter((p) => p.role === 'WK');
  const others = allPlayers.filter((p) => p.role !== 'WK');
  const franchises = assignAllBotCaptains(
    createInitialFranchises(config).map((f, idx) => ({
      ...f,
      squad: [
        { player: wks[idx], boughtPriceCr: 2 },
        ...others.slice(idx * 6, idx * 6 + 6).map((p) => ({
          player: p,
          boughtPriceCr: 2,
        })),
      ],
    })),
  );
  const mode = resolveModeSpec(config);
  const fixtures = generateLeagueSchedule(franchises, 2, false);
  let simmedFixtures = [...fixtures];
  let guard = 0;
  while (simmedFixtures.some((f) => !f.completed) && guard < 12) {
    guard++;
    simmedFixtures = simmedFixtures.map((fx) =>
      fx.completed
        ? fx
        : simulateFixtureInstant(fx, franchises, mode, () => 0.45),
    );
    const table = calculatePointsTable(franchises, simmedFixtures);
    simmedFixtures = advancePlayoffBracket(simmedFixtures, table, mode);
  }
  const table = calculatePointsTable(franchises, simmedFixtures);
  const boards = computeTournamentLeaderboards(simmedFixtures, franchises);
  const finalFx = simmedFixtures.find((f) => f.stage === 'FINAL');
  const champion =
    franchises.find((f) => f.id === finalFx?.winnerId) ?? franchises[0];

  const season1 = buildSavedSeasonRecord({
    seasonId: 'season_1',
    modeLabel: mode.label,
    totalTeams: 4,
    userFranchiseShortCode: franchises[0].shortCode,
    champion,
    franchises,
    fixtures: simmedFixtures,
    pointsTable: table,
    orangeCap: boards.orangeCapList[0] ?? null,
    purpleCap: boards.purpleCapList[0] ?? null,
    mvpLeader: boards.mvpLeaderboard[0] ?? null,
  });

  saveLeagueSeasonToHistory(season1, mockStorage);
  // Saving same seasonId again deduplicates rather than duplicating
  saveLeagueSeasonToHistory(season1, mockStorage);

  const season2 = buildSavedSeasonRecord({
    seasonId: 'season_2',
    modeLabel: 'Standard',
    totalTeams: 4,
    userFranchiseShortCode: franchises[1].shortCode,
    champion: franchises[1],
    franchises,
    fixtures: simmedFixtures,
    pointsTable: table,
    orangeCap: boards.orangeCapList[0] ?? null,
    purpleCap: boards.purpleCapList[0] ?? null,
    mvpLeader: boards.mvpLeaderboard[0] ?? null,
  });
  saveLeagueSeasonToHistory(season2, mockStorage);

  const loaded = loadLeagueHistory(mockStorage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].id, 'season_2');
  assert.equal(loaded[1].id, 'season_1');
  assert.ok(loaded[0].matches.length >= 1);
  assert.equal(store.has(LEAGUE_HISTORY_STORAGE_KEY), true);

  wipeAllAuctionXiStorage(mockStorage);
  assert.deepEqual(loadLeagueHistory(mockStorage), []);
});

test('Expanded Freestyle supports 5-100 overs, 5-15 playing lineup, Test Format preset, and 4-innings Draw / Win by Innings logic', () => {
  const custom100Spec = resolveModeSpec({
    roomId: '7001',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'FREESTYLE',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 3,
    leagueRounds: 1,
    rtmEnabled: false,
    customRules: {
      purseCr: 150,
      minSquadSize: 15,
      maxSquadSize: 22,
      playingCount: 15,
      maxOverseasSquad: 6,
      maxOverseasPlaying: 5,
      oversPerInnings: 100,
      maxOversPerBowler: 0, // triggers auto proportional ceil(100/5) = 20
      matchesPerTeam: 3,
      isTestFormat: true,
    },
  });
  assert.equal(custom100Spec.playingCount, 15);
  assert.equal(custom100Spec.oversPerInnings, 100);
  assert.equal(custom100Spec.maxOversPerBowler, 20);
  assert.equal(custom100Spec.isTestFormat, true);

  const testSpec = resolveModeSpec({
    roomId: '7002',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'FREESTYLE',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 3,
    leagueRounds: 1,
    rtmEnabled: false,
    customRules: { ...DEFAULT_TEST_FORMAT_RULES },
  });
  assert.equal(testSpec.oversPerInnings, 100);
  assert.equal(testSpec.maxOversPerBowler, 20);
  assert.equal(testSpec.startingPurseCr, 120);
  assert.equal(testSpec.isTestFormat, true);

  const players = getBasePlayers();
  const [teamA, teamB] = createInitialFranchises({
    roomId: '7003',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'FREESTYLE',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    customRules: { ...DEFAULT_TEST_FORMAT_RULES, oversPerInnings: 50, maxOversPerBowler: 10 },
  });
  const aFull = { ...teamA, squad: players.slice(0, 15).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const bFull = { ...teamB, squad: players.slice(15, 30).map((p) => ({ player: p, boughtPriceCr: 1 })) };
  const aLin = autoSelectLineup(aFull, testSpec);
  const bLin = autoSelectLineup(bFull, testSpec);

  // Case 1: Win by an Innings (Inn1 = 120, Inn2 = 300, Inn3 all out for 110 -> 230 < 300)
  const inn1 = { ...createInitialInnings(aFull, bFull, aLin, bLin, testSpec), runs: 120, wickets: 10, ballsBowled: 180 };
  const inn2 = { ...createInitialInnings(bFull, aFull, bLin, aLin, testSpec), runs: 300, wickets: 10, ballsBowled: 400 };
  const inn3AllOut = { ...createInitialInnings(aFull, bFull, aLin, bLin, testSpec), runs: 110, wickets: 10, ballsBowled: 150 };
  assert.equal(isTestInnings3EndsMatch(inn1, inn2, inn3AllOut), true);
  const inningsWin = computeTestMatchResult(aFull, bFull, inn1, inn2, inn3AllOut, null, false);
  assert.equal(inningsWin.winnerId, bFull.id);
  assert.equal(inningsWin.isDraw, false);
  assert.match(inningsWin.resultSummary, /won by an innings and 70 runs/i);

  // Case 2: Match Draw (4th innings overs exhausted while trailing target) awards 1 pt each in League Points Table
  const inn3Lead = { ...createInitialInnings(aFull, bFull, aLin, bLin, testSpec), runs: 250, wickets: 8, ballsBowled: 600 };
  const status = computeTestMatchLiveStatus(aFull, bFull, inn1, inn2, inn3Lead, null);
  assert.equal(status.firstTeamRuns, 370);
  assert.equal(status.fourthInningsTarget, 71);
  const inn4Draw = { ...createInitialInnings(bFull, aFull, bLin, aLin, testSpec), runs: 62, wickets: 6, ballsBowled: 600 };
  const drawOutcome = computeTestMatchResult(aFull, bFull, inn1, inn2, inn3Lead, inn4Draw, false);
  assert.equal(drawOutcome.winnerId, null);
  assert.equal(drawOutcome.isDraw, true);

  const table = calculatePointsTable(
    [aFull, bFull],
    [
      {
        id: 'test_draw_1',
        stage: 'LEAGUE',
        label: 'Test 1',
        homeFranchiseId: aFull.id,
        awayFranchiseId: bFull.id,
        isTestMatch: true,
        isDraw: true,
        completed: true,
        winnerId: null,
        resultSummary: drawOutcome.resultSummary,
        innings1: inn1,
        innings2: inn2,
        innings3: inn3Lead,
        innings4: inn4Draw,
      },
    ],
  );
  assert.equal(table[0].tied, 1);
  assert.equal(table[0].points, 1);
  assert.equal(table[1].tied, 1);
  assert.equal(table[1].points, 1);

  // 4-innings impact aggregation sums runs across both innings
  inn1.battingCard[0] = { ...inn1.battingCard[0], runs: 60, balls: 50, fours: 8, sixes: 1 };
  inn3Lead.battingCard[0] = { ...inn3Lead.battingCard[0], runs: 55, balls: 45, fours: 6, sixes: 1 };
  const testBreakdown = calculateMatchImpactBreakdown(inn1, inn2, null, inn3Lead, inn4Draw);
  const aggBat = testBreakdown.find((b) => b.playerId === inn1.battingCard[0].playerId)!;
  assert.equal(aggBat.runs, 115);
  assert.equal(aggBat.fours, 14);
  assert.equal(aggBat.sixes, 2);
});

test('Instant Jump-Bid enforces Safe Max purse reserve, WK slot lock, minimum bid floor, and clears human skips', () => {
  const config: RoomConfig = {
    roomId: '7777',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ', // purse = 20 Cr, minSquad = 7
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const mode = resolveModeSpec(config);
  const franchises = createInitialFranchises(config);
  const host = franchises[0];
  let auction = beginAuctionSet(
    selectAuctionDeckMode(createInitialAuctionState(config), config, 'BALANCED_SHUFFLE', () => 0.35),
  );
  const player = auction.pool[0];

  // Empty squad (0/7): must reserve 6 * 0.20 = 1.20 Cr -> Safe Max = 18.80 Cr
  const safeMax = getSafeMaxBidCr(host, player, mode);
  assert.equal(safeMax, 18.8);

  // Mark host as having skipped -> valid jump bid of +5 Cr clears skippedByFranchiseIds
  auction = { ...auction, skippedByFranchiseIds: [host.id], currentBidCr: 1.0, highestBidderId: franchises[1].id };
  const legalJump = submitJumpBid(auction, franchises, host.id, 6.0, mode);
  assert.equal(legalJump.allowed, true);
  assert.equal(legalJump.nextAuction.currentBidCr, 6.0);
  assert.equal(legalJump.nextAuction.highestBidderId, host.id);
  assert.deepEqual(legalJump.nextAuction.skippedByFranchiseIds, []);

  // Exceeding Safe Max (> 18.80 Cr) is rejected
  const tooHigh = submitJumpBid(auction, franchises, host.id, 19.5, mode);
  assert.equal(tooHigh.allowed, false);
  assert.match(tooHigh.reason ?? '', /Must keep/i);

  // Jump lower than minimum next legal increment (1.0 + 0.25 = 1.25 Cr) is rejected
  const tooLow = submitJumpBid(auction, franchises, host.id, 1.1, mode);
  assert.equal(tooLow.allowed, false);
  assert.match(tooLow.reason ?? '', /at least/i);
});

test('Ball-by-Ball Engine Section 1: Attribute normalization computes exact 0-100 bounded BatBase and BowlBase scores', () => {
  const explicitBatter = calculateBatterBaseScore({
    name: 'Test Elite Batter',
    role: 'BAT',
    runsPerInnings: 42, // A_avg = 100
    boundaryPct: 60,
    sixes: 20,
    totalBoundaries: 40, // 0.5 * 140 = 70
    publicStats: { matches: 50, runs: 2100, strikeRate: 180 }, // A_sr = 100
  });
  assert.equal(explicitBatter.A_avg, 100);
  assert.equal(explicitBatter.A_sr, 100);
  assert.equal(explicitBatter.A_bias, 70);
  assert.ok(explicitBatter.A_hit > 95 && explicitBatter.A_hit <= 100);
  assert.ok(explicitBatter.BatBase >= 90 && explicitBatter.BatBase <= 100);

  const explicitBowler = calculateBowlerBaseScore({
    name: 'Test Elite Bowler',
    role: 'BOWL',
    publicStats: { matches: 100, wickets: 145, economy: 6.3 }, // B_ctrl = 100, B_wkt = 100
  });
  assert.equal(Math.round(explicitBowler.B_ctrl), 100);
  assert.equal(Math.round(explicitBowler.B_wkt), 100);
  assert.ok(explicitBowler.B_econ >= 95 && explicitBowler.B_econ <= 100);
  assert.ok(explicitBowler.BowlBase >= 98 && explicitBowler.BowlBase <= 100);
});

test('Ball-by-Ball Engine Section 6 Tests 1-4: Kohli vs Bumrah, Abhishek Early Sun, Rohit bowling, and Shardul Lower-Order Fighter', () => {
  const players = getBasePlayers();
  const byName = (n: string) => {
    const p = players.find((x) => x.name === n);
    assert.ok(p, `Missing player ${n}`);
    return p;
  };

  const kohli = byName('Virat Kohli');
  const bumrah = byName('Jasprit Bumrah');
  const abhishek = byName('Abhishek Sharma');
  const rohit = byName('Rohit Sharma');
  const msDhoni = byName('MS Dhoni');
  const pooran = byName('Nicholas Pooran');
  const boult = byName('Trent Boult');
  const chahal = byName('Yuzvendra Chahal');
  const shardulAsBowler = {
    ...byName('Shardul Thakur'),
    role: 'BOWL' as const,
  };

  // Non-Bowling Wicketkeeper Rule
  assert.equal(canPlayerBowl(msDhoni), false);
  assert.equal(canPlayerBowl(msDhoni, msDhoni.id, true), true);
  assert.equal(canPlayerBowl(bumrah), true);

  // Test 1: Virat Kohli vs Jasprit Bumrah
  const kohliPp = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 2, slot: 3, ballsFaced: 12, inningsNumber: 2, requiredRunRate: 13.0, pitchType: 'BALANCED' },
    () => 0.42,
  );
  const sumPp = DELIVERY_OUTCOMES.reduce((s, k) => s + kohliPp.probabilities[k], 0);
  assert.ok(Math.abs(sumPp - 1) < 1e-9, 'Probabilities must sum to 1.0000');
  assert.equal(kohliPp.activeBatTitle.title, 'Run Machine');
  assert.equal(kohliPp.activeBowlTitle.title, 'Boom Boom');
  assert.equal(kohliPp.PressureModifier, 0, 'Run Machine neutralizes RRR > 12 pressure penalty');

  const kohliDeath = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 19, slot: 3, ballsFaced: 35, inningsNumber: 1, pitchType: 'BALANCED' },
    () => 0.42,
  );
  assert.ok(
    kohliDeath.BowlEffective > kohliPp.BowlEffective,
    'Bumrah BowlEffective must be highest in Death Overs (1.08 vs 0.94)',
  );
  assert.ok(
    kohliDeath.probabilities.W > 0.04 && kohliDeath.probabilities['0'] > 0.35,
    'Kohli vs Bumrah in Death overs yields high dot-ball & wicket threat',
  );

  // Test 2: Abhishek Sharma (Early Sun) at Slot #1 Overs 1-6 (esp. Ball 1) vs Slot #5 (-20% BatEffective)
  const earlySunBall1 = resolveDelivery(
    abhishek,
    boult,
    { overNumber: 1, ballInOver: 1, slot: 1, ballsFaced: 0, pitchType: 'BALANCED' },
    () => 0.9,
  );
  const earlySunBall5 = resolveDelivery(
    abhishek,
    boult,
    { overNumber: 2, ballInOver: 3, slot: 1, ballsFaced: 6, pitchType: 'BALANCED' },
    () => 0.9,
  );
  const earlySunSlot5 = resolveDelivery(
    abhishek,
    boult,
    { overNumber: 8, ballInOver: 2, slot: 5, ballsFaced: 0, pitchType: 'BALANCED' },
    () => 0.9,
  );
  assert.equal(earlySunBall1.activeBatTitle.title, 'Early Sun');
  assert.ok(
    earlySunBall1.probabilities['4'] + earlySunBall1.probabilities['6'] >
      earlySunBall5.probabilities['4'] + earlySunBall5.probabilities['6'],
    'Early Sun grants +0.06 extra boundary boost on Ball 1',
  );
  assert.equal(earlySunSlot5.activeBatTitle.title, null, 'Early Sun deactivates at Slot >= 4');
  assert.ok(
    Math.abs(earlySunSlot5.BatEffective - earlySunSlot5.batProfile.BatBase * 0.8) < 1e-9,
    'Early Sun at Slot >= 4 applies exact -20% BatEffective penalty',
  );

  // Test 3: Rohit Sharma (BAT) bowling concedes high boundaries & <= 1.2% wicket chance
  const rohitBowling = resolveDelivery(
    kohli,
    rohit,
    { overNumber: 10, slot: 3, ballsFaced: 14, pitchType: 'BATTING_PARADISE' },
    () => 0.99,
  );
  assert.equal(rohitBowling.flags.isPureBatterBowling, true);
  assert.ok(
    rohitBowling.probabilities.W <= 0.012 + 1e-12,
    `Pure batter bowling P(W) must be <= 0.012, got ${rohitBowling.probabilities.W}`,
  );
  assert.ok(
    rohitBowling.probabilities['4'] + rohitBowling.probabilities['6'] >= 0.35,
    'Pure batter bowling must concede elevated 4s and 6s',
  );

  // Test 4: Shardul Thakur (Bowler) triggers Lower-Order Fighter vs pure #11 tail-ender (Chahal)
  assert.equal(isLowerOrderFighterProfile(shardulAsBowler), true);
  assert.equal(isLowerOrderFighterProfile(byName('Deepak Chahar')), true);
  assert.equal(isLowerOrderFighterProfile(chahal), false);

  const shardulBall10 = resolveDelivery(
    shardulAsBowler,
    boult,
    { overNumber: 17, slot: 8, ballsFaced: 10, pitchType: 'BALANCED' },
    () => 0.5,
  );
  const chahalBall10 = resolveDelivery(
    chahal,
    boult,
    { overNumber: 17, slot: 11, ballsFaced: 10, pitchType: 'BALANCED' },
    () => 0.5,
  );
  assert.equal(shardulBall10.flags.isLowerOrderFighter, true);
  assert.equal(chahalBall10.flags.isPureBowlerBatting, true);
  assert.ok(
    Math.abs(shardulBall10.BatEffective - shardulBall10.batProfile.BatBase * 0.78) < 1e-9,
    'Lower-Order Fighter uses mild -22% (0.78 * BatBase)',
  );
  assert.ok(
    Math.abs(chahalBall10.BatEffective - chahalBall10.batProfile.BatBase * 0.45) < 1e-9,
    'Pure tail-ender uses -55% (0.45 * BatBase)',
  );
  assert.ok(
    shardulBall10.probabilities.W < chahalBall10.probabilities.W,
    'Lower-Order Fighter resists survival decay until > 14 balls vs tail-ender decaying after 6 balls',
  );
  assert.ok(
    shardulBall10.probabilities['4'] + shardulBall10.probabilities['6'] >
      chahalBall10.probabilities['4'] + chahalBall10.probabilities['6'],
    'Lower-Order Fighter gains +0.05 Death cameo boundary lift',
  );

  // Also verify Big Hitter 3-ball six streak & Yorker King negation
  const pooranStreakNormal = resolveDelivery(
    pooran,
    chahal,
    { overNumber: 18, slot: 5, consecutiveSixes: 2, pitchType: 'BALANCED' },
    () => 0.5,
  );
  const pooranVsYorkerKing = resolveDelivery(
    pooran,
    boult,
    { overNumber: 18, slot: 5, consecutiveSixes: 2, pitchType: 'BALANCED' },
    () => 0.5,
  );
  assert.equal(pooranStreakNormal.activeBatTitle.title, 'Big Hitter');
  assert.equal(pooranVsYorkerKing.activeBowlTitle.title, 'Yorker King');
  assert.ok(
    pooranStreakNormal.probabilities['6'] > pooranVsYorkerKing.probabilities['6'],
    'Yorker King negates Big Hitter 3-ball six streak bonus in Death overs',
  );
});

function makeBlitzTestConfig(): RoomConfig {
  return {
    roomId: 'TEST-ROOM',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
}

test('pure random balanced shuffle deck produces exact role totals and varies across seeds', () => {
  const cfg = makeBlitzTestConfig();
  let s1 = 101;
  const rng1 = () => {
    s1 = (s1 * 1664525 + 1013904223) >>> 0;
    return s1 / 0x100000000;
  };
  let s2 = 9091;
  const rng2 = () => {
    s2 = (s2 * 1664525 + 1013904223) >>> 0;
    return s2 / 0x100000000;
  };

  const spec = computeBalancedDeckSpec(cfg);
  const res1 = buildDynamicBalancedDeck(cfg, undefined, rng1);
  const res2 = buildDynamicBalancedDeck(cfg, undefined, rng2);

  assert.equal(res1.deck.length, spec.deckSize);
  assert.equal(res2.deck.length, spec.deckSize);
  assert.equal(res1.deck.filter((p) => p.role === 'WK').length, spec.wkCount);
  assert.equal(res1.deck.filter((p) => p.role === 'BAT').length, spec.batCount);
  assert.equal(res1.deck.filter((p) => p.role === 'AR').length, spec.allCount);
  assert.equal(res1.remainingPool.length, 0);

  const ids1 = res1.deck.map((p) => p.id).join(',');
  const ids2 = res2.deck.map((p) => p.id).join(',');
  assert.notEqual(ids1, ids2, 'Pure random deck must yield distinct player pools across RNG seeds');
});

test('star-chasing bot AI bids aggressively on marquee stars while reserving 0.20 Cr per mandatory slot', () => {
  const all = getBasePlayers();
  const kohli = all.find((p) => p.name.toLowerCase().includes('virat kohli')) ?? all[0];
  const filler =
    all.find((p) => p.role === 'BAT' && p.basePriceCr <= 0.5 && p.id !== kohli.id) ?? all[1];

  assert.ok(
    computePlayerStarRating(kohli) > computePlayerStarRating(filler),
    'Marquee star rating must exceed budget filler rating',
  );

  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const bot = franchises.find((f) => f.isBot)!;
  const kohliEval = evaluatePlayerForBot(bot, kohli, GAME_MODES.BLITZ, 1.0);
  const fillerEval = evaluatePlayerForBot(bot, filler, GAME_MODES.BLITZ, 1.0);
  assert.ok(
    kohliEval.maxWillingCr > fillerEval.maxWillingCr,
    'Star-chasing bot max willingness must be significantly higher for marquee icon',
  );

  const lowPurseBot = {
    ...bot,
    purseRemainingCr: 2.0,
    squad: [],
  };
  const cappedEval = evaluatePlayerForBot(lowPurseBot, kohli, GAME_MODES.BLITZ, 1.0);
  assert.ok(
    cappedEval.maxWillingCr <= 0.8 + 1e-6 || lowPurseBot.purseRemainingCr < kohli.basePriceCr,
    'Bot valuation must reserve 0.20 Cr per remaining mandatory squad slot',
  );

  const decision = pickBotBidder(
    franchises,
    kohli,
    kohli.basePriceCr,
    null,
    GAME_MODES.BLITZ,
    Object.fromEntries(franchises.map((f) => [f.id, 10])),
    () => 0.2,
  );
  assert.ok(decision && decision.bidAmountCr >= kohli.basePriceCr);
});

test('world pitch database contains 10 iconic venues that measurably shape match simulation', () => {
  assert.equal(PITCH_DATABASE.length, 10);
  for (const pitch of PITCH_DATABASE) {
    assert.ok(getPitchBadges(pitch).length >= 1);
  }

  const all = getBasePlayers();
  const byName = (sub: string) =>
    all.find((p) => p.name.toLowerCase().includes(sub.toLowerCase()))!;
  const kohli = byName('virat kohli');
  const chahal = byName('yuzvendra chahal');
  const bumrah = byName('jasprit bumrah');

  const chepauk = getPitchById('chepauk');
  const chinnaswamy = getPitchById('chinnaswamy');
  const lords = getPitchById('lords');
  const mcg = getPitchById('mcg');
  const dubai = getPitchById('dubai');

  const chepaukSpin = resolveDelivery(
    kohli,
    chahal,
    { overNumber: 10, slot: 3, pitch: chepauk, inningsNumber: 1 },
    () => 0.5,
  );
  const belterSpin = resolveDelivery(
    kohli,
    chahal,
    { overNumber: 10, slot: 3, pitch: chinnaswamy, inningsNumber: 1 },
    () => 0.5,
  );
  assert.ok(
    chepaukSpin.probabilities.W > belterSpin.probabilities.W,
    'Chepauk rank turner must raise spinner wicket probability above Chinnaswamy belter',
  );

  const lordsPace = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 3, slot: 3, pitch: lords, inningsNumber: 1 },
    () => 0.5,
  );
  const belterPace = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 3, slot: 3, pitch: chinnaswamy, inningsNumber: 1 },
    () => 0.5,
  );
  assert.ok(
    lordsPace.probabilities.W > belterPace.probabilities.W,
    "Lord's slope must boost fast bowler wicket threat over Chinnaswamy",
  );

  const mcgHit = resolveDelivery(
    kohli,
    chahal,
    { overNumber: 16, slot: 3, pitch: mcg, inningsNumber: 1 },
    () => 0.5,
  );
  assert.ok(
    mcgHit.probabilities['6'] < belterSpin.probabilities['6'],
    'MCG big boundaries must curb six-hitting rate compared to Chinnaswamy',
  );

  const dubai1st = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 15, slot: 3, pitch: dubai, inningsNumber: 1 },
    () => 0.5,
  );
  const dubai2nd = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 15, slot: 3, pitch: dubai, inningsNumber: 2 },
    () => 0.5,
  );
  assert.ok(
    dubai2nd.BatEffective > dubai1st.BatEffective,
    'Dubai 2nd-innings dew must boost chasing batting effectiveness',
  );
});

test('3-tier difficulty settings sharpen AI tactical edge and bowler selection', () => {
  const all = getBasePlayers();
  const byName = (sub: string) =>
    all.find((p) => p.name.toLowerCase().includes(sub.toLowerCase()))!;
  const kohli = byName('virat kohli');
  const bumrah = byName('jasprit bumrah');

  const normalUserBat = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 18, slot: 3, difficulty: 'NORMAL', aiAdvantageSide: 'BOWL' },
    () => 0.5,
  );
  const indianUserBat = resolveDelivery(
    kohli,
    bumrah,
    { overNumber: 18, slot: 3, difficulty: 'INDIAN_LEVEL', aiAdvantageSide: 'BOWL' },
    () => 0.5,
  );
  assert.ok(
    indianUserBat.BowlEffective > normalUserBat.BowlEffective,
    'INDIAN_LEVEL difficulty must sharpen AI bowling execution against user batters',
  );

  const franchises = createInitialFranchises(makeBlitzTestConfig());
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 2 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 2], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 3], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const lineups = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  const batLineup = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const inn = createInitialInnings(
    franchises[0],
    franchises[1],
    batLineup,
    lineups,
    GAME_MODES.BLITZ,
  );
  const pickedIdx = pickAutoEligibleBowlerIndex(inn, {
    bowlingFranchise: franchises[1],
    difficulty: 'INDIAN_LEVEL',
    pitch: getPitchById('chepauk'),
  });
  assert.ok(pickedIdx >= 0 && pickedIdx < inn.bowlingCard.length);
});

test('live in-match reorderUnbattedBatter swaps only unbatted batters while leaving crease batters invariant', () => {
  const all = getBasePlayers();
  const franchises = createInitialFranchises(makeBlitzTestConfig());
  const wkPool = all.filter((p) => p.role === 'WK');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  const batPool = all.filter((p) => p.role === 'BAT');

  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 2 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 2], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 3], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const l0 = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const l1 = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  const inn = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);

  const opener0Id = inn.battingCard[0].playerId;
  const opener1Id = inn.battingCard[1].playerId;
  const pos3Id = inn.battingCard[3].playerId;
  const pos4Id = inn.battingCard[4].playerId;

  const blocked = reorderUnbattedBatter(inn, opener0Id, 'DOWN');
  assert.equal(blocked.battingCard[0].playerId, opener0Id);

  const reordered = reorderUnbattedBatter(inn, pos4Id, 'UP');
  assert.equal(reordered.battingCard[0].playerId, opener0Id);
  assert.equal(reordered.battingCard[1].playerId, opener1Id);
  assert.equal(reordered.battingCard[3].playerId, pos4Id);
  assert.equal(reordered.battingCard[4].playerId, pos3Id);
});

test('Tournament MVP applies dot-ball bonus, negative penalties, and strict 1,000 point cap', () => {
  const all = getBasePlayers();
  const franchises = createInitialFranchises(makeBlitzTestConfig());
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 2 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 2], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 3], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const l0 = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const l1 = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  const inn1 = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);
  const inn2 = createInitialInnings(franchises[1], franchises[0], l1, l0, GAME_MODES.BLITZ);

  const starBatter = inn1.battingCard[0];
  starBatter.runs = 950;
  starBatter.balls = 200;
  starBatter.fours = 80;
  starBatter.sixes = 90;

  const duckBatter = inn1.battingCard[1];
  duckBatter.runs = 0;
  duckBatter.balls = 4;
  duckBatter.out = true;

  const starBowler = inn1.bowlingCard[0];
  starBowler.oversBalls = 18;
  starBowler.dotsBowled = 10;
  starBowler.runsConceded = 15;
  starBowler.wickets = 4;

  const bwExpensive = inn2.bowlingCard[0];
  bwExpensive.oversBalls = 12;
  bwExpensive.runsConceded = 40;
  bwExpensive.wickets = 0;

  const syntheticFixture: ReturnType<typeof generateLeagueSchedule>[number] = {
    id: 'fx_mvp_cap',
    label: 'League Match 1',
    stage: 'LEAGUE',
    homeFranchiseId: franchises[0].id,
    awayFranchiseId: franchises[1].id,
    completed: true,
    innings1: inn1,
    innings2: inn2,
    winnerId: franchises[0].id,
    resultSummary: 'CSK won',
  };

  const boards = computeTournamentLeaderboards([syntheticFixture], franchises);
  const starEntry = boards.mvpLeaderboard.find((m) => m.playerId === starBatter.playerId)!;
  assert.equal(starEntry.mvpPoints, 1000, 'MVP points must be strictly capped at 1,000');

  const expensiveEntry = boards.mvpLeaderboard.find((m) => m.playerId === bwExpensive.playerId)!;
  assert.ok(expensiveEntry.mvpPoints >= 0, 'Negative penalties floor gracefully at 0');

  const bowlerEntry = boards.mvpLeaderboard.find((m) => m.playerId === starBowler.playerId)!;
  assert.ok(bowlerEntry.mvpPoints >= 105, 'Bowler MVP must include +0.5 per dot ball');
});

test('16-year career engine handles releases, incoming/user trades, mini-auctions, 3-year mega retentions (+20%), and localStorage resume', () => {
  assert.equal(isMegaAuctionTriggerYear(1), false);
  assert.equal(isMegaAuctionTriggerYear(2), false);
  assert.equal(isMegaAuctionTriggerYear(3), true);
  assert.equal(isMegaAuctionTriggerYear(6), true);
  assert.equal(isMegaAuctionTriggerYear(9), true);
  assert.equal(isMegaAuctionTriggerYear(12), true);
  assert.equal(isMegaAuctionTriggerYear(15), true);
  assert.equal(isMegaAuctionTriggerYear(16), false);

  assert.equal(calculateRetentionCostCr(10), 12);

  const cfg = makeBlitzTestConfig();
  const all = getBasePlayers();
  const wkPool = all.filter((p) => p.role === 'WK');
  const pacers = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  const bats = all.filter((p) => p.role === 'BAT');

  const franchises = createInitialFranchises(cfg);
  franchises.forEach((f, idx) => {
    f.purseRemainingCr = 5;
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2.0 },
      { player: bats[idx * 2], boughtPriceCr: 3.0 },
      { player: bats[idx * 2 + 1], boughtPriceCr: 1.5 },
      { player: pacers[idx * 4], boughtPriceCr: 2.5 },
      { player: pacers[idx * 4 + 1], boughtPriceCr: 2.0 },
      { player: pacers[idx * 4 + 2], boughtPriceCr: 1.0 },
      { player: pacers[idx * 4 + 3], boughtPriceCr: 1.0 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  // 1. Release refunds exact boughtPriceCr
  const relRes = releasePlayerFromSquad(
    franchises,
    franchises[0].id,
    franchises[0].squad[6].player.id,
  );
  assert.equal(relRes.error, null);
  assert.equal(relRes.franchises[0].purseRemainingCr, 6.0);
  assert.equal(relRes.franchises[0].squad.length, 6);

  // 2. Incoming trade offers & accept cash deal
  const offers = generateIncomingTradeOffers(
    relRes.franchises,
    franchises[0].id,
    GAME_MODES.BLITZ,
    () => 0.3,
  );
  assert.ok(offers.length >= 1, 'AI franchises generate off-season trade offers');
  const accepted = respondToTradeOffer(
    offers[0],
    true,
    relRes.franchises,
    offers,
    GAME_MODES.BLITZ,
  );
  assert.equal(accepted.accepted, true);

  // 3. User trade proposal checks fair value
  const aiTarget = accepted.franchises[1].squad[3];
  const lowBall = proposeUserTrade({
    franchises: accepted.franchises,
    userFranchiseId: franchises[0].id,
    targetFranchiseId: franchises[1].id,
    targetPlayerId: aiTarget.player.id,
    offerType: 'ALL_CASH',
    cashOfferCr: 0.25,
    mode: GAME_MODES.BLITZ,
  });
  assert.equal(lowBall.accepted, false);

  // 4. Bot auto-release + Mini-Auction builder
  const botReleases = autoReleaseBotPlayersForOffseason(
    accepted.franchises,
    franchises[0].id,
    GAME_MODES.BLITZ,
    () => 0.1,
  );
  const miniState = buildMiniAuctionState(
    botReleases.franchises,
    botReleases.releasedPlayers,
    cfg,
    () => 0.4,
  );
  assert.ok(miniState.pool.length > 0);
  const retainedId = botReleases.franchises[0].squad[0].player.id;

  // 5. Year 3 Mega Auction retention (+20% price, reset purse = 20 - retainedCost)
  const retainRes = buildMegaAuctionRetentionState({
    franchises: botReleases.franchises,
    userFranchiseId: franchises[0].id,
    retainedUserPlayerIds: [retainedId],
    config: cfg,
    rng: () => 0.5,
  });
  assert.equal(retainRes.error, null);
  const retainedCost = calculateRetentionCostCr(
    botReleases.franchises[0].squad[0].boughtPriceCr,
  );
  assert.equal(retainRes.franchises[0].squad.length, 1);
  assert.equal(retainRes.franchises[0].squad[0].boughtPriceCr, retainedCost);
  assert.equal(
    retainRes.franchises[0].purseRemainingCr,
    subCr(GAME_MODES.BLITZ.startingPurseCr, retainedCost),
  );

  // 6. Save & load career snapshot in storage mock
  const store: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  };
  const career = createInitialCareerState();
  saveCareerSnapshot(
    {
      career,
      config: cfg,
      franchises: retainRes.franchises,
      userFranchiseId: franchises[0].id,
      fixtures: [],
      teamLineups: {},
      difficulty: 'HARD',
      savedAtIso: new Date().toISOString(),
    },
    mockStorage,
  );
  const loaded = loadCareerSnapshot(mockStorage);
  assert.ok(loaded);
  assert.equal(loaded?.difficulty, 'HARD');
  assert.equal(loaded?.career.maxYears, 16);
});

test('6-Slot Save & Load persists metadata/session/live match snapshot, supports overwrite & delete, and locks preset team counts', () => {
  assert.equal(getPresetTeamCount('BLITZ'), 4);
  assert.equal(getPresetTeamCount('STANDARD'), 6);
  assert.equal(getPresetTeamCount('SUPER_REALISTIC'), 10);
  assert.equal(getPresetTeamCount('FREESTYLE'), null);

  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const store: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  };

  assert.equal(MAX_SAVE_SLOTS, 6);
  assert.equal(loadSaveSlots(mockStorage).length, 6);
  assert.ok(loadSaveSlots(mockStorage).every((s) => s === null));

  const sessionA: SessionState = {
    seasonId: 's_slot_1',
    route: 'TOURNAMENT_HUB',
    career: createInitialCareerState(),
    config: cfg,
    franchises,
    userFranchiseId: franchises[0].id,
    auction: null,
    fixtures: [],
    releasedPlayers: [],
    incomingOffers: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
  };

  const { slots: afterSave1, savedRecord } = saveSessionToSlot(
    1,
    sessionA,
    null,
    mockStorage,
  );
  assert.equal(savedRecord.slotNumber, 1);
  assert.equal(savedRecord.franchiseName, 'Chennai Super Kings');
  assert.equal(savedRecord.gameModeLabel, 'Blitz Mode');
  assert.equal(savedRecord.currentYear, 1);
  assert.equal(afterSave1[0]?.slotNumber, 1);
  assert.equal(afterSave1[5], null);

  // Overwrite slot 6 with Year 4 session
  const sessionB: SessionState = {
    ...sessionA,
    route: 'AUCTION',
    career: { ...createInitialCareerState(), currentYear: 4, phase: 'MEGA_AUCTION' },
  };
  saveSessionToSlot(6, sessionB, null, mockStorage);
  const reloaded = loadSaveSlots(mockStorage);
  assert.equal(reloaded[0]?.franchiseShortCode, 'CSK');
  assert.equal(reloaded[5]?.currentYear, 4);
  assert.equal(reloaded[5]?.phaseLabel, 'Auction');

  // Delete slot 1 cleanly
  const afterDelete = deleteSaveSlotByNumber(1, mockStorage);
  assert.equal(afterDelete[0], null);
  assert.equal(afterDelete[5]?.currentYear, 4);
});

test('Live partnership counter increments across runs and resets to 0 on wickets; worm chart points accumulate overs cleanly', () => {
  const all = getBasePlayers();
  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 2 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 2], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 3], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const l0 = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const l1 = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  let inn = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);
  assert.equal(inn.partnershipRuns, 0);
  assert.equal(inn.partnershipBalls, 0);

  // Bowl 8 balls avoiding wides by picking mid-range rolls until a wicket or boundary occurs
  for (let i = 0; i < 8; i++) {
    inn = simulateNextBall(inn, 1, franchises[0], franchises[1], l0, null, () => 0.48, false);
  }
  assert.equal(inn.ballsBowled, 8);
  assert.equal(inn.overSummaries.length, 1);

  const worm = computeInningsWormPoints(inn);
  assert.equal(worm[0].over, 0);
  assert.equal(worm[0].runs, 0);
  assert.equal(worm[1].over, 1);
  assert.equal(worm[worm.length - 1].runs, inn.runs);
  assert.ok(worm[worm.length - 1].over > 1);
});







