import { evaluatePlayerForBot } from './botBidderAI';
import { assignHomePitchesToFranchises } from './pitchDatabase';
import { registerCustomFranchiseKit } from './athleteRig';
import {
  buildDynamicBalancedDeck,
  buildSetWiseAuctionPool,
  filterAndDeduplicatePlayers,
  generateDomesticRookiePlayer,
  loadCuratedPlayers,
} from './playerLoader';
import {
  AuctionDeckMode,
  AuctionState,
  BalancedShuffleDeckConfig,
  DifficultyLevel,
  EraPool,
  Franchise,
  GameModeSpec,
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
  Player,
  RoomConfig,
  resolveModeSpec,
} from './types';

export const FRANCHISE_PRESETS = OFFICIAL_IPL_FRANCHISES.map((f) => ({
  name: f.name,
  shortCode: f.shortCode,
  accentHex: f.primaryHex,
  secondaryHex: f.secondaryHex,
}));

export function findOfficialFranchise(
  nameOrCode: string,
): OfficialFranchise | undefined {
  const norm = nameOrCode.trim().toLowerCase();
  return OFFICIAL_IPL_FRANCHISES.find(
    (f) =>
      f.name.toLowerCase() === norm ||
      f.shortCode.toLowerCase() === norm ||
      f.id.toLowerCase() === norm,
  );
}

export const LAKHS_PER_CR = 100;

export function toLakhs(valCr: number): number {
  return Math.round(valCr * LAKHS_PER_CR);
}

export function fromLakhs(lakhs: number): number {
  return Math.round(lakhs) / LAKHS_PER_CR;
}

export function addCr(aCr: number, bCr: number): number {
  return fromLakhs(toLakhs(aCr) + toLakhs(bCr));
}

export function subCr(aCr: number, bCr: number): number {
  return fromLakhs(toLakhs(aCr) - toLakhs(bCr));
}

export function roundCr(val: number): number {
  return fromLakhs(toLakhs(val));
}

export const BID_INCREMENT_LOW_CR = 0.75; // ₹75 L
export const BID_INCREMENT_HIGH_CR = 1.25; // ₹1.25 Cr

export function formatCr(val: number): string {
  return `₹${roundCr(val).toFixed(2)} Cr`;
}

export function formatInrIncrement(valCr: number): string {
  const lakhs = toLakhs(valCr);
  if (lakhs < 100) return `₹${lakhs}L`;
  return `₹${fromLakhs(lakhs).toFixed(2)} Cr`;
}

export function getBidIncrement(currentBidCr: number): number {
  const lakhs = toLakhs(currentBidCr);
  if (lakhs < 500) return BID_INCREMENT_LOW_CR;
  return BID_INCREMENT_HIGH_CR;
}

export function getNextBidAmount(
  currentBidCr: number,
  highestBidderId: string | null,
): number {
  if (!highestBidderId) {
    return roundCr(currentBidCr);
  }
  return addCr(currentBidCr, getBidIncrement(currentBidCr));
}

export function getOverseasCount(franchise: Franchise): number {
  return franchise.squad.filter((s) => s.player.isOverseas).length;
}

export function getWicketkeeperCount(franchise: Franchise): number {
  return franchise.squad.filter((s) => s.player.role === 'WK').length;
}

export function getNonWkCount(franchise: Franchise): number {
  return franchise.squad.filter((s) => s.player.role !== 'WK').length;
}

export function getRequiredBowlersCount(mode: GameModeSpec): number {
  return Math.ceil(mode.oversPerInnings / mode.maxOversPerBowler);
}

export interface BidValidationResult {
  allowed: boolean;
  reason: string | null;
}

export function validateBid(
  franchise: Franchise,
  player: Player,
  nextBidCr: number,
  highestBidderId: string | null,
  mode: GameModeSpec,
  difficulty?: DifficultyLevel,
): BidValidationResult {
  if (highestBidderId === franchise.id) {
    return { allowed: false, reason: 'Holding highest bid' };
  }
  if (franchise.squad.length >= mode.maxSquadSize) {
    return { allowed: false, reason: 'Squad limit reached' };
  }
  if (player.isOverseas && getOverseasCount(franchise) >= mode.maxOverseasSquad) {
    return {
      allowed: false,
      reason: `Max ${mode.maxOverseasSquad} overseas reached`,
    };
  }

  // Mandatory 1 WK Rule: if 0 WKs and <= 1 mandatory slot remains, lock all non-WK bids
  const wkCount = getWicketkeeperCount(franchise);
  const remainingMandatoryBeforeThis = Math.max(
    0,
    mode.minSquadSize - franchise.squad.length,
  );
  const remainingMaxBeforeThis = Math.max(
    0,
    mode.maxSquadSize - franchise.squad.length,
  );
  if (
    wkCount === 0 &&
    player.role !== 'WK' &&
    (remainingMandatoryBeforeThis <= 1 || remainingMaxBeforeThis <= 1)
  ) {
    return {
      allowed: false,
      reason: 'Final mandatory slot reserved for a Wicketkeeper (WK)',
    };
  }

  const remainingMandatorySlotsAfterThis = Math.max(
    0,
    mode.minSquadSize - (franchise.squad.length + 1),
  );
  const reserveRequiredLakhs = remainingMandatorySlotsAfterThis * 20;
  const purseAfterBidLakhs = toLakhs(franchise.purseRemainingCr) - toLakhs(nextBidCr);

  if (purseAfterBidLakhs < 0) {
    return { allowed: false, reason: 'Insufficient purse' };
  }
  if (purseAfterBidLakhs < reserveRequiredLakhs) {
    return {
      allowed: false,
      reason: `Must keep ${formatCr(fromLakhs(reserveRequiredLakhs))} for ${remainingMandatorySlotsAfterThis} slots`,
    };
  }
  return { allowed: true, reason: null };
}

export function getSafeMaxBidCr(
  franchise: Franchise,
  player: Player,
  mode: GameModeSpec,
  difficulty?: DifficultyLevel,
): number {
  if (franchise.squad.length >= mode.maxSquadSize) return 0;
  if (player.isOverseas && getOverseasCount(franchise) >= mode.maxOverseasSquad) {
    return 0;
  }
  const wkCount = getWicketkeeperCount(franchise);
  const remainingMandatoryBeforeThis = Math.max(
    0,
    mode.minSquadSize - franchise.squad.length,
  );
  const remainingMaxBeforeThis = Math.max(
    0,
    mode.maxSquadSize - franchise.squad.length,
  );
  if (
    wkCount === 0 &&
    player.role !== 'WK' &&
    (remainingMandatoryBeforeThis <= 1 || remainingMaxBeforeThis <= 1)
  ) {
    return 0;
  }
  const remainingMandatorySlotsAfterThis = Math.max(
    0,
    mode.minSquadSize - (franchise.squad.length + 1),
  );
  const reserveRequiredLakhs = remainingMandatorySlotsAfterThis * 20;
  const safeMaxLakhs = Math.max(
    0,
    toLakhs(franchise.purseRemainingCr) - reserveRequiredLakhs,
  );
  return fromLakhs(safeMaxLakhs);
}

export function submitJumpBid(
  auction: AuctionState,
  franchises: Franchise[],
  franchiseId: string,
  targetBidCr: number,
  mode: GameModeSpec,
  difficulty?: DifficultyLevel,
): { nextAuction: AuctionState; allowed: boolean; reason: string | null } {
  if (auction.status !== 'BIDDING') {
    return { nextAuction: auction, allowed: false, reason: 'Bidding is not active' };
  }
  const player = auction.pool[auction.currentIndex];
  const franchise = franchises.find((f) => f.id === franchiseId);
  if (!player || !franchise) {
    return { nextAuction: auction, allowed: false, reason: 'Invalid player or franchise' };
  }

  const minLegalBid = getNextBidAmount(
    auction.currentBidCr,
    auction.highestBidderId,
  );
  const roundedTarget = roundCr(targetBidCr);
  if (toLakhs(roundedTarget) < toLakhs(minLegalBid)) {
    return {
      nextAuction: auction,
      allowed: false,
      reason: `Bid must be at least ${formatCr(minLegalBid)}`,
    };
  }

  const validation = validateBid(
    franchise,
    player,
    roundedTarget,
    auction.highestBidderId,
    mode,
    difficulty,
  );
  if (!validation.allowed) {
    return { nextAuction: auction, allowed: false, reason: validation.reason };
  }

  return {
    nextAuction: {
      ...auction,
      currentBidCr: roundedTarget,
      highestBidderId: franchiseId,
      skippedByFranchiseIds: [],
      secondsRemaining: Math.max(
        auction.secondsRemaining,
        Math.min(5, mode.bidTimerSeconds),
      ),
    },
    allowed: true,
    reason: null,
  };
}

export function getBasePlayers(): Player[] {
  return loadCuratedPlayers();
}

export function filterAndDeduplicatePool(
  selectedEras: EraPool[],
  allPlayers: Player[] = loadCuratedPlayers(),
): Player[] {
  return filterAndDeduplicatePlayers(selectedEras, allPlayers);
}

export function buildAuctionPool(config: RoomConfig): Player[] {
  return buildSetWiseAuctionPool(config);
}

function shuffledOfficialPool(): OfficialFranchise[] {
  const arr = [...OFFICIAL_IPL_FRANCHISES];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialFranchises(
  config: RoomConfig,
  humanGuests: Array<{ name: string; shortCode?: string }> = [],
): Franchise[] {
  const mode = resolveModeSpec(config);
  const franchises: Franchise[] = [];
  const usedNames = new Set<string>();

  const customHost = config.customFranchise ?? null;
  if (customHost) {
    registerCustomFranchiseKit(customHost);
  }
  const rawHostInput =
    customHost?.name || config.hostFranchiseName.trim() || 'Mumbai Indians';
  const matchedHost = customHost ? null : findOfficialFranchise(rawHostInput);
  const hostName = customHost?.name ?? matchedHost?.name ?? rawHostInput;
  const hostCode =
    customHost?.shortCode ??
    matchedHost?.shortCode ??
    (hostName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 4) ||
      'HST');
  usedNames.add(hostName.toLowerCase());

  franchises.push({
    id: 'team_host',
    name: hostName,
    shortCode: hostCode,
    accentHex: customHost?.primaryHex ?? matchedHost?.primaryHex ?? '#004BA0',
    secondaryHex: customHost?.secondaryHex ?? matchedHost?.secondaryHex ?? '#D1AB3E',
    isCustomTribute: Boolean(customHost?.isCustomTribute),
    tributeBadge: customHost?.tributeBadge,
    isBot: false,
    isHost: true,
    purseRemainingCr: mode.startingPurseCr,
    captainId: null,
    customGround: config.customGround ?? null,
    homePitchId: config.customGround ? 'custom_home' : undefined,
    squad: [],
  });

  const maxHumanSlots = Math.max(1, config.totalTeams - config.botAllowance);

  for (
    let g = 0;
    g < humanGuests.length && franchises.length < maxHumanSlots;
    g++
  ) {
    const guest = humanGuests[g];
    const matchedGuest = findOfficialFranchise(guest.name);
    const guestName = matchedGuest?.name ?? guest.name;
    if (usedNames.has(guestName.toLowerCase())) continue;
    usedNames.add(guestName.toLowerCase());
    franchises.push({
      id: `team_guest_${g + 1}`,
      name: guestName,
      shortCode:
        matchedGuest?.shortCode ??
        guest.shortCode ??
        guestName.slice(0, 3).toUpperCase(),
      accentHex: matchedGuest?.primaryHex ?? '#FDB913',
      secondaryHex: matchedGuest?.secondaryHex ?? '#0081E9',
      isBot: false,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      captainId: null,
      squad: [],
    });
  }

  const remainingOfficial = shuffledOfficialPool().filter(
    (f) => !usedNames.has(f.name.toLowerCase()),
  );
  let poolCursor = 0;

  while (franchises.length < maxHumanSlots && poolCursor < remainingOfficial.length) {
    const official = remainingOfficial[poolCursor++];
    usedNames.add(official.name.toLowerCase());
    franchises.push({
      id: `team_human_${franchises.length}`,
      name: official.name,
      shortCode: official.shortCode,
      accentHex: official.primaryHex,
      secondaryHex: official.secondaryHex,
      isBot: false,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      captainId: null,
      squad: [],
    });
  }

  let botCounter = 1;
  while (franchises.length < config.totalTeams && poolCursor < remainingOfficial.length) {
    const official = remainingOfficial[poolCursor++];
    usedNames.add(official.name.toLowerCase());
    franchises.push({
      id: `team_bot_${botCounter++}`,
      name: official.name,
      shortCode: official.shortCode,
      accentHex: official.primaryHex,
      secondaryHex: official.secondaryHex,
      isBot: true,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      captainId: null,
      seasonalFormFactor: 1.0,
      squad: [],
    });
  }

  return assignHomePitchesToFranchises(franchises, 'team_host').map((f) => ({
    ...f,
    seasonalFormFactor: f.seasonalFormFactor ?? 1.0,
  }));
}

export function switchFranchiseSelection(
  franchises: Franchise[],
  targetFranchiseId: string,
  official: OfficialFranchise,
): Franchise[] {
  const alreadyTakenByOther = franchises.some(
    (f) =>
      f.id !== targetFranchiseId &&
      !f.isBot &&
      f.name.toLowerCase() === official.name.toLowerCase(),
  );
  if (alreadyTakenByOther) return franchises;

  const swapWithBot = franchises.find(
    (f) => f.isBot && f.name.toLowerCase() === official.name.toLowerCase(),
  );
  const currentUser = franchises.find((f) => f.id === targetFranchiseId);
  if (!currentUser) return franchises;

  return franchises.map((f) => {
    if (f.id === targetFranchiseId) {
      return {
        ...f,
        name: official.name,
        shortCode: official.shortCode,
        accentHex: official.primaryHex,
        secondaryHex: official.secondaryHex,
      };
    }
    if (swapWithBot && f.id === swapWithBot.id) {
      return {
        ...f,
        name: currentUser.name,
        shortCode: currentUser.shortCode,
        accentHex: currentUser.accentHex,
        secondaryHex: currentUser.secondaryHex,
      };
    }
    return f;
  });
}

export function autoSelectCaptain(franchise: Franchise): string | null {
  if (franchise.squad.length === 0) return null;
  const ranked = [...franchise.squad].sort((a, b) => {
    const score = (entry: (typeof franchise.squad)[number]) => {
      const hasLeadershipAbility = entry.player.abilities?.some((ab) =>
        /captain|leader/i.test(ab),
      )
        ? 4
        : 0;
      const matchesBoost = (entry.player.publicStats.matches ?? 0) / 50;
      const priceBoost = entry.boughtPriceCr * 0.4 + entry.player.basePriceCr * 1.5;
      const skillAvg =
        Math.max(entry.player.hiddenEngine.hittingRate, entry.player.hiddenEngine.wicketAccuracy) *
        5;
      return hasLeadershipAbility + matchesBoost + priceBoost + skillAvg;
    };
    return score(b) - score(a);
  });
  return ranked[0]?.player.id ?? null;
}

export function assignAllBotCaptains(franchises: Franchise[]): Franchise[] {
  return franchises.map((f) => {
    if (!f.isBot) return f;
    if (f.captainId && f.squad.some((s) => s.player.id === f.captainId)) {
      return f;
    }
    return {
      ...f,
      captainId: autoSelectCaptain(f),
    };
  });
}

export function createInitialAuctionState(config: RoomConfig): AuctionState {
  const mode = resolveModeSpec(config);
  const pool = buildSetWiseAuctionPool(config);
  return {
    deckMode: 'SET_WISE',
    pool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: pool[0]?.auctionSet ?? 'MARQUEE',
    currentIndex: 0,
    currentBidCr: pool[0]?.basePriceCr ?? 0.2,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: pool.length > 0 ? 'DECK_SELECT' : 'COMPLETE',
  };
}

export function selectAuctionDeckMode(
  auction: AuctionState,
  config: RoomConfig,
  deckMode: AuctionDeckMode,
  rng: () => number = Math.random,
  overrideDeckConfig?: BalancedShuffleDeckConfig,
): AuctionState {
  const mode = resolveModeSpec(config);
  if (deckMode === 'BALANCED_SHUFFLE') {
    const { deck, spec } = buildDynamicBalancedDeck(
      config,
      overrideDeckConfig,
      rng,
    );
    return {
      ...auction,
      deckMode: 'BALANCED_SHUFFLE',
      balancedDeckSpec: spec,
      pool: deck,
      deferredSetPlayers: [],
      unsoldPool: [],
      isAcceleratedRound: false,
      activeSet: 'BALANCED_SHUFFLE',
      currentIndex: 0,
      currentBidCr: deck[0]?.basePriceCr ?? 0.2,
      highestBidderId: null,
      skippedByFranchiseIds: [],
      skippedSetByFranchiseIds: [],
      secondsRemaining: mode.bidTimerSeconds,
      status: deck.length > 0 ? 'SET_PREVIEW' : 'COMPLETE',
    };
  }

  const pool = buildSetWiseAuctionPool(config, rng);
  return {
    ...auction,
    deckMode: 'SET_WISE',
    balancedDeckSpec: undefined,
    pool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: pool[0]?.auctionSet ?? 'MARQUEE',
    currentIndex: 0,
    currentBidCr: pool[0]?.basePriceCr ?? 0.2,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    status: pool.length > 0 ? 'SET_PREVIEW' : 'COMPLETE',
  };
}

export function beginAuctionSet(auction: AuctionState): AuctionState {
  if (auction.status !== 'SET_PREVIEW') return auction;
  const player = auction.pool[auction.currentIndex];
  if (!player) {
    return { ...auction, status: 'COMPLETE' };
  }
  return {
    ...auction,
    skippedSetByFranchiseIds: [],
    status: 'BIDDING',
  };
}

export function allSquadsMeetMinimum(
  franchises: Franchise[],
  mode: GameModeSpec,
): boolean {
  return franchises.every(
    (f) => f.squad.length >= mode.minSquadSize && getWicketkeeperCount(f) >= 1,
  );
}

export function anyTeamHasOpenSlotsAndPurse(
  franchises: Franchise[],
  mode: GameModeSpec,
): boolean {
  return franchises.some(
    (f) => f.squad.length < mode.maxSquadSize && toLakhs(f.purseRemainingCr) >= 20,
  );
}

export function hasFullHumanSkipConsensus(
  franchises: Franchise[],
  skippedByFranchiseIds: string[],
): boolean {
  const humans = franchises.filter((f) => !f.isBot);
  if (humans.length === 0) return true;
  return humans.every((h) => skippedByFranchiseIds.includes(h.id));
}

export function resolveViaBotConsensusSkip(
  auction: AuctionState,
  franchises: Franchise[],
  mode: GameModeSpec,
  botCapsOverride?: Record<string, number>,
  difficulty?: DifficultyLevel,
): { nextAuction: AuctionState; nextFranchises: Franchise[] } {
  const player = auction.pool[auction.currentIndex];
  if (!player) {
    return {
      nextAuction: { ...auction, status: 'COMPLETE' },
      nextFranchises: franchises,
    };
  }

  const bots = franchises.filter((f) => f.isBot);
  const remainingQueue = auction.pool.slice(auction.currentIndex + 1);
  const botValuations = bots
    .map((bot) => {
      const cap =
        botCapsOverride?.[bot.id] ??
        evaluatePlayerForBot(bot, player, mode, undefined, {
          difficulty,
          remainingQueue,
        }).maxWillingCr;
      const canBase = validateBid(
        bot,
        player,
        auction.highestBidderId
          ? getNextBidAmount(auction.currentBidCr, auction.highestBidderId)
          : player.basePriceCr,
        auction.highestBidderId,
        mode,
        difficulty,
      );
      return { bot, cap, canBid: canBase.allowed };
    })
    .filter((entry) => entry.canBid && entry.cap >= player.basePriceCr);

  let updatedAuction = { ...auction };

  if (botValuations.length > 0) {
    const sorted = [...botValuations].sort((a, b) => b.cap - a.cap);
    const winner = sorted[0];
    const runnerUpCap = sorted[1]?.cap ?? player.basePriceCr;

    let finalPrice = auction.highestBidderId
      ? getNextBidAmount(auction.currentBidCr, auction.highestBidderId)
      : player.basePriceCr;

    while (finalPrice < runnerUpCap && finalPrice < winner.cap) {
      const nextStep = getNextBidAmount(finalPrice, winner.bot.id);
      if (nextStep > winner.cap) break;
      const valid = validateBid(
        winner.bot,
        player,
        nextStep,
        null,
        mode,
        difficulty,
      );
      if (!valid.allowed) break;
      finalPrice = nextStep;
    }

    const winnerCheck = validateBid(
      winner.bot,
      player,
      finalPrice,
      auction.highestBidderId,
      mode,
      difficulty,
    );
    if (winnerCheck.allowed) {
      updatedAuction = {
        ...updatedAuction,
        currentBidCr: finalPrice,
        highestBidderId: winner.bot.id,
      };
    }
  }

  return resolveCurrentLot(updatedAuction, franchises, mode, true);
}

export function toggleHumanSkip(
  auction: AuctionState,
  franchises: Franchise[],
  humanFranchiseId: string,
  mode: GameModeSpec,
  botCapsOverride?: Record<string, number>,
  difficulty?: DifficultyLevel,
): { nextAuction: AuctionState; nextFranchises: Franchise[]; resolvedBySkip: boolean } {
  const already = auction.skippedByFranchiseIds.includes(humanFranchiseId);
  const nextSkips = already
    ? auction.skippedByFranchiseIds.filter((id) => id !== humanFranchiseId)
    : [...auction.skippedByFranchiseIds, humanFranchiseId];

  if (hasFullHumanSkipConsensus(franchises, nextSkips)) {
    const res = resolveViaBotConsensusSkip(
      { ...auction, skippedByFranchiseIds: nextSkips },
      franchises,
      mode,
      botCapsOverride,
      difficulty,
    );
    return { ...res, resolvedBySkip: true };
  }

  return {
    nextAuction: { ...auction, skippedByFranchiseIds: nextSkips },
    nextFranchises: franchises,
    resolvedBySkip: false,
  };
}

export interface SkipEntireSetResult {
  nextAuction: AuctionState;
  nextFranchises: Franchise[];
  resolvedBySetSkip: boolean;
  botsSignedCount: number;
  unsoldCount: number;
}

export function toggleSkipEntireSet(
  auction: AuctionState,
  franchises: Franchise[],
  humanFranchiseId: string,
  mode: GameModeSpec,
  botCapsOverride?: Record<string, number>,
  difficulty?: DifficultyLevel,
): SkipEntireSetResult {
  if (auction.status !== 'BIDDING') {
    return {
      nextAuction: auction,
      nextFranchises: franchises,
      resolvedBySetSkip: false,
      botsSignedCount: 0,
      unsoldCount: 0,
    };
  }

  const already = auction.skippedSetByFranchiseIds.includes(humanFranchiseId);
  const nextSetSkips = already
    ? auction.skippedSetByFranchiseIds.filter((id) => id !== humanFranchiseId)
    : [...auction.skippedSetByFranchiseIds, humanFranchiseId];

  if (!hasFullHumanSkipConsensus(franchises, nextSetSkips)) {
    return {
      nextAuction: { ...auction, skippedSetByFranchiseIds: nextSetSkips },
      nextFranchises: franchises,
      resolvedBySetSkip: false,
      botsSignedCount: 0,
      unsoldCount: 0,
    };
  }

  let currAuction: AuctionState = {
    ...auction,
    skippedSetByFranchiseIds: nextSetSkips,
  };
  let currFranchises = franchises;
  const startingSet = auction.activeSet;
  const startingAcc = auction.isAcceleratedRound;
  let botsSignedCount = 0;
  let unsoldCount = 0;
  let guard = 0;

  while (
    currAuction.status === 'BIDDING' &&
    currAuction.activeSet === startingSet &&
    currAuction.isAcceleratedRound === startingAcc &&
    guard < 500
  ) {
    const res = resolveViaBotConsensusSkip(
      currAuction,
      currFranchises,
      mode,
      guard === 0 ? botCapsOverride : undefined,
      difficulty,
    );
    const latestEntry = res.nextAuction.soldLog[0];
    if (latestEntry) {
      if (latestEntry.sold) botsSignedCount += 1;
      else unsoldCount += 1;
    }
    currAuction = res.nextAuction;
    currFranchises = res.nextFranchises;
    guard += 1;
  }

  return {
    nextAuction: {
      ...currAuction,
      skippedSetByFranchiseIds: [],
    },
    nextFranchises: currFranchises,
    resolvedBySetSkip: true,
    botsSignedCount,
    unsoldCount,
  };
}

export function resolveCurrentLot(
  auction: AuctionState,
  franchises: Franchise[],
  mode: GameModeSpec,
  viaBotResolution = false,
): { nextAuction: AuctionState; nextFranchises: Franchise[] } {
  const player = auction.pool[auction.currentIndex];
  if (!player) {
    return {
      nextAuction: { ...auction, status: 'COMPLETE' },
      nextFranchises: franchises,
    };
  }

  let updatedFranchises = franchises;
  let updatedUnsoldPool = [...auction.unsoldPool];
  let soldEntry: AuctionState['soldLog'][number];

  if (auction.highestBidderId) {
    const winner = franchises.find((f) => f.id === auction.highestBidderId);
    const alreadyOwned = franchises.some((f) =>
      f.squad.some((s) => s.player.id === player.id),
    );
    if (winner && !alreadyOwned) {
      const priceCr = roundCr(auction.currentBidCr);
      const stampedPlayer: Player = {
        ...player,
        currentTeamId: winner.shortCode,
      };
      updatedFranchises = franchises.map((f) =>
        f.id === winner.id
          ? {
              ...f,
              purseRemainingCr: subCr(f.purseRemainingCr, priceCr),
              squad: [...f.squad, { player: stampedPlayer, boughtPriceCr: priceCr }],
            }
          : f,
      );
      soldEntry = {
        player: stampedPlayer,
        franchiseId: winner.id,
        franchiseName: winner.name,
        priceCr,
        sold: true,
        viaBotResolution,
      };
    } else {
      if (!auction.isAcceleratedRound && !alreadyOwned) {
        updatedUnsoldPool.push(player);
      }
      soldEntry = {
        player,
        franchiseId: null,
        franchiseName: 'Unsold',
        priceCr: 0,
        sold: false,
        viaBotResolution,
      };
    }
  } else {
    if (!auction.isAcceleratedRound) {
      updatedUnsoldPool.push(player);
    }
    soldEntry = {
      player,
      franchiseId: null,
      franchiseName: 'Unsold',
      priceCr: 0,
      sold: false,
      viaBotResolution,
    };
  }

  const nextLog = [soldEntry, ...auction.soldLog];
  const nextIndex = auction.currentIndex + 1;
  const allFull = updatedFranchises.every((f) => f.squad.length >= mode.maxSquadSize);

  if (allFull) {
    const finalFranchises = topUpShortSquads(
      updatedFranchises,
      [...auction.pool, ...updatedUnsoldPool],
      nextLog,
      mode,
    );
    return {
      nextAuction: {
        ...auction,
        unsoldPool: updatedUnsoldPool,
        soldLog: nextLog,
        skippedByFranchiseIds: [],
        skippedSetByFranchiseIds: [],
        status: 'COMPLETE',
      },
      nextFranchises: finalFranchises,
    };
  }

  if (nextIndex >= auction.pool.length) {
    // Exclusive routing: BALANCED_SHUFFLE routes directly & exclusively to UNSOLD_RECALL
    // (never overflowing into standard sets), and SET_WISE concludes via UNSOLD_RECALL.
    if (
      mode.acceleratedBidding !== false &&
      !auction.isAcceleratedRound &&
      updatedUnsoldPool.length > 0 &&
      anyTeamHasOpenSlotsAndPurse(updatedFranchises, mode)
    ) {
      const accelPool = updatedUnsoldPool.map((p) => ({
        ...p,
        basePriceCr: Math.min(p.basePriceCr, 0.2),
      }));
      return {
        nextAuction: {
          ...auction,
          pool: accelPool,
          deferredSetPlayers: [],
          unsoldPool: [],
          isAcceleratedRound: true,
          activeSet: 'UNSOLD_RECALL',
          currentIndex: 0,
          currentBidCr: accelPool[0].basePriceCr,
          highestBidderId: null,
          skippedByFranchiseIds: [],
          skippedSetByFranchiseIds: [],
          secondsRemaining: mode.acceleratedTimerSeconds,
          soldLog: nextLog,
          status: 'SET_PREVIEW',
        },
        nextFranchises: updatedFranchises,
      };
    }

    const finalFranchises = topUpShortSquads(
      updatedFranchises,
      [...auction.pool, ...auction.deferredSetPlayers, ...updatedUnsoldPool],
      nextLog,
      mode,
    );
    return {
      nextAuction: {
        ...auction,
        unsoldPool: updatedUnsoldPool,
        soldLog: nextLog,
        skippedByFranchiseIds: [],
        skippedSetByFranchiseIds: [],
        status: 'COMPLETE',
      },
      nextFranchises: finalFranchises,
    };
  }

  const nextPlayer = auction.pool[nextIndex];
  const timer = auction.isAcceleratedRound
    ? mode.acceleratedTimerSeconds
    : mode.bidTimerSeconds;
  const isBalancedShuffle = auction.activeSet === 'BALANCED_SHUFFLE';
  const enteredNewSet =
    !auction.isAcceleratedRound &&
    !isBalancedShuffle &&
    nextPlayer.auctionSet !== player.auctionSet;

  return {
    nextAuction: {
      ...auction,
      unsoldPool: updatedUnsoldPool,
      activeSet: auction.isAcceleratedRound
        ? 'UNSOLD_RECALL'
        : isBalancedShuffle
          ? 'BALANCED_SHUFFLE'
          : nextPlayer.auctionSet,
      currentIndex: nextIndex,
      currentBidCr: nextPlayer.basePriceCr,
      highestBidderId: null,
      skippedByFranchiseIds: [],
      skippedSetByFranchiseIds: enteredNewSet ? [] : auction.skippedSetByFranchiseIds,
      secondsRemaining: timer,
      soldLog: nextLog,
      status: enteredNewSet ? 'SET_PREVIEW' : 'BIDDING',
    },
    nextFranchises: updatedFranchises,
  };
}

function topUpShortSquads(
  franchises: Franchise[],
  _pool: Player[],
  _soldLog: AuctionState['soldLog'],
  mode: GameModeSpec,
): Franchise[] {
  const usedIds = new Set<string>();
  for (const f of franchises) {
    for (const s of f.squad) {
      usedIds.add(s.player.id);
    }
  }

  let rookieCounter = 1;
  return franchises.map((f) => {
    let updated = { ...f, squad: [...f.squad] };

    const addPlayer = (candidate: Player) => {
      if (updated.squad.some((s) => s.player.id === candidate.id)) return;
      usedIds.add(candidate.id);
      const price = fromLakhs(Math.min(20, toLakhs(updated.purseRemainingCr)));
      const stampedCandidate: Player = {
        ...candidate,
        currentTeamId: updated.shortCode,
      };
      updated = {
        ...updated,
        purseRemainingCr: Math.max(0, subCr(updated.purseRemainingCr, price)),
        squad: [...updated.squad, { player: stampedCandidate, boughtPriceCr: price }],
      };
    };

    // Strict Emergency / Empty-Pool Rule: NEVER inject S-Rank/A-Rank legends.
    // Generate strictly Rank C / Domestic Rookie prospects (60-72 OVR, ₹0.20 Cr).
    if (getWicketkeeperCount(updated) === 0) {
      const rookieWk = generateDomesticRookiePlayer({
        index: rookieCounter++,
        roleHint: 'WK',
        existingIds: usedIds,
      });
      addPlayer(rookieWk);
    }

    const requiredBowlers = getRequiredBowlersCount(mode);
    let fillGuard = 0;
    while (updated.squad.length < mode.minSquadSize && fillGuard < 40) {
      fillGuard += 1;
      const needNonWk = getNonWkCount(updated) < requiredBowlers;
      const roleHint: Player['role'] = needNonWk
        ? rookieCounter % 3 === 0
          ? 'AR'
          : 'BOWL'
        : rookieCounter % 3 === 0
          ? 'BAT'
          : rookieCounter % 3 === 1
            ? 'BOWL'
            : 'AR';
      const rookie = generateDomesticRookiePlayer({
        index: rookieCounter++,
        roleHint,
        bowlingStyleHint: rookieCounter % 2 === 0 ? 'PACE' : 'SPIN',
        existingIds: usedIds,
      });
      addPlayer(rookie);
    }

    return updated;
  });
}
