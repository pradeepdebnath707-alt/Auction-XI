import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSfx } from '../utils/matchSfx';
import { soundEngine } from '../utils/soundEngine';
import { resolvePlayerKitColors } from '../components/AuctionPlayerCharacter';
import {
  autoFillBowlingPlan,
  createDefaultBowlingPlans,
  getNormalizedBowlingPlans,
  resolveScheduledBowlerForOver,
  validateBowlingPlanAssignment,
} from './bowlingPlanEngine';
import { detectNewlyTriggeredMilestones } from './milestoneEngine';
import {
  getNextActiveFixtureId,
  isFixtureUnlocked,
} from './tournamentScheduler';
import {
  applyJerseyKitConfigToResolvedKit,
  resolveAthleteKit,
} from './athleteRig';
import {
  clearCharacterProfileCache,
  resolveAthleteLodTier,
  resolveCharacterProfile,
} from './characterProfileEngine';
import {
  evaluateContextualAiBatterShot,
  resolveBatBallContact,
  resolveTurfSurfaceProfile,
  simulateDeliveryFlight,
  simulateOutfieldBounces,
  solveKinematicInterception,
} from './cricketPhysicsEngine';
import {
  CELEBRATION_DURATION_MS,
  computeDeliveryTelemetry,
  computeMatchChemistry,
  createCelebrationFromMilestone,
  evaluateCelebrationPoseBlend,
  resolveArchetypeMatchup,
} from './matchChemistryEngine';
import {
  DEV_MODE_PASSCODE,
  DYNASTY_MAX_SEASONS,
  DYNASTY_MEGA_PURSE_CAP_CR,
  ROOKIE_ACADEMY_LEVELS,
  STYLING_SALON_COST_CR,
  applyStylingSalonCustomization,
  buildSeason16ClosingSummary,
  calculateDynastyRetentionSlabCr,
  computeOffBooksSwapPreview,
  computePitchTacticalPreview,
  createInitialCareerDynastyState,
  createMentorshipPairing,
  createProceduralExpansionFranchises,
  createRookieSchoolPlayer,
  evaluateCycleRetentionStatus,
  executeOffBooksSwap,
  generateAnnualYouthRegenBatch,
  getDynastyExpansionWaveForSeason,
  getRetirementForecasts,
  processEndOfSeasonBoardAndLifecycle,
  seedBalancedSeason1Squad,
  unlockOrInstallModularPitch,
  upgradeCoachSlot,
  upgradeMedicalFacility,
  upgradeRookieAcademy,
  upgradeScoutingNetwork,
  upgradeStadiumTier,
  upgradeTrainingFacility,
  validateDynastyMegaRetentions,
  validateRookieSchoolEntry,
} from './careerDynastyEngine';
import {
  computeCommittedPurseCr,
  createInstantQuickModeTournament,
  createQuickModeSession,
  finalizeBatchAuction,
  getAvailablePurseCr,
  launchNextBatchPool,
  placeBatchBid,
  tickBatchAuction,
} from './batchAuctionEngine';
import {
  FICTIONAL_STATE_CITIES,
  generateFictionalLeagueFranchises,
  generateProceduralCareerPool,
} from './fictionalCareerGenerator';
import {
  CUSTOM_JERSEY_NUMBER_COST_CR,
  CUSTOM_SWATCH_OVERRIDE_COST_CR,
  JERSEY_COLLARS,
  JERSEY_COLOR_PALETTES,
  JERSEY_FONTS,
  JERSEY_MATERIALS,
  JERSEY_STYLES,
  JERSEY_TRIMS,
  PRESTIGE_GOLD_FOIL_COST_CR,
  assignCustomJerseyNumber,
  createDefaultJerseyKit,
  ensureSquadJerseyNumbers,
  purchaseOrEquipJerseyStyle,
  purchaseOrEquipUpgrade,
  togglePrestigeGoldFoil,
  unlockOrUpdateCustomSwatches,
} from './jerseyStudioEngine';
import { Franchise, STANDARD_LOCKED_SPONSOR_NAME } from './types';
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
  COUNTRY_PRIORITY_ORDER,
  filterPlayersBySelectedYears,
  generateDomesticRookiePlayer,
  generateSeasonalRookieBatch,
  getOvrModeForSelectedYears,
  getSeasonalRookieQuota,
  getSetPlayersPreview,
  groupPlayersByAuctionSet,
  isPlayerActiveInYears,
  loadCuratedPlayers,
  normalizeCountryCode,
  resolvePlayerForSelectedYears,
  sanitizeDisplayAbilities,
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
  canBatterUseSuperHit,
  computeBatterVsBowlerH2H,
  computeFranchiseSeasonH2H,
  computeMatchManOfTheMatch,
  computeInningsWormPoints,
  computeTestMatchLiveStatus,
  computeTestMatchResult,
  createInitialInnings,
  createSuperOverSetup,
  decideBotToss,
  getBowlerEligibility,
  isKnockoutStage,
  isTestInnings3EndsMatch,
  isTiedWhiteBallMatch,
  pickAutoEligibleBowlerIndex,
  reorderBattingOrderByIndex,
  reorderUnbattedBatter,
  reorderUnbattedBatterToSlot,
  resolveSuperOverInstant,
  resolveTournamentXI,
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
  AUTO_SAVE_META_KEY,
  autoSaveToSlot1,
  deleteSaveSlotByNumber,
  loadSaveSlots,
  MAX_SAVE_SLOTS,
  SAVE_SLOTS_STORAGE_KEY,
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
  resolveSeasonEraPresetId,
  SEASON_ERA_PRESETS,
  SessionState,
} from './types';
import {
  calculateBatterBaseScore,
  calculateBowlerBaseScore,
  canPlayerBowl,
  computeDeliveryExecutionProbability,
  computeShotIntentHitProbabilities,
  countAbilityTaggedPlayers,
  DELIVERY_OUTCOMES,
  getAllowedDeliveriesForBowler,
  getBowlerTacticalProfile,
  getMaxAbilityTaggedPlayers,
  getOfficialAbilityTag,
  getPlayerRankProfile,
  isLowerOrderFighterProfile,
  isPaceDelivery,
  isSpinDelivery,
  normalizeDifficulty,
  resolveDelivery,
} from './ballResolutionEngine';
import {
  computePlayerStarRating,
  evaluatePlayerForBot,
  isRankSLegend,
  pickBotBidder,
} from './botBidderAI';
import {
  assignHomePitchesToFranchises,
  getPitchBadges,
  getPitchById,
  NEUTRAL_CHAMPIONSHIP_PITCH,
  PITCH_DATABASE,
} from './pitchDatabase';
import {
  autoReleaseBotPlayersForOffseason,
  buildMegaAuction60_40Pool,
  buildMegaAuctionRetentionState,
  buildMiniAuctionState,
  calculateRetentionCostCr,
  CAREER_MAX_YEARS,
  computeSeasonPerformanceScores,
  createInitialCareerState,
  evaluateUserSellProposal,
  evaluateUserTradeProposal,
  generateIncomingTradeOffers,
  generateTransferBlockCounterOffers,
  getMaxRetentionSlots,
  isMegaAuctionTriggerYear,
  loadCareerSnapshot,
  proposeUserSellOffer,
  proposeUserTrade,
  recordSeasonIntoCareerPlayerStats,
  releasePlayerFromSquad,
  respondToTradeOffer,
  saveCareerSnapshot,
  validateTradeRosters,
} from './careerEngine';
import {
  angleFromVector,
  computeBowlingSpeedometerReading,
  computeFieldGapScore,
  cycleFieldPreset,
  evaluateTimingZone,
  FIELD_PRESETS,
  getFieldPlacements,
  getTimingSweetSpotHalfWidth,
  mapBattingControlsToEngine,
  mapBowlingControlsToEngine,
  recordShotIntoHeatmap,
  resolvePitchTargetZone,
  resolveRunningOutcomeAtThrowImpact,
  resolveShotSector,
  selectAdaptiveBotFieldAndPlan,
  SHOT_DIRECTION_SECTORS,
  simulateBallTrajectoryAndFielding,
} from './interactiveMatchEngine';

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
  const indianCount = ordered.filter((p) => !p.isOverseas).length;
  const ovsCount = ordered.filter((p) => p.isOverseas).length;
  const indianShare = indianCount / ordered.length;
  assert.ok(
    indianShare >= 0.7 && indianShare <= 0.76,
    `Expected ~70-75% Indian pool ratio, got ${(indianShare * 100).toFixed(1)}% (${indianCount}/${ordered.length})`,
  );
  assert.ok(
    ovsCount >= 50 && ovsCount <= Math.ceil(ordered.length * 0.3),
    `Expected balanced ~25-30% overseas count, got ${ovsCount}/${ordered.length}`,
  );
  assert.equal(
    ordered.filter((p) => p.isRookie).length,
    getSeasonalRookieQuota(config.mode),
  );
  assert.ok(ordered.length < players.length + getSeasonalRookieQuota(config.mode));

  // Verify Indian-first ordering inside MARQUEE (Tier 1)
  const marqueePlayers = ordered.filter((p) => p.auctionSet === 'MARQUEE');
  const firstOvsMarqueeIdx = marqueePlayers.findIndex((p) => p.isOverseas);
  assert.ok(firstOvsMarqueeIdx > 0, 'MARQUEE must start with Indian Icons first');
  assert.ok(
    marqueePlayers.slice(0, firstOvsMarqueeIdx).every((p) => !p.isOverseas),
    'All Indian MARQUEE icons must precede Overseas MARQUEE icons',
  );
  assert.ok(
    marqueePlayers.slice(firstOvsMarqueeIdx).every((p) => p.isOverseas),
    'All Overseas MARQUEE icons must follow Indian MARQUEE icons',
  );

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
  assert.equal(getBidIncrement(0.5), 0.75);
  assert.equal(getBidIncrement(2.0), 0.75);
  assert.equal(getBidIncrement(4.99), 0.75);
  assert.equal(getBidIncrement(5.0), 1.25);
  assert.equal(getBidIncrement(5.5), 1.25);
  assert.equal(getNextBidAmount(2.0, 'team_host'), 2.75);
  assert.equal(getNextBidAmount(5.0, 'team_host'), 6.25);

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
  const nonWks = players.filter((p) => p.role !== 'WK' && !p.isOverseas && !getOfficialAbilityTag(p));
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

  // Under simplified rules (WK >= 1 and OVS cap only), 2 WKs in 5-player XI is allowed with a tactical warning
  const twoWkBlitz = validateLineupSelection(
    [wk, wk2, nonWks[0], nonWks[1], nonWks[2]],
    mode,
    wk.id,
  );
  assert.equal(twoWkBlitz.valid, true);
  assert.ok(twoWkBlitz.tacticalWarning);

  // Missing WK is still rejected
  const noWkBlitz = validateLineupSelection(
    [nonWks[0], nonWks[1], nonWks[2], nonWks[3], nonWks[4]],
    mode,
    null,
  );
  assert.equal(noWkBlitz.valid, false);
  assert.match(noWkBlitz.error ?? '', /Wicketkeeper/i);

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
  const ovsNonWks = players.filter((p) => p.isOverseas && p.role !== 'WK' && !getOfficialAbilityTag(p));
  const domNonWks = players.filter((p) => !p.isOverseas && p.role !== 'WK' && !getOfficialAbilityTag(p));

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
  const ovsBench =
    homeFull.squad
      .map((s) => s.player)
      .find((p) => p.isOverseas && !homeLineup.playingIds.includes(p.id)) ??
    ovsNonWks[2];
  const domBatter =
    homeFull.squad
      .map((s) => s.player)
      .find(
        (p) =>
          !p.isOverseas &&
          homeLineup.playingIds.includes(p.id) &&
          p.id !== homeLineup.designatedWkId &&
          p.id !== homeFull.captainId,
      ) ?? domNonWks[0];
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

test('Tight (SquadSize * TotalTeams) + 10 Balanced Shuffle Deck scales across all 4 modes with locked WK floors', () => {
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

  // 1. Blitz Mode (7/team): (7 * 4) + 10 = 38 players (5 WK floor, 9 BAT, 8 ALL, 8 PACE, 8 SPIN)
  const blitz4Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 4));
  assert.deepEqual(blitz4Spec, {
    deckSize: 38,
    wkCount: 5,
    minWkFloor: 5,
    batCount: 9,
    allCount: 8,
    paceCount: 8,
    spinCount: 8,
  });
  const blitz6Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 6));
  assert.equal(blitz6Spec.deckSize, 52);
  assert.equal(blitz6Spec.wkCount, 7);
  const blitz10Spec = computeBalancedDeckSpec(mkConfig('BLITZ', 10));
  assert.equal(blitz10Spec.deckSize, 80);
  assert.equal(blitz10Spec.wkCount, 11);

  // 2. Standard Mode (15/team): (15 * teams) + 10; WK floor = teams + 1
  const std4 = computeBalancedDeckSpec(mkConfig('STANDARD', 4));
  assert.equal(std4.deckSize, 70);
  assert.equal(std4.wkCount, 5);
  const std6 = computeBalancedDeckSpec(mkConfig('STANDARD', 6));
  assert.equal(std6.deckSize, 100);
  assert.equal(std6.wkCount, 7);
  const std8 = computeBalancedDeckSpec(mkConfig('STANDARD', 8));
  assert.equal(std8.deckSize, 130);
  assert.equal(std8.wkCount, 9);
  const std10 = computeBalancedDeckSpec(mkConfig('STANDARD', 10));
  assert.equal(std10.deckSize, 160);
  assert.equal(std10.wkCount, 11);

  // 3. Super Realistic Mode (18/team): (18 * teams) + 10; WK floor = teams + 1
  const sr4 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 4));
  assert.equal(sr4.deckSize, 82);
  assert.equal(sr4.wkCount, 5);
  const sr6 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 6));
  assert.equal(sr6.deckSize, 118);
  assert.equal(sr6.wkCount, 7);
  const sr8 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 8));
  assert.equal(sr8.deckSize, 154);
  assert.equal(sr8.wkCount, 9);
  const sr10 = computeBalancedDeckSpec(mkConfig('SUPER_REALISTIC', 10));
  assert.equal(sr10.deckSize, 190);
  assert.equal(sr10.wkCount, 11);
  assert.equal(
    sr10.wkCount + sr10.batCount + sr10.allCount + sr10.paceCount + sr10.spinCount,
    190,
  );

  // 4. Freestyle Mode: (minSquadSize * teams) + 10; WK floor = teams + 1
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
  assert.equal(fs6.deckSize, 10 * 6 + 10); // 70
  assert.equal(fs6.wkCount, 7);

  // Build actual decks for both Blitz 4 and Super Realistic 10 (verifying water-filling & zero duplicates)
  const blitzResult = buildDynamicBalancedDeck(mkConfig('BLITZ', 4), undefined, () => 0.42);
  assert.equal(blitzResult.deck.length, 38);
  assert.equal(new Set(blitzResult.deck.map((p) => p.id)).size, 38);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'WK').length, 5);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'BAT').length, 9);
  assert.equal(blitzResult.deck.filter((p) => p.role === 'AR').length, 8);
  assert.equal(
    blitzResult.deck.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE').length,
    8,
  );
  assert.equal(
    blitzResult.deck.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN').length,
    8,
  );

  const sr10Result = buildDynamicBalancedDeck(mkConfig('SUPER_REALISTIC', 10), undefined, () => 0.31);
  assert.equal(sr10Result.deck.length, 190);
  assert.equal(new Set(sr10Result.deck.map((p) => p.id)).size, 190);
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
  assert.equal(deckState.pool.length, 38);
  assert.equal(deckState.deferredSetPlayers.length, 0);
  assert.equal(deckState.balancedDeckSpec?.wkCount, 5);

  const started = beginAuctionSet(deckState);
  const atLast = {
    ...started,
    currentIndex: 37,
    currentBidCr: started.pool[37].basePriceCr,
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
  assert.equal(batHeavyDeck.spec.deckSize, 38);
  assert.equal(batHeavyDeck.spec.wkCount, 5);
  assert.equal(batHeavyDeck.spec.batCount, 27);
  assert.equal(batHeavyDeck.spec.allCount, 3);
  assert.equal(batHeavyDeck.spec.paceCount, 3);
  assert.equal(batHeavyDeck.spec.spinCount, 0);
  assert.equal(batHeavyDeck.deck.filter((p) => p.role === 'WK').length, 5);
  assert.equal(batHeavyDeck.deck.filter((p) => p.role === 'BAT').length, 27);

  // Positive wk weight allocates extra WKs strictly on top of locked minWkFloor (5)
  const wkBoostedSpec = computeBalancedDeckSpec(blitzConfig, {
    ratioMode: 'CUSTOM_RATIOS',
    weights: { wk: 20, bat: 40, all: 20, pace: 10, spin: 10 },
  });
  assert.equal(wkBoostedSpec.deckSize, 38);
  assert.equal(wkBoostedSpec.minWkFloor, 5);
  assert.equal(wkBoostedSpec.wkCount, 12);
  assert.equal(
    wkBoostedSpec.wkCount +
      wkBoostedSpec.batCount +
      wkBoostedSpec.allCount +
      wkBoostedSpec.paceCount +
      wkBoostedSpec.spinCount,
    38,
  );

  // Zero-sum custom weights fall back cleanly to equal balanced allocation with locked WK floor
  const zeroWeightSpec = computeBalancedDeckSpec(blitzConfig, {
    ratioMode: 'CUSTOM_RATIOS',
    weights: { wk: 0, bat: 0, all: 0, pace: 0, spin: 0 },
  });
  assert.deepEqual(zeroWeightSpec, {
    deckSize: 38,
    wkCount: 5,
    minWkFloor: 5,
    batCount: 9,
    allCount: 8,
    paceCount: 8,
    spinCount: 8,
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
  assert.equal(getNextBidAmount(0.2, 'team_host'), 0.95);
  assert.equal(getNextBidAmount(0.9, 'team_host'), 1.65);
  assert.equal(getNextBidAmount(4.75, 'team_host'), 5.5);
  assert.equal(getNextBidAmount(5.0, 'team_host'), 6.25);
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
  assert.equal(loaded?.career.maxYears, CAREER_MAX_YEARS);
  assert.equal(loaded?.career.maxYears, 50);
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

test('v2.0 Pool exhaustion emergency auto-fill spawns strictly Rank C Domestic Rookies (60-72 OVR), never Rank S legends', () => {
  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const all = getBasePlayers();
  // Seed only 1 player per team and exhaust a 1-lot accelerated auction so topUpShortSquads fills all remaining slots
  franchises.forEach((f, idx) => {
    f.squad = [{ player: all[idx], boughtPriceCr: 1.5 }];
  });

  const rookie = generateDomesticRookiePlayer({
    index: 1,
    roleHint: 'BAT',
    year: 2,
    rng: () => 0.42,
  });
  assert.equal(rookie.rankTier, 'C');
  assert.ok((rookie.ovr ?? 0) >= 60 && (rookie.ovr ?? 0) <= 72);
  assert.equal(rookie.basePriceCr, 0.2);

  const exhaustedAuction = {
    ...createInitialAuctionState(cfg),
    pool: [rookie],
    currentIndex: 0,
    currentBidCr: rookie.basePriceCr,
    isAcceleratedRound: true,
    activeSet: 'UNSOLD_RECALL' as const,
    status: 'BIDDING' as const,
  };
  const { nextAuction, nextFranchises } = resolveCurrentLot(
    exhaustedAuction,
    franchises,
    GAME_MODES.BLITZ,
  );
  assert.equal(nextAuction.status, 'COMPLETE');
  for (const f of nextFranchises) {
    assert.equal(f.squad.length, GAME_MODES.BLITZ.minSquadSize);
    const filledRookies = f.squad.slice(1).map((s) => s.player);
    for (const p of filledRookies) {
      assert.equal(p.rankTier, 'C');
      assert.equal(p.isRookie, true);
      assert.ok((p.ovr ?? 0) >= 60 && (p.ovr ?? 0) <= 72);
      assert.notEqual(p.name, 'Virat Kohli');
      assert.notEqual(p.name, 'Rohit Sharma');
    }
  }
});

test('v2.0 Seasonal rookie intake scales strictly by mode (10 Blitz / 15 Standard / 20 Super Realistic)', () => {
  assert.equal(getSeasonalRookieQuota('BLITZ'), 10);
  assert.equal(getSeasonalRookieQuota('STANDARD'), 15);
  assert.equal(getSeasonalRookieQuota('SUPER_REALISTIC'), 20);

  const blitzBatch = generateSeasonalRookieBatch('BLITZ', new Set(), 3, () => 0.35);
  const stdBatch = generateSeasonalRookieBatch('STANDARD', new Set(), 3, () => 0.35);
  const srBatch = generateSeasonalRookieBatch('SUPER_REALISTIC', new Set(), 3, () => 0.35);
  assert.equal(blitzBatch.length, 10);
  assert.equal(stdBatch.length, 15);
  assert.equal(srBatch.length, 20);
  assert.ok(blitzBatch.every((p) => p.rankTier === 'C' && p.rookieOriginYear === 3));
});

test('v2.0 Base 2026 stats stay immutable while careerSaveStats accumulate across completed seasons', () => {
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

  const beforeRuns = franchises[0].squad[0].player.publicStats.runs;
  const fixtures = generateLeagueSchedule(franchises, 1).map((fx) =>
    simulateFixtureInstant(fx, franchises, GAME_MODES.BLITZ, () => 0.45),
  );
  const updated = recordSeasonIntoCareerPlayerStats(franchises, fixtures);
  const trackedPlayer = updated[0].squad[0].player; // Captain always plays in XI
  assert.equal(trackedPlayer.base2026Stats?.runs, beforeRuns);
  assert.equal(trackedPlayer.publicStats.runs, beforeRuns);
  assert.ok((trackedPlayer.careerSaveStats?.seasonsPlayed ?? 0) >= 1);
  assert.ok((trackedPlayer.careerSaveStats?.matches ?? 0) >= 1);
});

test('v2.0 Pitch DNA dominance (Chepauk vs Gabba) shapes lineup selection, spin turn outcomes, and bot reserve pacing', () => {
  const all = getBasePlayers();
  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const wk = all.find((p) => p.role === 'WK')!;
  const bats = all.filter((p) => p.role === 'BAT').slice(0, 2);
  const pacers = all.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE').slice(0, 2);
  const spinners = all.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN').slice(0, 2);
  franchises[0].squad = [wk, ...bats, ...pacers, ...spinners].map((player) => ({
    player,
    boughtPriceCr: 2,
  }));
  franchises[0].captainId = wk.id;

  const chepaukLineup = autoSelectLineup(franchises[0], GAME_MODES.BLITZ, getPitchById('chepauk'));
  const gabbaLineup = autoSelectLineup(franchises[0], GAME_MODES.BLITZ, getPitchById('gabba'));
  assert.equal(chepaukLineup.playingIds.length, GAME_MODES.BLITZ.playingCount);
  assert.equal(gabbaLineup.playingIds.length, GAME_MODES.BLITZ.playingCount);

  // Spinners on Chepauk should get higher wicket probability vs batters than on flat Chinnaswamy
  const starBat = bats[0];
  const starSpin = spinners[0];
  const chepaukRes = resolveDelivery(starBat, starSpin, {
    overNumber: 10,
    maxOvers: 20,
    pitch: getPitchById('chepauk'),
  });
  const chinnaswamyRes = resolveDelivery(starBat, starSpin, {
    overNumber: 10,
    maxOvers: 20,
    pitch: getPitchById('chinnaswamy'),
  });
  assert.ok(chepaukRes.probabilities.W > chinnaswamyRes.probabilities.W);
  assert.ok(chinnaswamyRes.probabilities['6'] > chepaukRes.probabilities['6']);

  // Bot AI reserves 35-44% purse on PRO/HARD/LEGEND when top-tier S/A stars remain queued and lot is non-star
  const marqueeStar = all.find((p) => getPlayerRankProfile(p).rankTier === 'S')!;
  const nonStarTarget =
    all.find(
      (p) =>
        getPlayerRankProfile(p).rankTier === 'C' &&
        computePlayerStarRating(p) < 7.5,
    ) ?? generateDomesticRookiePlayer({ index: 88, roleHint: 'BAT', year: 1 });
  const botEvalWithReserve = evaluatePlayerForBot(
    franchises[1],
    nonStarTarget,
    GAME_MODES.BLITZ,
    1.0,
    { difficulty: 'LEGEND', remainingQueue: [marqueeStar] },
  );
  assert.ok((botEvalWithReserve.reservedForStarsCr ?? 0) > 5);
});

test('v2.0 Interactive batting (DEFEND Set Meter + SUPER HIT gate) and discipline-locked deliveries enforce strict PACE vs SPIN split', () => {
  const all = getBasePlayers();
  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const pacers = all.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE');
  const spinners = all.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN');

  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 2 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 2 },
      { player: pacers[idx * 2], boughtPriceCr: 2 },
      { player: pacers[idx * 2 + 1], boughtPriceCr: 2 },
      { player: spinners[idx * 2], boughtPriceCr: 2 },
      { player: spinners[idx * 2 + 1], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const paceDeliveries = getAllowedDeliveriesForBowler(pacers[0]);
  const spinDeliveries = getAllowedDeliveriesForBowler(spinners[0]);
  assert.equal(paceDeliveries.length, 6);
  assert.equal(spinDeliveries.length, 6);
  assert.ok(paceDeliveries.every((d) => isPaceDelivery(d.id) && !isSpinDelivery(d.id)));
  assert.ok(spinDeliveries.every((d) => isSpinDelivery(d.id) && !isPaceDelivery(d.id)));

  const l0 = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const l1 = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  let inn = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);
  const strikerId = inn.battingCard[inn.strikerIndex].playerId;

  // Initially Super Hit is locked
  assert.equal(canBatterUseSuperHit(inn, strikerId), false);

  // Playing DEFEND builds Set Meter cleanly
  inn = simulateNextBall(
    inn,
    1,
    franchises[0],
    franchises[1],
    l0,
    null,
    () => 0.45,
    false,
    getPitchById('wankhede'),
    'PRO',
    franchises[0].id,
    { shotIntent: 'DEFEND', timingQuality: 0.9 },
  );
  assert.ok((inn.batterSetMeters?.[strikerId] ?? 0) > 0);

  // Unlock SUPER HIT at 2+ boundaries and verify one-time consumption
  inn = {
    ...inn,
    batterBoundaries: { ...(inn.batterBoundaries ?? {}), [strikerId]: 2 },
  };
  assert.equal(canBatterUseSuperHit(inn, strikerId), true);
  inn = simulateNextBall(
    inn,
    1,
    franchises[0],
    franchises[1],
    l0,
    null,
    () => 0.55,
    false,
    getPitchById('chinnaswamy'),
    'PRO',
    franchises[0].id,
    { shotIntent: 'SUPER_HIT', timingQuality: 0.95, superHitActive: true },
  );
  assert.equal(canBatterUseSuperHit(inn, strikerId), false);
});

test('v2.0 Tied white-ball matches launch Super Over setup and resolve cleanly to a single winner', () => {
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
  const baseInn1 = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);
  const baseInn2 = createInitialInnings(franchises[1], franchises[0], l1, l0, GAME_MODES.BLITZ);
  const tiedInn1 = { ...baseInn1, runs: 108, ballsBowled: 12 * 6 };
  const tiedInn2 = { ...baseInn2, runs: 108, ballsBowled: 12 * 6 };

  assert.equal(isTiedWhiteBallMatch(tiedInn1, tiedInn2, false), true);
  assert.equal(isTiedWhiteBallMatch(tiedInn1, tiedInn2, true), false);

  const setup = createSuperOverSetup(franchises[0], franchises[1], l0, l1);
  assert.equal(setup.phase, 'SETUP');
  assert.equal(setup.firstBattingTeamId, franchises[1].id);
  assert.equal(setup.team1BatIds.length, 3);

  const resolved = resolveSuperOverInstant(
    franchises[0],
    franchises[1],
    l0,
    l1,
    getPitchById('eden'),
    'PRO',
    () => 0.42,
  );
  assert.equal(resolved.phase, 'COMPLETE');
  assert.ok(resolved.winnerId === franchises[0].id || resolved.winnerId === franchises[1].id);
});

test('v2.0 War Room evaluates multi-player 2-for-1 + cash trades, generates Transfer Block counter-offers, and executes valid swaps', () => {
  const all = getBasePlayers().filter((p) => !p.isOverseas);
  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.purseRemainingCr = 12;
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2 },
      { player: batPool[idx * 2], boughtPriceCr: 3 },
      { player: batPool[idx * 2 + 1], boughtPriceCr: 1.5 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  const user = franchises[0];
  const rival = franchises[1];
  const target = rival.squad[1].player;
  const offerIds = [user.squad[1].player.id, user.squad[2].player.id];

  const evalRes = evaluateUserTradeProposal({
    franchises,
    userFranchiseId: user.id,
    targetFranchiseId: rival.id,
    targetPlayerId: target.id,
    offerType: 'PLAYER_SWAP',
    offeredUserPlayerIds: offerIds,
    cashOfferCr: 4.5,
    mode: GAME_MODES.BLITZ,
  });
  assert.equal(evalRes.validationError, null);
  assert.ok(evalRes.acceptanceProbability >= 60);

  const tradeRes = proposeUserTrade({
    franchises,
    userFranchiseId: user.id,
    targetFranchiseId: rival.id,
    targetPlayerId: target.id,
    offerType: 'PLAYER_SWAP',
    offeredUserPlayerIds: offerIds,
    cashOfferCr: 4.5,
    mode: GAME_MODES.BLITZ,
  });
  assert.equal(tradeRes.accepted, true);
  assert.ok(tradeRes.franchises[0].squad.some((s) => s.player.id === target.id));
  assert.ok(tradeRes.franchises[1].squad.some((s) => s.player.id === offerIds[0]));
  assert.ok(tradeRes.franchises[1].squad.some((s) => s.player.id === offerIds[1]));

  const blockOffers = generateTransferBlockCounterOffers(
    franchises,
    user.id,
    [user.squad[1].player.id],
    GAME_MODES.BLITZ,
    () => 0.35,
  );
  assert.ok(blockOffers.length >= 1);
  assert.ok(blockOffers.every((o) => Boolean(o.fairnessBadge)));
});

test('v2.0 Home pitches assign cleanly, playoffs enforce Neutral Championship Pitch, and Standard mode expands +2 teams (6 -> 8)', () => {
  const cfgStd: RoomConfig = {
    ...makeBlitzTestConfig(),
    mode: 'STANDARD',
    totalTeams: 6,
    botAllowance: 5,
    matchesPerTeam: 4,
    difficulty: 'PRO',
  };
  let franchises = createInitialFranchises(cfgStd);
  franchises = assignHomePitchesToFranchises(franchises, franchises[0].id, 'chepauk');
  assert.equal(franchises[0].homePitchId, 'chepauk');
  assert.ok(franchises.every((f) => Boolean(f.homePitchId)));

  const all = getBasePlayers().filter((p) => !p.isOverseas);
  const wkPool = all.filter((p) => p.role === 'WK');
  const batPool = all.filter((p) => p.role === 'BAT');
  const bowlPool = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 3 },
      { player: batPool[idx * 3], boughtPriceCr: 3 },
      { player: batPool[idx * 3 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 1], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 2], boughtPriceCr: 2 },
      { player: bowlPool[idx * 4 + 3], boughtPriceCr: 2 },
      { player: batPool[idx * 3 + 2], boughtPriceCr: 1.5 },
      { player: bowlPool[(idx * 4 + 4) % bowlPool.length], boughtPriceCr: 1 },
      { player: bowlPool[(idx * 4 + 5) % bowlPool.length], boughtPriceCr: 1 },
      { player: batPool[(idx * 3 + 3) % batPool.length], boughtPriceCr: 1 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  // League matches use home pitch, Playoffs enforce Neutral Championship Pitch
  const leagueFixtures = generateLeagueSchedule(franchises, 4).map((fx) =>
    simulateFixtureInstant(fx, franchises, GAME_MODES.STANDARD, () => 0.45),
  );
  assert.equal(leagueFixtures[0].pitch?.id, getPitchById(franchises[0].homePitchId).id);
  const table = calculatePointsTable(franchises, leagueFixtures);
  const withPlayoffs = advancePlayoffBracket(leagueFixtures, table, GAME_MODES.STANDARD);
  const q1 = withPlayoffs.find((f) => f.stage === 'QUALIFIER_1');
  assert.equal(q1?.pitch?.id, NEUTRAL_CHAMPIONSHIP_PITCH.id);
  assert.equal(q1?.pitch?.isNeutralChampionship, true);

  // Standard Mega Auction retention expands 6 -> 8 franchises
  const retainedId = franchises[0].squad[0].player.id;
  const megaRes = buildMegaAuctionRetentionState({
    franchises,
    userFranchiseId: franchises[0].id,
    retainedUserPlayerIds: [retainedId],
    config: cfgStd,
    currentYear: 3,
    rng: () => 0.5,
  });
  assert.equal(megaRes.error, null);
  assert.equal(megaRes.franchises.length, 8);
  assert.equal(megaRes.expandedConfig?.totalTeams, 8);
  assert.equal(megaRes.expansionAddedNames?.length, 2);
});

test('v2.1 Exclusive official ability tags return null for non-tagged/rookie players and strip generic placeholder tags', () => {
  const all = getBasePlayers();
  const virat = all.find((p) => p.name.toLowerCase().includes('virat kohli'));
  assert.ok(virat, 'Virat Kohli should exist in base pool');
  const viratTag = getOfficialAbilityTag(virat);
  assert.ok(viratTag && (viratTag.tier === 'S' || viratTag.tier === 'A'));
  assert.deepEqual(sanitizeDisplayAbilities(virat.abilities, virat), [viratTag.title]);

  const rookie = generateDomesticRookiePlayer({ index: 0, roleHint: 'BAT', rng: () => 0.25 });
  assert.equal(getOfficialAbilityTag(rookie), null);
  assert.deepEqual(sanitizeDisplayAbilities(['Underrated Artist', 'Lineup Striker'], rookie), []);

  const genericPlayer = {
    ...rookie,
    id: 'generic_non_tagged',
    name: 'Local Domestic Uncapped',
    isRookie: false,
    rankTitle: '',
    abilities: ['Underrated Artist', 'Strike Specialist', 'Lineup Striker'],
  };
  assert.equal(getOfficialAbilityTag(genericPlayer), null);
  assert.deepEqual(sanitizeDisplayAbilities(genericPlayer.abilities, genericPlayer), []);
});

test('Simplified auction & lineup rules allow unlimited Ability-Tagged stars while enforcing WK >= 1 and Overseas cap', () => {
  const all = getBasePlayers();
  const taggedStars = all.filter((p) => getOfficialAbilityTag(p) !== null && !p.isOverseas);
  const wk = taggedStars.find((p) => p.role === 'WK') ?? all.find((p) => p.role === 'WK')!;
  const batStars = taggedStars.filter((p) => p.role === 'BAT').slice(0, 3);
  const bowlStars = taggedStars.filter((p) => p.role === 'BOWL' || p.role === 'AR').slice(0, 4);

  const cfgHard: RoomConfig = { ...makeBlitzTestConfig(), difficulty: 'HARD' };
  const franchises = createInitialFranchises(cfgHard);
  const user = franchises[0];
  user.purseRemainingCr = 50;
  // Seed 5 official ability-tagged players in squad (previously blocked at Hard cap = 5)
  const fiveTagged = [wk, batStars[0], batStars[1], bowlStars[0], bowlStars[1]];
  user.squad = fiveTagged.map((p) => ({ player: p, boughtPriceCr: 1 }));
  assert.equal(countAbilityTaggedPlayers(user.squad.map((s) => s.player)), 5);

  // Attempting to bid on a 6th tagged star on HARD must NOW be allowed!
  const sixthTagged = bowlStars[2];
  const bidCheck = validateBid(user, sixthTagged, sixthTagged.basePriceCr, null, GAME_MODES.BLITZ, 'HARD');
  assert.equal(bidCheck.allowed, true);
  assert.ok(getSafeMaxBidCr(user, sixthTagged, GAME_MODES.BLITZ, 'HARD') > 0);

  // Lineup validation ALLOWS >5 ability-tagged stars as long as WK >= 1 and OVS <= cap
  const stdMode = GAME_MODES.STANDARD;
  const stdPool = [
    wk,
    ...batStars,
    ...taggedStars.filter((p) => (p.role === 'BOWL' || p.role === 'AR') && !bowlStars.includes(p)).slice(0, 7),
  ].slice(0, 11);
  assert.ok(countAbilityTaggedPlayers(stdPool) >= 6);
  const validLineupRes = validateLineupSelection(stdPool, stdMode, wk.id, wk.id, 'HARD');
  assert.equal(validLineupRes.valid, true);

  // Overseas cap is STILL enforced strictly
  const ovsPlayers = all.filter((p) => p.isOverseas && p.role !== 'WK').slice(0, 4);
  const overOvsLineup = [wk, ...ovsPlayers, ...batStars.slice(0, 3), ...bowlStars.slice(0, 3)].slice(0, 11);
  const ovsBlocked = validateLineupSelection(overOvsLineup, stdMode, wk.id, wk.id, 'HARD');
  assert.equal(ovsBlocked.valid, false);
  assert.match(ovsBlocked.error ?? '', /overseas/i);

  // autoSelectLineup picks best stars freely without artificial ability-tag cap
  user.squad = [
    wk,
    ...batStars,
    ...bowlStars,
    generateDomesticRookiePlayer({ index: 4, roleHint: 'BAT', rng: () => 0.2 }),
    generateDomesticRookiePlayer({ index: 5, roleHint: 'BOWL', rng: () => 0.5 }),
    generateDomesticRookiePlayer({ index: 6, roleHint: 'BOWL', rng: () => 0.7 }),
    generateDomesticRookiePlayer({ index: 7, roleHint: 'AR', rng: () => 0.8 }),
  ].map((p) => ({ player: p, boughtPriceCr: 1 }));
  const autoLineup = autoSelectLineup(user, GAME_MODES.STANDARD, getPitchById('wankhede'), 'HARD');
  const selectedPlayers = autoLineup.playingIds
    .map((id) => user.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  assert.equal(selectedPlayers.length, 11);
  assert.ok(countAbilityTaggedPlayers(selectedPlayers) >= 6);
});

test('v2.1 Bowler tactical profile grays out WK and pure BAT as NO (0/0/NO) and assigns valid RF/RMF/LB/OB/SLA codes to bowlers', () => {
  const all = getBasePlayers();
  const wk = all.find((p) => p.role === 'WK')!;
  const pureBat = all.find((p) => p.role === 'BAT' && (p.publicStats.wickets ?? 0) === 0 && !p.bowlingStyle)!;
  const bumrah = all.find((p) => p.name.toLowerCase().includes('bumrah'))!;
  const rashid = all.find((p) => p.name.toLowerCase().includes('rashid khan'))!;
  const jadeja = all.find((p) => p.name.toLowerCase().includes('ravindra jadeja'))!;

  const wkTac = getBowlerTacticalProfile(wk);
  assert.equal(wkTac.isValidBowler, false);
  assert.equal(wkTac.accuracy, 0);
  assert.equal(wkTac.movementOrTurn, 0);
  assert.equal(wkTac.bowlingCode, 'NO');

  const batTac = getBowlerTacticalProfile(pureBat);
  assert.equal(batTac.isValidBowler, false);
  assert.equal(batTac.bowlingCode, 'NO');

  const bumrahTac = getBowlerTacticalProfile(bumrah);
  assert.equal(bumrahTac.isValidBowler, true);
  assert.equal(bumrahTac.bowlingCode, 'RF');
  assert.ok(bumrahTac.accuracy >= 60);

  const rashidTac = getBowlerTacticalProfile(rashid);
  assert.equal(rashidTac.isValidBowler, true);
  assert.equal(rashidTac.bowlingCode, 'LB');

  const jadejaTac = getBowlerTacticalProfile(jadeja);
  assert.equal(jadejaTac.isValidBowler, true);
  assert.equal(jadejaTac.bowlingCode, 'SLA');
});

test('v2.1 Live delivery execution % stays bounded 18-96 and shot hit probabilities reflect batter rank S vs tailender', () => {
  const all = getBasePlayers();
  const kohli = all.find((p) => p.name.toLowerCase().includes('virat kohli'))!;
  const bumrah = all.find((p) => p.name.toLowerCase().includes('bumrah'))!;
  const chahal = all.find((p) => p.name.toLowerCase().includes('chahal'))!;
  const pitch = getPitchById('wankhede');

  const execPct = computeDeliveryExecutionProbability(bumrah, kohli, 'YORKER', {
    overNumber: 19,
    maxOvers: 20,
    inningsNumber: 2,
    requiredRunRate: 13.2,
    teamWickets: 4,
    pitch,
  });
  assert.ok(execPct >= 18 && execPct <= 96);

  const kohliShots = computeShotIntentHitProbabilities(kohli, chahal, {
    overNumber: 10,
    maxOvers: 20,
    inningsNumber: 1,
    pitch,
  });
  const tailenderShots = computeShotIntentHitProbabilities(chahal, bumrah, {
    overNumber: 10,
    maxOvers: 20,
    inningsNumber: 1,
    pitch,
  });

  const kohliSix = kohliShots.find((s) => s.intent === 'SIX')!;
  const tailSix = tailenderShots.find((s) => s.intent === 'SIX')!;
  assert.equal(kohliShots.length, 6);
  assert.ok(kohliSix.hitProbabilityPct > tailSix.hitProbabilityPct);
  assert.ok(kohliSix.wicketRiskPct < tailSix.wicketRiskPct);
});

test('v2.1 autoSaveToSlot1 writes Slot 1 session snapshot and save_slot_1 metadata synchronously', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const session: SessionState = {
    seasonId: 'test_season_v21',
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
    restoredMatchSnapshot: null,
  };

  const { savedRecord } = autoSaveToSlot1(session, null, mockStorage);
  assert.equal(savedRecord.slotNumber, 1);
  assert.equal(savedRecord.franchiseName, 'Chennai Super Kings');
  const slots = loadSaveSlots(mockStorage);
  assert.ok(slots[0] && slots[0].session.seasonId === 'test_season_v21');
  const metaRaw = mockStorage.getItem(AUTO_SAVE_META_KEY);
  assert.ok(metaRaw);
  const meta = JSON.parse(metaRaw!);
  assert.equal(meta.slotNumber, 1);
  assert.equal(meta.franchiseName, 'Chennai Super Kings');
  assert.equal(meta.phaseLabel, 'Tournament Complete');
  assert.ok(mockStorage.getItem(SAVE_SLOTS_STORAGE_KEY));
});

test('unified players.json OVR & stat-bar attributes conform to calibrated ranges across all 371 curated icons', () => {
  const players = getBasePlayers();
  assert.ok(players.length >= 370);
  const rankCounts = { S: 0, A: 0, B: 0, C: 0 };

  for (const p of players) {
    assert.ok(p.shortName && p.shortName.length >= 2, `Missing shortName on ${p.name}`);
    assert.ok(
      p.battingStyle === 'RHB' || p.battingStyle === 'LHB',
      `Invalid battingStyle on ${p.name}`,
    );
    assert.ok(p.rank === 'S' || p.rank === 'A' || p.rank === 'B' || p.rank === 'C');
    rankCounts[p.rank]++;

    assert.ok(typeof p.ovr === 'number' && p.ovr >= 64 && p.ovr <= 99, `Out of range OVR on ${p.name}`);
    if (p.rank === 'S') {
      assert.ok(p.ovr >= 92 && p.ovr <= 99, `Rank S ${p.name} OVR ${p.ovr} must be 92-99`);
    } else if (p.rank === 'A') {
      assert.ok(p.ovr >= 85 && p.ovr <= 91, `Rank A ${p.name} OVR ${p.ovr} must be 85-91`);
    } else if (p.rank === 'B') {
      assert.ok(p.ovr >= 78 && p.ovr <= 84, `Rank B ${p.name} OVR ${p.ovr} must be 78-84`);
    } else {
      assert.ok(p.ovr >= 64 && p.ovr <= 77, `Rank C ${p.name} OVR ${p.ovr} must be 64-77`);
    }

    assert.ok(p.attributes, `Missing attributes on ${p.name}`);
    for (const metric of [
      p.attributes.consistency,
      p.attributes.strikeTempo,
      p.attributes.boundaryHit,
    ]) {
      assert.ok(metric >= 10 && metric <= 100, `Attribute out of bounds on ${p.name}`);
    }
    assert.ok(
      typeof p.base2026Stats?.average === 'number' && p.base2026Stats.average > 0,
      `Missing base2026Stats.average on ${p.name}`,
    );
  }

  assert.ok(rankCounts.S >= 10 && rankCounts.S <= 20, `Unexpected S-Rank count: ${rankCounts.S}`);
});

test('S-Rank frenzy AI boosts valuation share cap and triggers legal jump-bids when purse allows', () => {
  const players = getBasePlayers();
  const kohli = players.find((p) => p.name === 'Virat Kohli')!;
  const rankC = players.find((p) => p.rank === 'C' && p.role === 'BAT')!;
  assert.equal(isRankSLegend(kohli), true);
  assert.equal(isRankSLegend(rankC), false);

  const cfg: RoomConfig = {
    roomId: '9911',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 6,
    botAllowance: 5,
    mode: 'STANDARD',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 4,
    leagueRounds: 1,
    rtmEnabled: false,
    difficulty: 'HARD',
  };
  const franchises = createInitialFranchises(cfg);
  const bot = franchises[1];
  const mode = GAME_MODES.STANDARD;

  const sEval = evaluatePlayerForBot(bot, kohli, mode, 1.0, { difficulty: 'HARD' });
  const cEval = evaluatePlayerForBot(bot, rankC, mode, 1.0, { difficulty: 'HARD' });
  assert.ok(sEval.maxWillingCr > cEval.maxWillingCr);
  assert.ok(sEval.maxWillingCr >= 8.0, `Expected high S-Rank cap, got ${sEval.maxWillingCr}`);

  const capLookup: Record<string, number> = {};
  for (const f of franchises) {
    if (f.isBot) capLookup[f.id] = 16.0;
  }

  const frenzyDecision = pickBotBidder(
    franchises,
    kohli,
    3.0,
    franchises[0].id,
    mode,
    capLookup,
    () => 0.1,
    { difficulty: 'HARD' },
  );
  assert.ok(frenzyDecision);
  assert.equal(frenzyDecision.isFrenzyJump, true);
  assert.equal(frenzyDecision.bidAmountCr, 4.0);
});

test('interactiveMatchEngine field presets maintain 11 fielders (9 outfielders + WK + Bowler) inside oval', () => {
  assert.equal(FIELD_PRESETS.length, 6);
  for (const preset of FIELD_PRESETS) {
    assert.equal(preset.outfielders.length, 9, `${preset.id} must have 9 outfielders`);
    const overField = getFieldPlacements(preset.id, 'OVER');
    const roundField = getFieldPlacements(preset.id, 'ROUND');
    assert.equal(overField.length, 11);
    assert.equal(roundField.length, 11);

    const overBowler = overField.find((f) => f.role === 'BOWLER')!;
    const roundBowler = roundField.find((f) => f.role === 'BOWLER')!;
    assert.ok(overBowler.x < 0 && roundBowler.x > 0, 'Over vs Round bowler sides must mirror');

    for (const f of overField) {
      assert.ok(f.x >= -1 && f.x <= 1 && f.y >= -1 && f.y <= 1, `${f.id} out of normalized oval`);
    }
  }
  assert.equal(cycleFieldPreset('AGGRESSIVE_4', 1).id, 'BALANCED');
  assert.equal(cycleFieldPreset('AGGRESSIVE_4', -1).id, 'POWERPLAY_SPIN');
});

test('interactiveMatchEngine 8-way shot wheel, timing zone, and loft scaling work cleanly', () => {
  assert.equal(SHOT_DIRECTION_SECTORS.length, 8);
  assert.equal(resolveShotSector(angleFromVector(0, -1)).label, 'Straight');
  assert.equal(resolveShotSector(angleFromVector(1, 0)).label, 'Point');
  assert.equal(resolveShotSector(angleFromVector(-1, 0)).label, 'Mid-Wicket');
  assert.equal(resolveShotSector(angleFromVector(0.7, -0.7)).label, 'Cover');

  assert.equal(evaluateTimingZone(0.5).zone, 'PERFECT');
  assert.equal(evaluateTimingZone(0.15).zone, 'EARLY');
  assert.equal(evaluateTimingZone(0.88).zone, 'LATE');

  const players = getBasePlayers();
  const powerHitter = players.find((p) => p.name === 'Andre Russell') ?? players[0];

  const defendMap = mapBattingControlsToEngine({
    powerMode: 'DEFENSIVE',
    timingPos01: 0.5,
    shotAngleDeg: 0,
    creaseOffset: 0,
    batter: powerHitter,
  });
  assert.equal(defendMap.shotIntent, 'DEFEND');

  const loftMap = mapBattingControlsToEngine({
    powerMode: 'LOFT',
    timingPos01: 0.5,
    shotAngleDeg: 315,
    creaseOffset: -0.4,
    batter: powerHitter,
    fieldPresetId: 'AGGRESSIVE_4',
  });
  assert.equal(loftMap.shotIntent, 'SIX');
  assert.equal(loftMap.timingZone, 'PERFECT');
  assert.ok(loftMap.loftScale > 1.0, 'Power hitter loftScale should exceed 1.0');
  assert.ok(computeFieldGapScore(315, 'AGGRESSIVE_4') > 0.4);
});

test('interactiveMatchEngine bowling target zones, speedometer KM/H, and running-between-wickets resolve accurately', () => {
  assert.equal(resolvePitchTargetZone(0.1), 'YORKER');
  assert.equal(resolvePitchTargetZone(0.35), 'FULL');
  assert.equal(resolvePitchTargetZone(0.62), 'GOOD');
  assert.equal(resolvePitchTargetZone(0.9), 'SHORT');

  const optimalPace = computeBowlingSpeedometerReading({
    needlePos01: 0.62,
    style: 'PACE',
  });
  assert.equal(optimalPace.zone, 'OPTIMAL');
  assert.ok(optimalPace.speedKmh >= 125 && optimalPace.speedKmh <= 155);

  const mappedYorker = mapBowlingControlsToEngine({
    bowler: { name: 'Jasprit Bumrah', bowlingStyle: 'PACE', abilities: ['Yorker'] },
    targetX: 0.35,
    targetY01: 0.12,
    swingAngleDeg: 45,
    needlePos01: 0.6,
  });
  assert.equal(mappedYorker.deliveryType, 'YORKER');
  assert.equal(mappedYorker.targetZone, 'YORKER');

  const physics2 = simulateBallTrajectoryAndFielding({
    outcome: '2',
    shotAngleDeg: 45,
    powerMode: 'STROKE',
    timingQuality: 0.85,
    presetId: 'AGGRESSIVE_4',
    rng: () => 0.5,
  });
  assert.equal(physics2.kind, 'OUTFIELD');
  assert.equal(physics2.allowsRunningHud, true);

  assert.deepEqual(
    resolveRunningOutcomeAtThrowImpact({
      runsCompleted: 1,
      shuttleProgress: 0.92,
      direction: 1,
      requestedRuns: 2,
      isCancelled: false,
    }),
    { outcome: '2', isRunOut: false, runsAwarded: 2 },
  );

  assert.deepEqual(
    resolveRunningOutcomeAtThrowImpact({
      runsCompleted: 1,
      shuttleProgress: 0.48,
      direction: 1,
      requestedRuns: 2,
      isCancelled: false,
    }),
    { outcome: 'W', isRunOut: true, runsAwarded: 1 },
  );

  assert.deepEqual(
    resolveRunningOutcomeAtThrowImpact({
      runsCompleted: 1,
      shuttleProgress: 0.08,
      direction: -1,
      requestedRuns: 1,
      isCancelled: true,
    }),
    { outcome: '1', isRunOut: false, runsAwarded: 1 },
  );
});

test('Indian-first auction pool balances ~70-75% IND / ~25-30% OVS and orders by tier and country', () => {
  const srConfig: RoomConfig = {
    roomId: '7777',
    roomPin: '1234',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 10,
    botAllowance: 9,
    mode: 'SUPER_REALISTIC',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 7,
    leagueRounds: 1,
    rtmEnabled: false,
  };

  const setWise = buildSetWiseAuctionPool(srConfig, () => 0.41);
  const swInd = setWise.filter((p) => !p.isOverseas).length;
  const swRatio = swInd / setWise.length;
  assert.ok(swRatio >= 0.7 && swRatio <= 0.76, `SET_WISE Indian ratio out of range: ${swRatio}`);

  // Inside Tier 2 of BAT set, Indian players must precede Overseas, and Overseas must follow country priority order
  const batTier2 = setWise.filter(
    (p) => p.auctionSet === 'BAT' && !p.isRookie && (p.rank ?? p.rankTier) !== 'S',
  );
  let lastCountryOrder = -1;
  for (const p of batTier2) {
    const code = normalizeCountryCode(p.nationality, p.isOverseas);
    const idx = COUNTRY_PRIORITY_ORDER.indexOf(
      code as (typeof COUNTRY_PRIORITY_ORDER)[number],
    );
    assert.ok(
      idx >= lastCountryOrder,
      `Country ordering regressed at ${p.name} (${code})`,
    );
    lastCountryOrder = idx;
  }

  // Tier 3 domestic rookies must appear after capped players in their set
  const batRookies = setWise
    .filter((p) => p.auctionSet === 'BAT')
    .map((p, idx) => ({ isRookie: Boolean(p.isRookie), idx }));
  const firstRookieIdx = batRookies.find((x) => x.isRookie)?.idx ?? -1;
  if (firstRookieIdx >= 0) {
    assert.ok(
      batRookies.slice(firstRookieIdx).every((x) => x.isRookie),
      'Domestic rookies (Tier 3) must follow capped players inside a set',
    );
  }

  // Balanced Shuffle deck also follows ~70-75% IND / ~25-30% OVS ratio
  const blitzBal = buildDynamicBalancedDeck(makeBlitzTestConfig(), undefined, () => 0.29);
  const balInd = blitzBal.deck.filter((p) => !p.isOverseas).length;
  const balRatio = balInd / blitzBal.deck.length;
  assert.ok(
    balRatio >= 0.7 && balRatio <= 0.77,
    `BALANCED_SHUFFLE Indian ratio out of range: ${balRatio}`,
  );
});

test('adaptive bot fielding & bowling AI rotates variations, progresses phases, targets rough, and scales heatmap defense by difficulty', () => {
  const paceBowler = { name: 'Jasprit Bumrah', bowlingStyle: 'PACE' as const, abilities: ['YORKER_KING'] };
  const spinBowler = { name: 'Ravichandran Ashwin', bowlingStyle: 'SPIN' as const, abilities: ['SPIN_WIZARD'] };
  const dustyPitch = getPitchById('chepauk');
  const flatPitch = getPitchById('chinnaswamy');

  // Pace variation rotation across consecutive balls
  const paceBalls = [0, 1, 2, 3, 4].map((idx) =>
    selectAdaptiveBotFieldAndPlan({
      bowler: paceBowler,
      oversBowled: 2,
      maxOvers: 20,
      pitch: flatPitch,
      difficulty: 'PRO',
      ballIndex: idx,
    }),
  );
  const paceDeliveries = new Set(paceBalls.map((b) => b.deliveryType));
  assert.ok(paceDeliveries.size >= 4, 'Pace bot should rotate through distinct delivery variations');
  assert.equal(paceBalls[0].presetId, 'AGGRESSIVE_4');

  // Over-by-over field progression (Powerplay -> Middle -> Death)
  const spinPP = selectAdaptiveBotFieldAndPlan({
    bowler: spinBowler,
    oversBowled: 2,
    maxOvers: 20,
    pitch: dustyPitch,
    difficulty: 'PRO',
    ballIndex: 0,
  });
  const spinMid = selectAdaptiveBotFieldAndPlan({
    bowler: spinBowler,
    oversBowled: 10,
    maxOvers: 20,
    pitch: dustyPitch,
    difficulty: 'PRO',
    ballIndex: 1,
  });
  const paceDeath = selectAdaptiveBotFieldAndPlan({
    bowler: paceBowler,
    oversBowled: 18,
    maxOvers: 20,
    pitch: flatPitch,
    difficulty: 'HARD',
    ballIndex: 2,
  });
  assert.equal(spinPP.presetId, 'POWERPLAY_SPIN');
  assert.equal(spinMid.presetId, 'SPIN_CHOKE');
  assert.equal(paceDeath.presetId, 'DEATH_OVERS');
  assert.equal(spinMid.targetingRough, true, 'Spinner must target rough on turning pitches (spinTurn >= 70)');

  // Batter wagon-wheel heatmap adaptation: CASUAL ignores it, PRO/HARD shift fielders & bowl away from arc
  let heatmap = {};
  heatmap = recordShotIntoHeatmap(heatmap, 'bat_1', 270, 6, false, true); // Mid-Wicket 6
  heatmap = recordShotIntoHeatmap(heatmap, 'bat_1', 270, 4, true, false); // Mid-Wicket 4

  const casualPlan = selectAdaptiveBotFieldAndPlan({
    bowler: paceBowler,
    oversBowled: 10,
    maxOvers: 20,
    pitch: flatPitch,
    difficulty: 'CASUAL',
    batterHeatmap: heatmap,
    batterId: 'bat_1',
    ballIndex: 0,
  });
  const hardPlan = selectAdaptiveBotFieldAndPlan({
    bowler: paceBowler,
    oversBowled: 10,
    maxOvers: 20,
    pitch: flatPitch,
    difficulty: 'HARD',
    batterHeatmap: heatmap,
    batterId: 'bat_1',
    ballIndex: 0,
  });
  assert.equal(casualPlan.adaptedToHotSectorId, null, 'CASUAL should not adapt to batter heatmap');
  assert.equal(hardPlan.adaptedToHotSectorId, 'MID_WICKET', 'HARD should lock onto batter hot zone');
  assert.ok(hardPlan.targetX > 0.4, 'HARD bowler should bowl wide outside off away from Mid-Wicket pulls');
  assert.equal(hardPlan.placements.length, 11);
});

test('IPL performance-driven trade engine prioritizes breakout rookies, supports all 3 deal types, and enforces WK + overseas caps on both teams', () => {
  const mode = resolveModeSpec(makeBlitzTestConfig());
  const baseFranchises = createInitialFranchises(makeBlitzTestConfig());
  const pool = getBasePlayers();

  // Build clean 2-team fixture with a low-price breakout rookie vs expensive flop
  const findByRole = (role: 'BAT' | 'BOWL' | 'AR' | 'WK', isOverseas: boolean, skip = 0) =>
    pool.filter((p) => p.role === role && p.isOverseas === isOverseas)[skip] ?? pool[skip];

  const breakoutRookie = { ...findByRole('BAT', false, 0), id: 'rookie_breakout', name: 'Breakout Kid', age: 21 };
  const expensiveFlop = { ...findByRole('BAT', false, 1), id: 'star_flop', name: 'Expensive Star', age: 31 };
  const userWk = { ...findByRole('WK', false, 0), id: 'user_wk_only', name: 'User WK' };
  const rivalWk = { ...findByRole('WK', false, 1), id: 'rival_wk_only', name: 'Rival WK' };
  const ovs1 = { ...findByRole('BOWL', true, 0), id: 'ovs_1' };
  const ovs2 = { ...findByRole('AR', true, 0), id: 'ovs_2' };
  const ovs3 = { ...findByRole('BAT', true, 0), id: 'ovs_3' };
  const ovs4 = { ...findByRole('BOWL', true, 1), id: 'ovs_4' };
  const indFill = (id: string) => ({ ...findByRole('BOWL', false, 0), id, name: `Ind ${id}`, isOverseas: false });

  const userTeam = {
    ...baseFranchises[0],
    id: 'team_host',
    shortCode: 'CSK',
    isBot: false,
    purseRemainingCr: 25,
    captainId: userWk.id,
    squad: [
      { player: userWk, boughtPriceCr: 2.0 },
      { player: breakoutRookie, boughtPriceCr: 0.5 },
      { player: expensiveFlop, boughtPriceCr: 12.0 },
      { player: indFill('u_b1'), boughtPriceCr: 1.0 },
      { player: ovs1, boughtPriceCr: 3.0 },
      { player: ovs2, boughtPriceCr: 3.0 },
    ],
  };

  const rivalTeamA = {
    ...baseFranchises[1],
    id: 'team_bot_1',
    shortCode: 'MI',
    isBot: true,
    purseRemainingCr: 35,
    captainId: rivalWk.id,
    squad: [
      { player: rivalWk, boughtPriceCr: 3.0 },
      { player: indFill('r1_b1'), boughtPriceCr: 2.0 },
      { player: indFill('r1_b2'), boughtPriceCr: 2.0 },
      { player: indFill('r1_b3'), boughtPriceCr: 2.0 },
      { player: ovs3, boughtPriceCr: 4.0 },
      { player: ovs4, boughtPriceCr: 4.0 },
    ],
  };

  const rivalTeamB = {
    ...baseFranchises[2],
    id: 'team_bot_2',
    shortCode: 'RCB',
    isBot: true,
    purseRemainingCr: 30,
    captainId: null,
    squad: [
      { player: { ...findByRole('WK', false, 2), id: 'rcb_wk' }, boughtPriceCr: 2.0 },
      { player: indFill('r2_b1'), boughtPriceCr: 2.0 },
      { player: indFill('r2_b2'), boughtPriceCr: 2.0 },
      { player: indFill('r2_b3'), boughtPriceCr: 2.0 },
      { player: indFill('r2_b4'), boughtPriceCr: 2.0 },
    ],
  };

  const teams = [userTeam, rivalTeamA, rivalTeamB];

  // Fake completed match where 0.5 Cr rookie dominates & 12 Cr star flops
  const perfFixtures = [1, 2, 3].map((n) => ({
    id: `fx_${n}`,
    stage: 'LEAGUE' as const,
    label: `Match ${n}`,
    homeFranchiseId: userTeam.id,
    awayFranchiseId: rivalTeamA.id,
    completed: true,
    winnerId: userTeam.id,
    resultSummary: 'Won',
    manOfTheMatch: {
      playerId: breakoutRookie.id,
      playerName: breakoutRookie.name,
      franchiseId: userTeam.id,
      franchiseName: userTeam.name,
      franchiseShortCode: 'CSK',
      franchiseAccentHex: userTeam.accentHex,
      impactPoints: 90,
      rawImpactPoints: 90,
      isWinningTeam: true,
      primaryFigures: '82* (38)',
      battingFigures: '82* (38)',
      bowlingFigures: null,
      fieldingFigures: null,
    },
    innings1: {
      battingTeamId: userTeam.id,
      bowlingTeamId: rivalTeamA.id,
      runs: 180,
      wickets: 2,
      ballsBowled: 72,
      maxOvers: 12,
      battingCard: [
        { playerId: breakoutRookie.id, name: breakoutRookie.name, role: 'BAT' as const, isOverseas: false, runs: 82, balls: 38, fours: 8, sixes: 5, out: false, dismissalText: 'not out' },
        { playerId: expensiveFlop.id, name: expensiveFlop.name, role: 'BAT' as const, isOverseas: false, runs: 4, balls: 10, fours: 0, sixes: 0, out: true, dismissalText: 'b Bowler' },
      ],
      bowlingCard: [],
      fallOfWickets: [],
      strikerIndex: 0,
      nonStrikerIndex: 1,
      currentBowlerIndex: 0,
      events: [],
      commentary: [],
    },
    innings2: null,
  }));

  const perfs = computeSeasonPerformanceScores(
    teams,
    perfFixtures as unknown as Parameters<typeof computeSeasonPerformanceScores>[1],
  );
  assert.ok(perfs[breakoutRookie.id].seasonScore > perfs[expensiveFlop.id].seasonScore + 40);
  assert.ok(perfs[breakoutRookie.id].marketValueCr > perfs[expensiveFlop.id].marketValueCr * 3);
  assert.equal(perfs[breakoutRookie.id].isBreakout, true);
  assert.ok(perfs[breakoutRookie.id].breakoutTag);

  // Incoming offers target the breakout rookie with premium > boughtPriceCr & multiple deal types
  const offers = generateIncomingTradeOffers(teams, userTeam.id, mode, () => 0.1, perfs);
  assert.ok(offers.length >= 2);
  const rookieOffers = offers.filter((o) => o.requestedPlayerId === breakoutRookie.id);
  assert.ok(rookieOffers.length >= 1, 'Breakout rookie must attract rival trade offers');
  const rookieCashOffer = rookieOffers.find((o) => o.offerType === 'ALL_CASH');
  if (rookieCashOffer) {
    assert.ok(rookieCashOffer.cashAmountCr > 0.5 * 2, 'Cash bid for breakout rookie must exceed cheap auction price');
  }

  // Strict WK >= 1 validation on BOTH teams
  const wkErr = validateTradeRosters(userTeam, rivalTeamA, [userWk.id], [], mode);
  assert.ok(wkErr && wkErr.includes('WK'), 'Must block trading away a team\'s only WK');

  // Strict PLAYER_SWAP locks cash to 0 even if nonzero passed
  const swapRes = proposeUserTrade({
    franchises: teams,
    userFranchiseId: userTeam.id,
    targetFranchiseId: rivalTeamB.id,
    targetPlayerId: 'r2_b1',
    offerType: 'PLAYER_SWAP',
    offeredUserPlayerIds: ['u_b1'],
    cashOfferCr: 5.0, // Must be ignored in straight PLAYER_SWAP!
    mode,
    seasonPerformances: perfs,
  });
  assert.equal(swapRes.accepted, true);
  assert.equal(
    swapRes.franchises.find((f) => f.id === userTeam.id)!.purseRemainingCr,
    userTeam.purseRemainingCr,
    'Straight PLAYER_SWAP must never transfer cash',
  );

  // Hybrid SWAP + CASH balances fairness and transfers cash
  const hybridRes = proposeUserTrade({
    franchises: teams,
    userFranchiseId: userTeam.id,
    targetFranchiseId: rivalTeamA.id,
    targetPlayerId: 'r1_b1',
    offerType: 'HYBRID_SWAP_CASH',
    offeredUserPlayerIds: ['u_b1'],
    cashOfferCr: 1.5,
    mode,
    seasonPerformances: perfs,
  });
  assert.equal(hybridRes.accepted, true);
  assert.equal(
    hybridRes.franchises.find((f) => f.id === userTeam.id)!.purseRemainingCr,
    userTeam.purseRemainingCr - 1.5,
  );

  // Proactive SELL offer for breakout rookie at fair cash works
  const sellEval = evaluateUserSellProposal({
    franchises: teams,
    userFranchiseId: userTeam.id,
    buyerFranchiseId: rivalTeamA.id,
    sellPlayerId: breakoutRookie.id,
    offerType: 'ALL_CASH',
    cashAskCr: perfs[breakoutRookie.id].marketValueCr,
    mode,
    seasonPerformances: perfs,
  });
  assert.equal(sellEval.validationError, null);
  const sellRes = proposeUserSellOffer({
    franchises: teams,
    userFranchiseId: userTeam.id,
    buyerFranchiseId: rivalTeamA.id,
    sellPlayerId: breakoutRookie.id,
    offerType: 'ALL_CASH',
    cashAskCr: perfs[breakoutRookie.id].marketValueCr,
    mode,
    seasonPerformances: perfs,
  });
  assert.equal(sellRes.accepted, true);
  assert.ok(
    sellRes.franchises.find((f) => f.id === userTeam.id)!.purseRemainingCr >
      userTeam.purseRemainingCr,
  );
});

test('resolveTournamentXI reuses valid saved XI, enforces OVR fallback on invalid/missing XI', () => {
  const mode = GAME_MODES.BLITZ;
  const basePool = getBasePlayers().filter((p) => !p.isOverseas);
  const ovsPool = getBasePlayers().filter((p) => p.isOverseas);
  const wkInd = basePool.find((p) => p.role === 'WK')!;
  const batInd = basePool.filter((p) => p.role === 'BAT').slice(0, 3);
  const arInd = basePool.filter((p) => p.role === 'AR').slice(0, 2);
  const bowlInd = basePool.filter((p) => p.role === 'BOWL').slice(0, 4);
  const extraOvs = ovsPool.slice(0, 3);

  const squadPlayers = [wkInd, ...batInd, ...arInd, ...bowlInd, ...extraOvs]
    .filter((p, i, arr) => p && arr.findIndex((x) => x.id === p.id) === i)
    .slice(0, Math.max(mode.playingCount + 3, 10));

  const franchise = {
    id: 'mi',
    name: 'Mumbai Indians',
    shortCode: 'MI',
    accentHex: '#004BA0',
    isBot: false,
    isHost: true,
    purseRemainingCr: 20,
    captainId: squadPlayers[0].id,
    savedTournamentXI: null as any,
    squad: squadPlayers.map((p) => ({ player: p, boughtPriceCr: p.basePriceCr })),
  };

  // 1. Missing savedTournamentXI => smart auto-select fallback (WK >= 1, OVS cap, exact count)
  const fallback1 = resolveTournamentXI(franchise, mode);
  assert.equal(fallback1.source, 'AUTO_FALLBACK');
  assert.equal(fallback1.lineup.playingIds.length, mode.playingCount);
  assert.ok(fallback1.lineup.playingIds.includes(franchise.captainId!));
  const picked1 = fallback1.lineup.playingIds.map(
    (id) => squadPlayers.find((p) => p.id === id)!,
  );
  assert.ok(picked1.some((p) => p.role === 'WK'));
  assert.ok(picked1.filter((p) => p.isOverseas).length <= mode.maxOverseasPlaying);

  // 2. Valid savedTournamentXI => reused verbatim with exact batting order preserved
  const reversedIds = [...fallback1.lineup.playingIds].reverse();
  const withSaved = {
    ...franchise,
    savedTournamentXI: {
      ...fallback1.lineup,
      playingIds: reversedIds,
    },
  };
  const reused = resolveTournamentXI(withSaved, mode);
  assert.equal(reused.source, 'SAVED');
  assert.deepEqual(reused.lineup.playingIds, reversedIds);

  // 3. Stale savedTournamentXI referencing a released player => falls back cleanly
  const stale = {
    ...withSaved,
    savedTournamentXI: {
      ...withSaved.savedTournamentXI,
      playingIds: ['released-ghost-id', ...reversedIds.slice(1)],
    },
  };
  const repaired = resolveTournamentXI(stale, mode);
  assert.equal(repaired.source, 'AUTO_FALLBACK');
  assert.ok(!repaired.lineup.playingIds.includes('released-ghost-id'));
  assert.equal(repaired.lineup.playingIds.length, mode.playingCount);

  // 4. Highest OVR player is prioritized inside autoSelectLineup when competing for role slot
  const lowOvrBowl = { ...bowlInd[0], id: 'low_ovr_bowl', ovr: 58, isOverseas: false, role: 'BOWL' as const };
  const highOvrBowl = { ...bowlInd[1], id: 'high_ovr_bowl', ovr: 97, isOverseas: false, role: 'BOWL' as const };
  const ovrSquad = [
    wkInd,
    lowOvrBowl,
    ...bowlInd.slice(2, Math.max(mode.playingCount, 6)),
    highOvrBowl,
    ...batInd.slice(0, 2),
  ];
  const ovrTeam = {
    ...franchise,
    captainId: wkInd.id,
    savedTournamentXI: null,
    squad: ovrSquad.map((p) => ({ player: p, boughtPriceCr: p.basePriceCr })),
  };
  const ovrAuto = autoSelectLineup(ovrTeam, mode);
  assert.ok(ovrAuto.playingIds.includes('high_ovr_bowl'));
});

test('reorderBattingOrderByIndex and reorderUnbattedBatterToSlot move items cleanly without disturbing locked crease batters', () => {
  assert.deepEqual(reorderBattingOrderByIndex(['a', 'b', 'c', 'd'], 3, 1), [
    'a',
    'd',
    'b',
    'c',
  ]);
  assert.deepEqual(reorderBattingOrderByIndex(['a', 'b', 'c'], 0, 0), ['a', 'b', 'c']);

  const mode = GAME_MODES.BLITZ;
  const basePool = getBasePlayers().filter((p) => !p.isOverseas);
  const batSquad = basePool.slice(0, mode.playingCount);
  const bowlSquad = basePool.slice(mode.playingCount, mode.playingCount * 2);
  const makeTeam = (id: string, players: typeof batSquad) => ({
    id,
    name: id.toUpperCase(),
    shortCode: id.toUpperCase(),
    accentHex: '#004BA0',
    isBot: false,
    isHost: true,
    purseRemainingCr: 20,
    captainId: players[0].id,
    squad: players.map((p) => ({ player: p, boughtPriceCr: p.basePriceCr })),
  });
  const t1 = makeTeam('mi', batSquad);
  const t2 = makeTeam('csk', bowlSquad);
  const l1 = {
    franchiseId: 'mi',
    playingIds: t1.squad.map((s) => s.player.id),
    designatedWkId: t1.squad[0].player.id,
    namedSubIds: [],
    primaryImpactId: null,
  };
  const l2 = {
    franchiseId: 'csk',
    playingIds: t2.squad.map((s) => s.player.id),
    designatedWkId: t2.squad[0].player.id,
    namedSubIds: [],
    primaryImpactId: null,
  };
  const inn = createInitialInnings(t1, t2, l1, l2, mode);

  // Crease pair is indices 0 & 1; eligible unbatted start at index 2
  const crease0 = inn.battingCard[0].playerId;
  const crease1 = inn.battingCard[1].playerId;
  const lastEligibleId = inn.battingCard[inn.battingCard.length - 1].playerId;

  const moved = reorderUnbattedBatterToSlot(inn, lastEligibleId, 0);
  assert.equal(moved.battingCard[0].playerId, crease0);
  assert.equal(moved.battingCard[1].playerId, crease1);
  assert.equal(moved.battingCard[2].playerId, lastEligibleId);
});

test('savedTournamentXI round-trips cleanly inside saveSessionToSlot / loadSaveSlots', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const savedLineup = {
    franchiseId: 'mi',
    playingIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
    designatedWkId: 'p1',
    namedSubIds: ['p6'],
    primaryImpactId: 'p6',
  };
  const fakeSession: any = {
    route: 'TOURNAMENT_HUB',
    seasonId: 's-1',
    userFranchiseId: 'mi',
    config: makeBlitzTestConfig(),
    franchises: [
      {
        id: 'mi',
        name: 'Mumbai Indians',
        shortCode: 'MI',
        accentHex: '#004BA0',
        isBot: false,
        isHost: true,
        purseRemainingCr: 12,
        captainId: 'p1',
        savedTournamentXI: savedLineup,
        squad: [],
      },
    ],
    fixtures: [],
    career: { currentYear: 1, phase: 'SEASON', history: [] },
  };

  const res = saveSessionToSlot(1, fakeSession, null, mockStorage);
  assert.equal(res.savedRecord.slotNumber, 1);
  const loaded = loadSaveSlots(mockStorage);
  const slot1 = loaded[0];
  assert.ok(slot1);
  assert.deepEqual(slot1.session.franchises[0].savedTournamentXI, savedLineup);
});

test('pre-v3.0 patch: season era presets, HARDCORE/CASUAL tuning, and 3-year retention caps', () => {
  // 1. Season / Era presets return valid non-empty pools with clean mapping
  assert.deepEqual(
    SEASON_ERA_PRESETS.map((p) => p.id),
    ['2008', '2010', '2016', '2020', '2026', 'ALL_TIME_MIX'],
  );
  for (const preset of SEASON_ERA_PRESETS) {
    const pool = filterAndDeduplicatePool(preset.eras);
    assert.ok(pool.length >= 50, `Era preset ${preset.id} should have rich pool (${pool.length})`);
    assert.ok(pool.every((p) => typeof p.ovr === 'number' && p.ovr >= 50));
    assert.equal(resolveSeasonEraPresetId(preset.eras), preset.id);
  }

  // 2. HARDCORE normalization replaces legacy LEGEND / INDIAN_LEVEL labels
  assert.equal(normalizeDifficulty('HARDCORE'), 'HARDCORE');
  assert.equal(normalizeDifficulty('LEGEND'), 'HARDCORE');
  assert.equal(normalizeDifficulty('INDIAN_LEVEL'), 'HARDCORE');
  assert.equal(normalizeDifficulty('CASUAL'), 'CASUAL');
  assert.equal(normalizeDifficulty('PRO'), 'PRO');
  assert.equal(normalizeDifficulty('HARD'), 'HARD');

  // 3. CASUAL sweet spot is exactly +25% wider than PRO and strictly tighter on HARDCORE
  const casualHalf = getTimingSweetSpotHalfWidth('CASUAL');
  const proHalf = getTimingSweetSpotHalfWidth('PRO');
  const hardHalf = getTimingSweetSpotHalfWidth('HARD');
  const hardcoreHalf = getTimingSweetSpotHalfWidth('HARDCORE');
  assert.ok(Math.abs(casualHalf / proHalf - 1.25) < 0.001);
  assert.ok(proHalf > hardHalf && hardHalf > hardcoreHalf);
  // Position 0.34 is PERFECT on CASUAL (|0.34 - 0.5| = 0.16 <= 0.175), EARLY on PRO (> 0.14)
  assert.equal(evaluateTimingZone(0.34, 'CASUAL').zone, 'PERFECT');
  assert.equal(evaluateTimingZone(0.34, 'PRO').zone, 'EARLY');

  // 4. CASUAL AI bowling gives user batter more runs & fewer wickets than PRO / HARDCORE
  const players = getBasePlayers();
  const batter = players.find((p) => p.role === 'BAT' && (p.ovr ?? 0) >= 85) ?? players[0];
  const bowler = players.find((p) => p.role === 'BOWL' && (p.ovr ?? 0) >= 85) ?? players[1];
  const simDifficulty = (diff: 'CASUAL' | 'PRO' | 'HARDCORE') => {
    let seed = 4242;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    let runs = 0;
    let wickets = 0;
    for (let i = 0; i < 400; i++) {
      const res = resolveDelivery(
        batter,
        bowler,
        {
          overNumber: 4,
          maxOvers: 20,
          inningsNumber: 1,
          teamWickets: 1,
          ballsFaced: 8,
          pitch: getPitchById('wankhede'),
          difficulty: diff,
          aiAdvantageSide: 'BOWL',
        },
        rng,
      );
      if (res.outcome === 'W') wickets++;
      else runs += Number(res.outcome) || 0;
    }
    return { runs, wickets };
  };
  const casualSim = simDifficulty('CASUAL');
  const hardcoreSim = simDifficulty('HARDCORE');
  assert.ok(casualSim.runs > hardcoreSim.runs, `CASUAL runs (${casualSim.runs}) should exceed HARDCORE (${hardcoreSim.runs})`);
  assert.ok(casualSim.wickets <= hardcoreSim.wickets, `CASUAL wickets (${casualSim.wickets}) should be <= HARDCORE (${hardcoreSim.wickets})`);

  // 5. 3-Year Mega Retention caps: Blitz=2, Standard=4, Super Realistic=6
  assert.equal(getMaxRetentionSlots(GAME_MODES.BLITZ), 2);
  assert.equal(getMaxRetentionSlots(GAME_MODES.STANDARD), 4);
  assert.equal(getMaxRetentionSlots(GAME_MODES.SUPER_REALISTIC), 6);
});

test('buildMegaAuctionRetentionState caps BALANCED_SHUFFLE pool to (squadSize * totalTeams) + 10 and excludes retained players', () => {
  const players = getBasePlayers();
  const makeSeededRng = (seedStart: number) => {
    let seed = seedStart;
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
  };

  // 1. Blitz (4 teams, 7/team) => (7 * 4) + 10 = 38
  const blitzCfg: RoomConfig = {
    roomId: 'm-blitz',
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
  let pCursor = 0;
  const blitzFranchises = createInitialFranchises(blitzCfg).map((f) => {
    const sq = players.slice(pCursor, pCursor + 7).map((player) => ({
      player,
      boughtPriceCr: 2,
    }));
    pCursor += 7;
    return { ...f, squad: sq, captainId: sq[0].player.id };
  });
  const blitzUser = blitzFranchises[0];
  const blitzRetainedIds = blitzUser.squad.slice(0, 2).map((s) => s.player.id);
  const blitzMega = buildMegaAuctionRetentionState({
    franchises: blitzFranchises,
    userFranchiseId: blitzUser.id,
    retainedUserPlayerIds: blitzRetainedIds,
    config: blitzCfg,
    currentYear: 3,
    deckMode: 'BALANCED_SHUFFLE',
    rng: makeSeededRng(101),
  });
  assert.equal(blitzMega.error, null);
  assert.equal(blitzMega.auctionState.deckMode, 'BALANCED_SHUFFLE');
  assert.equal(blitzMega.auctionState.pool.length, 38);
  assert.equal(blitzMega.auctionState.balancedDeckSpec?.deckSize, 38);
  const allBlitzRetained = new Set(
    blitzMega.franchises.flatMap((f) => f.squad.map((s) => s.player.id)),
  );
  assert.equal(
    blitzMega.auctionState.pool.some((p) => allBlitzRetained.has(p.id)),
    false,
    'Retained players must be excluded from Blitz Mega Auction pool',
  );

  // 2. Standard (6 teams -> expands to 8 teams, 15/team) => (15 * 8) + 10 = 130
  const stdCfg: RoomConfig = {
    roomId: 'm-std',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 6,
    botAllowance: 5,
    mode: 'STANDARD',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 4,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  pCursor = 0;
  const stdFranchises = createInitialFranchises(stdCfg).map((f) => {
    const sq = players.slice(pCursor, pCursor + 15).map((player) => ({
      player,
      boughtPriceCr: 3,
    }));
    pCursor += 15;
    return { ...f, squad: sq, captainId: sq[0].player.id };
  });
  const stdUser = stdFranchises[0];
  const stdMega = buildMegaAuctionRetentionState({
    franchises: stdFranchises,
    userFranchiseId: stdUser.id,
    retainedUserPlayerIds: stdUser.squad.slice(0, 4).map((s) => s.player.id),
    config: stdCfg,
    currentYear: 3,
    deckMode: 'BALANCED_SHUFFLE',
    rng: makeSeededRng(202),
  });
  assert.equal(stdMega.error, null);
  assert.equal(stdMega.franchises.length, 8);
  assert.equal(stdMega.expandedConfig?.totalTeams, 8);
  assert.equal(stdMega.auctionState.pool.length, 130);
  assert.equal(stdMega.auctionState.balancedDeckSpec?.deckSize, 130);

  // 3. Super Realistic (10 teams, 18/team) => (18 * 10) + 10 = 190
  const srCfg: RoomConfig = {
    roomId: 'm-sr',
    roomPin: '1234',
    hostFranchiseName: 'Royal Challengers Bengaluru',
    totalTeams: 10,
    botAllowance: 9,
    mode: 'SUPER_REALISTIC',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 4,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  pCursor = 0;
  const srFranchises = createInitialFranchises(srCfg).map((f) => {
    const sq = players.slice(pCursor, pCursor + 18).map((player) => ({
      player,
      boughtPriceCr: 4,
    }));
    pCursor += 18;
    return { ...f, squad: sq, captainId: sq[0].player.id };
  });
  const srUser = srFranchises[0];
  const srMega = buildMegaAuctionRetentionState({
    franchises: srFranchises,
    userFranchiseId: srUser.id,
    retainedUserPlayerIds: srUser.squad.slice(0, 6).map((s) => s.player.id),
    config: srCfg,
    currentYear: 3,
    deckMode: 'BALANCED_SHUFFLE',
    rng: makeSeededRng(303),
  });
  assert.equal(srMega.error, null);
  assert.equal(srMega.auctionState.pool.length, 190);
  assert.equal(srMega.auctionState.balancedDeckSpec?.deckSize, 190);
  const allSrRetained = new Set(
    srMega.franchises.flatMap((f) => f.squad.map((s) => s.player.id)),
  );
  assert.equal(
    srMega.auctionState.pool.some((p) => allSrRetained.has(p.id)),
    false,
    'Retained players must be excluded from Super Realistic Mega Auction pool',
  );
});

test('Multi-select era filtering excludes out-of-era players and computes YEAR/AVG/PEAK OVR accurately', () => {
  const curated = loadCuratedPlayers();
  assert.ok(curated.length > 0);

  // Filter strictly to [2010, 2016] — no 2024/2026-only players may slip through
  const filtered2010_2016 = filterPlayersBySelectedYears([2010, 2016], curated);
  assert.ok(filtered2010_2016.length > 0);
  for (const p of filtered2010_2016) {
    assert.equal(
      isPlayerActiveInYears(p, [2010, 2016]),
      true,
      `Player ${p.name} should be active in 2010 or 2016`,
    );
    assert.equal(p.ovrMode, 'AVG');
    assert.equal(p.ovrModeLabel, 'AVG OVR');
  }

  // Ensure a modern-only player (only 2021-2027 era) is excluded from [2010, 2016]
  const modernOnly = curated.find(
    (p) =>
      p.eras.length > 0 &&
      p.eras.every((e) => e === '2021-2027') &&
      !isPlayerActiveInYears(p, [2010, 2016]),
  );
  if (modernOnly) {
    assert.equal(
      filtered2010_2016.some((p) => p.id === modernOnly.id),
      false,
      `Modern-only debutant ${modernOnly.name} must NOT appear in [2010, 2016]`,
    );
  }

  // Verify buildDynamicBalancedDeck never leaks out-of-era players when selectedYears is explicit
  const narrowCfg: RoomConfig = {
    roomId: 'era-strict',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ['2008-2010'],
    selectedYears: [2010],
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  };
  const localRng = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  };
  const narrowDeck = buildDynamicBalancedDeck(narrowCfg, undefined, localRng(42));
  assert.ok(narrowDeck.deck.length > 0);
  for (const p of narrowDeck.deck) {
    assert.equal(
      isPlayerActiveInYears(p, [2010]),
      true,
      `Deck player ${p.name} must be active in 2010`,
    );
    assert.equal(p.ovrMode, 'YEAR');
    assert.equal(p.ovrModeLabel, '2010 OVR');
  }

  // Single-year, multi-year AVG, and ALL ERAS Peak-Year Boost
  const modeSingle = getOvrModeForSelectedYears([2019]);
  assert.deepEqual(modeSingle, { mode: 'YEAR', label: '2019 OVR' });
  const modeMulti = getOvrModeForSelectedYears([2016, 2019]);
  assert.deepEqual(modeMulti, { mode: 'AVG', label: 'AVG OVR' });
  const modeAll = getOvrModeForSelectedYears([2008, 2010, 2016, 2019, 2020, 2024, 2026]);
  assert.deepEqual(modeAll, { mode: 'PEAK', label: 'PEAK OVR' });

  const kohli = curated.find((p) => p.name.toLowerCase().includes('virat kohli'));
  if (kohli) {
    const kPeak = resolvePlayerForSelectedYears(kohli, [2008, 2010, 2016, 2019, 2020, 2024, 2026]);
    assert.equal(kPeak.ovrMode, 'PEAK');
    assert.equal(kPeak.ovrModeLabel, 'PEAK OVR');
    assert.equal(kPeak.ovr, 99, 'Virat Kohli Peak-Year Boost should hit 99 (2016)');

    const k2016 = resolvePlayerForSelectedYears(kohli, [2016]);
    assert.equal(k2016.ovrMode, 'YEAR');
    assert.equal(k2016.ovrModeLabel, '2016 OVR');
    assert.equal(k2016.ovr, 99);

    const kAvg = resolvePlayerForSelectedYears(kohli, [2016, 2019]);
    assert.equal(kAvg.ovrMode, 'AVG');
    assert.equal(kAvg.ovrModeLabel, 'AVG OVR');
    const y2016 = kohli.yearlyRatings?.[2016] ?? kAvg.ovr!;
    const y2019 = kohli.yearlyRatings?.[2019] ?? kAvg.ovr!;
    assert.equal(kAvg.ovr, Math.round((y2016 + y2019) / 2));
  }

  const russell = curated.find((p) => p.name.toLowerCase().includes('andre russell'));
  if (russell) {
    const rPeak = resolvePlayerForSelectedYears(russell, []);
    assert.equal(rPeak.ovr, 97, 'Andre Russell Peak-Year Boost should hit 97 (2019)');
  }
});

test('No-Ball awards +1 extra, does not consume a legal ball, activates Free Hit, and Free Hit blocks bowler wickets except run out', () => {
  const cfg = makeBlitzTestConfig();
  const basePlayers = getBasePlayers();
  const franchises = createInitialFranchises(cfg);
  const f1 = {
    ...franchises[0],
    squad: basePlayers.slice(0, 7).map((player) => ({ player, boughtPriceCr: 2 })),
  };
  const f2 = {
    ...franchises[1],
    squad: basePlayers.slice(7, 14).map((player) => ({ player, boughtPriceCr: 2 })),
  };
  const l1 = autoSelectLineup(f1, GAME_MODES.BLITZ);
  const l2 = autoSelectLineup(f2, GAME_MODES.BLITZ);
  const inn0 = createInitialInnings(f1, f2, l1, l2, GAME_MODES.BLITZ);

  // 1. Force No-Ball
  const afterNb = simulateNextBall(
    inn0,
    1,
    f1,
    f2,
    l1,
    null,
    () => 0.5,
    true,
    undefined,
    'PRO',
    null,
    { forceNoBall: true },
  );
  assert.equal(afterNb.runs, 1);
  assert.equal(afterNb.ballsBowled, 0, 'No-Ball must NOT increment legal balls');
  assert.equal(afterNb.freeHitActive, true);
  assert.equal(afterNb.currentOverBalls[0], 'NB');
  assert.equal(afterNb.events[0]?.isNoBall, true);

  // 2. Wide during Free Hit preserves freeHitActive
  const wideDuringFh = simulateNextBall(
    afterNb,
    1,
    f1,
    f2,
    l1,
    null,
    () => 0.001,
    true,
    undefined,
    'PRO',
    null,
    {},
  );
  if (wideDuringFh.currentOverBalls[wideDuringFh.currentOverBalls.length - 1] === 'WD') {
    assert.equal(wideDuringFh.freeHitActive, true, 'Wide must preserve active Free Hit');
  }

  // 3. Forced bowler dismissal ('W' without run out) during Free Hit MUST be saved
  const savedOnFh = simulateNextBall(
    afterNb,
    1,
    f1,
    f2,
    l1,
    null,
    () => 0.5,
    true,
    undefined,
    'PRO',
    null,
    { skipWideCheck: true, overrideOutcome: 'W' },
  );
  assert.equal(savedOnFh.wickets, 0, 'Bowler dismissal must be blocked on Free Hit');
  assert.equal(savedOnFh.ballsBowled, 1, 'Legal delivery clears Free Hit');
  assert.equal(savedOnFh.freeHitActive, false, 'Free Hit clears after legal ball');

  // 4. Run-out during Free Hit IS still a valid wicket
  const runOutOnFh = simulateNextBall(
    afterNb,
    1,
    f1,
    f2,
    l1,
    null,
    () => 0.5,
    true,
    undefined,
    'PRO',
    null,
    {
      skipWideCheck: true,
      overrideOutcome: 'W',
      dismissalTextOverride: 'run out (Direct Hit)',
    },
  );
  assert.equal(runOutOnFh.wickets, 1, 'Run out remains valid on a Free Hit');
  assert.equal(runOutOnFh.freeHitActive, false);

  // 5. Knockout stage helper
  assert.equal(isKnockoutStage('LEAGUE'), false);
  assert.equal(isKnockoutStage('QUALIFIER_1'), true);
  assert.equal(isKnockoutStage('ELIMINATOR'), true);
  assert.equal(isKnockoutStage('QUALIFIER_2'), true);
  assert.equal(isKnockoutStage('FINAL'), true);
});

test('v1.2: 15 IPL franchises include 10 modern + 5 historic revived clubs with DCG preserved', () => {
  assert.equal(OFFICIAL_IPL_FRANCHISES.length, 15);
  const codes = new Set(OFFICIAL_IPL_FRANCHISES.map((f) => f.shortCode));
  for (const active of ['MI', 'CSK', 'KKR', 'RCB', 'DC', 'SRH', 'RR', 'PBKS', 'GT', 'LSG']) {
    assert.ok(codes.has(active), `Missing active franchise ${active}`);
  }
  for (const historic of ['DCG', 'PWI', 'RPS', 'GL', 'KTK']) {
    assert.ok(codes.has(historic), `Missing historic franchise ${historic}`);
  }
});

test('v1.2: buildMegaAuction60_40Pool enforces exact 60% returning / 40% new ratio and exact cap without retained leaks', () => {
  const all = getBasePlayers();
  const returningPool = all.slice(0, 60);
  const newPool = all.slice(60, 140);
  const res = buildMegaAuction60_40Pool({
    returningPool,
    newPool,
    targetSize: 50,
    rng: () => 0.42,
  });
  assert.equal(res.pool.length, 50);
  assert.equal(res.returningCount, 30, '60% of 50 must be 30 returning players');
  assert.equal(res.newCount, 20, '40% of 50 must be 20 new players');

  const cfg = makeBlitzTestConfig(); // squadSize = 7, totalTeams = 4 => cap = 38
  const franchises = createInitialFranchises(cfg);
  const wkPool = all.filter((p) => p.role === 'WK');
  const bats = all.filter((p) => p.role === 'BAT');
  const bowls = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  franchises.forEach((f, idx) => {
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2.0 },
      { player: bats[idx * 2], boughtPriceCr: 2.5 },
      { player: bats[idx * 2 + 1], boughtPriceCr: 1.5 },
      { player: bowls[idx * 4], boughtPriceCr: 2.0 },
      { player: bowls[idx * 4 + 1], boughtPriceCr: 1.5 },
      { player: bowls[idx * 4 + 2], boughtPriceCr: 1.0 },
      { player: bowls[idx * 4 + 3], boughtPriceCr: 1.0 },
    ];
    f.captainId = f.squad[0].player.id;
  });
  const retainedId = franchises[0].squad[0].player.id;
  const retainRes = buildMegaAuctionRetentionState({
    franchises,
    userFranchiseId: franchises[0].id,
    retainedUserPlayerIds: [retainedId],
    config: cfg,
    rng: () => 0.45,
  });
  assert.equal(retainRes.error, null);
  const expectedCap = cfg.totalTeams * GAME_MODES.BLITZ.maxSquadSize + 10;
  assert.equal(
    retainRes.auctionState.pool.length,
    expectedCap,
    'Mega auction pool must equal (squadSize * totalTeams) + 10',
  );
  const retainedIds = new Set(retainRes.franchises.flatMap((f) => f.squad.map((s) => s.player.id)));
  for (const p of retainRes.auctionState.pool) {
    assert.ok(!retainedIds.has(p.id), `Retained/captain player ${p.name} must never leak into mega auction pool`);
  }
  assert.ok(retainRes.megaPoolBreakdown, 'megaPoolBreakdown must be populated');
  assert.equal(
    retainRes.megaPoolBreakdown!.returningCount + retainRes.megaPoolBreakdown!.newCount,
    expectedCap,
  );
});

test('v1.2: rare player trade requests and head-to-head calculations work accurately', () => {
  const cfg = makeBlitzTestConfig();
  const all = getBasePlayers();
  const wkPool = all.filter((p) => p.role === 'WK');
  const bats = all.filter((p) => p.role === 'BAT');
  const bowls = all.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  const franchises = createInitialFranchises(cfg);
  franchises.forEach((f, idx) => {
    f.purseRemainingCr = 5;
    f.squad = [
      { player: wkPool[idx], boughtPriceCr: 2.0 },
      { player: bats[idx * 2], boughtPriceCr: 3.0 },
      { player: bats[idx * 2 + 1], boughtPriceCr: 1.5 },
      { player: bowls[idx * 4], boughtPriceCr: 2.5 },
      { player: bowls[idx * 4 + 1], boughtPriceCr: 2.0 },
      { player: bowls[idx * 4 + 2], boughtPriceCr: 1.0 },
      { player: bowls[idx * 4 + 3], boughtPriceCr: 1.0 },
    ];
    f.captainId = f.squad[0].player.id;
  });

  // Low constant RNG triggers rare player trade request (< 0.28)
  const offers = generateIncomingTradeOffers(
    franchises,
    franchises[0].id,
    GAME_MODES.BLITZ,
    () => 0.12,
  );
  assert.ok(offers.length >= 1);
  const reqOffer = offers.find((o) => o.isPlayerRequest);
  assert.ok(reqOffer, 'Expected rare player trade request when rng < 0.28');
  assert.ok(reqOffer!.appealText && reqOffer!.appealText.length > 10);

  // Batter vs Bowler H2H
  const l0 = autoSelectLineup(franchises[0], GAME_MODES.BLITZ);
  const l1 = autoSelectLineup(franchises[1], GAME_MODES.BLITZ);
  const inn = createInitialInnings(franchises[0], franchises[1], l0, l1, GAME_MODES.BLITZ);
  const bId = inn.battingCard[0].playerId;
  const bName = inn.battingCard[0].name;
  const bwId = inn.bowlingCard[0].playerId;
  const bwName = inn.bowlingCard[0].name;
  inn.events.push(
    {
      innings: 1,
      overNumber: 1,
      ballInOver: 1,
      batterName: bName,
      bowlerName: bwName,
      runs: 4,
      isWicket: false,
      isBoundaryFour: true,
      isBoundarySix: false,
      isExtra: false,
      commentary: 'FOUR',
    },
    {
      innings: 1,
      overNumber: 1,
      ballInOver: 2,
      batterName: bName,
      bowlerName: bwName,
      runs: 0,
      isWicket: true,
      isBoundaryFour: false,
      isBoundarySix: false,
      isExtra: false,
      commentary: 'OUT',
    },
  );
  const bvh = computeBatterVsBowlerH2H([inn], bId, bwId);
  assert.equal(bvh.runs, 4);
  assert.equal(bvh.balls, 2);
  assert.equal(bvh.wickets, 1);
  assert.equal(bvh.label, 'H2H: 4(2) • 1 Wkt');

  // Franchise Season H2H (only counts completed fixtures)
  const fxList = [
    {
      id: 'fx1',
      label: 'M1',
      stage: 'LEAGUE' as const,
      homeFranchiseId: franchises[0].id,
      awayFranchiseId: franchises[1].id,
      completed: true,
      winnerId: franchises[0].id,
      resultSummary: 'A won',
      innings1: null,
      innings2: null,
    },
    {
      id: 'fx2',
      label: 'M2',
      stage: 'LEAGUE' as const,
      homeFranchiseId: franchises[1].id,
      awayFranchiseId: franchises[0].id,
      completed: true,
      winnerId: franchises[1].id,
      resultSummary: 'B won',
      innings1: null,
      innings2: null,
    },
    {
      id: 'fx3',
      label: 'M3',
      stage: 'LEAGUE' as const,
      homeFranchiseId: franchises[0].id,
      awayFranchiseId: franchises[1].id,
      completed: false,
      winnerId: franchises[0].id,
      resultSummary: '',
      innings1: null,
      innings2: null,
    },
  ];
  const fsh = computeFranchiseSeasonH2H(
    fxList,
    franchises[0].id,
    franchises[0].shortCode,
    franchises[1].id,
    franchises[1].shortCode,
  );
  assert.equal(fsh.played, 2);
  assert.equal(fsh.teamAWins, 1);
  assert.equal(fsh.teamBWins, 1);
  assert.equal(fsh.label, `${franchises[0].shortCode} 1–1 ${franchises[1].shortCode}`);
});

test('v1.2: Engine Disclaimer storage key persists dismissal cleanly', async () => {
  const { DISCLAIMER_STORAGE_KEY, hasSeenEngineDisclaimer, markEngineDisclaimerSeen } =
    await import('../components/EngineDisclaimerModal');
  const store: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  };
  assert.equal(DISCLAIMER_STORAGE_KEY, 'hasSeenDisclaimer_v12');
  assert.equal(hasSeenEngineDisclaimer(mockStorage), false);
  markEngineDisclaimerSeen(mockStorage);
  assert.equal(hasSeenEngineDisclaimer(mockStorage), true);
  assert.equal(store['hasSeenDisclaimer_v12'], 'true');
});

test('6-Systems #1: Decision Board calls & 55+ milestone compliments with signature nicknames', async () => {
  const {
    createDecisionBoardCall,
    getPlayerSignatureNickname,
    getTotalMilestoneComplimentCount,
    pickMilestoneCompliment,
  } = await import('./decisionBoardEngine');

  assert.ok(
    getTotalMilestoneComplimentCount() >= 55,
    `Expected >=55 compliments, got ${getTotalMilestoneComplimentCount()}`,
  );
  assert.equal(getPlayerSignatureNickname('Rohit Sharma'), 'The Hitman');
  assert.equal(getPlayerSignatureNickname('Virat Kohli'), 'King');

  const hitmanLine = pickMilestoneCompliment('CENTURY', 'Rohit Sharma', () => 0.1);
  assert.ok(hitmanLine.toLowerCase().includes('hitman'), `Expected Hitman line, got: ${hitmanLine}`);

  const kingLine = pickMilestoneCompliment('HALF_CENTURY', 'Virat Kohli', () => 0.1);
  assert.ok(kingLine.toLowerCase().includes('king'), `Expected King line, got: ${kingLine}`);

  const callOut = createDecisionBoardCall(1, 'OUT', { subline: 'LBW given!' });
  assert.equal(callOut.headline, 'OUT!');
  assert.equal(callOut.accent, 'CRIMSON');
  const callMaiden = createDecisionBoardCall(2, 'MAIDEN_OVER', { compliment: 'Pure control!' });
  assert.equal(callMaiden.headline, 'MAIDEN OVER');
  assert.equal(callMaiden.milestoneKind, 'MAIDEN_OVER');
  const callFreeHit = createDecisionBoardCall(3, 'FREE_HIT');
  assert.equal(callFreeHit.headline, 'FREE HIT');
});

test('6-Systems #2: DRS appeal filtering, live odds & review retention rules', async () => {
  const {
    DRS_TIMER_SECONDS,
    MAX_DRS_REVIEWS_PER_INNINGS,
    computeDrsAppealOdds,
    maybeCreateCloseDrsAppeal,
    resolveDrsReview,
  } = await import('./decisionBoardEngine');

  assert.equal(MAX_DRS_REVIEWS_PER_INNINGS, 2);
  assert.equal(DRS_TIMER_SECONDS, 15);

  // Never trigger on run-out or clean bowled
  assert.equal(
    maybeCreateCloseDrsAppeal({
      id: 1,
      commentary: 'Clean bowled! Timber!',
      isWicket: true,
      runs: 0,
      isExtra: false,
      batterName: 'A',
      bowlerName: 'B',
      userSide: 'BATTING',
      reviewsRemaining: 2,
      teamShortCode: 'MI',
      rng: () => 0.01,
    }),
    null,
  );
  assert.equal(
    maybeCreateCloseDrsAppeal({
      id: 2,
      commentary: 'Run out at the striker end!',
      isWicket: true,
      runs: 0,
      isExtra: false,
      batterName: 'A',
      bowlerName: 'B',
      userSide: 'BATTING',
      reviewsRemaining: 2,
      teamShortCode: 'MI',
      rng: () => 0.01,
    }),
    null,
  );

  const appeal = maybeCreateCloseDrsAppeal({
    id: 3,
    commentary: 'Big appeal — LBW! Umpire raises the finger!',
    isWicket: true,
    runs: 0,
    isExtra: false,
    batterName: 'Rohit Sharma',
    bowlerName: 'Jasprit Bumrah',
    userSide: 'BATTING',
    reviewsRemaining: 2,
    teamShortCode: 'MI',
    bowlerAccuracy: 92,
    rng: () => 0.1,
  });
  assert.ok(appeal, 'Expected LBW appeal for batting side');
  assert.equal(appeal!.appealType, 'LBW');
  assert.equal(appeal!.secondsRemaining, 15);

  const odds = computeDrsAppealOdds({
    appealType: 'LBW',
    onFieldOut: true,
    bowlerAccuracy: 90,
    timingQuality: 'MISS',
  });
  assert.ok(odds.outChancePct >= 4 && odds.outChancePct <= 92);
  assert.ok(odds.umpiresCallPct >= 6 && odds.umpiresCallPct <= 38);

  // When batting reviews OUT: low roll => OUT (unsuccessful, loses 1 review)
  const lostRes = resolveDrsReview(
    { ...appeal!, odds: { outChancePct: 60, edgeChancePct: 10, umpiresCallPct: 20 } },
    () => 0.1,
  );
  assert.equal(lostRes.verdict, 'OUT');
  assert.equal(lostRes.retainReview, false);

  // Middle roll => UMPIRE'S CALL (retains review)
  const umpRes = resolveDrsReview(
    { ...appeal!, odds: { outChancePct: 50, edgeChancePct: 10, umpiresCallPct: 30 } },
    () => 0.6,
  );
  assert.equal(umpRes.verdict, 'UMPIRES_CALL');
  assert.equal(umpRes.retainReview, true);

  // High roll => NOT OUT overturn (retains review)
  const winRes = resolveDrsReview(
    { ...appeal!, odds: { outChancePct: 40, edgeChancePct: 10, umpiresCallPct: 20 } },
    () => 0.95,
  );
  assert.equal(winRes.verdict, 'NOT_OUT');
  assert.equal(winRes.overturned, true);
  assert.equal(winRes.retainReview, true);
});

test('6-Systems #3-#6: Legacy Vault, Living OVR ±7 clamp, Captaincy Chemistry & Squad Audit', async () => {
  const {
    MAX_LIVING_OVR_DELTA,
    advanceCaptainTenureEndOfSeason,
    applySeasonLivingOvrAndAudit,
    buildOrUpdateLegacyVault,
    computeLegacyVaultView,
    getCaptainChemistryBonus,
    syncCaptainTenure,
  } = await import('./franchiseSystemsEngine');

  assert.equal(MAX_LIVING_OVR_DELTA, 7);

  // Captaincy Chemistry tenure rules
  assert.equal(getCaptainChemistryBonus(1).clutchBonus, 0);
  assert.equal(getCaptainChemistryBonus(1).badgeLabel, null);
  assert.equal(getCaptainChemistryBonus(2).clutchBonus, 1);
  assert.equal(getCaptainChemistryBonus(2).badgeLabel, 'CAPTAIN CHEMISTRY +1');
  assert.equal(getCaptainChemistryBonus(3).clutchBonus, 2);
  assert.equal(getCaptainChemistryBonus(5).badgeLabel, 'CAPTAIN CHEMISTRY +2');

  const cfg: RoomConfig = {
    roomId: 'TEST6',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    difficulty: 'PRO',
  };
  const baseFranchises = createInitialFranchises(cfg);
  const allPlayers = loadCuratedPlayers();
  let fr: (typeof baseFranchises)[number] = {
    ...baseFranchises[0],
    squad: allPlayers.slice(0, 8).map((player) => ({
      player,
      boughtPriceCr: player.basePriceCr,
    })),
  };
  const opp: (typeof baseFranchises)[number] = {
    ...baseFranchises[1],
    squad: allPlayers.slice(8, 16).map((player) => ({
      player,
      boughtPriceCr: player.basePriceCr,
    })),
  };
  const capId = fr.squad[0].player.id;
  const altCapId = fr.squad[1].player.id;

  fr = syncCaptainTenure(fr, capId);
  assert.equal(fr.captainTenureYears, 1);
  fr = advanceCaptainTenureEndOfSeason(fr);
  assert.equal(fr.captainTenureYears, 2);
  fr = syncCaptainTenure(fr, capId);
  assert.equal(fr.captainTenureYears, 2);
  fr = syncCaptainTenure(fr, altCapId);
  assert.equal(fr.captainTenureYears, 1);

  // Verify base2026Stats & yearlyRatings stay immutable during Living OVR updates
  const starOriginal = fr.squad[0].player;
  const starBase2026 = starOriginal.base2026Stats
    ? JSON.stringify(starOriginal.base2026Stats)
    : undefined;
  const starYearly = starOriginal.yearlyRatings
    ? JSON.stringify(starOriginal.yearlyRatings)
    : undefined;
  const starBaseOvr = starOriginal.ovr ?? 80;

  const coldPlayer = fr.squad[2].player;
  const benchPlayer = fr.squad[fr.squad.length - 1].player;

  const mockFixture: any = {
    id: 'fx_legacy_1',
    label: 'Match 1',
    stage: 'LEAGUE',
    homeFranchiseId: fr.id,
    awayFranchiseId: opp.id,
    completed: true,
    winnerId: fr.id,
    resultSummary: 'Won by 20 runs',
    innings1: {
      battingFranchiseId: fr.id,
      bowlingFranchiseId: opp.id,
      runs: 185,
      wickets: 2,
      legalBalls: 120,
      battingCard: [
        {
          playerId: starOriginal.id,
          name: starOriginal.name,
          role: starOriginal.role,
          runs: 112,
          balls: 58,
          fours: 12,
          sixes: 5,
          out: false,
          dismissal: 'not out',
        },
        {
          playerId: fr.squad[1].player.id,
          name: fr.squad[1].player.name,
          role: fr.squad[1].player.role,
          runs: 60,
          balls: 40,
          fours: 6,
          sixes: 2,
          out: true,
          dismissal: 'b Opp',
        },
        {
          playerId: coldPlayer.id,
          name: coldPlayer.name,
          role: coldPlayer.role,
          runs: 2,
          balls: 12,
          fours: 0,
          sixes: 0,
          out: true,
          dismissal: 'c Opp',
        },
      ],
      bowlingCard: [],
    },
    innings2: {
      battingFranchiseId: opp.id,
      bowlingFranchiseId: fr.id,
      runs: 165,
      wickets: 6,
      legalBalls: 120,
      battingCard: [],
      bowlingCard: [
        {
          playerId: fr.squad[3].player.id,
          name: fr.squad[3].player.name,
          role: fr.squad[3].player.role,
          oversBalls: 24,
          runsConceded: 24,
          wickets: 4,
          maidens: 1,
        },
        {
          playerId: fr.squad[4].player.id,
          name: fr.squad[4].player.name,
          role: fr.squad[4].player.role,
          oversBalls: 24,
          runsConceded: 32,
          wickets: 2,
          maidens: 0,
        },
      ],
    },
  };
  const fixtures = [mockFixture, { ...mockFixture, id: 'fx_legacy_2' }];

  const ovrResult = applySeasonLivingOvrAndAudit(
    [fr, opp],
    fixtures,
    fr.id,
    1,
  );
  const updatedUser = ovrResult.franchises[0];
  const updatedStar = updatedUser.squad.find((s) => s.player.id === starOriginal.id)!.player;
  assert.equal(updatedStar.baseEraOvr, starBaseOvr);
  assert.ok((updatedStar.currentFranchiseOVR ?? 0) > starBaseOvr);
  assert.ok(Math.abs((updatedStar.currentFranchiseOVR ?? 0) - starBaseOvr) <= 7);
  if (starBase2026 !== undefined) {
    assert.equal(JSON.stringify(updatedStar.base2026Stats), starBase2026);
  }
  if (starYearly !== undefined) {
    assert.equal(JSON.stringify(updatedStar.yearlyRatings), starYearly);
  }

  assert.ok(ovrResult.userAudit.biggestRiser, 'Audit must report Biggest Riser');
  assert.ok(ovrResult.userAudit.unusedBenchAlert, 'Audit must report Unused Bench Alert');
  assert.ok(
    ovrResult.userAudit.allChanges.some((c) => c.playerId === benchPlayer.id && c.reason === 'BENCH_RUST'),
    'Bench player with 0 appearances should receive BENCH_RUST penalty',
  );

  // Strict data separation: unarchived live season must NOT leak into ALL_TIME 50-Year Legacy
  const vaultLiveOnly = buildOrUpdateLegacyVault(null, updatedUser, fixtures, 1, false);
  const liveSeasonView = computeLegacyVaultView(vaultLiveOnly, 'SEASON');
  const liveAllTimeView = computeLegacyVaultView(vaultLiveOnly, 'ALL_TIME');
  assert.equal(liveSeasonView.hasRecords, true);
  assert.equal(liveAllTimeView.hasRecords, false, 'ALL_TIME must stay empty before Year 1 is archived');
  assert.equal(liveAllTimeView.mostRuns, null);
  assert.ok(liveSeasonView.leaderboardByRuns.length > 0, 'Leaderboard drill-down array must be populated');

  // Legacy Vault accumulation & Current Season vs All-Time toggle
  const vaultY1 = buildOrUpdateLegacyVault(null, updatedUser, fixtures, 1, true);
  const vaultY2 = buildOrUpdateLegacyVault(vaultY1, updatedUser, [mockFixture], 2, true);
  const seasonView = computeLegacyVaultView(vaultY2, 'SEASON');
  const allTimeView = computeLegacyVaultView(vaultY2, 'ALL_TIME');

  assert.equal(vaultY2.seasonsTracked.length, 2);
  assert.equal(seasonView.mostRuns?.runs, 112);
  assert.equal(allTimeView.mostRuns?.runs, 336);
  assert.ok(allTimeView.bestBattingPair, 'Expected best batting pair tracked');
  assert.ok(allTimeView.leaderboardByWickets.length > 0, 'Expected wicket leaderboard populated');
});

test('Rulebook & Meme Lords Engine: 77 players, pool modes, Microsoft King +12% toss luck, Bash Boost & Save Slot 1 persistence', async () => {
  const {
    getMemePlayers,
    getMemePlayerByIdOrName,
    getMemeClassByName,
    resolveTossWinProbability,
  } = await import('./memePlayers');
  const {
    DEFAULT_ACTIVE_RULES,
    normalizeActiveRules,
  } = await import('./types');
  const {
    autoSaveToSlot1,
    loadSavedSlot1ActiveRules,
    loadSavedSlot1PlayerRatings,
  } = await import('../utils/saveSlots');
  const {
    applyPlayerRatingsMap,
    resolveLiveOvr,
  } = await import('./franchiseSystemsEngine');

  // 1. Complete 77-player Meme Roster integrity + zero fake past career stats
  const memes = getMemePlayers();
  assert.equal(memes.length, 77, 'Expected exactly 77 meme players');
  for (const p of memes) {
    assert.equal(p.isMemePlayer, true);
    assert.ok(p.quote && p.quote.length > 0, `Missing quote for ${p.name}`);
    assert.ok(p.ovr && p.ovr >= 65 && p.ovr <= 95, `Unexpected OVR for ${p.name}: ${p.ovr}`);
    assert.equal(p.base2026Stats, undefined, `Meme player ${p.name} must not have base2026Stats`);
    assert.equal(p.publicStats.matches, undefined, `Meme player ${p.name} must not have fake matches`);
    assert.equal(p.publicStats.runs, undefined, `Meme player ${p.name} must not have fake runs`);
    assert.equal(p.publicStats.wickets, undefined, `Meme player ${p.name} must not have fake wickets`);
    assert.equal(p.publicStats.economy, undefined, `Meme player ${p.name} must not have fake economy`);
    assert.equal(p.publicStats.average, undefined, `Meme player ${p.name} must not have fake average`);
    assert.equal(p.publicStats.strikeRate, undefined, `Meme player ${p.name} must not have fake strikeRate`);
  }
  assert.equal(getMemePlayerByIdOrName('GodModi')?.ovr, 93);
  assert.equal(getMemePlayerByIdOrName('Technoblade')?.ovr, 94);
  assert.equal(getMemePlayerByIdOrName('Jethalal Gada')?.ovr, 95);
  assert.equal(getMemePlayerByIdOrName('Thanos')?.ovr, 94);
  assert.equal(getMemeClassByName('Dolly Chaiwala'), 'D');
  assert.equal(getMemeClassByName('Chunaid Khan'), 'D');

  // 2. Impact Player Rule default ON + legacy save migration + explicit OFF preserved
  assert.equal(DEFAULT_ACTIVE_RULES.impactPlayer, true);
  assert.equal(normalizeActiveRules(undefined, 'STANDARD').impactPlayer, true);
  assert.equal(
    normalizeActiveRules({ impactPlayer: false }, 'STANDARD').impactPlayer,
    false,
  );

  // 3. ALL-MEME BLITZ restricted strictly to BLITZ mode
  const blitzNormalized = normalizeActiveRules(
    { impactPlayer: true, bashBoost: true, blazeOver: true, memeLordsEnabled: true, memePoolType: 'ALL_MEME_BLITZ' },
    'BLITZ',
  );
  assert.equal(blitzNormalized.memePoolType, 'ALL_MEME_BLITZ');
  assert.equal(blitzNormalized.impactPlayer, true);

  const stdNormalized = normalizeActiveRules(
    { impactPlayer: true, bashBoost: true, blazeOver: true, memeLordsEnabled: true, memePoolType: 'ALL_MEME_BLITZ' },
    'STANDARD',
  );
  assert.equal(stdNormalized.memePoolType, 'MIXED');

  // 4. Auction Pool Enforcement: OFF => 0 memes, ALL_MEME_BLITZ => 77/77 memes, MIXED => blends both
  const baseCfg: RoomConfig = {
    roomId: 'MEMETEST',
    roomPin: '0000',
    hostFranchiseName: 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
    difficulty: 'PRO',
  };

  const offPool = buildSetWiseAuctionPool({
    ...baseCfg,
    activeRules: { impactPlayer: true, bashBoost: false, blazeOver: false, memeLordsEnabled: false, memePoolType: 'MIXED' },
  });
  assert.equal(offPool.filter((p) => p.isMemePlayer).length, 0);

  const allMemePool = buildSetWiseAuctionPool({
    ...baseCfg,
    activeRules: blitzNormalized,
  });
  assert.equal(allMemePool.length, 77);
  assert.equal(allMemePool.every((p) => p.isMemePlayer), true);

  const allMemeDeck = buildDynamicBalancedDeck({
    ...baseCfg,
    activeRules: blitzNormalized,
  }).deck;
  assert.equal(allMemeDeck.length, 77);
  assert.equal(allMemeDeck.every((p) => p.isMemePlayer), true);

  const mixedPool = buildSetWiseAuctionPool({
    ...baseCfg,
    activeRules: { impactPlayer: true, bashBoost: true, blazeOver: false, memeLordsEnabled: true, memePoolType: 'MIXED' },
  });
  assert.equal(mixedPool.filter((p) => p.isMemePlayer).length, 77);
  assert.ok(mixedPool.some((p) => !p.isMemePlayer), 'MIXED pool must include real players');

  // 5. Microsoft King +12% Toss Luck perk
  const franchises = createInitialFranchises(baseCfg);
  const msKing = getMemePlayerByIdOrName('Microsoft King')!;
  const boostedFranchise = {
    ...franchises[0],
    squad: [{ player: msKing, boughtPriceCr: msKing.basePriceCr }],
  };
  assert.ok(Math.abs(resolveTossWinProbability(boostedFranchise, franchises[1]) - 0.62) < 0.001);
  assert.ok(Math.abs(resolveTossWinProbability(franchises[1], boostedFranchise) - 0.38) < 0.001);
  assert.ok(Math.abs(resolveTossWinProbability(franchises[0], franchises[1]) - 0.5) < 0.001);

  // 6. Bash Boost +1 Bonus Point in Standings
  const bbTable = calculatePointsTable(franchises, [
    {
      id: 'bb_fx',
      label: 'BB Match',
      stage: 'LEAGUE',
      homeFranchiseId: franchises[0].id,
      awayFranchiseId: franchises[1].id,
      completed: true,
      winnerId: franchises[0].id,
      bashBoostWinnerId: franchises[1].id,
      resultSummary: 'Home won, Away earned Bash Boost',
      innings1: {
        battingFranchiseId: franchises[0].id,
        bowlingFranchiseId: franchises[1].id,
        runs: 150,
        wickets: 5,
        maxWickets: 10,
        maxOvers: 20,
        ballsBowled: 120,
        battingCard: [],
        bowlingCard: [],
        events: [],
      } as any,
      innings2: {
        battingFranchiseId: franchises[1].id,
        bowlingFranchiseId: franchises[0].id,
        runs: 145,
        wickets: 7,
        maxWickets: 10,
        maxOvers: 20,
        ballsBowled: 120,
        battingCard: [],
        bowlingCard: [],
        events: [],
      } as any,
    },
  ]);
  const awayRow = bbTable.find((r) => r.franchiseId === franchises[1].id)!;
  assert.equal(awayRow.bonusPoints, 1);
  assert.equal(awayRow.points, 1);

  // 7. Save Slot 1 persists & restores exact activeRules AND central playerRatings (incl. OVR drops)
  const store: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  };
  const jethalal = getMemePlayerByIdOrName('Jethalal Gada')!;
  const ratingsMap: Record<string, number> = { [jethalal.id]: 93 };
  assert.equal(resolveLiveOvr(jethalal, ratingsMap), 93, 'Live OVR map must override base 95 -> 93');
  const syncedFr = applyPlayerRatingsMap(
    [{ ...franchises[0], squad: [{ player: jethalal, boughtPriceCr: 2 }] }],
    ratingsMap,
  );
  assert.equal(syncedFr[0].squad[0].player.currentFranchiseOVR, 93);

  autoSaveToSlot1(
    {
      seasonId: 's_rules',
      route: 'AUCTION',
      career: {
        careerId: 'c1',
        currentYear: 1,
        maxYears: 50,
        phase: 'SEASON',
        completedCycles: [],
      },
      config: { ...baseCfg, activeRules: blitzNormalized },
      franchises: syncedFr,
      playerRatings: ratingsMap,
      userFranchiseId: franchises[0].id,
      auction: null,
      fixtures: [],
      releasedPlayers: [],
      incomingOffers: [],
      activeFixtureId: null,
      activeHomeLineup: null,
      activeAwayLineup: null,
    },
    null,
    mockStorage,
  );
  const restored = loadSavedSlot1ActiveRules(mockStorage) as any;
  assert.deepEqual(restored, blitzNormalized);
  const restoredRatings = loadSavedSlot1PlayerRatings(mockStorage);
  assert.deepEqual(restoredRatings, ratingsMap);
});

test('matchSfx exports all required cues, syncs mute state with soundEngine, and degrades safely without DOM', () => {
  const prevMuted = soundEngine.muted;
  try {
    soundEngine.muted = false;
    assert.equal(matchSfx.isMuted(), false, 'matchSfx should mirror unmuted soundEngine state');

    soundEngine.muted = true;
    assert.equal(matchSfx.isMuted(), true, 'matchSfx should mirror muted soundEngine state');

    // Should execute cleanly without throwing in headless Node (no window.AudioContext)
    assert.doesNotThrow(() => {
      matchSfx.playSix();
      matchSfx.playFour();
      matchSfx.playWicket();
      matchSfx.playBidTick(2);
      matchSfx.playSoldGavel();
    });

    soundEngine.muted = false;
    assert.doesNotThrow(() => {
      matchSfx.playSix();
      matchSfx.playFour();
      matchSfx.playWicket();
      matchSfx.playBidTick(3);
      matchSfx.playSoldGavel();
    });
  } finally {
    soundEngine.muted = prevMuted;
  }
});

test('all 448 players carry valid visual metadata and kit resolver maps franchise jerseys accurately', async () => {
  const { getMemePlayers } = await import('./memePlayers');
  const realPlayers = loadCuratedPlayers();
  const memePlayers = getMemePlayers();
  const allPlayers = [...realPlayers, ...memePlayers];

  assert.equal(realPlayers.length, 371, 'Expected 371 curated real players');
  assert.equal(memePlayers.length, 77, 'Expected 77 Meme Lords');
  assert.equal(allPlayers.length, 448, 'Expected 448 total players with visual metadata');

  const validSkinTones = new Set(['fair', 'medium_tan', 'deep_dark']);
  const validBodyBuilds = new Set(['lean', 'athletic', 'muscular']);

  for (const p of allPlayers) {
    assert.ok(
      validSkinTones.has(p.skinTone ?? ''),
      `Player ${p.name} missing valid skinTone (got ${String(p.skinTone)})`,
    );
    assert.ok(
      validBodyBuilds.has(p.bodyBuild ?? ''),
      `Player ${p.name} missing valid bodyBuild (got ${String(p.bodyBuild)})`,
    );
    assert.ok(
      p.previousTeam === null || (typeof p.previousTeam === 'string' && p.previousTeam.trim().length > 0),
      `Player ${p.name} has invalid previousTeam: ${String(p.previousTeam)}`,
    );
  }

  // Kit resolution checks
  const mi = resolvePlayerKitColors('MI');
  assert.equal(mi.isWhiteKit, false);
  assert.equal(mi.code, 'MI');
  assert.equal(mi.primary, '#004BA0');
  assert.equal(mi.secondary, '#D4AF37');

  const kkr = resolvePlayerKitColors('KKR');
  assert.equal(kkr.isWhiteKit, false);
  assert.equal(kkr.code, 'KKR');
  assert.equal(kkr.primary, '#3A225D');
  assert.equal(kkr.secondary, '#E2BE57');

  const srh = resolvePlayerKitColors('SRH');
  assert.equal(srh.isWhiteKit, false);
  assert.equal(srh.code, 'SRH');
  assert.equal(srh.primary, '#F26522');
  assert.equal(srh.secondary, '#17191E');

  const dec = resolvePlayerKitColors('DEC');
  assert.equal(dec.isWhiteKit, false);
  assert.equal(dec.code, 'DCG');

  const whiteNull = resolvePlayerKitColors(null);
  assert.equal(whiteNull.isWhiteKit, true);
  assert.equal(whiteNull.primary, '#E8EDF3');

  const whiteUnknown = resolvePlayerKitColors('NO_SUCH_CLUB');
  assert.equal(whiteUnknown.isWhiteKit, true);
});

test('unified athleteRig enforces matte-black MEME LORDS kit before purchase and overrides ALL players (incl. Meme Lords keeping team-colored helmet) after purchase', async () => {
  const {
    resolveAthleteKit,
    MEME_LORDS_KIT,
    BUILD_METRICS,
    registerCustomFranchiseKit,
    clearCustomFranchiseKits,
  } = await import('./athleteRig');
  const { getMemePlayers } = await import('./memePlayers');
  const { releasePlayerFromSquad } = await import('./careerEngine');
  const {
    DEFAULT_TRIBUTE_PRIMARY_HEX,
    DEFAULT_TRIBUTE_SECONDARY_HEX,
    INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
    INDIAN_ARMY_NAVY_TRIBUTE_MESSAGE,
  } = await import('./types');

  clearCustomFranchiseKits();

  const memes = getMemePlayers();
  assert.equal(memes.length, 77);
  for (const m of memes) {
    // Auction Stage (unsold, no currentTeamId / live team override) -> matte-black MEME LORDS
    const auctionKit = resolveAthleteKit(m);
    assert.equal(auctionKit.isMemeKit, true);
    assert.equal(auctionKit.hasMandatoryHelmet, true);
    assert.equal(auctionKit.primary, MEME_LORDS_KIT.primary);
    assert.equal(auctionKit.primary, '#0D0F12');
    assert.equal(auctionKit.chestLabel, 'MEME LORDS');

    // Purchased by CSK -> jersey switches to CSK Yellow AND helmet stays ON in CSK colors!
    const cskKit = resolveAthleteKit({ ...m, currentTeamId: 'CSK' });
    assert.equal(cskKit.isMemeKit, false);
    assert.equal(cskKit.code, 'CSK');
    assert.equal(cskKit.primary, '#FDB913');
    assert.equal(cskKit.hasMandatoryHelmet, true);
    assert.notEqual(cskKit.helmetShell, MEME_LORDS_KIT.helmetShell);

    // Live Match override (KKR) -> KKR Purple & Gold with helmet in KKR colors!
    const matchKit = resolveAthleteKit(m, 'KKR');
    assert.equal(matchKit.isMemeKit, false);
    assert.equal(matchKit.code, 'KKR');
    assert.equal(matchKit.primary, '#3A225D');
    assert.equal(matchKit.hasMandatoryHelmet, true);
    assert.notEqual(matchKit.helmetShell, MEME_LORDS_KIT.helmetShell);
  }

  // Real player: previousTeam on Auction Stage -> switches to current franchise when bought
  const realPlayer = { previousTeam: 'MI', isMemePlayer: false };
  const auctionReal = resolveAthleteKit(realPlayer);
  assert.equal(auctionReal.code, 'MI');
  assert.equal(auctionReal.hasMandatoryHelmet, false);
  assert.equal(auctionReal.isMemeKit, false);

  const matchReal = resolveAthleteKit(realPlayer, 'KKR');
  assert.equal(matchReal.code, 'KKR');
  assert.equal(matchReal.primary, '#3A225D');

  // Unattached real player wears crisp white kit
  const whiteReal = resolveAthleteKit({ previousTeam: null, isMemePlayer: false });
  assert.equal(whiteReal.isWhiteKit, true);
  assert.equal(whiteReal.chestLabel, 'CRICKET');

  // Release clears currentTeamId so Meme Lord reverts to matte-black auction kit
  const sampleMeme = { ...memes[0], currentTeamId: 'CSK' };
  const mockFranchises = createInitialFranchises(makeBlitzTestConfig());
  mockFranchises[0] = {
    ...mockFranchises[0],
    shortCode: 'CSK',
    squad: [
      { player: sampleMeme, boughtPriceCr: 2 },
      { player: { ...memes[1], currentTeamId: 'CSK' }, boughtPriceCr: 1 },
      { player: { ...memes[2], currentTeamId: 'CSK' }, boughtPriceCr: 1 },
    ],
  };
  const releasedRes = releasePlayerFromSquad(mockFranchises, mockFranchises[0].id, sampleMeme.id);
  assert.equal(releasedRes.error, null);
  assert.equal(releasedRes.releasedPlayer?.currentTeamId, null);
  assert.equal(resolveAthleteKit(releasedRes.releasedPlayer).isMemeKit, true);

  // Custom franchise default kit (Obsidian Venom Black & Emerald Green)
  assert.equal(DEFAULT_TRIBUTE_PRIMARY_HEX, '#0B0B0D');
  assert.equal(DEFAULT_TRIBUTE_SECONDARY_HEX, '#047857');
  assert.equal(INDIAN_ARMY_NAVY_TRIBUTE_BADGE, 'StudyPilot AI');
  assert.equal(
    INDIAN_ARMY_NAVY_TRIBUTE_MESSAGE,
    'Jai Hind! This custom franchise honors the bravery and dedication of the Indian Army & Indian Navy.',
  );

  const customClub = {
    id: 'custom_royal_tigers',
    name: 'Royal Tigers',
    shortCode: 'RTG',
    primaryHex: '#0B1F3A',
    secondaryHex: '#2F5D3A',
    isCustomTribute: true as const,
    tributeBadge: INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  };
  registerCustomFranchiseKit(customClub);
  const customMemeKit = resolveAthleteKit(memes[0], 'RTG');
  assert.equal(customMemeKit.isCustomTribute, true);
  assert.equal(customMemeKit.customTeamName, 'Royal Tigers');
  assert.equal(customMemeKit.tributeBadge, 'StudyPilot AI');
  assert.equal(customMemeKit.primary, '#0B1F3A');
  assert.equal(customMemeKit.secondary, '#2F5D3A');
  assert.equal(customMemeKit.hasMandatoryHelmet, true);

  // Editable color override works cleanly
  const editedCustom = { ...customClub, primaryHex: '#1D4ED8', secondaryHex: '#16A34A' };
  const editedKit = resolveAthleteKit(realPlayer, 'RTG', editedCustom);
  assert.equal(editedKit.primary, '#1D4ED8');
  assert.equal(editedKit.secondary, '#16A34A');
  assert.equal(editedKit.tributeBadge, 'StudyPilot AI');

  // Verify 7.5-head athletic proportions (crown→cleat ≈ 304, head height = 2 * headHalfH)
  for (const build of ['lean', 'athletic', 'muscular'] as const) {
    const heads = 304 / (BUILD_METRICS[build].headHalfH * 2);
    assert.ok(heads >= 7.1 && heads <= 8.0, `Expected ~7.5-head ratio for ${build}, got ${heads.toFixed(2)}`);
  }
  assert.ok(BUILD_METRICS.muscular.shoulderHalf > BUILD_METRICS.athletic.shoulderHalf);
  assert.ok(BUILD_METRICS.athletic.shoulderHalf > BUILD_METRICS.lean.shoulderHalf);
  clearCustomFranchiseKits();
});

test('4-part update: custom user players inject across ALL modes with randomized Class S–D stats and custom ground sliders scope strictly to home matches & persist in Save Slot 1', async () => {
  const { createCustomUserPlayer, deriveShortCodeFromTeamName } = await import('./customPlayerFactory');
  const { buildCustomGroundPitch } = await import('./pitchDatabase');
  const { INDIAN_ARMY_NAVY_TRIBUTE_BADGE } = await import('./types');

  // Multiple custom players across deterministic rolls covering Class S through Class D
  const seq = [0.01, 0.22, 0.45, 0.65, 0.95];
  const created = seq.map((val, idx) =>
    createCustomUserPlayer(`Hero ${idx + 1}`, () => val),
  );
  assert.equal(created.length, 5);
  assert.deepEqual(
    created.map((p) => p.customClassLabel),
    ['S', 'A', 'B', 'C', 'D'],
  );
  assert.ok(created[4].ovr! >= 56 && created[4].ovr! <= 65);
  assert.equal(getPlayerRankProfile(created[4]).ovr, created[4].ovr);
  assert.ok(created.every((p) => p.isCustomUserPlayer === true && Boolean(p.abilityTag)));

  // Short code derivation for custom team creator
  assert.equal(deriveShortCodeFromTeamName('Royal Tigers'), 'RTI');
  assert.equal(deriveShortCodeFromTeamName('Pune Falcons'), 'PFA');

  // Custom players inject even when Meme Lords Mode is OFF
  const cfgNoMeme: RoomConfig = {
    ...makeBlitzTestConfig(),
    activeRules: {
      impactPlayer: true,
      bashBoost: false,
      blazeOver: false,
      memeLordsEnabled: false,
      memePoolType: 'MIXED',
      customPlayers: created,
    },
  };
  const setWisePool = buildSetWiseAuctionPool(cfgNoMeme, () => 0.4);
  for (const cp of created) {
    assert.ok(
      setWisePool.some((p) => p.id === cp.id),
      `Expected custom player ${cp.name} in normal pool with Meme Lords OFF`,
    );
  }

  // Custom players ALSO inject inside ALL_MEME_BLITZ mode
  const cfgAllMeme: RoomConfig = {
    ...makeBlitzTestConfig(),
    activeRules: {
      impactPlayer: true,
      bashBoost: false,
      blazeOver: false,
      memeLordsEnabled: true,
      memePoolType: 'ALL_MEME_BLITZ',
      customPlayers: [created[0]],
    },
  };
  const memePool = buildSetWiseAuctionPool(cfgAllMeme, () => 0.4);
  assert.equal(memePool.length, 78);
  assert.ok(memePool.some((p) => p.id === created[0].id));

  // Custom Home Ground pitch sliders convert cleanly and apply ONLY to user home fixtures
  const customGround = {
    name: 'Jai Hind Dome',
    spinPct: 92,
    pacePct: 35,
    battingPct: 48,
  };
  const customPitch = buildCustomGroundPitch(customGround);
  assert.equal(customPitch.id, 'custom_home');
  assert.equal(customPitch.isCustomGround, true);
  assert.equal(customPitch.spinTurn, 92);
  assert.equal(customPitch.paceBounce, 35);
  assert.equal(customPitch.battingFlatness, 48);
  assert.ok(customPitch.spinMultiplier > customPitch.paceMultiplier);
  assert.equal(customPitch.pitchType, 'BOWLER_FRIENDLY');

  const customClub = {
    id: 'custom_pune_falcons',
    name: 'Pune Falcons',
    shortCode: 'PFL',
    primaryHex: '#0B1F3A',
    secondaryHex: '#2F5D3A',
    isCustomTribute: true as const,
    tributeBadge: INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  };
  const cfgCustom: RoomConfig = {
    ...cfgNoMeme,
    hostFranchiseName: customClub.name,
    customFranchise: customClub,
    customGround,
  };
  const franchises = createInitialFranchises(cfgCustom);
  assert.equal(franchises[0].name, 'Pune Falcons');
  assert.equal(franchises[0].shortCode, 'PFL');
  assert.equal(franchises[0].homePitchId, 'custom_home');
  assert.equal(franchises[0].isCustomTribute, true);

  const fixtures = generateLeagueSchedule(franchises, 2, false);
  const homeFixtures = fixtures.filter((f) => f.homeFranchiseId === franchises[0].id);
  const awayFixtures = fixtures.filter((f) => f.homeFranchiseId !== franchises[0].id);
  assert.ok(homeFixtures.length > 0);
  assert.ok(awayFixtures.length > 0);
  assert.ok(homeFixtures.every((f) => f.pitch?.id === 'custom_home' && f.pitch?.name === 'Jai Hind Dome'));
  assert.ok(awayFixtures.every((f) => f.pitch?.id !== 'custom_home'));

  // Save Slot 1 round-trip persists customGround, customFranchise, and customPlayers
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
  };
  const session: SessionState = {
    seasonId: 's_custom_4part',
    route: 'TOURNAMENT_HUB',
    career: createInitialCareerState(),
    config: cfgCustom,
    franchises,
    userFranchiseId: franchises[0].id,
    auction: null,
    fixtures,
    releasedPlayers: [],
    incomingOffers: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
  };
  const { savedRecord } = autoSaveToSlot1(session, null, mockStorage);
  assert.equal(savedRecord.customGround?.name, 'Jai Hind Dome');
  assert.equal(savedRecord.customFranchise?.shortCode, 'PFL');
  assert.equal(savedRecord.customPlayers?.length, 5);
  const meta = JSON.parse(mockStorage.getItem('save_slot_1')!);
  assert.equal(meta.customGround.spinPct, 92);
  assert.equal(meta.customFranchise.tributeBadge, 'StudyPilot AI');
  assert.equal(meta.customPlayers.length, 5);
});

test('v1.3.00+ Jersey Studio: 15 styles × 25 WCAG AA palettes (375 pairings), 7 finishes, 4 fonts, gold foil, and 00/0-99 conflict & retired number checks', () => {
  assert.equal(JERSEY_STYLES.length, 15, 'Must define exactly 15 jersey styles across 3 tiers');
  assert.equal(JERSEY_COLOR_PALETTES.length, 25, 'Must define exactly 25 curated color palettes');
  assert.equal(JERSEY_STYLES.length * JERSEY_COLOR_PALETTES.length, 375);
  for (const p of JERSEY_COLOR_PALETTES) {
    assert.ok((p.contrastRatio ?? 0) >= 4.5, `Palette ${p.id} must meet WCAG AA contrast >= 4.5:1`);
    assert.ok(Boolean(p.textHex), `Palette ${p.id} must pair a legible textHex`);
  }
  assert.equal(JERSEY_MATERIALS.length, 7);
  assert.equal(JERSEY_FONTS.length, 4);
  assert.equal(JERSEY_COLLARS.length, 5);
  assert.equal(JERSEY_TRIMS.length, 5);
  assert.equal(
    JERSEY_FONTS.find((f) => f.id === 'dynamic_velocity_italic')?.italic,
    true,
  );

  let kit = createDefaultJerseyKit('#0B0B0D', '#F5B041', '#D9822B');
  let treasury = 80;

  // Signature style locked by milestone (titles/season)
  const lockedSig = JERSEY_STYLES.find((s) => s.tier === 'SIGNATURE' && (s.minTitles ?? 0) >= 2);
  assert.ok(lockedSig, 'Signature styles should have milestone lock conditions');
  const blocked = purchaseOrEquipJerseyStyle(kit, lockedSig!.id, treasury, 1, 0, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.treasuryCr, treasury);

  // Eligible Starter style purchase deducts Treasury
  const proStyle = JERSEY_STYLES.find((s) => s.costCr > 0 && !s.minTitles && !s.minSeason)!;
  const boughtStyle = purchaseOrEquipJerseyStyle(kit, proStyle.id, treasury, 1, 0, false);
  assert.equal(boughtStyle.ok, true);
  assert.ok(boughtStyle.treasuryCr < treasury);
  kit = boughtStyle.kit;
  treasury = boughtStyle.treasuryCr;

  // Material, font, collar, trim, swatch override, and Prestige Gold Foil purchases
  const matRes = purchaseOrEquipUpgrade(kit, 'material', 'carbon_weave', treasury, false);
  assert.equal(matRes.ok, true);
  kit = matRes.kit;
  treasury = matRes.treasuryCr;

  const fontRes = purchaseOrEquipUpgrade(kit, 'font', 'athletic_block', treasury, false);
  assert.equal(fontRes.ok, true);
  kit = fontRes.kit;
  treasury = fontRes.treasuryCr;

  const collarRes = purchaseOrEquipUpgrade(kit, 'collar', 'mandarin_band', treasury, false);
  assert.equal(collarRes.ok, true);
  kit = collarRes.kit;
  treasury = collarRes.treasuryCr;

  const trimRes = purchaseOrEquipUpgrade(kit, 'trim', 'elemental_piping', treasury, false);
  assert.equal(trimRes.ok, true);
  kit = trimRes.kit;
  treasury = trimRes.treasuryCr;

  const swatchRes = unlockOrUpdateCustomSwatches(kit, '#0B0B0D', '#F5B041', '#E85D3F', treasury, false);
  assert.equal(swatchRes.ok, true);
  assert.equal(swatchRes.chargedCr, CUSTOM_SWATCH_OVERRIDE_COST_CR);
  kit = swatchRes.kit;
  treasury = swatchRes.treasuryCr;

  const foilRes = togglePrestigeGoldFoil(kit, treasury, false);
  assert.equal(foilRes.ok, true);
  assert.equal(foilRes.chargedCr, PRESTIGE_GOLD_FOIL_COST_CR);
  assert.equal(foilRes.kit.prestigeGoldFoil, true);
  kit = foilRes.kit;
  treasury = foilRes.treasuryCr;

  // Dev mode bypass charges 0
  const devUnlock = purchaseOrEquipJerseyStyle(kit, lockedSig!.id, 0, 1, 0, true);
  assert.equal(devUnlock.ok, true);
  assert.equal(devUnlock.chargedCr, 0);

  // Random default + paid custom jersey numbers ('00' + 0-99) + duplicate & HoF retired locks
  const samplePlayers = getBasePlayers().slice(0, 4).map((p) => ({ ...p, jerseyNumber: undefined }));
  const numbered = ensureSquadJerseyNumbers(samplePlayers, () => 0.25);
  assert.equal(new Set(numbered.map((p) => p.jerseyNumber)).size, 4, 'Assigned random jersey numbers should be unique');

  const zeroZeroRes = assignCustomJerseyNumber(kit, numbered[0].id, '00', 20, false, {
    squadPlayers: numbered,
    retiredNumbers: [],
  });
  assert.equal(zeroZeroRes.ok, true);
  assert.equal(zeroZeroRes.jerseyNumberLabel, '00');
  assert.equal(zeroZeroRes.chargedCr, CUSTOM_JERSEY_NUMBER_COST_CR);

  const squadWithZeroZero = numbered.map((p, idx) =>
    idx === 0 ? { ...p, jerseyNumber: 0, jerseyNumberLabel: '00' } : p,
  );
  const dupRes = assignCustomJerseyNumber(
    zeroZeroRes.kit,
    numbered[1].id,
    '00',
    20,
    false,
    { squadPlayers: squadWithZeroZero, retiredNumbers: [] },
  );
  assert.equal(dupRes.ok, false, 'Duplicate jersey numbers across squad must be blocked');

  const hofRes = assignCustomJerseyNumber(
    zeroZeroRes.kit,
    numbered[1].id,
    '7',
    20,
    false,
    { squadPlayers: squadWithZeroZero, retiredNumbers: ['7'] },
  );
  assert.equal(hofRes.ok, false, 'Hall of Fame retired jersey numbers must be locked');
});

test('v1.3.00 Career Dynasty Engine: treasury separation, upgrades, stadium/pitch preview, rookie school, salon, off-books swaps, mentorship, Board & HoF archival, and Dev Mode 2006 flag', () => {
  assert.equal(DYNASTY_MAX_SEASONS, 16);
  assert.equal(DEV_MODE_PASSCODE, '2006');

  const cfg = makeBlitzTestConfig();
  const franchises = createInitialFranchises(cfg);
  const all = getBasePlayers();
  franchises.forEach((f, idx) => {
    f.purseRemainingCr = 20;
    f.squad = all.slice(idx * 4, idx * 4 + 4).map((p, sIdx) => ({
      player: { ...p, age: idx === 0 && sIdx === 0 ? 39 : 22 + sIdx },
      boughtPriceCr: 3,
    }));
  });

  let dynasty = createInitialCareerDynastyState({
    franchiseName: franchises[0].name,
    primaryHex: '#0B0B0D',
    secondaryHex: '#F5B041',
    homeStadiumName: 'Sunrise Arena',
  });
  const initialTreasury = dynasty.clubTreasuryCr;

  // Upgrades deduct Treasury and grow valuation
  const medUp = upgradeMedicalFacility(dynasty, false);
  assert.equal(medUp.ok, true);
  dynasty = medUp.state;
  const scoutUp = upgradeScoutingNetwork(dynasty, false);
  assert.equal(scoutUp.ok, true);
  dynasty = scoutUp.state;
  const coachUp = upgradeCoachSlot(dynasty, 'battingCoachTier', false);
  assert.equal(coachUp.ok, true);
  dynasty = coachUp.state;
  const stadUp = upgradeStadiumTier(dynasty, false);
  assert.equal(stadUp.ok, true);
  dynasty = stadUp.state;
  assert.ok(dynasty.clubTreasuryCr < initialTreasury);

  // Modular pitch unlock + tactical preview
  const pitchRes = unlockOrInstallModularPitch(dynasty, 'SPIN_FRIENDLY', false);
  assert.equal(pitchRes.ok, true);
  dynasty = pitchRes.state;
  assert.equal(dynasty.stadium.activePitch, 'SPIN_FRIENDLY');
  const preview = computePitchTacticalPreview(
    franchises[0].squad.map((s) => s.player),
    'SPIN_FRIENDLY',
  );
  assert.ok(preview.fitScore >= 0 && preview.fitScore <= 100);

  // Rookie School & Styling Salon
  const rookie = createRookieSchoolPlayer({
    name: 'Kabir Verma',
    role: 'BAT',
    battingBase: 78,
    bowlingBase: 48,
    potential: 91,
  });
  assert.equal(rookie.isCustomUserPlayer, true);
  assert.ok((rookie.jerseyNumber ?? 0) >= 1 && (rookie.jerseyNumber ?? 0) <= 99);

  const salonRes = applyStylingSalonCustomization(
    franchises[0].squad[0].player,
    { beardStyle: 'full_beard', hairStyle: 'fade_pomp', specsStyle: 'aviator_shades' },
    dynasty.clubTreasuryCr,
    false,
  );
  assert.equal(salonRes.ok, true);
  assert.equal(salonRes.player.appearance?.specsStyle, 'aviator_shades');
  dynasty = { ...dynasty, clubTreasuryCr: salonRes.treasuryCr };

  // Off-the-books cash swap moves Club Treasury cash while leaving Official Auction Purse untouched
  const userPurseBefore = franchises[0].purseRemainingCr;
  const targetSlot = franchises[1].squad[0];
  const swapRes = executeOffBooksSwap({
    state: dynasty,
    franchises,
    userFranchiseId: franchises[0].id,
    targetFranchiseId: franchises[1].id,
    targetPlayerId: targetSlot.player.id,
    treasuryCashPaidCr: 4.5,
    devMode: false,
  });
  assert.equal(swapRes.ok, true);
  assert.equal(swapRes.franchises[0].purseRemainingCr, userPurseBefore, 'Off-the-books cash swap must NOT touch official Auction Purse');
  assert.ok(swapRes.franchises[0].squad.some((s) => s.player.id === targetSlot.player.id));
  dynasty = swapRes.state;

  // Retirement forecast identifies 39yo veteran
  const forecasts = getRetirementForecasts(swapRes.franchises[0].squad.map((s) => s.player));
  assert.ok(forecasts.some((f) => f.playerId === swapRes.franchises[0].squad[0].player.id));

  // Veteran mentorship pairing grants boost
  const mentor = swapRes.franchises[0].squad[0].player;
  const mentee = swapRes.franchises[0].squad[1].player;
  const menteeBaseOvr = mentee.currentFranchiseOVR ?? mentee.ovr ?? 0;
  const mentorRes = createMentorshipPairing(dynasty, mentor, mentee);
  assert.equal(mentorRes.ok, true);
  assert.ok((mentorRes.updatedRookie.currentFranchiseOVR ?? mentorRes.updatedRookie.ovr ?? 0) >= menteeBaseOvr);
  dynasty = mentorRes.state;

  // End-of-season Board Evaluation archives retiring veteran into Hall of Fame & flags devModeUsed
  const evalRes = processEndOfSeasonBoardAndLifecycle({
    state: dynasty,
    userFranchise: swapRes.franchises[0],
    fixtures: [],
    wonTitle: true,
    madePlayoffs: true,
    devModeUsed: true,
  });
  assert.equal(evalRes.state.seasonArchivedForCurrentYear, true);
  assert.ok(evalRes.inductedHallOfFame.length >= 1, '39-year-old veteran should retire into Hall of Fame');
  assert.equal(evalRes.inductedHallOfFame[0].isDevFlagged, true);

  // Save slot persists Career Dynasty metadata & devModeUsed safeguard flag
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
  };
  const dynastySession: SessionState = {
    seasonId: 's_dynasty_v13',
    route: 'CAREER_HUB',
    career: { ...createInitialCareerState(), maxYears: DYNASTY_MAX_SEASONS },
    config: cfg,
    franchises: swapRes.franchises,
    userFranchiseId: franchises[0].id,
    isCareerDynasty: true,
    careerDynasty: evalRes.state,
    devModeEnabled: true,
    devModeUsed: true,
    auction: null,
    fixtures: [],
    releasedPlayers: [],
    incomingOffers: [],
    activeFixtureId: null,
    activeHomeLineup: null,
    activeAwayLineup: null,
  };
  const { savedRecord } = autoSaveToSlot1(dynastySession, null, mockStorage);
  assert.equal(savedRecord.isCareerDynasty, true);
  assert.equal(savedRecord.devModeUsed, true);
  assert.equal(savedRecord.phaseLabel, 'Dynasty Hub · S1');
  assert.equal(savedRecord.clubTreasuryCr, evalRes.state.clubTreasuryCr);
});

test('v1.3.00+ Career Mode Fictional Franchises, Procedural Players, Rookie Academy Curve (50-58), Locked StudyPilot AI Sponsor & Salon Fee', () => {
  assert.equal(STANDARD_LOCKED_SPONSOR_NAME, 'StudyPilot AI');
  assert.equal(STYLING_SALON_COST_CR, 1.25);
  assert.equal(FICTIONAL_STATE_CITIES.length, 12);

  const fictionalLeague = generateFictionalLeagueFranchises(6);
  assert.equal(fictionalLeague.length, 6);
  const pool = generateProceduralCareerPool(80, () => 0.42);
  assert.equal(pool.length, 80);
  const bannedRealNames = ['virat kohli', 'rohit sharma', 'ms dhoni', 'david warner', 'lasith malinga'];
  for (const p of pool) {
    assert.ok(!bannedRealNames.includes(p.name.toLowerCase()), `Real cricketer name ${p.name} leaked into Career Mode`);
  }
  const overseasPlayers = generateProceduralCareerPool(50, () => 0.12);
  assert.ok(overseasPlayers.some((p) => p.isOverseas && p.abilities?.includes('OVERSEAS')));

  // Rookie Academy potential curve: 50, 52, 54, 56, 58 (+1 slot per level)
  assert.deepEqual(
    Object.values(ROOKIE_ACADEMY_LEVELS).map((l) => l.maxPotential),
    [50, 52, 54, 56, 58],
  );
  assert.deepEqual(
    Object.values(ROOKIE_ACADEMY_LEVELS).map((l) => l.maxSlots),
    [1, 2, 3, 4, 5],
  );

  let dynasty = createInitialCareerDynastyState({
    franchiseName: 'Pune Kings',
    primaryHex: '#0B1F3A',
    secondaryHex: '#F5B041',
    homeStadiumName: 'Pune Grand Arena',
  });
  // Blank name rejected inline
  assert.equal(
    validateRookieSchoolEntry({
      name: '',
      academyLevel: 1,
      rookiesCreatedCount: 0,
      requestedPotential: 50,
    }).ok,
    false,
  );
  assert.equal(
    validateRookieSchoolEntry({
      name: 'Aarav Test',
      academyLevel: 1,
      rookiesCreatedCount: 0,
      requestedPotential: 55,
    }).ok,
    false,
    'Level 1 must cap potential at 50',
  );
  assert.equal(
    validateRookieSchoolEntry({
      name: 'Aarav Test',
      academyLevel: 1,
      rookiesCreatedCount: 0,
      requestedPotential: 50,
    }).ok,
    true,
  );

  const up = upgradeRookieAcademy(dynasty, false);
  assert.equal(up.ok, true);
  assert.equal(up.state.academyLevel, 2);
  dynasty = up.state;
  const lv2Rookie = createRookieSchoolPlayer({
    name: 'Devansh Joshi',
    role: 'BAT',
    battingBase: 55,
    bowlingBase: 40,
    potential: 60,
    academyLevel: 2,
  });
  assert.ok(
    lv2Rookie.abilities?.includes('Potential 52'),
    'Level 2 rookie potential must clamp to 52',
  );
});

test('Sequential fixture lock strictly unlocks only Match 1 -> Match 2 -> Match 3', () => {
  const mkFx = (id: string, completed: boolean) => ({
    id,
    stage: 'LEAGUE' as const,
    label: id,
    homeFranchiseId: 'f1',
    awayFranchiseId: 'f2',
    completed,
    winnerId: completed ? 'f1' : null,
    resultSummary: null,
    innings1: null,
    innings2: null,
  });

  const fixtures = [mkFx('m1', false), mkFx('m2', false), mkFx('m3', false)];
  assert.equal(getNextActiveFixtureId(fixtures), 'm1');
  assert.equal(isFixtureUnlocked(fixtures, 'm1'), true);
  assert.equal(isFixtureUnlocked(fixtures, 'm2'), false);
  assert.equal(isFixtureUnlocked(fixtures, 'm3'), false);

  const afterM1 = [mkFx('m1', true), mkFx('m2', false), mkFx('m3', false)];
  assert.equal(getNextActiveFixtureId(afterM1), 'm2');
  assert.equal(isFixtureUnlocked(afterM1, 'm1'), false);
  assert.equal(isFixtureUnlocked(afterM1, 'm2'), true);
  assert.equal(isFixtureUnlocked(afterM1, 'm3'), false);

  const allDone = [mkFx('m1', true), mkFx('m2', true), mkFx('m3', true)];
  assert.equal(getNextActiveFixtureId(allDone), null);
  assert.equal(isFixtureUnlocked(allDone, 'm3'), false);
});

test('Bowling plan presets enforce max-over caps, no consecutive overs, WK guard, auto-fill, and manual fallback', () => {
  const defaults = createDefaultBowlingPlans();
  assert.equal(defaults.length, 2);
  assert.equal(defaults[0].id, 'plan_1');
  assert.equal(defaults[1].id, 'plan_2');

  const normalized = getNormalizedBowlingPlans([{ id: 'plan_1', name: 'Bowling Plan 1', overs: { 1: 'b1' } }]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].overs[1], 'b1');

  const playingIds = ['wk1', 'b1', 'b2', 'b3', 'b4', 'b5'];
  // Block designated WK
  assert.equal(
    validateBowlingPlanAssignment({
      overs: {},
      overNumber: 1,
      bowlerId: 'wk1',
      maxOvers: 20,
      maxOversPerBowler: 4,
      playingIds,
      designatedWkId: 'wk1',
    }).valid,
    false,
  );
  // Block consecutive overs
  assert.equal(
    validateBowlingPlanAssignment({
      overs: { 1: 'b1' },
      overNumber: 2,
      bowlerId: 'b1',
      maxOvers: 20,
      maxOversPerBowler: 4,
      playingIds,
      designatedWkId: 'wk1',
    }).valid,
    false,
  );
  // Block exceeding maxOversPerBowler (4)
  assert.equal(
    validateBowlingPlanAssignment({
      overs: { 1: 'b1', 3: 'b1', 5: 'b1', 7: 'b1' },
      overNumber: 9,
      bowlerId: 'b1',
      maxOvers: 20,
      maxOversPerBowler: 4,
      playingIds,
      designatedWkId: 'wk1',
    }).valid,
    false,
  );

  // Auto-fill 10 overs with 5 bowlers (max 2/bowler)
  const makeBowler = (id: string, role: 'BOWL' | 'WK' = 'BOWL'): any => ({
    id,
    name: `Bowler ${id}`,
    role,
    nationality: 'IND',
    isOverseas: false,
    auctionSet: 'FAST_BOWLERS',
    basePriceCr: 1,
    ovr: role === 'WK' ? 75 : 80,
    eras: ['2020s'],
    abilities: [],
    bowlingStyle: role === 'WK' ? 'None' : 'Right-arm fast',
    skinTone: 'medium_tan',
    bodyBuild: 'athletic',
    publicStats: {
      matches: 10,
      runs: 100,
      strikeRate: 120,
      wickets: role === 'WK' ? 0 : 15,
      economy: role === 'WK' ? 0 : 7.5,
    },
    hiddenEngine: {
      power: 50,
      timing: 55,
      paceSkill: role === 'WK' ? 0 : 80,
      spinSkill: 40,
      deathBowling: role === 'WK' ? 0 : 78,
      wicketTaking: role === 'WK' ? 0 : 80,
      economyControl: role === 'WK' ? 0 : 76,
    },
  });
  const players = [
    makeBowler('wk1', 'WK'),
    makeBowler('b1'),
    makeBowler('b2'),
    makeBowler('b3'),
    makeBowler('b4'),
    makeBowler('b5'),
  ];
  const filled = autoFillBowlingPlan({
    playingPlayers: players,
    designatedWkId: 'wk1',
    maxOvers: 10,
    maxOversPerBowler: 2,
  });
  const counts = new Map<string, number>();
  for (let ov = 1; ov <= 10; ov++) {
    const bid = filled[ov];
    assert.ok(bid, `Over ${ov} must be assigned`);
    assert.notEqual(bid, 'wk1');
    if (ov > 1) assert.notEqual(bid, filled[ov - 1], 'No consecutive overs allowed');
    counts.set(bid, (counts.get(bid) ?? 0) + 1);
  }
  for (const [, c] of counts) {
    assert.ok(c <= 2, 'No bowler should exceed maxOversPerBowler');
  }

  // Fallback check on subbedOut bowler
  const mockInnings: any = {
    ballsBowled: 0,
    maxOvers: 10,
    maxOversPerBowler: 2,
    designatedWkId: 'wk1',
    lastBowlerId: null,
    bowlingCard: [
      { playerId: 'b1', name: 'B1', isDesignatedWk: false, subbedOut: true, oversBalls: 0 },
      { playerId: 'b2', name: 'B2', isDesignatedWk: false, subbedOut: false, oversBalls: 0 },
    ],
  };
  assert.equal(
    resolveScheduledBowlerForOver({
      innings: mockInnings,
      mode: 'PLAN',
      planOvers: { 1: 'b1' },
    }).bowlerId,
    null,
    'Subbed-out bowler must trigger manual fallback',
  );
  assert.equal(
    resolveScheduledBowlerForOver({
      innings: mockInnings,
      mode: 'PLAN',
      planOvers: { 1: 'b2' },
    }).bowlerId,
    'b2',
  );
  assert.equal(
    resolveScheduledBowlerForOver({
      innings: mockInnings,
      mode: 'MANUAL',
      planOvers: { 1: 'b2' },
    }).bowlerId,
    null,
    'Manual mode must never auto-assign',
  );
});

test('Milestone engine detects 50, 100, 3-wicket haul, triple burst, hat-trick, and maiden wicket over without duplicates', () => {
  const seen = new Set<string>();
  const baseInnings: any = {
    ballsBowled: 6,
    wickets: 3,
    currentOverWickets: 0,
    battingCard: [
      { playerId: 'bat1', name: 'Star Batter', runs: 52, balls: 30, fours: 6, sixes: 2 },
    ],
    bowlingCard: [
      { playerId: 'bwl1', name: 'Ace Pacers', wickets: 3, runsConceded: 12, oversBalls: 12 },
    ],
    overSummaries: [
      { overNumber: 2, bowlerId: 'bwl1', bowlerName: 'Ace Pacers', runs: 0, wickets: 3, fours: 0, sixes: 0, wicketDescriptions: [], balls: ['W', '0', 'W', '0', 'W', '0'] },
    ],
    events: [
      { overNumber: 2, ballInOver: 6, runs: 0, isWicket: true, batterName: 'Star Batter', bowlerName: 'Ace Pacers' },
      { overNumber: 2, ballInOver: 5, runs: 0, isWicket: true, batterName: 'Other', bowlerName: 'Ace Pacers' },
      { overNumber: 2, ballInOver: 4, runs: 0, isWicket: true, batterName: 'Third', bowlerName: 'Ace Pacers' },
    ],
  };

  const firstPass = detectNewlyTriggeredMilestones(baseInnings, 1, seen);
  const kinds = firstPass.map((m) => m.kind);
  assert.ok(kinds.includes('HAT_TRICK'));
  assert.ok(kinds.includes('MAIDEN_WICKET_OVER'));
  assert.ok(kinds.includes('TRIPLE_WICKET_BURST'));
  assert.ok(kinds.includes('THREE_WICKETS'));
  assert.ok(kinds.includes('FIFTY'));

  const mwo = firstPass.find((m) => m.kind === 'MAIDEN_WICKET_OVER');
  assert.ok(mwo);
  assert.equal(mwo.statLabel, '3/12 (2.0)');

  // Re-running with same seen set must not emit duplicates
  const secondPass = detectNewlyTriggeredMilestones(baseInnings, 1, seen);
  assert.equal(secondPass.length, 0);

  // Crossing 100 fires CENTURY
  baseInnings.battingCard[0].runs = 104;
  const thirdPass = detectNewlyTriggeredMilestones(baseInnings, 1, seen);
  assert.ok(thirdPass.some((m) => m.kind === 'CENTURY'));
});

test('Parametric character profile engine differentiates builds, preserves Chris Gayle signature cape & accessories, honors Salon overrides, syncs kits, and selects adaptive LOD', () => {
  clearCharacterProfileCache();

  // Chris Gayle iconic Universe Boss signature preset
  const gayle = resolveCharacterProfile({
    id: 'chris-gayle',
    name: 'Chris Gayle',
    role: 'BAT',
    ovr: 95,
    rank: 'S',
    skinTone: 'deep_dark',
    bodyBuild: 'muscular',
  });
  assert.equal(gayle.archetype, 'broad_shouldered');
  assert.equal(gayle.cape.style, 'universe_boss_royal');
  assert.equal(gayle.cape.source, 'LEGEND');
  assert.equal(gayle.specsStyle, 'aviator_shades');
  assert.equal(gayle.beardStyle, 'full_beard');
  assert.equal(gayle.hasGoldChain, true);
  assert.ok(gayle.metrics.shoulderHalf > 43);
  assert.ok(gayle.metrics.muscleDefinition > 0.9);

  // Differentiated physique between Chris Gayle and slender bowler
  const bowler = resolveCharacterProfile({
    id: 'thin-spinner-42',
    name: 'Aarav Rao',
    role: 'BOWL',
    ovr: 76,
    bodyBuild: 'lean',
  });
  assert.ok(gayle.metrics.shoulderHalf > bowler.metrics.shoulderHalf + 6);
  assert.ok(gayle.metrics.massIndex > bowler.metrics.massIndex);
  assert.equal(bowler.cape.style, 'none');

  // Top star OVR >= 92 earns automatic star_mantle cape
  const star = resolveCharacterProfile({
    id: 'fictional-star-99',
    name: 'Vikram Dev',
    role: 'AR',
    ovr: 93,
  });
  assert.equal(star.cape.style, 'star_mantle');
  assert.equal(star.cape.source, 'STAR_OVR');

  // Salon override takes highest priority (including long_hair, man_bun, capeStyle: 'none' or 'imperial_gold')
  const gayleNoCape = resolveCharacterProfile({
    id: 'chris-gayle',
    name: 'Chris Gayle',
    appearance: {
      hairStyle: 'man_bun',
      beardStyle: 'imperial',
      specsStyle: 'classic_frames',
      capeStyle: 'none',
    },
  });
  assert.equal(gayleNoCape.hairStyle, 'man_bun');
  assert.equal(gayleNoCape.beardStyle, 'imperial');
  assert.equal(gayleNoCape.specsStyle, 'classic_frames');
  assert.equal(gayleNoCape.cape.style, 'none');
  assert.equal(gayleNoCape.cape.source, 'CUSTOM_OVERRIDE');

  const customLongHair = resolveCharacterProfile({
    id: 'rookie-7',
    name: 'Kabir Sen',
    ovr: 68,
    appearance: {
      hairStyle: 'long_hair',
      beardStyle: 'clean',
      specsStyle: 'none',
      capeStyle: 'imperial_gold',
      accessoryGoldChain: true,
    },
  });
  assert.equal(customLongHair.hairStyle, 'long_hair');
  assert.equal(customLongHair.cape.style, 'imperial_gold');
  assert.equal(customLongHair.hasGoldChain, true);

  // Shared Jersey Studio kit sync overrides base franchise kit identically
  const baseKit = resolveAthleteKit({ previousTeam: 'RCB' });
  const studioKit = createDefaultJerseyKit('#111827', '#F5B041', '#E85D3F');
  studioKit.styleId = 'dragon';
  studioKit.prestigeGoldFoil = true;
  const syncedKit = applyJerseyKitConfigToResolvedKit(baseKit, studioKit);
  assert.equal(syncedKit.primary, '#111827');
  assert.equal(syncedKit.secondary, '#F5B041');
  assert.equal(syncedKit.trim, '#E85D3F');
  assert.equal(syncedKit.chestText, '#F5B041');

  // Adaptive LOD tiers
  assert.equal(resolveAthleteLodTier(0.68), 'LOW');
  assert.equal(resolveAthleteLodTier(0.95), 'MEDIUM');
  assert.equal(resolveAthleteLodTier(1.32), 'HIGH');
  assert.equal(resolveAthleteLodTier(0.7, true), 'HIGH');
});

test('Career Dynasty: balanced Season 1 seed, combined player+cash swap with non-negative treasury guard, 3-cycle retention & 1-2yr aging decline forecasts', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pool = generateProceduralCareerPool(90, rng);
  const seeded = seedBalancedSeason1Squad(pool, 'team_host', rng);
  assert.ok(seeded.length >= 10, 'Balanced Season 1 squad should populate role quotas');
  assert.ok(seeded.filter((s) => s.player.isOverseas).length <= 4, 'Season 1 overseas seed must stay <= 4');
  assert.ok(seeded.some((s) => s.player.role === 'WK'), 'Season 1 squad must include a WK');
  assert.ok(seeded.some((s) => s.player.role === 'BAT'), 'Season 1 squad must include a BAT');
  assert.ok(seeded.some((s) => s.player.role === 'BOWL'), 'Season 1 squad must include a BOWL');

  const rivalSeed = seedBalancedSeason1Squad(
    pool.filter((p) => !seeded.some((s) => s.player.id === p.id)),
    'team_bot_1',
    rng,
  );
  const franchises: Franchise[] = [
    {
      id: 'team_host',
      name: 'Alpha Kings',
      shortCode: 'ALK',
      isHost: true,
      isBot: false,
      accentHex: '#F5B041',
      purseRemainingCr: 50,
      squad: seeded,
      captainId: seeded[0].player.id,
    },
    {
      id: 'team_bot_1',
      name: 'Beta Royals',
      shortCode: 'BTR',
      isHost: false,
      isBot: true,
      accentHex: '#38BDF8',
      purseRemainingCr: 50,
      squad: rivalSeed,
      captainId: rivalSeed[0].player.id,
    },
  ];
  const dynasty = createInitialCareerDynastyState({
    franchiseName: 'Alpha Kings',
    primaryHex: '#F5B041',
    secondaryHex: '#111827',
    homeStadiumName: 'Alpha Arena',
  });
  const outgoing = seeded.find((s) => s.player.role !== 'WK')!.player;
  const incoming = rivalSeed[0].player;

  // Reject cash exceeding treasury (strict non-negative balance check)
  const overBudgetPreview = computeOffBooksSwapPreview({
    state: dynasty,
    franchises,
    userFranchiseId: 'team_host',
    targetFranchiseId: 'team_bot_1',
    targetPlayerId: incoming.id,
    outgoingPlayerId: outgoing.id,
    treasuryCashPaidCr: dynasty.clubTreasuryCr + 50,
  });
  assert.equal(overBudgetPreview.valid, false);
  assert.equal(overBudgetPreview.treasurySolvent, false);

  // Combined player-for-player + INR cash trade succeeds atomically
  const validSwap = executeOffBooksSwap({
    state: dynasty,
    franchises,
    userFranchiseId: 'team_host',
    targetFranchiseId: 'team_bot_1',
    targetPlayerId: incoming.id,
    outgoingPlayerId: outgoing.id,
    treasuryCashPaidCr: 3.5,
  });
  assert.equal(validSwap.ok, true);
  assert.ok(validSwap.state.clubTreasuryCr >= 0);
  const nextUser = validSwap.franchises.find((f) => f.id === 'team_host')!;
  const nextRival = validSwap.franchises.find((f) => f.id === 'team_bot_1')!;
  assert.ok(nextUser.squad.some((s) => s.player.id === incoming.id));
  assert.ok(!nextUser.squad.some((s) => s.player.id === outgoing.id));
  assert.ok(nextRival.squad.some((s) => s.player.id === outgoing.id));

  // Pure player-for-player swap (₹0 Cr) works cleanly
  const pureSwap = executeOffBooksSwap({
    state: validSwap.state,
    franchises: validSwap.franchises,
    userFranchiseId: 'team_host',
    targetFranchiseId: 'team_bot_1',
    targetPlayerId: outgoing.id,
    outgoingPlayerId: incoming.id,
    treasuryCashPaidCr: 0,
  });
  assert.equal(pureSwap.ok, true);
  assert.equal(pureSwap.state.clubTreasuryCr, validSwap.state.clubTreasuryCr);

  // 3-cycle retention & Mega Auction every 3rd season
  const s3Retention = evaluateCycleRetentionStatus(
    3,
    nextUser.squad.map((s, idx) =>
      idx === 0 ? { ...s, player: { ...s.player, cycleRetentionCount: 3 } } : s,
    ),
  );
  assert.equal(s3Retention.isMegaAuctionSeason, true);
  assert.equal(s3Retention.mandatoryReleaseCount >= 1, true);
  const s2Retention = evaluateCycleRetentionStatus(2, nextUser.squad);
  assert.equal(s2Retention.isMegaAuctionSeason, false);
  assert.equal(s2Retention.seasonsUntilMegaAuction, 1);

  // Aging decline projections (1-2 seasons) for 36yo bowler
  const veteran = { ...seeded[0].player, age: 36, role: 'BOWL' as const, ovr: 86, currentFranchiseOVR: 86, retirementAge: 39 };
  const forecasts = getRetirementForecasts([veteran]);
  assert.equal(forecasts.length, 1);
  assert.ok(forecasts[0].projectedOvrNextSeason < forecasts[0].ovr);
  assert.ok(forecasts[0].projectedOvrTwoSeasons < forecasts[0].projectedOvrNextSeason);
});

test('Quick Mode Batch Auction: 18-player pool, committed-purse overbid guard, live bot counter-bids, atomic finalize & next batch', () => {
  const pool = generateProceduralCareerPool(80, () => 0.44);
  const teams: Franchise[] = ['A', 'B', 'C', 'D'].map((code, idx) => ({
    id: `qteam_${idx}`,
    name: `Club ${code}`,
    shortCode: `C${code}`,
    isHost: idx === 0,
    isBot: idx !== 0,
    accentHex: '#F5B041',
    purseRemainingCr: 100,
    squad: [],
    captainId: null,
  }));

  let batch = createQuickModeSession({
    pool,
    allFranchises: teams,
    difficulty: 'PRO',
    rulesPreset: 'STANDARD',
    batchSize: 18,
    rng: () => 0.15,
  });
  assert.equal(batch.lots.length, 18);
  assert.equal(batch.finalized, false);

  const userTeamId = batch.userFranchiseId;
  const startingPurse = batch.franchises.find((f) => f.id === userTeamId)!.purseRemainingCr;

  // Bid on first lot reserves committed purse
  const firstLot = batch.lots[0];
  const bid1 = placeBatchBid(batch, firstLot.lotId, userTeamId);
  assert.equal(bid1.ok, true);
  batch = bid1.state;
  const committed = computeCommittedPurseCr(batch, userTeamId);
  assert.equal(committed, firstLot.basePriceCr);
  assert.equal(getAvailablePurseCr(batch, userTeamId), Number((startingPurse - committed).toFixed(2)));

  // Overbid guard blocks a custom bid exceeding uncommitted purse
  const overbid = placeBatchBid(batch, batch.lots[1].lotId, userTeamId, 500);
  assert.equal(overbid.ok, false);

  // Live bot tick decreases countdown & places competing bids
  const preCountdown = batch.countdownSec;
  const ticked = tickBatchAuction(batch, 2, () => 0.1);
  assert.ok(ticked.countdownSec <= preCountdown);
  batch = ticked;

  // Finalize atomically awards winning lots and deducts purses
  const finalized = finalizeBatchAuction(batch);
  assert.equal(finalized.finalized, true);
  assert.ok(finalized.lots.every((l) => l.status === 'WON' || l.status === 'UNSOLD'));
  assert.ok(finalized.wonInLastBatch.length >= 1);

  // Launch next batch pool
  const nextRes = launchNextBatchPool(finalized, 18, () => 0.3);
  assert.equal(nextRes.ok, true);
  assert.equal(nextRes.state.batchNumber, 2);
  assert.equal(nextRes.state.finalized, false);
  assert.ok(nextRes.state.lots.length >= 15);
});

test('Instant Quick Mode creates random 4-team league with balanced non-overlapping squads & Career Dynasty Season 1 stays 100% procedural', () => {
  let seed = 4242;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const pool = getBasePlayers();
  const allFranchises: Franchise[] = [
    'Mumbai Indians',
    'Chennai Super Kings',
    'Royal Challengers Bengaluru',
    'Kolkata Knight Riders',
    'Sunrisers Hyderabad',
    'Rajasthan Royals',
  ].map((name, idx) => ({
    id: `inst_team_${idx}`,
    name,
    shortCode: `T${idx}`,
    isHost: idx === 0,
    isBot: idx !== 0,
    accentHex: '#F5B041',
    purseRemainingCr: 100,
    squad: [],
    captainId: null,
  }));

  const instant = createInstantQuickModeTournament({
    pool,
    allFranchises,
    rng: seededRng,
  });

  assert.equal(instant.franchises.length, 4);
  assert.equal(instant.franchises.filter((f) => f.isHost).length, 1);
  assert.equal(instant.franchises.filter((f) => f.isBot).length, 3);
  assert.equal(instant.franchises.find((f) => f.isHost)?.id, instant.userFranchiseId);
  assert.ok(['CASUAL', 'STANDARD', 'PRO'].includes(instant.assignedDifficulty));
  assert.ok(['STANDARD', 'BLITZ', 'SUPER_REALISTIC'].includes(instant.assignedRulesPreset));
  assert.ok(instant.fixtures.length > 0);
  assert.equal(instant.config.totalTeams, 4);

  const seenPlayerIds = new Set<string>();
  for (const team of instant.franchises) {
    assert.ok(team.squad.length >= 11, `Team ${team.shortCode} should have >= 11 players`);
    assert.ok(Boolean(team.captainId), `Team ${team.shortCode} should have an auto-assigned captain`);
    const overseasCount = team.squad.filter((s) => s.player.isOverseas).length;
    assert.ok(overseasCount <= 4, `Team ${team.shortCode} overseas count ${overseasCount} exceeds 4`);
    for (const slot of team.squad) {
      assert.equal(seenPlayerIds.has(slot.player.id), false, `Player ${slot.player.name} duplicated across squads`);
      seenPlayerIds.add(slot.player.id);
    }
  }

  // Verify Career Dynasty Season 1 procedural pool contains zero banned real IPL names
  const bannedNames = new Set([
    'virat kohli',
    'rohit sharma',
    'ms dhoni',
    'david warner',
    'lasith malinga',
  ]);
  const proceduralPool = generateProceduralCareerPool(100, seededRng);
  assert.equal(proceduralPool.length, 100);
  for (const p of proceduralPool) {
    assert.equal(
      bannedNames.has(p.name.trim().toLowerCase()),
      false,
      `Real IPL player leaked into Career Dynasty pool: ${p.name}`,
    );
  }
  const s1Squad = seedBalancedSeason1Squad(proceduralPool, 'dynasty_host', seededRng);
  assert.equal(s1Squad.length, 12);
  for (const slot of s1Squad) {
    assert.equal(bannedNames.has(slot.player.name.trim().toLowerCase()), false);
  }
});

test('Career Dynasty v1.3.00+: Anchor Stars, 4→6→8 Expansion Waves, ₹21/₹18 Cr Mega Slabs, Youth Regens (18–20), Training Facility & S16 Closing Ceremony', () => {
  let s = 1337;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };

  // 1. Season 1 initial squad: 12 players = 2 Anchor Stars + 10 default-tier depth
  const pool = generateProceduralCareerPool(100, rng);
  const s1 = seedBalancedSeason1Squad(pool, 'dyn_host', rng);
  assert.equal(s1.length, 12);
  const anchors = s1.filter((slot) => slot.player.isAnchorStar);
  const depth = s1.filter((slot) => !slot.player.isAnchorStar);
  assert.equal(anchors.length, 2, 'Season 1 squad must have exactly 2 procedural Anchor Stars');
  assert.equal(depth.length, 10, 'Season 1 squad must have exactly 10 default-tier depth players');
  for (const a of anchors) {
    assert.ok((a.player.ovr ?? 0) >= 86, 'Anchor Stars must have high OVR (>=86)');
    assert.ok((a.player.anchorTraits?.length ?? 0) >= 1, 'Anchor Stars must have tactical/leadership traits');
  }
  for (const d of depth) {
    assert.ok((d.player.ovr ?? 0) <= 72, 'Default-tier depth players must stay <=72 OVR');
  }

  // 2. Expansion waves: S3 (4→6), S6 (6→8), none otherwise
  assert.equal(getDynastyExpansionWaveForSeason(2), null);
  assert.deepEqual(getDynastyExpansionWaveForSeason(3)?.targetTotal, 6);
  assert.deepEqual(getDynastyExpansionWaveForSeason(6)?.targetTotal, 8);
  assert.equal(getDynastyExpansionWaveForSeason(9), null);

  const initial4: Franchise[] = ['A', 'B', 'C', 'D'].map((c, idx) => ({
    id: `exp_base_${idx}`,
    name: `City${c} Kings`,
    shortCode: `C${c}`,
    isHost: idx === 0,
    isBot: idx !== 0,
    accentHex: '#F5B041',
    purseRemainingCr: 100,
    squad: s1,
    captainId: s1[0].player.id,
  }));
  const wave1 = createProceduralExpansionFranchises(initial4, 2, 3, rng);
  assert.equal(wave1.length, 2);
  assert.equal(wave1[0].purseRemainingCr, DYNASTY_MEGA_PURSE_CAP_CR);
  const league6 = [...initial4, ...wave1];
  const wave2 = createProceduralExpansionFranchises(league6, 2, 6, rng);
  assert.equal(wave2.length, 2);
  assert.equal([...league6, ...wave2].length, 8);

  // 3. Fixed Mega Auction retention slabs: Slot 1 = ₹21 Cr, Slots 2–6 = ₹18 Cr under strict ₹100 Cr cap
  assert.equal(calculateDynastyRetentionSlabCr(0), 21);
  assert.equal(calculateDynastyRetentionSlabCr(1), 18);
  assert.equal(calculateDynastyRetentionSlabCr(5), 18);
  const keep4 = validateDynastyMegaRetentions(s1.slice(0, 4).map((x) => x.player.id), s1);
  assert.equal(keep4.valid, true);
  assert.equal(keep4.totalCostCr, 75);
  assert.equal(keep4.remainingPurseCr, 25);
  const keep5 = validateDynastyMegaRetentions(s1.slice(0, 5).map((x) => x.player.id), s1);
  assert.equal(keep5.valid, true);
  assert.equal(keep5.totalCostCr, 93);
  assert.equal(keep5.remainingPurseCr, 7);
  const keep6 = validateDynastyMegaRetentions(s1.slice(0, 6).map((x) => x.player.id), s1);
  assert.equal(keep6.valid, false, '6 players at ₹21 + 5×₹18 = ₹111 Cr must be blocked by ₹100 Cr cap');

  // 4. Annual Youth Regens (ages 18–20) scaled by Scouting Network Tier
  const lowRegens = generateAnnualYouthRegenBatch({ seasonNumber: 2, scoutingTier: 1, count: 16, rng });
  const highRegens = generateAnnualYouthRegenBatch({ seasonNumber: 2, scoutingTier: 5, count: 16, rng });
  assert.equal(lowRegens.length, 16);
  for (const r of [...lowRegens, ...highRegens]) {
    assert.ok((r.age ?? 0) >= 18 && (r.age ?? 0) <= 20, `Regen age ${r.age} must be 18–20`);
    assert.ok((r.potentialCeiling ?? 0) > (r.ovr ?? 0));
  }
  const avgLowOvr = lowRegens.reduce((sum, r) => sum + (r.ovr ?? 0), 0) / lowRegens.length;
  const avgHighOvr = highRegens.reduce((sum, r) => sum + (r.ovr ?? 0), 0) / highRegens.length;
  assert.ok(avgHighOvr > avgLowOvr, 'Scouting Tier 5 regens must average higher OVR than Tier 1');

  // 5. Streamlined Training Facility upgrade
  const dynasty = createInitialCareerDynastyState({
    franchiseName: 'Test Titans',
    primaryHex: '#0B1F3A',
    secondaryHex: '#F5B041',
  });
  const upgraded = upgradeTrainingFacility(dynasty, false);
  assert.equal(upgraded.ok, true);
  assert.equal(upgraded.state.trainingFacilityTier, 2);
  assert.equal(upgraded.state.coaching.headCoachTier, 2);
  assert.equal(upgraded.state.coaching.battingCoachTier, 2);

  // 6. Season 16 Closing Ceremony & Player Loyalty Index summary
  const summary = buildSeason16ClosingSummary({
    state: {
      ...upgraded.state,
      seasonNumber: DYNASTY_MAX_SEASONS,
      titlesWon: 4,
      expansionWavesCompleted: [3, 6],
      careerPlayerTotals: {
        p_star: {
          playerId: 'p_star',
          playerName: 'Aarav Rao',
          role: 'BAT',
          jerseyNumber: 18,
          matches: 180,
          runs: 6420,
          wickets: 4,
          seasonsWithUserClub: 14,
          isRetired: true,
        },
      },
    },
    userFranchise: initial4[0],
    finalBoardGrade: 'A+',
  });
  assert.equal(summary.titlesWon, 4);
  assert.equal(summary.leagueGrowthLabel, '4 → 6 → 8 Franchises');
  assert.equal(summary.topRunScorers[0].playerName, 'Aarav Rao');
  assert.equal(summary.loyaltyLeaderboard[0].seasonsWithUserClub, 14);
});

test('v1.3.00+ Obsidian Venom flagship default kit: unlocked Black & Emerald Green with Matte Gold trim and crisp white numbers', () => {
  const defaultKit = createDefaultJerseyKit();
  assert.equal(defaultKit.paletteId, 'obsidian_venom');
  assert.equal(defaultKit.primaryHex, '#0B0B0D');
  assert.equal(defaultKit.secondaryHex, '#047857');
  assert.equal(defaultKit.accentHex, '#D4AF37');
  assert.equal(defaultKit.styleId, 'apex_chevron');
  assert.equal(defaultKit.materialId, 'micro_perforated');
  assert.equal(defaultKit.fontId, 'athletic_block');
  assert.equal(defaultKit.trimId, 'angled_chevron');
  assert.ok(defaultKit.unlockedStyleIds.includes('apex_chevron'));
  assert.ok(defaultKit.unlockedMaterialIds.includes('micro_perforated'));
  assert.ok(defaultKit.unlockedFontIds.includes('athletic_block'));
  assert.ok(defaultKit.unlockedTrimIds.includes('angled_chevron'));

  const baseKit = resolveAthleteKit({ previousTeam: 'CSK' });
  const venomResolved = applyJerseyKitConfigToResolvedKit(baseKit, defaultKit);
  assert.equal(venomResolved.primary, '#0B0B0D');
  assert.equal(venomResolved.secondary, '#047857');
  assert.equal(venomResolved.trim, '#D4AF37');
  assert.equal(venomResolved.collar, '#D4AF37');
  assert.equal(venomResolved.chestText, '#FFFFFF');
  assert.equal(venomResolved.shoeAccent, '#10B981');
  assert.equal(JERSEY_COLOR_PALETTES[0].id, 'obsidian_venom');
  assert.ok(JERSEY_COLOR_PALETTES[0].contrastRatio >= 4.5);
});

test('v1.3.00+ real cricket physics: turf surface profiles, Magnus swing, seam/spin bite, and multi-bounce outfield drag', () => {
  const hardTurf = getPitchById('wankhede'); // pace & bounce
  const drySpin = getPitchById('chepauk'); // dry spinning track
  const dampSeam = getPitchById('lords'); // seam & swing track

  const pHard = resolveTurfSurfaceProfile({
    ...hardTurf,
    paceBounce: 82,
    spinTurn: 42,
    battingFlatness: 84,
    outfieldSpeed: 88,
    pitchType: 'BATTING_PARADISE',
    dewChasingBonus: false,
  });
  const pSpin = resolveTurfSurfaceProfile({
    ...drySpin,
    paceBounce: 48,
    spinTurn: 84,
    battingFlatness: 52,
    outfieldSpeed: 68,
    pitchType: 'BOWLER_FRIENDLY',
    dewChasingBonus: false,
  });
  const pSeam = resolveTurfSurfaceProfile({
    ...dampSeam,
    paceBounce: 72,
    spinTurn: 44,
    battingFlatness: 48,
    outfieldSpeed: 54,
    pitchType: 'BOWLER_FRIENDLY',
    dewChasingBonus: true,
  });

  assert.equal(pHard.id, 'HARD_TURF');
  assert.equal(pSpin.id, 'DRY_SPIN');
  assert.equal(pSeam.id, 'DAMP_SEAM');
  assert.ok(pHard.restitution > pSpin.restitution, 'Hard turf bounces higher than dry spinning track');
  assert.ok(pSpin.spinBiteMult > pHard.spinBiteMult, 'Dry spinning track grips spin sharply');
  assert.ok(pSeam.seamDeviationMult > pHard.seamDeviationMult, 'Damp seam track amplifies seam deviation');
  assert.ok(pSeam.outfieldDrag > pHard.outfieldDrag, 'Damp outfield slows ball more than fast hard turf');

  const spinFlight = simulateDeliveryFlight({
    pitch: { ...drySpin, paceBounce: 48, spinTurn: 84, pitchType: 'BOWLER_FRIENDLY' },
    deliveryType: 'STOCK_SPIN',
    swingDirDeg: 18,
    targetX: 0.25,
    targetY01: 0.42,
    startX: 120,
    startY: 80,
    bounceX: 150,
    bounceY: 200,
    endX: 165,
    endY: 290,
  });
  const hardSeamFlight = simulateDeliveryFlight({
    pitch: { ...hardTurf, paceBounce: 84, spinTurn: 38, pitchType: 'BATTING_PARADISE', dewChasingBonus: false },
    deliveryType: 'BOUNCER',
    swingDirDeg: 18,
    targetX: 0.1,
    targetY01: 0.85,
    startX: 120,
    startY: 80,
    bounceX: 140,
    bounceY: 160,
    endX: 150,
    endY: 290,
  });

  assert.equal(spinFlight.points.length, 13);
  assert.ok(Math.abs(spinFlight.lateralDeviationPx) > 10, 'Spinners deviate meaningfully post-bounce');
  assert.ok(hardSeamFlight.bounceHeightPx > spinFlight.bounceHeightPx, 'Bouncer on hard turf climbs higher');

  const hardBounces = simulateOutfieldBounces({
    startX: 0,
    startY: 0.24,
    landingX: 0.72,
    landingY: -0.58,
    peakHeight: 28,
    pitch: { ...hardTurf, outfieldSpeed: 90, paceBounce: 80, dewChasingBonus: false },
  });
  assert.ok(hardBounces.length >= 6);
  assert.ok(hardBounces[1].heightZ > hardBounces[3].heightZ, 'Each subsequent bounce loses vertical energy');
  assert.equal(hardBounces[hardBounces.length - 1].heightZ, 0);
});

test('v1.3.00+ bat-ball collision zones, contextual AI batter, relay throws, and body/face variety', () => {
  const middle = resolveBatBallContact({
    powerMode: 'LOFT',
    timingQuality: 0.92,
    timingDeltaMs: 0,
    shotAngleDeg: 15,
    deliverySpeedKmh: 140,
    bounceHeightPx: 12,
    batterPower: 86,
  });
  const outerEdge = resolveBatBallContact({
    powerMode: 'STROKE',
    timingQuality: 0.42,
    timingDeltaMs: 36,
    shotAngleDeg: 15,
    deliverySpeedKmh: 140,
    bounceHeightPx: 12,
    batterPower: 86,
  });
  const toeShot = resolveBatBallContact({
    powerMode: 'STROKE',
    timingQuality: 0.5,
    timingDeltaMs: 4,
    shotAngleDeg: 0,
    deliverySpeedKmh: 142,
    bounceHeightPx: 6,
    batterPower: 78,
  });

  assert.equal(middle.contactZone, 'MIDDLE');
  assert.equal(outerEdge.contactZone, 'OUTER_EDGE');
  assert.equal(toeShot.contactZone, 'TOE');
  assert.ok(middle.exitVelocityKmh > outerEdge.exitVelocityKmh, 'Middle contact exits faster than outer edge');
  assert.ok(middle.exitVelocityKmh > toeShot.exitVelocityKmh, 'Middle contact exits faster than toe mishit');
  assert.ok(outerEdge.deflectionAngleDeg > 0, 'Late outer edge deflects off-side');

  // Contextual AI batter reads rapid yorker vs wide gap
  const balancedPlacements = getFieldPlacements('BALANCED', 'OVER');
  const againstYorker = evaluateContextualAiBatterShot({
    deliverySpeedKmh: 148,
    deliveryType: 'YORKER',
    targetX: 0.0,
    targetY01: 0.08,
    fieldPlacements: balancedPlacements,
    ballsRemaining: 24,
    requiredRunRate: 7.5,
    batterPower: 76,
    batterTechnique: 82,
    rng: () => 0.5,
  });
  assert.equal(againstYorker.powerMode, 'DEFENSIVE');

  const againstBouncer = evaluateContextualAiBatterShot({
    deliverySpeedKmh: 136,
    deliveryType: 'BOUNCER',
    targetX: -0.35,
    targetY01: 0.85,
    fieldPlacements: balancedPlacements,
    ballsRemaining: 12,
    requiredRunRate: 11.2,
    batterPower: 88,
    batterTechnique: 76,
    rng: () => 0.5,
  });
  assert.equal(againstBouncer.powerMode, 'LOFT');
  assert.ok(Math.abs(againstBouncer.targetAngleDeg) >= 60, 'AI hooks/pulls short balls wide of straight field');

  // Deep outfield hit generates multi-bounce waypoints + cutoff relay throw
  let seed = 777;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const deepPlan = simulateBallTrajectoryAndFielding({
    outcome: '3',
    shotAngleDeg: 36,
    powerMode: 'STROKE',
    timingQuality: 0.86,
    presetId: 'BALANCED',
    rng,
  });
  assert.ok(deepPlan.contact && deepPlan.bouncePoints && deepPlan.bouncePoints.length >= 6);
  assert.ok((deepPlan.exitVelocityKmh ?? 0) > 80);
  if (deepPlan.relayPoint) {
    assert.equal(deepPlan.fielderAction, 'RELAY_THROW');
    assert.ok(typeof deepPlan.relayFielderIdx === 'number' && deepPlan.relayFielderIdx >= 0);
  }

  // Distinct character builds & facial anatomy across roster archetypes
  const slenderProfile = resolveCharacterProfile({ id: 'p_slender', name: 'Lean Sprinter', role: 'BOWL', ovr: 78, bodyBuild: 'lean' });
  const broadProfile = resolveCharacterProfile({ id: 'p_broad', name: 'Power Finisher', role: 'BAT', ovr: 92, bodyBuild: 'muscular' });
  assert.notEqual(slenderProfile.archetype, broadProfile.archetype);
  assert.ok(broadProfile.metrics.shoulderHalf > slenderProfile.metrics.shoulderHalf, 'Muscular build has wider shoulders');
  assert.ok(broadProfile.metrics.massIndex > slenderProfile.metrics.massIndex, 'Muscular build has higher mass index');
  assert.notEqual(slenderProfile.face.jawWidthRatio, broadProfile.face.jawWidthRatio);
});

test('v1.3.00+ chemistry engine, phase archetype matchups, telemetry, dew interception, and milestone celebration kinematics', () => {
  const dryVenue = { ...getPitchById('chepauk'), spinTurn: 80, paceBounce: 52, dewChasingBonus: false };
  const dewVenue = { ...getPitchById('wankhede'), spinTurn: 48, paceBounce: 78, dewChasingBonus: true };

  // 1. Chemistry wear increases from Inn 1 Ov 2 -> Inn 2 Ov 16; dew lowers ball friction
  const earlyDry = computeMatchChemistry({ pitch: dryVenue, inningsNumber: 1, oversCompleted: 2, maxOvers: 20 });
  const lateDry = computeMatchChemistry({ pitch: dryVenue, inningsNumber: 2, oversCompleted: 16, maxOvers: 20, bowlerOversBalls: 18 });
  const lateDew = computeMatchChemistry({ pitch: dewVenue, inningsNumber: 2, oversCompleted: 16, maxOvers: 20, bowlerOversBalls: 18 });

  assert.ok(lateDry.wear > earlyDry.wear, 'Pitch wear progresses across overs and innings');
  assert.ok(lateDry.pitchCrackOpacity > earlyDry.pitchCrackOpacity, 'Hairline cracks emerge on worn dry strip');
  assert.ok(lateDew.dewLevel > earlyDry.dewLevel, 'Evening chase dew builds up in innings 2');
  assert.ok(lateDew.ballFrictionCoef < earlyDry.ballFrictionCoef, 'Dew reduces outfield ball friction');

  // 2. Phase-aware archetype matchups
  const spinner = { id: 'sp1', name: 'Ash Spinner', role: 'BOWL' as const, bowlingStyle: 'SPIN' as const, ovr: 86 };
  const finisher = { id: 'fin1', name: 'Big Finisher', role: 'BAT' as const, ovr: 88, attributes: { consistency: 80, strikeTempo: 84, boundaryHit: 90 } };
  const pacer = { id: 'pc1', name: 'Express Quick', role: 'BOWL' as const, bowlingStyle: 'PACE' as const, ovr: 87, attributes: { consistency: 78, strikeTempo: 40, boundaryHit: 30 } };

  const midSpinMatchup = resolveArchetypeMatchup({ batter: finisher, bowler: spinner, overNumber: 10, maxOvers: 20, chemistry: { ...lateDry, dewLevel: 0.1 } });
  const deathFinisherMatchup = resolveArchetypeMatchup({ batter: finisher, bowler: pacer, overNumber: 18, maxOvers: 20, chemistry: lateDew });
  assert.equal(midSpinMatchup.phase, 'MID');
  assert.equal(deathFinisherMatchup.phase, 'DEATH');
  assert.ok(midSpinMatchup.wicketBiasMult > 1.0, 'Worn dry middle overs boost spin wicket threat');
  assert.ok(deathFinisherMatchup.runBiasMult > 1.0, 'Finisher gains run bias in death overs');

  // 3. Spin-Speed Telemetry strictly coupled to chemistry & fatigue
  const spinTelemetry = computeDeliveryTelemetry({ bowler: spinner, deliveryType: 'STOCK_SPIN', chemistry: lateDry, matchupLabel: midSpinMatchup.matchupLabel });
  const freshPaceTelemetry = computeDeliveryTelemetry({ bowler: pacer, deliveryType: 'OUTSWINGER', chemistry: earlyDry });
  const tiredPaceTelemetry = computeDeliveryTelemetry({ bowler: pacer, deliveryType: 'OUTSWINGER', chemistry: { ...lateDew, bowlerFatigue: 0.72 } });
  assert.ok(spinTelemetry.rpm >= 1600, 'Spin delivery generates authentic high RPM');
  assert.ok(freshPaceTelemetry.speedKmh > tiredPaceTelemetry.speedKmh, 'Fatigued bowler loses velocity');
  assert.equal(spinTelemetry.movementKind, 'Turn');
  assert.equal(freshPaceTelemetry.movementKind, 'Swing');

  // 4. Kinematics-based dew-aware interception solver
  const dryIntercept = solveKinematicInterception({ fielderX: 0.25, fielderY: -0.3, targetX: 0.65, targetY: -0.5, exitVelocityKmh: 118, dewLevel: 0 });
  const wetIntercept = solveKinematicInterception({ fielderX: 0.25, fielderY: -0.3, targetX: 0.65, targetY: -0.5, exitVelocityKmh: 118, dewLevel: 0.85 });
  assert.ok(wetIntercept.pursuitDistance >= dryIntercept.pursuitDistance, 'Wet dew stretches ball skid and pursuit distance');
  assert.ok(wetIntercept.dewFrictionFactor < dryIntercept.dewFrictionFactor);
  assert.ok(dryIntercept.arcCurvature > 0, 'High-speed pursuit uses a curved interception arc');

  // 5. Milestone Celebration Kinematics (2.6s ease in -> hold -> ease out)
  const fiftyState = createCelebrationFromMilestone(
    { dedupeKey: '50_1_p1', kind: 'FIFTY', playerId: 'p1', playerName: 'Test Batter', headline: '50!', subline: '', statLabel: '50*', isWicketMilestone: false },
    1000,
  );
  const threeWState = createCelebrationFromMilestone(
    { dedupeKey: '3w_1_b1', kind: 'THREE_WICKETS', playerId: 'b1', playerName: 'Test Bowler', headline: '3W!', subline: '', statLabel: '3/18', isWicketMilestone: true },
    1000,
  );
  assert.equal(fiftyState?.kind, 'BAT_RAISE_50');
  assert.equal(fiftyState?.role, 'STRIKER');
  assert.equal(threeWState?.kind, 'BALL_RAISE_3W');
  assert.equal(threeWState?.role, 'BOWLER');
  assert.equal(fiftyState?.durationMs, CELEBRATION_DURATION_MS);

  const rampIn = evaluateCelebrationPoseBlend(fiftyState, 1175);
  const hold = evaluateCelebrationPoseBlend(fiftyState, 2200);
  const rampOut = evaluateCelebrationPoseBlend(fiftyState, 3425);
  const done = evaluateCelebrationPoseBlend(fiftyState, 3700);

  assert.equal(rampIn.phase, 'RAMP_IN');
  assert.ok(rampIn.blend > 0 && rampIn.blend < 1);
  assert.equal(hold.phase, 'HOLD');
  assert.equal(hold.blend, 1);
  assert.ok(hold.clothEnergy > 0.85, 'Cloth ripples stay energized during celebration hold');
  assert.ok(hold.shoulderTension > 0.65, 'Shoulder tension rises while raising bat');
  assert.equal(rampOut.phase, 'RAMP_OUT');
  assert.ok(rampOut.blend > 0 && rampOut.blend < 1);
  assert.equal(done.phase, 'DONE');
  assert.equal(done.active, false);
});

test('v1.3.00+ Auction Mode Selector: typed enum, rulebook binding, Freestyle clamping, and 6-slot persistence', async () => {
  const {
    AUCTION_MODES,
    AUCTION_MODE_LABELS,
    DEFAULT_FREESTYLE_RULES,
    GAME_MODES,
    auctionModeToGameModeId,
    gameModeIdToAuctionMode,
    normalizeFreestyleRules,
    resolveModeSpec,
  } = await import('./types');
  const {
    AUCTION_MODE_PREFS_KEY,
    MAX_SAVE_SLOTS,
    SAVE_SLOTS_STORAGE_KEY,
    loadAuctionModePrefs,
    saveAuctionModePrefs,
  } = await import('../utils/saveSlots');

  // 1. Enum values, labels, and bi-directional mapping
  assert.deepEqual([...AUCTION_MODES], ['blitz', 'standard', 'super_realistic', 'freestyle']);
  assert.equal(AUCTION_MODE_LABELS.blitz, 'Blitz');
  assert.equal(AUCTION_MODE_LABELS.standard, 'Standard');
  assert.equal(AUCTION_MODE_LABELS.super_realistic, 'Super Realistic');
  assert.equal(AUCTION_MODE_LABELS.freestyle, 'Freestyle');

  for (const mode of AUCTION_MODES) {
    const gameId = auctionModeToGameModeId(mode);
    assert.equal(gameModeIdToAuctionMode(gameId), mode);
  }

  // 2. Direct binding to existing rulebook constants (zero duplicated math)
  const baseCfg = makeBlitzTestConfig();
  assert.equal(resolveModeSpec({ ...baseCfg, mode: 'BLITZ' }), GAME_MODES.BLITZ);
  assert.equal(resolveModeSpec({ ...baseCfg, mode: 'STANDARD' }), GAME_MODES.STANDARD);
  assert.equal(resolveModeSpec({ ...baseCfg, mode: 'SUPER_REALISTIC' }), GAME_MODES.SUPER_REALISTIC);

  // 3. Freestyle normalization clamping invariants & flow flags
  const clamped = normalizeFreestyleRules({
    purseCr: 500,
    minSquadSize: 20,
    maxSquadSize: 12,
    playingCount: 25,
    maxOverseasSquad: 30,
    maxOverseasPlaying: 20,
    oversPerInnings: 10,
    maxOversPerBowler: 18,
    bidTimerSeconds: 60,
    unlimitedTimer: true,
    retentionsEnabled: false,
    rtmEnabled: true,
    acceleratedBidding: false,
    dynamicAiBidding: false,
  });
  assert.equal(clamped.purseCr, 250);
  assert.equal(clamped.maxSquadSize, clamped.minSquadSize);
  assert.ok(clamped.playingCount <= clamped.minSquadSize);
  assert.ok(clamped.maxOverseasPlaying <= Math.min(clamped.playingCount, clamped.maxOverseasSquad));
  assert.equal(clamped.maxOversPerBowler, 10);
  assert.equal(clamped.bidTimerSeconds, 30);
  assert.equal(clamped.unlimitedTimer, true);
  assert.equal(clamped.retentionsEnabled, false);
  assert.equal(clamped.rtmEnabled, true);
  assert.equal(clamped.acceleratedBidding, false);
  assert.equal(clamped.dynamicAiBidding, false);

  const customSpec = resolveModeSpec({
    ...baseCfg,
    mode: 'FREESTYLE',
    customRules: clamped,
  });
  assert.equal(customSpec.startingPurseCr, 250);
  assert.equal(customSpec.unlimitedTimer, true);
  assert.equal(customSpec.retentionsEnabled, false);
  assert.equal(customSpec.rtmEnabled, true);
  assert.equal(customSpec.acceleratedBidding, false);
  assert.equal(customSpec.dynamicAiBidding, false);

  // 4. All 6 save slots + local preference persistence
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  assert.equal(MAX_SAVE_SLOTS, 6);
  const initialPrefs = loadAuctionModePrefs(1, mockStorage);
  assert.equal(initialPrefs.selectedAuctionMode, 'blitz');
  assert.equal(initialPrefs.freestyleConfig.purseCr, DEFAULT_FREESTYLE_RULES.purseCr);

  const seededSlots = Array.from({ length: MAX_SAVE_SLOTS }, (_, idx) => ({
    slotNumber: (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6,
    franchiseName: `Club ${idx + 1}`,
    franchiseShortCode: `C${idx + 1}`,
    franchiseAccentHex: '#F5B82E',
    gameModeLabel: 'Blitz Mode',
    currentYear: 1,
    maxYears: 3,
    phaseLabel: 'Auction',
    savedAtIso: '2026-12-29T00:00:00.000Z',
    session: {
      route: 'HOME',
      config: { ...baseCfg, mode: 'BLITZ' },
    },
  }));
  store.set(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(seededSlots));

  const modeCycle = ['blitz', 'standard', 'super_realistic', 'freestyle', 'freestyle', 'blitz'] as const;
  for (let s = 1; s <= MAX_SAVE_SLOTS; s++) {
    const slot = s as 1 | 2 | 3 | 4 | 5 | 6;
    const saved = saveAuctionModePrefs(
      modeCycle[s - 1],
      { ...DEFAULT_FREESTYLE_RULES, purseCr: 80 + s * 10, unlimitedTimer: s % 2 === 0, rtmEnabled: true },
      slot,
      mockStorage,
    );
    assert.equal(saved.slotNumber, slot);
    assert.ok(store.get(AUCTION_MODE_PREFS_KEY));
  }

  // Confirm independent per-slot persistence across all 6 slots
  for (let s = 1; s <= MAX_SAVE_SLOTS; s++) {
    const slot = s as 1 | 2 | 3 | 4 | 5 | 6;
    const loaded = loadAuctionModePrefs(slot, mockStorage);
    assert.equal(loaded.selectedAuctionMode, modeCycle[s - 1]);
    assert.equal(loaded.freestyleConfig.purseCr, 80 + s * 10);
    assert.equal(loaded.freestyleConfig.unlimitedTimer, s % 2 === 0);
    assert.equal(loaded.freestyleConfig.rtmEnabled, true);
  }
});

test('v1.3.00+ Real vs Unreal mode: Unreal default, POST_MATCH/IDLE lock, mid-ball queue, rollback, zero canonical writes, provenance, and devModified guardrail', async () => {
  const {
    DEFAULT_SIMULATION_MODE,
    SimulationModeTransitionController,
    canToggleSimulationMode,
    getSimulationModeProfile,
    stampBallLedgerProvenance,
    stampMatchSummaryProvenance,
  } = await import('./simulationModeEngine');
  const {
    SAVE_SLOTS_STORAGE_KEY,
    SIMULATION_MODE_STORAGE_KEY,
    SIMULATION_SLOT_MODES_KEY,
    getSaveSlotSimulationMode,
    loadGlobalSimulationMode,
    updateSaveSlotSimulationMode,
  } = await import('../utils/saveSlots');

  // 1. Default mode is strictly 'unreal'
  assert.equal(DEFAULT_SIMULATION_MODE, 'unreal');
  const unrealProfile = getSimulationModeProfile('unreal');
  const realProfile = getSimulationModeProfile('real');
  assert.ok(unrealProfile.boundaryBoostMult > realProfile.boundaryBoostMult);
  assert.ok(unrealProfile.sssSkinStrength < realProfile.sssSkinStrength);
  assert.ok(unrealProfile.clothRippleMult < realProfile.clothRippleMult);

  // 2. Strict phase gating
  assert.equal(canToggleSimulationMode('IDLE'), true);
  assert.equal(canToggleSimulationMode('POST_MATCH'), true);
  assert.equal(canToggleSimulationMode('LINEUP'), false);
  assert.equal(canToggleSimulationMode('TOSS'), false);
  assert.equal(canToggleSimulationMode('LIVE_OVERS'), false);
  assert.equal(canToggleSimulationMode('MID_BALL'), false);
  assert.equal(canToggleSimulationMode('INNINGS_BREAK'), false);

  // 3. Persistence isolation spy: ZERO writes to canonical keys
  const store = new Map<string, string>();
  const writtenKeys: string[] = [];
  const spyStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writtenKeys.push(k);
      store.set(k, v);
    },
  };
  store.set(SAVE_SLOTS_STORAGE_KEY, JSON.stringify([{ canonical: true, matchHistory: [{ runs: 164 }], oversLog: ['1','4','6'], seasonStats: { nrr: 0.85 }, legacyVault: { titles: 2 } }]));
  store.set('matchHistory', 'LOCKED');
  store.set('oversLog', 'LOCKED');
  store.set('seasonStats', 'LOCKED');
  store.set('legacyVault', 'LOCKED');

  assert.equal(loadGlobalSimulationMode(spyStorage), 'unreal');
  updateSaveSlotSimulationMode('real', 2, spyStorage);
  assert.equal(getSaveSlotSimulationMode(2, spyStorage), 'real');
  updateSaveSlotSimulationMode('unreal', 2, spyStorage);
  assert.equal(getSaveSlotSimulationMode(2, spyStorage), 'unreal');

  assert.equal(writtenKeys.includes(SAVE_SLOTS_STORAGE_KEY), false);
  assert.equal(writtenKeys.includes('matchHistory'), false);
  assert.equal(writtenKeys.includes('oversLog'), false);
  assert.equal(writtenKeys.includes('seasonStats'), false);
  assert.equal(writtenKeys.includes('legacyVault'), false);
  assert.ok(writtenKeys.every((k) => k === SIMULATION_MODE_STORAGE_KEY || k === SIMULATION_SLOT_MODES_KEY));

  // 4. Atomic checkpoint, mid-ball queue, rollback fail-safe, and devModified guardrail
  const controller = new SimulationModeTransitionController();
  const baseCheckpoint = {
    activeMode: 'unreal' as const,
    phase: 'MID_BALL' as const,
    inningsNumber: 1,
    battingOrderIds: ['p1', 'p2', 'p3'],
    ballLedgerCount: 14,
    runs: 29,
    wickets: 1,
    pitchWear: 0.24,
    fatigue: 0.18,
    regenOvrMap: { p1: 82 },
    devModeUsed: true,
    devModified: true,
  };

  const queued = controller.requestTransition({
    nextMode: 'real',
    phase: 'MID_BALL',
    checkpoint: baseCheckpoint,
    persistMode: (m) => updateSaveSlotSimulationMode(m, 1, spyStorage),
  });
  assert.equal(queued.status, 'QUEUED_FOR_BALL_COMPLETE');
  assert.equal(controller.getQueuedMode(), 'real');
  const flushed = controller.onBallComplete();
  assert.equal(flushed.hadQueuedRequest, true);
  assert.equal(flushed.queuedMode, 'real');
  assert.equal(flushed.deferredUntilPostMatch, true);
  assert.equal(controller.getQueuedMode(), null);

  const locked = controller.requestTransition({
    nextMode: 'real',
    phase: 'INNINGS_BREAK',
    checkpoint: { ...baseCheckpoint, phase: 'INNINGS_BREAK' },
    persistMode: (m) => updateSaveSlotSimulationMode(m, 1, spyStorage),
  });
  assert.equal(locked.status, 'LOCKED_PHASE');

  // Simulated shader/pipeline failure triggers atomic rollback preserving devModified
  let rolledBackTo: string | null = null;
  const failed = controller.requestTransition({
    nextMode: 'real',
    phase: 'POST_MATCH',
    checkpoint: { ...baseCheckpoint, phase: 'POST_MATCH' },
    persistMode: (m) => updateSaveSlotSimulationMode(m, 1, spyStorage),
    applyPipelineProfile: () => {
      throw new Error('Shader memory limit exceeded');
    },
    onRollback: (cp) => {
      rolledBackTo = cp.activeMode;
      assert.equal(cp.devModeUsed, true);
      assert.equal(cp.devModified, true);
    },
  });
  assert.equal(failed.status, 'ROLLED_BACK');
  assert.equal(failed.activeMode, 'unreal');
  assert.equal(rolledBackTo, 'unreal');
  assert.ok(controller.getRollbackLogs().length >= 1);

  // Successful Real -> Unreal -> Real cycle preserves dev flags & exact provenance
  const committed = controller.requestTransition({
    nextMode: 'real',
    phase: 'POST_MATCH',
    checkpoint: { ...baseCheckpoint, phase: 'POST_MATCH' },
    persistMode: (m) => updateSaveSlotSimulationMode(m, 1, spyStorage),
  });
  assert.equal(committed.status, 'COMMITTED');
  assert.equal(committed.activeMode, 'real');
  assert.equal(committed.checkpoint.devModeUsed, true);
  assert.equal(committed.checkpoint.devModified, true);

  // 5. Immutable simulationModeAtEvent provenance on balls & match summary
  const balls = stampBallLedgerProvenance(
    [
      {
        innings: 1,
        overNumber: 1,
        ballInOver: 1,
        runs: 4,
        isWicket: false,
        isBoundaryFour: true,
        isBoundarySix: false,
        isExtra: false,
        commentary: 'Crisp cover drive',
        batterName: 'Batter A',
        bowlerName: 'Bowler B',
      },
    ],
    'real',
  );
  assert.equal(balls[0].simulationModeAtEvent, 'real');
  // Re-stamping after switching mode MUST NOT overwrite immutable provenance
  const restamped = stampBallLedgerProvenance(balls, 'unreal');
  assert.equal(restamped[0].simulationModeAtEvent, 'real');

  const summary = stampMatchSummaryProvenance(
    {
      id: 'fx_prov',
      stage: 'LEAGUE',
      label: 'M1',
      homeFranchiseId: 'a',
      awayFranchiseId: 'b',
      completed: true,
      winnerId: 'a',
      resultSummary: 'A won',
      innings1: null,
      innings2: null,
    },
    'unreal',
  );
  assert.equal(summary.simulationModeAtEvent, 'unreal');
  assert.equal(stampMatchSummaryProvenance(summary, 'real').simulationModeAtEvent, 'unreal');
});

test('v1.3.00+ PVP 2–4P Mode: isolated storage, 4-corner auction, high WK ratio, text sim, trades, Year 3 Mega Auction, 6-year cycle & dev code 2006', async () => {
  const {
    PVP_STORAGE_KEY,
    PVP_MAX_YEARS,
    advanceFromPvpSeasonSummary,
    buildPvpBalancedDeck,
    canTeamBidOnActiveLot,
    computePvpAwards,
    confirmMegaRetentions,
    createDefaultTeamDrafts,
    createInitialPvpState,
    executePvpTrade,
    getCornersForPlayerCount,
    getLockedPvpPurseCr,
    getRecallBasePriceCr,
    loadPvpState,
    lockTeamLineup,
    autoFillTeamLineup,
    placePvpBid,
    resolvePvpToss,
    savePvpState,
    settlePvpLot,
    simulateFullPvpFixture,
    startPvpAuctionFromLobby,
    startPvpFixture,
  } = await import('./pvpEngine');
  const { SAVE_SLOTS_STORAGE_KEY } = await import('../utils/saveSlots');

  assert.equal(DEV_MODE_PASSCODE, '2006');
  assert.equal(PVP_MAX_YEARS, 6);

  // Dynamic locked starting purse scaling (2P: 25, 3P: 50, 4P: 70)
  assert.equal(getLockedPvpPurseCr(2), 25);
  assert.equal(getLockedPvpPurseCr(3), 50);
  assert.equal(getLockedPvpPurseCr(4), 70);
  assert.equal(createInitialPvpState({ playerCount: 2, purseCapCr: 99 }).hostConfig.purseCapCr, 25);
  assert.equal(createInitialPvpState({ playerCount: 3, purseCapCr: 99 }).hostConfig.purseCapCr, 50);
  assert.equal(createInitialPvpState({ playerCount: 4, purseCapCr: 99 }).hostConfig.purseCapCr, 70);

  // Confirm no "Spin Trap" default tagline remains
  const defaultDrafts = createDefaultTeamDrafts(4);
  assert.equal(defaultDrafts.some((d) => /spin trap/i.test(d.tagline)), false);

  // Corner geometry for 2P / 3P / 4P
  assert.deepEqual(getCornersForPlayerCount(2), ['BL', 'TR']);
  assert.deepEqual(getCornersForPlayerCount(3), ['BL', 'TR', 'TL']);
  assert.deepEqual(getCornersForPlayerCount(4), ['TL', 'TR', 'BL', 'BR']);

  // Scaled Pool Size (N * squadSize + 6) + 75% Indian Balanced Shuffle Deck
  const deck2p = buildPvpBalancedDeck(2, 12);
  assert.equal(deck2p.deck.length, 30);
  assert.ok(deck2p.indianRatio >= 0.72 && deck2p.indianRatio <= 0.78, `Expected ~75% IND for 2P, got ${deck2p.indianRatio}`);
  assert.ok(deck2p.wkCount >= 4, `Expected >=4 WKs for 2P deck, got ${deck2p.wkCount}`);

  const { deck, wkCount, wkRatio, indianRatio } = buildPvpBalancedDeck(4, 12);
  assert.equal(deck.length, 54);
  assert.ok(indianRatio >= 0.72 && indianRatio <= 0.78, `Expected ~75% IND for 4P, got ${indianRatio}`);
  assert.ok(wkCount >= 8, `Expected >=8 WKs for 4 teams, got ${wkCount}`);
  assert.ok(wkRatio >= 0.14);

  // Storage isolation check
  const store = new Map<string, string>();
  const writtenKeys: string[] = [];
  const spyStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writtenKeys.push(k);
      store.set(k, v);
    },
  };
  store.set(SAVE_SLOTS_STORAGE_KEY, 'CANONICAL_LOCKED');

  let state = createInitialPvpState({ playerCount: 4, groupMatchesPerTeam: 1, purseCapCr: 80, squadSize: 11, oversPerInnings: 5 });
  assert.equal(state.hostConfig.purseCapCr, 70);
  savePvpState(state, spyStorage);
  assert.equal(writtenKeys.includes(SAVE_SLOTS_STORAGE_KEY), false);
  assert.ok(writtenKeys.every((k) => k === PVP_STORAGE_KEY));
  assert.equal(loadPvpState(spyStorage)?.hostConfig.playerCount, 4);

  // Verify Unsold List logging & mandatory 50%-discounted Unsold Recall loop (never exits early!)
  let recallState = startPvpAuctionFromLobby(state, defaultDrafts);
  const firstLot = recallState.auction.activePlayer!;
  const expectedRecallPrice = getRecallBasePriceCr(firstLot);
  const deckLen = recallState.auction.deck.length;
  for (let i = 0; i < deckLen - 1; i++) {
    recallState = settlePvpLot(recallState);
  }
  assert.equal(recallState.phase, 'AUCTION');
  assert.equal(recallState.auction.unsoldPool.length, deckLen - 1);
  // Settle last player unsold -> must enter Recall Round at 50% base price instead of completing early!
  recallState = settlePvpLot(recallState);
  assert.equal(recallState.phase, 'AUCTION');
  assert.equal(recallState.auction.isRecallRound, true);
  assert.equal(recallState.auction.currentBidCr, expectedRecallPrice);

  // Start 4-corner auction & verify bidding, SQUAD FULL lock, and mandatory completion
  state = startPvpAuctionFromLobby(state, defaultDrafts);
  assert.equal(state.phase, 'AUCTION');
  assert.equal(canTeamBidOnActiveLot(state, state.teams[0].id).allowed, true);
  state = placePvpBid(state, state.teams[0].id);
  assert.equal(state.auction.highestBidderTeamId, state.teams[0].id);
  assert.equal(canTeamBidOnActiveLot(state, state.teams[0].id).allowed, false);
  state = settlePvpLot(state);
  assert.equal(state.teams[0].squad.length, 1);

  // Bid teams cleanly until ALL teams reach squadSize (11/11) and verify SQUAD FULL lock
  let safety = 0;
  let sawSquadFullLock = false;
  while (state.phase === 'AUCTION' && safety < 250) {
    const bidder = state.teams.find((t) => canTeamBidOnActiveLot(state, t.id).allowed);
    if (bidder) {
      state = placePvpBid(state, bidder.id);
    }
    state = settlePvpLot(state);
    if (state.phase === 'AUCTION') {
      const fullTeam = state.teams.find((t) => t.squad.length >= state.hostConfig.squadSize);
      if (fullTeam) {
        const lockCheck = canTeamBidOnActiveLot(state, fullTeam.id);
        assert.equal(lockCheck.allowed, false);
        assert.equal(lockCheck.reason, 'SQUAD FULL');
        sawSquadFullLock = true;
      }
    }
    safety++;
  }
  assert.equal(sawSquadFullLock, true, 'Expected at least one team to hit SQUAD FULL lock before auction ended');
  assert.equal(state.phase, 'LINEUP_SETUP');
  assert.ok(state.teams.every((t) => t.squad.length === state.hostConfig.squadSize));

  // Sequential lock Team 1 -> Team 4 routes to HUB (never auto-launching match)
  for (const t of state.teams) {
    const auto = autoFillTeamLineup(t, 5);
    state = lockTeamLineup(state, t.id, auto.playingXIIds, auto.bowlingOrderIds);
  }
  assert.equal(state.phase, 'HUB');

  // Play fixtures manually from HUB -> TOSS -> MATCHES -> returns to HUB -> Trade Window -> Playoffs -> Year 3 Mega Auction -> Year 6
  let yearGuard = 0;
  let sawPostMatchHub = false;
  let rngTick = 0;
  const detRng = () => {
    const seq = [0.02, 0.11, 0.24, 0.42, 0.65, 0.89, 0.15, 0.72, 0.94, 0.31];
    return seq[rngTick++ % seq.length];
  };
  while (state.phase !== 'COMPLETE' && yearGuard < 180) {
    if (state.phase === 'LINEUP_SETUP') {
      const team = state.teams[state.setupTeamIndex];
      const auto = autoFillTeamLineup(team, 5);
      state = lockTeamLineup(state, team.id, auto.playingXIIds, auto.bowlingOrderIds);
    } else if (state.phase === 'HUB') {
      const fixId = state.activeFixtureId ?? state.fixtures.find((f) => f.year === state.year && f.status !== 'COMPLETED')?.id;
      if (!fixId) break;
      state = startPvpFixture(state, fixId);
      assert.equal(state.phase, 'TOSS');
    } else if (state.phase === 'TOSS') {
      state = resolvePvpToss(state, state.teams[0].id, 'BAT');
    } else if (state.phase === 'TRADE_WINDOW') {
      const pA = state.teams[0].squad[0];
      const pB = state.teams[1].squad[0];
      if (pA && pB) {
        const beforeTrades = state.trades.length;
        state = executePvpTrade(state, state.teams[0].id, state.teams[1].id, pA.id, pB.id, 0);
        assert.equal(state.trades.length, beforeTrades + 1);
      }
      state = { ...state, phase: 'HUB' };
    } else if (state.phase === 'MATCHES') {
      const fixId = state.activeFixtureId ?? state.fixtures.find((f) => f.year === state.year && f.status !== 'COMPLETED')?.id;
      if (!fixId) break;
      state = simulateFullPvpFixture(state, fixId, detRng);
      if (state.phase === 'HUB') sawPostMatchHub = true;
    } else if (state.phase === 'SEASON_SUMMARY') {
      state = advanceFromPvpSeasonSummary(state);
    } else if (state.phase === 'MEGA_RETENTION') {
      const ret: Record<string, string[]> = {};
      for (const t of state.teams) ret[t.id] = t.squad.slice(0, 2).map((p) => p.id);
      state = confirmMegaRetentions(state, ret);
      assert.equal(state.year3MegaCompleted, true);
      assert.equal(state.auction.isMegaAuction, true);
      // Bid Year 4 Mega Auction to mandatory full-squad completion
      let ms = 0;
      while (state.phase === 'AUCTION' && ms < 250) {
        const bidder = state.teams.find((t) => canTeamBidOnActiveLot(state, t.id).allowed);
        if (bidder) state = placePvpBid(state, bidder.id);
        state = settlePvpLot(state);
        ms++;
      }
    }
    yearGuard++;
  }
  assert.equal(sawPostMatchHub, true);
  assert.equal(state.year3MegaCompleted, true);
  assert.equal(state.phase, 'COMPLETE');
  assert.equal(state.championHistory.length, 6);

  const awards = computePvpAwards(state);
  assert.ok(awards.orangeCap.length > 0 && awards.orangeCap[0].runs > 0);
  assert.ok(awards.purpleCap.length > 0);
  assert.ok(awards.mvp.length > 0 && awards.mvp[0].mvpPoints > 0);
  assert.equal(awards.squadLeaders.length, 4);
});




