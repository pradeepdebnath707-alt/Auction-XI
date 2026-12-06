import rawPlayers from '../data/players.json';
import { evaluatePlayerForBot } from './botBidderAI';
import {
  AuctionState,
  EraPool,
  Franchise,
  GAME_MODES,
  GameModeSpec,
  Player,
  PlayerRole,
  RoomConfig,
} from './types';

export const FRANCHISE_PRESETS: Array<{
  name: string;
  shortCode: string;
  accentHex: string;
}> = [
  { name: 'Mumbai Mavericks', shortCode: 'MM', accentHex: '#00E5FF' },
  { name: 'Chennai Royals', shortCode: 'CR', accentHex: '#D4AF37' },
  { name: 'Bengaluru Strikers', shortCode: 'BS', accentHex: '#EF4444' },
  { name: 'Kolkata Knights', shortCode: 'KK', accentHex: '#A855F7' },
  { name: 'Hyderabad Sunrisers', shortCode: 'HS', accentHex: '#F97316' },
  { name: 'Rajasthan Titans', shortCode: 'RT', accentHex: '#EC4899' },
  { name: 'Delhi Capitals XI', shortCode: 'DC', accentHex: '#3B82F6' },
  { name: 'Punjab Kingsmen', shortCode: 'PK', accentHex: '#F43F5E' },
  { name: 'Gujarat Giants', shortCode: 'GG', accentHex: '#10B981' },
  { name: 'Lucknow Chargers', shortCode: 'LC', accentHex: '#14B8A6' },
];

export function roundCr(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatCr(val: number): string {
  return `₹${roundCr(val).toFixed(2)} Cr`;
}

export function getBidIncrement(currentBidCr: number): number {
  const b = roundCr(currentBidCr);
  if (b < 1.0) return 0.1;
  if (b < 5.0) return 0.25;
  return 0.5;
}

export function getNextBidAmount(
  currentBidCr: number,
  highestBidderId: string | null,
): number {
  if (!highestBidderId) {
    return roundCr(currentBidCr);
  }
  return roundCr(currentBidCr + getBidIncrement(currentBidCr));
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

  // Ensure enough non-WK players remain achievable to cover overs at max 3 overs/bowler
  if (player.role === 'WK') {
    const requiredBowlers = getRequiredBowlersCount(mode);
    const nonWkCount = getNonWkCount(franchise);
    const remainingMaxAfterThis = Math.max(
      0,
      mode.maxSquadSize - (franchise.squad.length + 1),
    );
    if (nonWkCount + remainingMaxAfterThis < requiredBowlers) {
      return {
        allowed: false,
        reason: `Must keep slots for ${requiredBowlers} non-WK bowlers (3 ov max each)`,
      };
    }
  }

  const remainingMandatorySlotsAfterThis = Math.max(
    0,
    mode.minSquadSize - (franchise.squad.length + 1),
  );
  const reserveRequired = roundCr(remainingMandatorySlotsAfterThis * 0.2);
  const purseAfterBid = roundCr(franchise.purseRemainingCr - nextBidCr);

  if (purseAfterBid < 0) {
    return { allowed: false, reason: 'Insufficient purse' };
  }
  if (purseAfterBid < reserveRequired) {
    return {
      allowed: false,
      reason: `Must keep ${formatCr(reserveRequired)} for ${remainingMandatorySlotsAfterThis} slots`,
    };
  }
  return { allowed: true, reason: null };
}

export function getBasePlayers(): Player[] {
  return rawPlayers as Player[];
}

export function filterAndDeduplicatePool(
  selectedEras: EraPool[],
  allPlayers: Player[] = getBasePlayers(),
): Player[] {
  const seen = new Set<string>();
  const filtered: Player[] = [];
  for (const player of allPlayers) {
    if (seen.has(player.id)) continue;
    if (player.eras.some((era) => selectedEras.includes(era))) {
      seen.add(player.id);
      filtered.push(player);
    }
  }
  return filtered;
}

const SUPPLEMENTAL_FIRST = [
  'Aarav', 'Rohan', 'Karthik', 'Vikram', 'Siddharth', 'Pranav', 'Nikhil',
  'Varun', 'Harsh', 'Dev', 'Kunal', 'Manish', 'Tushar', 'Ankit', 'Shreyas',
  'Liam', 'Sam', 'Marcus', 'Tom', 'Finn', 'Alex', 'Rilee', 'Marco', 'Noor',
];
const SUPPLEMENTAL_LAST = [
  'Verma', 'Deshmukh', 'Nair', 'Bhatia', 'Kulkarni', 'Chauhan', 'Joshi',
  'Tiwari', 'Reddy', 'Gill', 'Saini', 'Mavi', 'Porel', 'Bishnoi', 'Rana',
  'Hales', 'Salt', 'Coetzee', 'Ellis', 'Allen', 'Zampa', 'Phillips', 'Jansen',
];

function createSupplementalPlayer(
  index: number,
  role: PlayerRole,
  selectedEras: EraPool[],
  forceDomestic = false,
): Player {
  const isOverseas = forceDomestic ? false : index % 5 === 4;
  const firstIdx = (index % 15) + (isOverseas ? 15 : 0);
  const first = SUPPLEMENTAL_FIRST[firstIdx % SUPPLEMENTAL_FIRST.length];
  const last =
    SUPPLEMENTAL_LAST[
      (index * 7 + (isOverseas ? 15 : 0)) % SUPPLEMENTAL_LAST.length
    ];
  const name = `${first} ${last}`;
  const skill = 0.55 + ((index * 13) % 25) / 100;
  return {
    id: `supp_${role.toLowerCase()}_${index + 1}`,
    name,
    role,
    nationality: isOverseas ? 'OVS' : 'IND',
    isOverseas,
    basePriceCr: 0.2,
    eras: selectedEras.length > 0 ? [selectedEras[0]] : ['2021-2027'],
    publicStats:
      role === 'BAT'
        ? { runs: 420 + ((index * 97) % 1400), strikeRate: 124 + ((index * 11) % 24) }
        : role === 'BOWL'
          ? {
              wickets: 18 + ((index * 13) % 52),
              economy: roundCr(7.6 + ((index * 7) % 18) / 10),
            }
          : role === 'WK'
            ? {
                runs: 380 + ((index * 83) % 1100),
                strikeRate: 126 + ((index * 9) % 22),
                catches: 14 + (index % 30),
              }
            : {
                runs: 310 + ((index * 71) % 900),
                strikeRate: 128 + ((index * 13) % 25),
                wickets: 14 + ((index * 11) % 38),
                economy: roundCr(7.9 + ((index * 5) % 16) / 10),
              },
    hiddenEngine: {
      hittingRate: role === 'BOWL' ? 0.35 : skill,
      boundaryBias: role === 'BOWL' ? 0.32 : Math.min(0.85, skill + 0.08),
      wicketAccuracy: role === 'BAT' || role === 'WK' ? 0.14 : skill + 0.08,
      economyControl: role === 'BAT' || role === 'WK' ? 0.38 : skill + 0.06,
      fieldingImpact: 0.68 + ((index * 3) % 18) / 100,
    },
  };
}

export function buildAuctionPool(config: RoomConfig): Player[] {
  const mode = GAME_MODES[config.mode];
  const marquee = filterAndDeduplicatePool(config.selectedEras);
  const pool = [...marquee];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  let suppIdx = 0;
  // Guarantee at least totalTeams + 2 domestic/mixed Wicketkeepers so every team can fill 1 WK
  const minWksNeeded = config.totalTeams + 2;
  let wkCountInPool = pool.filter((p) => p.role === 'WK').length;
  while (wkCountInPool < minWksNeeded) {
    pool.push(
      createSupplementalPlayer(suppIdx++, 'WK', config.selectedEras, true),
    );
    wkCountInPool++;
  }

  const requiredSlots = config.totalTeams * mode.minSquadSize + 4;
  const roles: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'BOWL'];
  while (pool.length < requiredSlots) {
    const role = roles[suppIdx % roles.length];
    pool.push(createSupplementalPlayer(suppIdx++, role, config.selectedEras));
  }

  return pool;
}

export function createInitialFranchises(
  config: RoomConfig,
  humanGuests: Array<{ name: string; shortCode: string }> = [],
): Franchise[] {
  const mode = GAME_MODES[config.mode];
  const franchises: Franchise[] = [];
  const usedNames = new Set<string>();

  const hostName = config.hostFranchiseName.trim() || 'Mumbai Mavericks';
  usedNames.add(hostName.toLowerCase());
  const hostCode =
    hostName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'HST';

  franchises.push({
    id: 'team_host',
    name: hostName,
    shortCode: hostCode,
    accentHex: '#00E5FF',
    isBot: false,
    isHost: true,
    purseRemainingCr: mode.startingPurseCr,
    squad: [],
  });

  const maxHumanSlots = Math.max(1, config.totalTeams - config.botAllowance);

  for (
    let g = 0;
    g < humanGuests.length && franchises.length < maxHumanSlots;
    g++
  ) {
    const guest = humanGuests[g];
    usedNames.add(guest.name.toLowerCase());
    franchises.push({
      id: `team_guest_${g + 1}`,
      name: guest.name,
      shortCode: guest.shortCode,
      accentHex: FRANCHISE_PRESETS[(g + 1) % FRANCHISE_PRESETS.length].accentHex,
      isBot: false,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      squad: [],
    });
  }

  let presetIdx = 0;
  // Remaining slots up to maxHumanSlots become local human seats (or if botAllowance fills rest)
  while (franchises.length < maxHumanSlots) {
    const preset = FRANCHISE_PRESETS[presetIdx % FRANCHISE_PRESETS.length];
    presetIdx++;
    if (usedNames.has(preset.name.toLowerCase())) continue;
    usedNames.add(preset.name.toLowerCase());
    franchises.push({
      id: `team_human_${franchises.length}`,
      name: preset.name,
      shortCode: preset.shortCode,
      accentHex: preset.accentHex,
      isBot: false,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      squad: [],
    });
  }

  // Explicitly create `botAllowance` AI franchises
  while (franchises.length < config.totalTeams) {
    const preset = FRANCHISE_PRESETS[presetIdx % FRANCHISE_PRESETS.length];
    presetIdx++;
    if (usedNames.has(preset.name.toLowerCase())) continue;
    usedNames.add(preset.name.toLowerCase());
    franchises.push({
      id: `team_bot_${franchises.length}`,
      name: preset.name,
      shortCode: preset.shortCode,
      accentHex: preset.accentHex,
      isBot: true,
      isHost: false,
      purseRemainingCr: mode.startingPurseCr,
      squad: [],
    });
  }

  return franchises;
}

export function createInitialAuctionState(config: RoomConfig): AuctionState {
  const mode = GAME_MODES[config.mode];
  const pool = buildAuctionPool(config);
  return {
    pool,
    unsoldPool: [],
    isAcceleratedRound: false,
    currentIndex: 0,
    currentBidCr: pool[0]?.basePriceCr ?? 0.2,
    highestBidderId: null,
    skippedByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: pool.length > 0 ? 'BIDDING' : 'COMPLETE',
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
    (f) => f.squad.length < mode.maxSquadSize && f.purseRemainingCr >= 0.2,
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

/**
 * Resolves the active player immediately via AI Bots when 100% of human franchises tap Skip.
 * If Bots want the player within purse & role caps, awards to the highest-valuing Bot;
 * otherwise marks the player UNSOLD and moves them to `unsoldPool`.
 */
export function resolveViaBotConsensusSkip(
  auction: AuctionState,
  franchises: Franchise[],
  mode: GameModeSpec,
  botCapsOverride?: Record<string, number>,
): { nextAuction: AuctionState; nextFranchises: Franchise[] } {
  const player = auction.pool[auction.currentIndex];
  if (!player) {
    return {
      nextAuction: { ...auction, status: 'COMPLETE' },
      nextFranchises: franchises,
    };
  }

  const bots = franchises.filter((f) => f.isBot);
  const botValuations = bots
    .map((bot) => {
      const cap =
        botCapsOverride?.[bot.id] ??
        evaluatePlayerForBot(bot, player, mode).maxWillingCr;
      const canBase = validateBid(
        bot,
        player,
        auction.highestBidderId ? getNextBidAmount(auction.currentBidCr, auction.highestBidderId) : player.basePriceCr,
        auction.highestBidderId,
        mode,
      );
      return { bot, cap, canBid: canBase.allowed };
    })
    .filter((entry) => entry.canBid && entry.cap >= player.basePriceCr);

  let updatedAuction = { ...auction };

  if (botValuations.length > 0) {
    // Simulate instant bidding war among interested bots
    const sorted = [...botValuations].sort((a, b) => b.cap - a.cap);
    const winner = sorted[0];
    const runnerUpCap = sorted[1]?.cap ?? player.basePriceCr;

    let finalPrice = auction.highestBidderId
      ? getNextBidAmount(auction.currentBidCr, auction.highestBidderId)
      : player.basePriceCr;

    // Price rises up to runner-up's cap (capped at winner's cap and legal purse guard)
    while (finalPrice < runnerUpCap && finalPrice < winner.cap) {
      const nextStep = getNextBidAmount(finalPrice, winner.bot.id);
      if (nextStep > winner.cap) break;
      const valid = validateBid(winner.bot, player, nextStep, null, mode);
      if (!valid.allowed) break;
      finalPrice = nextStep;
    }

    const winnerCheck = validateBid(
      winner.bot,
      player,
      finalPrice,
      auction.highestBidderId,
      mode,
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
    );
    return { ...res, resolvedBySkip: true };
  }

  return {
    nextAuction: { ...auction, skippedByFranchiseIds: nextSkips },
    nextFranchises: franchises,
    resolvedBySkip: false,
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
    if (winner) {
      updatedFranchises = franchises.map((f) =>
        f.id === winner.id
          ? {
              ...f,
              purseRemainingCr: roundCr(f.purseRemainingCr - auction.currentBidCr),
              squad: [...f.squad, { player, boughtPriceCr: auction.currentBidCr }],
            }
          : f,
      );
      soldEntry = {
        player,
        franchiseId: winner.id,
        franchiseName: winner.name,
        priceCr: auction.currentBidCr,
        sold: true,
        viaBotResolution,
      };
    } else {
      updatedUnsoldPool.push(player);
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
        status: 'COMPLETE',
      },
      nextFranchises: finalFranchises,
    };
  }

  // Primary pool ended: enter End-of-Auction Unsold Accelerated Round (6s timer) if unsold players exist & teams have open slots
  if (nextIndex >= auction.pool.length) {
    if (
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
          unsoldPool: [],
          isAcceleratedRound: true,
          currentIndex: 0,
          currentBidCr: accelPool[0].basePriceCr,
          highestBidderId: null,
          skippedByFranchiseIds: [],
          secondsRemaining: mode.acceleratedTimerSeconds,
          soldLog: nextLog,
          status: 'BIDDING',
        },
        nextFranchises: updatedFranchises,
      };
    }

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
        status: 'COMPLETE',
      },
      nextFranchises: finalFranchises,
    };
  }

  const nextPlayer = auction.pool[nextIndex];
  const timer = auction.isAcceleratedRound
    ? mode.acceleratedTimerSeconds
    : mode.bidTimerSeconds;

  return {
    nextAuction: {
      ...auction,
      unsoldPool: updatedUnsoldPool,
      currentIndex: nextIndex,
      currentBidCr: nextPlayer.basePriceCr,
      highestBidderId: null,
      skippedByFranchiseIds: [],
      secondsRemaining: timer,
      soldLog: nextLog,
      status: 'BIDDING',
    },
    nextFranchises: updatedFranchises,
  };
}

function topUpShortSquads(
  franchises: Franchise[],
  pool: Player[],
  soldLog: AuctionState['soldLog'],
  mode: GameModeSpec,
): Franchise[] {
  const soldIds = new Set(soldLog.filter((s) => s.sold).map((s) => s.player.id));
  const available = pool.filter((p) => !soldIds.has(p.id));
  const usedIds = new Set<string>();
  let fallbackCounter = 500;

  return franchises.map((f) => {
    let updated = { ...f, squad: [...f.squad] };

    const addPlayer = (candidate: Player) => {
      usedIds.add(candidate.id);
      const price = Math.min(0.2, updated.purseRemainingCr);
      updated = {
        ...updated,
        purseRemainingCr: roundCr(Math.max(0, updated.purseRemainingCr - price)),
        squad: [...updated.squad, { player: candidate, boughtPriceCr: 0.2 }],
      };
    };

    // 1. Guarantee Mandatory 1 WK if franchise has 0 WKs
    if (getWicketkeeperCount(updated) === 0) {
      const ovsFull = getOverseasCount(updated) >= mode.maxOverseasSquad;
      const unsoldWk = available.find(
        (p) =>
          !usedIds.has(p.id) &&
          p.role === 'WK' &&
          (!ovsFull || !p.isOverseas),
      );
      if (unsoldWk) {
        addPlayer(unsoldWk);
      } else {
        addPlayer(
          createSupplementalPlayer(fallbackCounter++, 'WK', ['2021-2027'], true),
        );
      }
    }

    // 2. Fill remaining mandatory slots up to minSquadSize, prioritizing non-WK bowlers
    const requiredBowlers = getRequiredBowlersCount(mode);
    while (updated.squad.length < mode.minSquadSize) {
      const ovsFull = getOverseasCount(updated) >= mode.maxOverseasSquad;
      const needNonWk = getNonWkCount(updated) < requiredBowlers;
      const candidate = available.find(
        (p) =>
          !usedIds.has(p.id) &&
          (!ovsFull || !p.isOverseas) &&
          (!needNonWk || p.role !== 'WK'),
      );
      if (candidate) {
        addPlayer(candidate);
      } else {
        const fallbackRole: PlayerRole = needNonWk ? 'BOWL' : 'BAT';
        addPlayer(
          createSupplementalPlayer(
            fallbackCounter++,
            fallbackRole,
            ['2021-2027'],
            true,
          ),
        );
      }
    }

    return updated;
  });
}
