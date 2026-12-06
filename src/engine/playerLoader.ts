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

function popularityRankScore(p: Player): number {
  const matches = p.publicStats.matches ?? 0;
  const marqueeBoost = p.auctionSet === 'MARQUEE' ? 500 : 0;
  const baseBoost = p.basePriceCr * 40;
  return marqueeBoost + matches + baseBoost;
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

/**
 * Builds the optional "Top 100 Balanced Shuffle Deck":
 *   20 Popular BAT + 20 Popular WK + 20 Popular AR (ALL) + 20 Popular PACE + 20 Popular SPIN
 * Prioritizes config.selectedEras first and pads from the global star archive if a narrow era
 * filter has fewer than 20 in any category so the deck ALWAYS hits exactly 100 stars.
 */
export function buildTop100BalancedDeck(
  config: RoomConfig,
  rng: () => number = Math.random,
): { deck100: Player[]; remainingPool: Player[] } {
  const allStars = loadCuratedPlayers();
  const eraStars = filterAndDeduplicatePlayers(config.selectedEras, allStars);
  const eraIds = new Set(eraStars.map((p) => p.id));

  const rankComparator = (a: Player, b: Player) => {
    const aInEra = eraIds.has(a.id) ? 1 : 0;
    const bInEra = eraIds.has(b.id) ? 1 : 0;
    if (bInEra !== aInEra) return bInEra - aInEra;
    return popularityRankScore(b) - popularityRankScore(a) || a.name.localeCompare(b.name);
  };

  const pickTop20 = (predicate: (p: Player) => boolean, usedIds: Set<string>): Player[] => {
    const candidates = allStars
      .filter((p) => !usedIds.has(p.id) && predicate(p))
      .sort(rankComparator)
      .slice(0, 20);
    for (const c of candidates) usedIds.add(c.id);
    return candidates;
  };

  const used = new Set<string>();
  const bat20 = pickTop20((p) => p.role === 'BAT', used);
  const wk20 = pickTop20((p) => p.role === 'WK', used);
  const ar20 = pickTop20((p) => p.role === 'AR', used);
  const pace20 = pickTop20((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE', used);
  const spin20 = pickTop20((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN', used);

  const deck100 = shuffleWithinSet([...bat20, ...wk20, ...ar20, ...pace20, ...spin20], rng);

  // Remaining players ordered by Sets in case franchises still have unfilled mandatory slots after the 100 lots
  const groupedRemaining = groupPlayersByAuctionSet(
    eraStars.filter((p) => !used.has(p.id)),
  );
  const remainingPool: Player[] = [];
  for (const setId of AUCTION_SET_ORDER) {
    remainingPool.push(...shuffleWithinSet(groupedRemaining[setId], rng));
  }

  return { deck100, remainingPool };
}

export function getSetPlayersPreview(
  auctionPool: Player[],
  activeSet: AuctionSetId | 'UNSOLD_RECALL' | 'TOP_100_SHUFFLE',
  isAcceleratedRound: boolean,
): Player[] {
  const inSet =
    isAcceleratedRound || activeSet === 'TOP_100_SHUFFLE'
      ? auctionPool
      : auctionPool.filter((p) => p.auctionSet === activeSet);

  return [...inSet].sort(
    (a, b) => b.basePriceCr - a.basePriceCr || a.name.localeCompare(b.name),
  );
}
