import rawPlayers from '../data/players.json';
import {
  AUCTION_SET_ORDER,
  AuctionSetId,
  BalancedDeckSpec,
  BalancedShuffleDeckConfig,
  DEFAULT_SHUFFLE_DECK_CONFIG,
  DEFAULT_SHUFFLE_WEIGHTS,
  EraPool,
  Player,
  RoomConfig,
  resolveModeSpec,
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
  const seen = new Set<string>();
  const unique: Player[] = [];
  for (const player of rawPlayers as Player[]) {
    if (!seen.has(player.id)) {
      seen.add(player.id);
      unique.push(player);
    }
  }
  return unique;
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

type NonWkBucketKey = 'bat' | 'pace' | 'all' | 'spin';
const NON_WK_PRIORITY: NonWkBucketKey[] = ['bat', 'pace', 'all', 'spin'];

/**
 * Computes exact mode-aware, team-scaled Balanced Shuffle Deck sizing & role distribution:
 * - Blitz (7/team): 35 players for 4 teams, or (7 * totalTeams) + 7; WK = totalTeams + 1.
 * - Standard (15/team): (16 * totalTeams) + 2; WK = totalTeams + 1 (+1 if totalTeams >= 6).
 * - Super Realistic (18-25/team): 100 players (<6 teams) or (20 * totalTeams) + 10 (6+ teams); WK = totalTeams + 2.
 * - Freestyle (Custom): ((customMaxSquadSize + 1) * totalTeams) + 2; WK = totalTeams + 1.
 */
export function computeBalancedDeckSpec(
  config: RoomConfig,
  overrideDeckConfig?: BalancedShuffleDeckConfig,
  allPlayers: Player[] = loadCuratedPlayers(),
): BalancedDeckSpec {
  const modeSpec = resolveModeSpec(config);
  const totalTeams = config.totalTeams;

  let rawDeckSize: number;
  let minWkFloor: number;

  if (config.mode === 'BLITZ') {
    rawDeckSize = totalTeams <= 4 ? 35 : 7 * totalTeams + 7;
    minWkFloor = totalTeams + 1;
  } else if (config.mode === 'STANDARD') {
    rawDeckSize = 16 * totalTeams + 2;
    minWkFloor = totalTeams >= 6 ? totalTeams + 2 : totalTeams + 1;
  } else if (config.mode === 'SUPER_REALISTIC') {
    rawDeckSize = totalTeams >= 6 ? 20 * totalTeams + 10 : 100;
    minWkFloor = totalTeams + 2;
  } else {
    rawDeckSize = (modeSpec.maxSquadSize + 1) * totalTeams + 2;
    minWkFloor = totalTeams + 1;
  }

  const avail = {
    wk: allPlayers.filter((p) => p.role === 'WK').length,
    bat: allPlayers.filter((p) => p.role === 'BAT').length,
    all: allPlayers.filter((p) => p.role === 'AR').length,
    pace: allPlayers.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE').length,
    spin: allPlayers.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN').length,
  };
  const totalNonWkAvail = avail.bat + avail.all + avail.pace + avail.spin;
  const maxPossibleDeck = avail.wk + totalNonWkAvail;
  const deckSize = Math.min(rawDeckSize, maxPossibleDeck);
  const wkCount = Math.min(minWkFloor, avail.wk, deckSize);
  let remaining = Math.max(0, deckSize - wkCount);

  const deckCfg = overrideDeckConfig ?? config.shuffleDeckConfig ?? DEFAULT_SHUFFLE_DECK_CONFIG;
  const rawWeights =
    deckCfg.ratioMode === 'CUSTOM_RATIOS'
      ? {
          bat: Math.max(0, deckCfg.weights.bat),
          all: Math.max(0, deckCfg.weights.all),
          pace: Math.max(0, deckCfg.weights.pace),
          spin: Math.max(0, deckCfg.weights.spin),
        }
      : { ...DEFAULT_SHUFFLE_WEIGHTS };

  const weightTotal = rawWeights.bat + rawWeights.all + rawWeights.pace + rawWeights.spin;
  const effectiveWeights =
    weightTotal > 0 ? rawWeights : { ...DEFAULT_SHUFFLE_WEIGHTS };

  const counts: Record<NonWkBucketKey, number> = {
    bat: 0,
    all: 0,
    pace: 0,
    spin: 0,
  };

  let guard = 0;
  while (remaining > 0 && guard < 12) {
    guard++;
    const weightedEligible = NON_WK_PRIORITY.filter(
      (k) => counts[k] < avail[k] && effectiveWeights[k] > 0,
    );
    const active =
      weightedEligible.length > 0
        ? weightedEligible
        : NON_WK_PRIORITY.filter((k) => counts[k] < avail[k]);
    if (active.length === 0) break;

    const useEqualFallback = weightedEligible.length === 0;
    const sumW = useEqualFallback
      ? active.length
      : active.reduce((acc, k) => acc + effectiveWeights[k], 0);

    const remainders: Array<{ key: NonWkBucketKey; frac: number }> = [];
    let assignedThisPass = 0;

    for (const k of active) {
      const w = useEqualFallback ? 1 : effectiveWeights[k];
      const exact = (remaining * w) / sumW;
      const room = avail[k] - counts[k];
      const add = Math.min(room, Math.floor(exact));
      counts[k] += add;
      assignedThisPass += add;
      remainders.push({
        key: k,
        frac: counts[k] < avail[k] ? exact - Math.floor(exact) : -1,
      });
    }

    let leftover = remaining - assignedThisPass;
    remainders.sort(
      (a, b) =>
        b.frac - a.frac ||
        NON_WK_PRIORITY.indexOf(a.key) - NON_WK_PRIORITY.indexOf(b.key),
    );
    for (const item of remainders) {
      if (leftover <= 0) break;
      if (counts[item.key] < avail[item.key]) {
        counts[item.key] += 1;
        leftover -= 1;
      }
    }

    remaining = leftover;
  }

  return {
    deckSize,
    wkCount,
    minWkFloor,
    batCount: counts.bat,
    allCount: counts.all,
    paceCount: counts.pace,
    spinCount: counts.spin,
  };
}

/**
 * Builds the mode-aware, team-scaled Balanced Shuffle Deck:
 * Prioritizes config.selectedEras first and pulls top popular star players matching each
 * role/bowling-style count from curated players.json, shuffled into a single unified deck.
 * Balanced Shuffle Deck is strictly exclusive: never queues standard sets (`remainingPool: []`).
 */
export function buildDynamicBalancedDeck(
  config: RoomConfig,
  overrideDeckConfig?: BalancedShuffleDeckConfig,
  rng: () => number = Math.random,
): { deck: Player[]; remainingPool: Player[]; spec: BalancedDeckSpec } {
  const allStars = loadCuratedPlayers();
  const eraStars = filterAndDeduplicatePlayers(config.selectedEras, allStars);
  const eraIds = new Set(eraStars.map((p) => p.id));
  const spec = computeBalancedDeckSpec(config, overrideDeckConfig, allStars);

  const rankComparator = (a: Player, b: Player) => {
    const aInEra = eraIds.has(a.id) ? 1 : 0;
    const bInEra = eraIds.has(b.id) ? 1 : 0;
    if (bInEra !== aInEra) return bInEra - aInEra;
    return popularityRankScore(b) - popularityRankScore(a) || a.name.localeCompare(b.name);
  };

  const pickTopN = (
    count: number,
    predicate: (p: Player) => boolean,
    usedIds: Set<string>,
  ): Player[] => {
    if (count <= 0) return [];
    const candidates = allStars
      .filter((p) => !usedIds.has(p.id) && predicate(p))
      .sort(rankComparator)
      .slice(0, count);
    for (const c of candidates) usedIds.add(c.id);
    return candidates;
  };

  const used = new Set<string>();
  const wks = pickTopN(spec.wkCount, (p) => p.role === 'WK', used);
  const bats = pickTopN(spec.batCount, (p) => p.role === 'BAT', used);
  const alls = pickTopN(spec.allCount, (p) => p.role === 'AR', used);
  const paces = pickTopN(
    spec.paceCount,
    (p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE',
    used,
  );
  const spins = pickTopN(
    spec.spinCount,
    (p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN',
    used,
  );

  const deck = shuffleWithinSet([...wks, ...bats, ...alls, ...paces, ...spins], rng);

  return { deck, remainingPool: [], spec };
}

export function getSetPlayersPreview(
  auctionPool: Player[],
  activeSet: AuctionSetId | 'UNSOLD_RECALL' | 'BALANCED_SHUFFLE',
  isAcceleratedRound: boolean,
): Player[] {
  const inSet =
    isAcceleratedRound || activeSet === 'BALANCED_SHUFFLE'
      ? auctionPool
      : auctionPool.filter((p) => p.auctionSet === activeSet);

  const seen = new Set<string>();
  const unique: Player[] = [];
  for (const p of inSet) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      unique.push(p);
    }
  }

  return unique.sort(
    (a, b) => b.basePriceCr - a.basePriceCr || a.name.localeCompare(b.name),
  );
}
