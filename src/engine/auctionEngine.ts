import rawPlayers from '../data/players.json';
import {
  AuctionState,
  EraPool,
  Franchise,
  GAME_MODES,
  GameModeId,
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

export function buildAuctionPool(config: RoomConfig): Player[] {
  const mode = GAME_MODES[config.mode];
  const marquee = filterAndDeduplicatePool(config.selectedEras);
  // Shuffle deterministically-ish with Fisher-Yates
  const pool = [...marquee];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const requiredSlots = config.totalTeams * mode.minSquadSize + 4;
  if (pool.length >= requiredSlots) {
    return pool;
  }

  // Generate domestic & overseas squad accelerator players if mode + team count exceeds 30 iconic stars
  const needed = requiredSlots - pool.length;
  const roles: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'WK'];
  for (let i = 0; i < needed; i++) {
    const role = roles[i % roles.length];
    const isOverseas = i % 5 === 4;
    const firstIdx = i % 15 + (isOverseas ? 15 : 0);
    const first = SUPPLEMENTAL_FIRST[firstIdx % SUPPLEMENTAL_FIRST.length];
    const last = SUPPLEMENTAL_LAST[(i * 7 + (isOverseas ? 15 : 0)) % SUPPLEMENTAL_LAST.length];
    const name = `${first} ${last}`;
    const skill = 0.55 + ((i * 13) % 25) / 100;
    pool.push({
      id: `supp_${i + 1}`,
      name,
      role,
      nationality: isOverseas ? 'OVS' : 'IND',
      isOverseas,
      basePriceCr: 0.2,
      eras: config.selectedEras.length > 0 ? [config.selectedEras[0]] : ['2021-2027'],
      publicStats:
        role === 'BAT'
          ? { runs: 420 + ((i * 97) % 1400), strikeRate: 124 + ((i * 11) % 24) }
          : role === 'BOWL'
            ? { wickets: 18 + ((i * 13) % 52), economy: roundCr(7.6 + ((i * 7) % 18) / 10) }
            : role === 'WK'
              ? {
                  runs: 380 + ((i * 83) % 1100),
                  strikeRate: 126 + ((i * 9) % 22),
                  catches: 14 + (i % 30),
                }
              : {
                  runs: 310 + ((i * 71) % 900),
                  strikeRate: 128 + ((i * 13) % 25),
                  wickets: 14 + ((i * 11) % 38),
                  economy: roundCr(7.9 + ((i * 5) % 16) / 10),
                },
      hiddenEngine: {
        hittingRate: role === 'BOWL' ? 0.35 : skill,
        boundaryBias: role === 'BOWL' ? 0.32 : Math.min(0.85, skill + 0.08),
        wicketAccuracy: role === 'BAT' || role === 'WK' ? 0.14 : skill + 0.08,
        economyControl: role === 'BAT' || role === 'WK' ? 0.38 : skill + 0.06,
        fieldingImpact: 0.68 + ((i * 3) % 18) / 100,
      },
    });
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
  const hostCode = hostName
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

  for (let g = 0; g < humanGuests.length && franchises.length < config.totalTeams; g++) {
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
    currentIndex: 0,
    currentBidCr: pool[0]?.basePriceCr ?? 0.2,
    highestBidderId: null,
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: pool.length > 0 ? 'BIDDING' : 'COMPLETE',
  };
}

export function allSquadsMeetMinimum(
  franchises: Franchise[],
  mode: GameModeSpec,
): boolean {
  return franchises.every((f) => f.squad.length >= mode.minSquadSize);
}

export function resolveCurrentLot(
  auction: AuctionState,
  franchises: Franchise[],
  mode: GameModeSpec,
): { nextAuction: AuctionState; nextFranchises: Franchise[] } {
  const player = auction.pool[auction.currentIndex];
  if (!player) {
    return {
      nextAuction: { ...auction, status: 'COMPLETE' },
      nextFranchises: franchises,
    };
  }

  let updatedFranchises = franchises;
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
      };
    } else {
      soldEntry = {
        player,
        franchiseId: null,
        franchiseName: 'Unsold',
        priceCr: 0,
        sold: false,
      };
    }
  } else {
    soldEntry = {
      player,
      franchiseId: null,
      franchiseName: 'Unsold',
      priceCr: 0,
      sold: false,
    };
  }

  const nextLog = [soldEntry, ...auction.soldLog];
  const nextIndex = auction.currentIndex + 1;
  const squadsDone = allSquadsMeetMinimum(updatedFranchises, mode);
  const allFull = updatedFranchises.every((f) => f.squad.length >= mode.maxSquadSize);

  if (allFull || (squadsDone && nextIndex >= auction.pool.length) || nextIndex >= auction.pool.length) {
    // Ensure any franchise still short of minSquadSize is topped up cleanly from remaining unsold players if pool exhausted
    const finalFranchises = topUpShortSquads(updatedFranchises, auction.pool, nextLog, mode);
    return {
      nextAuction: {
        ...auction,
        soldLog: nextLog,
        status: 'COMPLETE',
      },
      nextFranchises: finalFranchises,
    };
  }

  const nextPlayer = auction.pool[nextIndex];
  return {
    nextAuction: {
      ...auction,
      currentIndex: nextIndex,
      currentBidCr: nextPlayer.basePriceCr,
      highestBidderId: null,
      secondsRemaining: mode.bidTimerSeconds,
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
  const unsold = pool.filter((p) => !soldIds.has(p.id));
  let uIdx = 0;

  return franchises.map((f) => {
    let updated = { ...f, squad: [...f.squad] };
    while (updated.squad.length < mode.minSquadSize && uIdx < unsold.length) {
      const candidate = unsold[uIdx++];
      if (
        candidate.isOverseas &&
        getOverseasCount(updated) >= mode.maxOverseasSquad
      ) {
        continue;
      }
      const price = Math.min(0.2, updated.purseRemainingCr);
      updated = {
        ...updated,
        purseRemainingCr: roundCr(Math.max(0, updated.purseRemainingCr - price)),
        squad: [...updated.squad, { player: candidate, boughtPriceCr: 0.2 }],
      };
    }
    return updated;
  });
}
