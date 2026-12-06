import rawPlayers from '../data/players.json';
import {
  AUCTION_SET_ORDER,
  AuctionSetId,
  EraPool,
  Player,
  RoomConfig,
} from './types';

function shuffleWithinSet(players: Player[], rng: () => number = Math.random): Player[] {
  const arr = [...players];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function loadCuratedPlayers(): Player[] {
  return rawPlayers as Player[];
}

export function filterAndDeduplicatePlayers(
  selectedEras: EraPool[],
  allPlayers: Player[] = loadCuratedPlayers(),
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

export function groupPlayersByAuctionSet(
  players: Player[],
): Record<AuctionSetId, Player[]> {
  const grouped: Record<AuctionSetId, Player[]> = {
    MARQUEE: [],
    BAT: [],
    ALL: [],
    WK: [],
    BOWL: [],
  };

  for (const p of players) {
    const fallbackSet: AuctionSetId = p.role === 'AR' ? 'ALL' : p.role;
    const setId: AuctionSetId = AUCTION_SET_ORDER.includes(p.auctionSet)
      ? p.auctionSet
      : fallbackSet;
    grouped[setId].push(p);
  }

  return grouped;
}

/**
 * Builds the strict 5-set ordered IPL auction pool strictly from curated players.json:
 *   Set 1: MARQUEE -> Set 2: BAT -> Set 3: ALL -> Set 4: WK -> Set 5: BOWL
 * Randomizes arrival order strictly WITHIN each set. Never generates dummy players.
 */
export function buildSetWiseAuctionPool(
  config: RoomConfig,
  rng: () => number = Math.random,
): Player[] {
  const curated = filterAndDeduplicatePlayers(config.selectedEras);
  const grouped = groupPlayersByAuctionSet(curated);

  const orderedPool: Player[] = [];
  for (const setId of AUCTION_SET_ORDER) {
    orderedPool.push(...shuffleWithinSet(grouped[setId], rng));
  }
  return orderedPool;
}

export function getSetPlayersPreview(
  auctionPool: Player[],
  activeSet: AuctionSetId | 'UNSOLD_RECALL',
  isAcceleratedRound: boolean,
): Player[] {
  const inSet = isAcceleratedRound
    ? auctionPool
    : auctionPool.filter((p) => p.auctionSet === activeSet);

  return [...inSet].sort(
    (a, b) => b.basePriceCr - a.basePriceCr || a.name.localeCompare(b.name),
  );
}
