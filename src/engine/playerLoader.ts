import rawPlayers from '../data/players.json';
import {
  OFFICIAL_ABILITY_TITLE_SET,
  OFFICIAL_TITLE_TIERS,
  computeUnifiedPlayerAttributes,
  getOfficialAbilityTag,
  getPlayerRankProfile,
} from './ballResolutionEngine';
import { getMemePlayers } from './memePlayers';
import {
  ALL_ERAS,
  AUCTION_SET_ORDER,
  AuctionSetId,
  BalancedDeckSpec,
  BalancedShuffleDeckConfig,
  BattingStyle,
  BowlingStyle,
  CareerSaveStats,
  DEFAULT_SHUFFLE_DECK_CONFIG,
  DEFAULT_SHUFFLE_WEIGHTS,
  EraPool,
  GameModeId,
  HiddenEngine,
  OvrDisplayMode,
  Player,
  PlayerAttributes,
  PlayerRole,
  PublicStats,
  RankTierCode,
  RoomConfig,
  SELECTABLE_ERA_YEARS,
  normalizeActiveRules,
  resolveModeSpec,
} from './types';

function clampOvr(val: number): number {
  return Math.max(55, Math.min(99, Math.round(val)));
}

function rankFromOvr(ovr: number): RankTierCode {
  if (ovr >= 90) return 'S';
  if (ovr >= 83) return 'A';
  if (ovr >= 75) return 'B';
  return 'C';
}

const ERA_POOL_TO_YEARS: Record<EraPool, number[]> = {
  '2008-2010': [2008, 2010],
  '2011-2015': [],
  '2016-2020': [2016, 2019, 2020],
  '2021-2027': [2024, 2026],
};

/** Real-life iconic seasonal ratings so Peak/Single-Year OVR reflects authentic IPL legend peaks. */
const ICONIC_YEARLY_OVERRIDES: Record<string, { peakYear: number; ratings: Record<number, number> }> = {
  'virat kohli': { peakYear: 2016, ratings: { 2008: 74, 2010: 84, 2016: 99, 2019: 94, 2020: 91, 2024: 95, 2026: 94 } },
  'andre russell': { peakYear: 2019, ratings: { 2016: 89, 2019: 97, 2020: 86, 2024: 90, 2026: 87 } },
  'ab de villiers': { peakYear: 2016, ratings: { 2008: 82, 2010: 88, 2016: 98, 2019: 93, 2020: 92 } },
  'rohit sharma': { peakYear: 2019, ratings: { 2008: 81, 2010: 86, 2016: 92, 2019: 96, 2020: 95, 2024: 89, 2026: 88 } },
  'ms dhoni': { peakYear: 2010, ratings: { 2008: 92, 2010: 96, 2016: 88, 2019: 94, 2020: 83, 2024: 85, 2026: 82 } },
  'jasprit bumrah': { peakYear: 2024, ratings: { 2016: 85, 2019: 96, 2020: 96, 2024: 98, 2026: 97 } },
  'lasith malinga': { peakYear: 2010, ratings: { 2008: 90, 2010: 97, 2016: 91, 2019: 88 } },
  'chris gayle': { peakYear: 2016, ratings: { 2008: 85, 2010: 88, 2016: 96, 2019: 91, 2020: 86 } },
  'sunil narine': { peakYear: 2024, ratings: { 2016: 92, 2019: 90, 2020: 85, 2024: 97, 2026: 93 } },
  'rashid khan': { peakYear: 2019, ratings: { 2016: 82, 2019: 96, 2020: 96, 2024: 92, 2026: 91 } },
  'david warner': { peakYear: 2016, ratings: { 2010: 84, 2016: 97, 2019: 95, 2020: 92, 2024: 82 } },
  'suresh raina': { peakYear: 2010, ratings: { 2008: 87, 2010: 95, 2016: 92, 2019: 85, 2020: 80 } },
  'suryakumar yadav': { peakYear: 2024, ratings: { 2016: 74, 2019: 88, 2020: 92, 2024: 96, 2026: 95 } },
  'hardik pandya': { peakYear: 2019, ratings: { 2016: 80, 2019: 95, 2020: 90, 2024: 88, 2026: 91 } },
  'shane watson': { peakYear: 2010, ratings: { 2008: 94, 2010: 95, 2016: 87, 2019: 88, 2020: 82 } },
  'yuzvendra chahal': { peakYear: 2020, ratings: { 2016: 87, 2019: 89, 2020: 93, 2024: 90, 2026: 88 } },
  'kl rahul': { peakYear: 2020, ratings: { 2016: 86, 2019: 92, 2020: 95, 2024: 88, 2026: 90 } },
  'ravindra jadeja': { peakYear: 2020, ratings: { 2008: 75, 2010: 80, 2016: 85, 2019: 89, 2020: 93, 2024: 90, 2026: 89 } },
  'jos buttler': { peakYear: 2024, ratings: { 2016: 80, 2019: 91, 2020: 88, 2024: 94, 2026: 92 } },
  'pat cummins': { peakYear: 2024, ratings: { 2016: 78, 2019: 84, 2020: 87, 2024: 92, 2026: 91 } },
  'bhuvneshwar kumar': { peakYear: 2016, ratings: { 2010: 76, 2016: 94, 2019: 86, 2020: 84, 2024: 85, 2026: 83 } },
  'trent boult': { peakYear: 2020, ratings: { 2016: 82, 2019: 86, 2020: 94, 2024: 90, 2026: 89 } },
};

function computeActiveYearsAndRatings(
  player: Partial<Player> & { id: string; name: string; eras: EraPool[] },
  baseOvr: number,
): { activeYears: number[]; debutYear: number; peakYear: number; yearlyRatings: Record<number, number> } {
  if (player.yearlyRatings && Object.keys(player.yearlyRatings).length > 0) {
    const years = Object.keys(player.yearlyRatings)
      .map(Number)
      .filter((y) => Number.isFinite(y))
      .sort((a, b) => a - b);
    let bestYear = years[years.length - 1] ?? 2026;
    let bestVal = -1;
    for (const y of years) {
      const v = player.yearlyRatings[y];
      if (v >= bestVal) {
        bestVal = v;
        bestYear = y;
      }
    }
    return {
      activeYears: player.activeYears && player.activeYears.length > 0 ? player.activeYears : years,
      debutYear: player.debutYear ?? years[0] ?? 2026,
      peakYear: player.peakYear ?? bestYear,
      yearlyRatings: player.yearlyRatings,
    };
  }

  const lowerName = player.name.trim().toLowerCase();
  const iconic = ICONIC_YEARLY_OVERRIDES[lowerName];
  if (iconic) {
    const years = Object.keys(iconic.ratings).map(Number).sort((a, b) => a - b);
    return {
      activeYears: years,
      debutYear: years[0],
      peakYear: iconic.peakYear,
      yearlyRatings: { ...iconic.ratings },
    };
  }

  // Strictly derive active years from the player's era tags (NO out-of-era leakage!)
  const yearSet = new Set<number>();
  for (const era of player.eras) {
    const mapped = ERA_POOL_TO_YEARS[era] ?? [];
    for (const y of mapped) yearSet.add(y);
  }
  let activeYears = Array.from(yearSet).sort((a, b) => a - b);
  // If a player only has '2011-2015', allow 2010/2016 adjacency safely without leaking into 2024/2026
  if (activeYears.length === 0) {
    if (player.eras.includes('2011-2015')) {
      activeYears = [2010, 2016];
    } else {
      activeYears = [2024, 2026];
    }
  }
  if (player.retiredYear) {
    const filtered = activeYears.filter((y) => y <= player.retiredYear!);
    if (filtered.length > 0) activeYears = filtered;
  }

  let hash = 0;
  for (let i = 0; i < player.id.length; i++) {
    hash = (hash * 31 + player.id.charCodeAt(i)) >>> 0;
  }

  // Pick a deterministic peak year skewed slightly toward middle/prime active year
  const peakIdx =
    activeYears.length === 1
      ? 0
      : activeYears.length === 2
        ? hash % 2
        : 1 + (hash % (activeYears.length - 1));
  const peakYear = activeYears[peakIdx] ?? activeYears[activeYears.length - 1];
  const peakBoost = player.isRookie ? 0 : Math.min(3, hash % 4);
  const peakRating = player.isRookie
    ? Math.max(60, Math.min(72, baseOvr))
    : clampOvr(baseOvr + peakBoost);

  const yearlyRatings: Record<number, number> = {};
  for (let i = 0; i < activeYears.length; i++) {
    const y = activeYears[i];
    if (player.isRookie) {
      yearlyRatings[y] = clampOvr(Math.max(60, Math.min(72, baseOvr)));
      continue;
    }
    const dist = Math.abs(i - peakIdx);
    const jitter = ((hash >> (i % 8)) % 3) - 1; // -1..+1
    const delta = dist === 0 ? 0 : -(dist * 2.4) + jitter;
    const minFloor = Math.max(58, baseOvr - 12);
    yearlyRatings[y] = clampOvr(Math.max(minFloor, peakRating + delta));
  }

  return {
    activeYears,
    debutYear: activeYears[0],
    peakYear,
    yearlyRatings,
  };
}

export function getOvrModeForSelectedYears(selectedYears?: number[]): {
  mode: OvrDisplayMode;
  label: string;
} {
  if (
    !selectedYears ||
    selectedYears.length === 0 ||
    selectedYears.length >= SELECTABLE_ERA_YEARS.length
  ) {
    return { mode: 'PEAK', label: 'PEAK OVR' };
  }
  if (selectedYears.length === 1) {
    return { mode: 'YEAR', label: `${selectedYears[0]} OVR` };
  }
  return { mode: 'AVG', label: 'AVG OVR' };
}

/**
 * Dynamically calculates a player's live OVR & Rank Tier based on selected year(s):
 * - Single year (e.g. [2019]): exact yearlyRatings[2019] -> '2019 OVR'
 * - Multiple years (e.g. [2016, 2019]): average across active selected years -> 'AVG OVR'
 * - ALL ERAS (all years selected or omitted): Peak-Year Boost (max yearlyRating) -> 'PEAK OVR'
 */
export function resolvePlayerForSelectedYears(
  player: Player,
  selectedYears?: number[],
): Player {
  const yearly = player.yearlyRatings;
  if (!yearly || Object.keys(yearly).length === 0) {
    const modeMeta = getOvrModeForSelectedYears(selectedYears);
    return {
      ...player,
      ovrMode: modeMeta.mode,
      ovrModeLabel: modeMeta.label,
    };
  }

  const modeMeta = getOvrModeForSelectedYears(selectedYears);
  let nextOvr = player.ovr ?? 70;

  if (modeMeta.mode === 'PEAK') {
    const vals = Object.values(yearly);
    nextOvr = vals.length > 0 ? Math.max(...vals) : nextOvr;
  } else if (modeMeta.mode === 'YEAR' && selectedYears) {
    const yr = selectedYears[0];
    if (yearly[yr] !== undefined) {
      nextOvr = yearly[yr];
    } else {
      const vals = Object.values(yearly);
      nextOvr = vals.length > 0 ? Math.max(...vals) : nextOvr;
    }
  } else if (selectedYears && selectedYears.length > 1) {
    const activeSelected = selectedYears
      .map((y) => yearly[y])
      .filter((v): v is number => typeof v === 'number');
    if (activeSelected.length > 0) {
      const sum = activeSelected.reduce((acc, v) => acc + v, 0);
      nextOvr = Math.round(sum / activeSelected.length);
    }
  }

  const finalOvr = player.isRookie
    ? Math.max(60, Math.min(72, nextOvr))
    : clampOvr(nextOvr);
  const nextRank = player.isRookie ? 'C' : rankFromOvr(finalOvr);

  return {
    ...player,
    ovr: finalOvr,
    rank: nextRank,
    rankTier: nextRank,
    ovrMode: modeMeta.mode,
    ovrModeLabel: modeMeta.label,
  };
}

export function isPlayerActiveInYears(
  player: Player,
  selectedYears?: number[],
): boolean {
  if (
    !selectedYears ||
    selectedYears.length === 0 ||
    selectedYears.length >= SELECTABLE_ERA_YEARS.length
  ) {
    return true;
  }
  const active = player.activeYears;
  if (active && active.length > 0) {
    return active.some((y) => selectedYears.includes(y));
  }
  const yearly = player.yearlyRatings;
  if (yearly) {
    return selectedYears.some((y) => yearly[y] !== undefined);
  }
  return true;
}

export function filterPlayersBySelectedYears(
  selectedYears: number[] | undefined,
  allPlayers: Player[] = loadCuratedPlayers(),
  fallbackEras: EraPool[] = ALL_ERAS,
): Player[] {
  const isAllEras =
    !selectedYears ||
    selectedYears.length === 0 ||
    selectedYears.length >= SELECTABLE_ERA_YEARS.length;

  const seen = new Set<string>();
  const out: Player[] = [];
  for (const player of allPlayers) {
    if (seen.has(player.id)) continue;
    if (isAllEras) {
      if (!player.eras.some((e) => fallbackEras.includes(e))) continue;
    } else if (!isPlayerActiveInYears(player, selectedYears)) {
      continue;
    }
    seen.add(player.id);
    out.push(resolvePlayerForSelectedYears(player, selectedYears));
  }
  return out;
}

function emptyCareerSaveStats(): CareerSaveStats {
  return {
    seasonsPlayed: 0,
    matches: 0,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    highestScore: 0,
    wickets: 0,
    oversBalls: 0,
    runsConceded: 0,
    catches: 0,
    stumpings: 0,
    mvpAwards: 0,
  };
}

function deterministicAgeFromId(id: string, isRookie?: boolean): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  if (isRookie) {
    return 18 + (hash % 5); // 18..22
  }
  return 21 + (hash % 15); // 21..35
}

export function formatShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return fullName.trim();
  const firstInitial = parts[0][0]?.toUpperCase() ?? '';
  const rest = parts.slice(1).join(' ');
  return `${firstInitial}. ${rest}`;
}

export function ensureImmutable2026Stats(player: Partial<Player>): PublicStats {
  if (player.base2026Stats) {
    return player.base2026Stats;
  }
  if (player.publicStats) {
    return { ...player.publicStats };
  }
  return { matches: 1, runs: 0, average: 0, strikeRate: 100, wickets: 0, economy: 8.5, catches: 0 };
}

function synthesizeHiddenEngine(
  player: Partial<Player>,
  stats: PublicStats,
  attrs?: PlayerAttributes,
): HiddenEngine {
  if (player.hiddenEngine) {
    return player.hiddenEngine;
  }
  const c = attrs?.consistency ?? 60;
  const t = attrs?.strikeTempo ?? 60;
  const b = attrs?.boundaryHit ?? 60;
  const econ = stats.economy && stats.economy > 0 ? stats.economy : 8.5;
  const wkts = stats.wickets ?? 0;
  const matches = Math.max(1, stats.matches ?? 1);
  const wpm = wkts / matches;

  const isBowler = player.role === 'BOWL';
  const hittingRate = isBowler
    ? Math.max(0.18, Math.min(0.75, b / 105))
    : Math.max(0.35, Math.min(0.98, (c * 0.55 + t * 0.45) / 100));
  const boundaryBias = isBowler
    ? Math.max(0.22, Math.min(0.78, b / 100))
    : Math.max(0.35, Math.min(0.98, (b * 0.65 + t * 0.35) / 100));
  const wicketAccuracy =
    isBowler || player.role === 'AR'
      ? Math.max(0.35, Math.min(0.98, isBowler ? t / 100 : Math.min(0.92, wpm * 0.72 + 0.25)))
      : 0.08;
  const economyControl =
    isBowler || player.role === 'AR'
      ? Math.max(0.35, Math.min(0.96, isBowler ? c / 100 : Math.max(0.38, (11.2 - econ) / 5.0)))
      : 0.35;
  const fieldingImpact = Math.max(0.65, Math.min(0.98, 0.7 + ((stats.catches ?? 15) / 250)));

  return {
    hittingRate: Math.round(hittingRate * 100) / 100,
    boundaryBias: Math.round(boundaryBias * 100) / 100,
    wicketAccuracy: Math.round(wicketAccuracy * 100) / 100,
    economyControl: Math.round(economyControl * 100) / 100,
    fieldingImpact: Math.round(fieldingImpact * 100) / 100,
  };
}

function cleanRawAbilities(abilities: string[] = []): string[] {
  return abilities.filter((ab) => {
    const lower = ab.trim().toLowerCase();
    return (
      lower.length > 0 &&
      !lower.includes('placeholder') &&
      !lower.includes('underrated artist') &&
      lower !== 'none'
    );
  });
}

function synthesizeEngineAbilities(player: Partial<Player>, tagTitle: string | null): string[] {
  const cleaned = cleanRawAbilities(player.abilities ?? []);
  if (cleaned.length > 0) return cleaned;
  if (player.isRookie) return [];
  const list: string[] = [];
  if (tagTitle) list.push(tagTitle);
  if (player.role === 'BOWL') {
    list.push(player.bowlingStyle === 'SPIN' ? 'Tactical Spin Specialist' : 'Pace Strike Option');
  } else if (player.role === 'AR') {
    list.push('Two-Way All-Rounder');
  } else if (player.role === 'WK') {
    list.push('Wicketkeeper-Batter');
  } else {
    list.push('Core Top/Middle Batter');
  }
  return list;
}

export function sanitizeDisplayAbilities(
  abilities: string[] = [],
  player?: Player,
): string[] {
  if (player) {
    const official = getOfficialAbilityTag(player);
    return official ? [official.title] : [];
  }
  const matched: string[] = [];
  for (const ab of abilities) {
    const lower = ab.trim().toLowerCase();
    if (OFFICIAL_ABILITY_TITLE_SET.has(lower)) {
      const exact = OFFICIAL_TITLE_TIERS.find(
        (t) => t.title.toLowerCase() === lower,
      );
      if (exact && !matched.includes(exact.title)) {
        matched.push(exact.title);
      }
    }
  }
  return matched;
}

export function initializePlayerMetadata(raw: Partial<Player> & Pick<Player, 'id' | 'name' | 'role' | 'auctionSet' | 'nationality' | 'isOverseas' | 'basePriceCr' | 'eras'>): Player {
  const base2026Stats = ensureImmutable2026Stats(raw);
  const publicStats: PublicStats = raw.publicStats ?? { ...base2026Stats };
  const attrs = raw.attributes ?? computeUnifiedPlayerAttributes({
    ...raw,
    publicStats,
    base2026Stats,
  } as Player);
  const hiddenEngine = synthesizeHiddenEngine(raw, base2026Stats, attrs);

  const hydratedPreRank: Player = {
    ...(raw as Player),
    shortName: raw.shortName ?? formatShortName(raw.name),
    battingStyle: (raw.battingStyle as BattingStyle | undefined) ?? 'RHB',
    abilities: cleanRawAbilities(raw.abilities ?? []),
    attributes: attrs,
    publicStats,
    base2026Stats,
    hiddenEngine,
  };

  const officialTag = getOfficialAbilityTag(hydratedPreRank);
  const rankMeta = getPlayerRankProfile(hydratedPreRank);
  const careerSaveStats = raw.careerSaveStats ?? emptyCareerSaveStats();
  const age = raw.age ?? deterministicAgeFromId(raw.id, raw.isRookie);
  const resolvedTier: RankTierCode = raw.isRookie
    ? 'C'
    : (raw.rank ?? raw.rankTier ?? rankMeta.rankTier);
  const resolvedOvr = raw.isRookie
    ? Math.max(60, Math.min(72, raw.ovr ?? rankMeta.ovr))
    : (raw.ovr ?? rankMeta.ovr);
  const yearData = computeActiveYearsAndRatings(
    { ...raw, eras: raw.eras },
    resolvedOvr,
  );
  const storedAbilities = raw.isRookie
    ? []
    : synthesizeEngineAbilities(hydratedPreRank, officialTag?.title ?? null);

  return {
    ...hydratedPreRank,
    abilities: storedAbilities,
    abilityTag: raw.isRookie ? null : (raw.abilityTag ?? officialTag?.title ?? null),
    base2026Stats,
    publicStats,
    careerSaveStats,
    rank: resolvedTier,
    rankTier: resolvedTier,
    rankTitle: raw.isRookie ? '' : (officialTag?.title ?? rankMeta.rankTitle),
    ovr: resolvedOvr,
    activeYears: yearData.activeYears,
    debutYear: yearData.debutYear,
    peakYear: yearData.peakYear,
    yearlyRatings: yearData.yearlyRatings,
    age,
    previousTeam: raw.previousTeam ?? null,
    skinTone: raw.skinTone ?? 'medium_tan',
    bodyBuild: raw.bodyBuild ?? 'athletic',
  };
}

const ROOKIE_FIRST_NAMES = [
  'Aarav',
  'Vihaan',
  'Rohan',
  'Karan',
  'Tanmay',
  'Harshil',
  'Nikhil',
  'Siddharth',
  'Pranav',
  'Yash',
  'Devansh',
  'Aditya',
  'Kushal',
  'Shubh',
  'Ritwik',
  'Chirag',
  'Tushar',
  'Anirudh',
  'Manav',
  'Shaurya',
  'Liam',
  'Noah',
  'Reece',
  'Caleb',
];

const ROOKIE_LAST_NAMES = [
  'Deshmukh',
  'Kulkarni',
  'Nair',
  'Chauhan',
  'Rathore',
  'Malhotra',
  'Bhatia',
  'Tiwari',
  'Rao',
  'Sengupta',
  'Verma',
  'Joshi',
  'Menon',
  'Srivastava',
  'Patil',
  'Choudhary',
  'Goyal',
  'Bansal',
  'Saxena',
  'Negi',
  'Houghton',
  'Cartwright',
  'Mercer',
  'Fraser',
];

/**
 * Generates strictly a Rank C / Domestic Rookie prospect (60–72 OVR, ₹0.20 Cr).
 * NEVER produces Rank S/A/B stars — used exclusively for seasonal rookie intakes
 * and empty-pool / emergency squad auto-fill so Legends cannot leak into rosters.
 */
export function generateDomesticRookiePlayer(params: {
  index: number;
  roleHint?: PlayerRole;
  bowlingStyleHint?: BowlingStyle;
  year?: number;
  existingIds?: Set<string>;
  rng?: () => number;
}): Player {
  const {
    index,
    roleHint,
    bowlingStyleHint,
    year = 1,
    existingIds,
    rng = Math.random,
  } = params;

  const firstIdx = Math.floor(rng() * ROOKIE_FIRST_NAMES.length);
  const lastIdx = Math.floor(rng() * ROOKIE_LAST_NAMES.length);
  const name = `${ROOKIE_FIRST_NAMES[firstIdx]} ${ROOKIE_LAST_NAMES[lastIdx]}`;

  const rolesCycle: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'WK', 'BOWL'];
  const role: PlayerRole = roleHint ?? rolesCycle[index % rolesCycle.length];
  const bowlingStyle: BowlingStyle | undefined =
    role === 'BOWL' || role === 'AR'
      ? bowlingStyleHint ?? (index % 2 === 0 ? 'PACE' : 'SPIN')
      : undefined;

  const auctionSet: AuctionSetId =
    role === 'AR' ? 'ALL' : role === 'WK' ? 'WK' : role === 'BOWL' ? 'BOWL' : 'BAT';

  let id = `rookie_y${year}_${index}_${Math.floor(rng() * 100000)}`;
  while (existingIds?.has(id)) {
    id = `rookie_y${year}_${index}_${Math.floor(rng() * 1000000)}`;
  }
  existingIds?.add(id);

  const matches = 8 + Math.floor(rng() * 14);
  const ovr = 60 + Math.floor(rng() * 13); // Strictly 60..72 OVR

  const isBowlerPrimary = role === 'BOWL';
  const isAllRounder = role === 'AR';
  const runs = isBowlerPrimary
    ? 24 + Math.floor(rng() * 48)
    : 120 + Math.floor(rng() * 210);
  const average = Math.round((runs / Math.max(1, matches * (isBowlerPrimary ? 0.5 : 0.85))) * 10) / 10;

  const publicStats: PublicStats = {
    matches,
    runs,
    average,
    strikeRate: isBowlerPrimary
      ? Math.round((95 + rng() * 18) * 10) / 10
      : Math.round((118 + rng() * 17) * 10) / 10,
    wickets:
      isBowlerPrimary || isAllRounder
        ? 7 + Math.floor(rng() * 12)
        : undefined,
    economy:
      isBowlerPrimary || isAllRounder
        ? Math.round((7.6 + rng() * 1.1) * 100) / 100
        : undefined,
    catches: 3 + Math.floor(rng() * 8),
  };

  const rookieBase: Player = {
    id,
    name,
    shortName: formatShortName(name),
    role,
    battingStyle: index % 4 === 1 ? 'LHB' : 'RHB',
    bowlingStyle,
    auctionSet,
    nationality: 'India',
    isOverseas: false,
    basePriceCr: 0.2,
    eras: [...ALL_ERAS],
    abilities: [],
    abilityTag: null,
    publicStats,
    base2026Stats: { ...publicStats },
    careerSaveStats: emptyCareerSaveStats(),
    rank: 'C',
    rankTier: 'C',
    rankTitle: '',
    ovr,
    age: 18 + Math.floor(rng() * 5),
    isRookie: true,
    rookieOriginYear: year,
    previousTeam: null,
    skinTone: index % 5 === 0 ? 'fair' : index % 9 === 0 ? 'deep_dark' : 'medium_tan',
    bodyBuild: index % 3 === 0 ? 'lean' : index % 3 === 1 ? 'athletic' : 'muscular',
    hiddenEngine: {
      hittingRate: Math.round((0.52 + rng() * 0.14) * 100) / 100,
      boundaryBias: Math.round((0.48 + rng() * 0.14) * 100) / 100,
      wicketAccuracy: Math.round((0.52 + rng() * 0.14) * 100) / 100,
      economyControl: Math.round((0.52 + rng() * 0.14) * 100) / 100,
      fieldingImpact: Math.round((0.55 + rng() * 0.15) * 100) / 100,
    },
  };

  return {
    ...rookieBase,
    attributes: computeUnifiedPlayerAttributes(rookieBase),
  };
}

export function getSeasonalRookieQuota(modeId: GameModeId): number {
  if (modeId === 'BLITZ') return 10;
  if (modeId === 'STANDARD') return 15;
  return 20; // SUPER_REALISTIC & FREESTYLE
}

export function generateSeasonalRookieBatch(
  modeId: GameModeId,
  existingIds: Set<string>,
  year = 1,
  rng: () => number = Math.random,
): Player[] {
  const count = getSeasonalRookieQuota(modeId);
  const roleSchedule: Array<{ role: PlayerRole; style?: BowlingStyle }> = [
    { role: 'BAT' },
    { role: 'BOWL', style: 'PACE' },
    { role: 'BOWL', style: 'SPIN' },
    { role: 'AR', style: 'PACE' },
    { role: 'WK' },
  ];
  const batch: Player[] = [];
  for (let i = 0; i < count; i++) {
    const slot = roleSchedule[i % roleSchedule.length];
    batch.push(
      generateDomesticRookiePlayer({
        index: i,
        roleHint: slot.role,
        bowlingStyleHint: slot.style,
        year,
        existingIds,
        rng,
      }),
    );
  }
  return batch;
}

function shuffleWithinSet(players: Player[], rng: () => number = Math.random): Player[] {
  const arr = [...players];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function loadCuratedPlayers(): Player[] {
  const seen = new Set<string>();
  const unique: Player[] = [];
  for (const player of rawPlayers as Array<
    Partial<Player> &
      Pick<
        Player,
        | 'id'
        | 'name'
        | 'role'
        | 'auctionSet'
        | 'nationality'
        | 'isOverseas'
        | 'basePriceCr'
        | 'eras'
      >
  >) {
    if (!seen.has(player.id)) {
      seen.add(player.id);
      unique.push(initializePlayerMetadata(player));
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

export const COUNTRY_PRIORITY_ORDER = [
  'IND',
  'AUS',
  'ENG',
  'SA',
  'NZ',
  'WI',
  'AFG',
  'SL',
  'BAN',
  'PAK',
  'ZIM',
  'NED',
] as const;

export function normalizeCountryCode(nationality: string, isOverseas?: boolean): string {
  if (isOverseas === false) return 'IND';
  const raw = nationality.trim().toUpperCase();
  if (raw === 'INDIA' || raw === 'IND') return 'IND';
  if (raw === 'AUSTRALIA' || raw === 'AUS') return 'AUS';
  if (raw === 'ENGLAND' || raw === 'ENG') return 'ENG';
  if (raw === 'SOUTH AFRICA' || raw === 'RSA' || raw === 'SA') return 'SA';
  if (raw === 'NEW ZEALAND' || raw === 'NZ') return 'NZ';
  if (raw === 'WEST INDIES' || raw === 'WI') return 'WI';
  if (raw === 'AFGHANISTAN' || raw === 'AFG') return 'AFG';
  if (raw === 'SRI LANKA' || raw === 'SL') return 'SL';
  if (raw === 'BANGLADESH' || raw === 'BAN') return 'BAN';
  if (raw === 'PAKISTAN' || raw === 'PAK') return 'PAK';
  if (raw === 'ZIMBABWE' || raw === 'ZIM') return 'ZIM';
  if (raw === 'NETHERLANDS' || raw === 'NED') return 'NED';
  return raw.slice(0, 3) || 'OTH';
}

const RANK_ORDER: Record<RankTierCode, number> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

function getPlayerTierBucket(player: Player): 1 | 2 | 3 {
  if (player.isRookie) return 3;
  const rank = player.rank ?? player.rankTier ?? 'C';
  if (player.auctionSet === 'MARQUEE' || rank === 'S') return 1;
  return 2;
}

function getCountrySortIndex(player: Player): number {
  if (!player.isOverseas) return 0;
  const code = normalizeCountryCode(player.nationality, player.isOverseas);
  const idx = COUNTRY_PRIORITY_ORDER.indexOf(
    code as (typeof COUNTRY_PRIORITY_ORDER)[number],
  );
  return idx >= 0 ? idx : COUNTRY_PRIORITY_ORDER.length;
}

function getPlayerQualityScore(player: Player): number {
  const rank = player.rank ?? player.rankTier ?? 'C';
  const marqueeBonus = player.auctionSet === 'MARQUEE' ? 1000 : 0;
  return (
    marqueeBonus +
    RANK_ORDER[rank] * 200 +
    (player.ovr ?? 65) * 2 +
    player.basePriceCr * 5
  );
}

/**
 * Sorts players strictly Indian-first inside each tier:
 * Tier 1 (Marquee / Rank S): IND Icons -> OVS Icons (grouped by country).
 * Tier 2 (Capped): IND Capped -> OVS Capped (IND, AUS, ENG, SA, NZ, WI, AFG, SL, BAN...).
 * Tier 3 (Uncapped & Domestic Rookies): Indian domestic pool.
 */
export function sortPlayersIndianFirst(
  players: Player[],
  rng: () => number = Math.random,
): Player[] {
  // Attach subtle deterministic/random tiebreaker so equal-tier peers feel fresh
  const keyed = players.map((player) => ({
    player,
    tier: getPlayerTierBucket(player),
    isOvs: player.isOverseas ? 1 : 0,
    countryIdx: getCountrySortIndex(player),
    quality: getPlayerQualityScore(player),
    jitter: rng(),
  }));

  keyed.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.isOvs !== b.isOvs) return a.isOvs - b.isOvs;
    if (a.countryIdx !== b.countryIdx) return a.countryIdx - b.countryIdx;
    if (a.quality !== b.quality) return b.quality - a.quality;
    return a.jitter - b.jitter || a.player.name.localeCompare(b.player.name);
  });

  return keyed.map((k) => k.player);
}

/**
 * Trims excess low-rated overseas filler so the shortlist matches real IPL ratios
 * (~70–75% Indian / ~25–30% Overseas), preserving all Marquee stars and the highest-rated
 * overseas options evenly across every auction set.
 */
export function rebalanceOverseasForSetWisePool(
  curated: Player[],
  indianRookieCount: number,
  rng: () => number = Math.random,
  minWkFloor = 0,
): Player[] {
  const indianCurated = curated.filter((p) => !p.isOverseas);
  const overseasCurated = curated.filter((p) => p.isOverseas);
  const totalIndian = indianCurated.length + indianRookieCount;
  // Target ~73% Indian / ~27% Overseas (27/73 ≈ 0.37)
  const targetMaxOvs = Math.max(
    1,
    Math.min(overseasCurated.length, Math.round(totalIndian * 0.37)),
  );

  if (overseasCurated.length <= targetMaxOvs) {
    return curated;
  }

  const rankOverseas = (list: Player[]) =>
    list
      .map((p) => ({ p, q: getPlayerQualityScore(p), j: rng() }))
      .sort((a, b) => b.q - a.q || a.j - b.j)
      .map((x) => x.p);

  const selectedIds = new Set<string>();
  const ovsBySet = groupPlayersByAuctionSet(overseasCurated);

  // 0. Guarantee a WK safety floor for multi-team rooms even in single historic eras
  const indianWkCount =
    indianCurated.filter((p) => p.role === 'WK').length + Math.floor(indianRookieCount / 5);
  const ovsWkNeeded = Math.max(0, minWkFloor - indianWkCount);
  if (ovsWkNeeded > 0) {
    const ovsWks = rankOverseas(overseasCurated.filter((p) => p.role === 'WK'));
    for (const p of ovsWks.slice(0, ovsWkNeeded)) {
      selectedIds.add(p.id);
    }
  }

  // 1. Keep all MARQUEE overseas icons first (up to cap)
  for (const p of rankOverseas(ovsBySet.MARQUEE)) {
    if (selectedIds.size >= targetMaxOvs) break;
    selectedIds.add(p.id);
  }

  // 2. Round-robin pick highest-rated overseas players from each non-marquee set
  //    so BAT/ALL/WK/BOWL each stay competitively stocked with top stars (purging Rank C filler).
  const nonMarqueeSets: AuctionSetId[] = ['BAT', 'ALL', 'WK', 'BOWL'];
  const rankedBuckets: Record<AuctionSetId, Player[]> = {
    MARQUEE: [],
    BAT: rankOverseas(ovsBySet.BAT),
    ALL: rankOverseas(ovsBySet.ALL),
    WK: rankOverseas(ovsBySet.WK),
    BOWL: rankOverseas(ovsBySet.BOWL),
  };
  const cursors: Record<AuctionSetId, number> = {
    MARQUEE: 0,
    BAT: 0,
    ALL: 0,
    WK: 0,
    BOWL: 0,
  };

  let progressed = true;
  while (selectedIds.size < targetMaxOvs && progressed) {
    progressed = false;
    for (const s of nonMarqueeSets) {
      if (selectedIds.size >= targetMaxOvs) break;
      const bucket = rankedBuckets[s];
      while (cursors[s] < bucket.length && selectedIds.has(bucket[cursors[s]].id)) {
        cursors[s] += 1;
      }
      if (cursors[s] < bucket.length) {
        selectedIds.add(bucket[cursors[s]].id);
        cursors[s] += 1;
        progressed = true;
      }
    }
  }

  const keptOverseas = overseasCurated.filter((p) => selectedIds.has(p.id));
  return [...indianCurated, ...keptOverseas];
}

/**
 * Builds the strict 5-set ordered IPL auction pool rebalanced to ~70–75% Indian / ~25–30%
 * Overseas, ordered Indian-first by tier and country inside every set, plus mode-scaled
 * Rank C Indian rookie intake (`10` Blitz / `15` Standard / `20` Super Realistic & Freestyle).
 */
export function buildSetWiseAuctionPool(
  config: RoomConfig,
  rng: () => number = Math.random,
  year = 1,
): Player[] {
  const rules = normalizeActiveRules(config.activeRules, config.mode);

  const customAddon = Array.isArray(rules.customPlayers) ? rules.customPlayers : [];

  // ALL-MEME BLITZ (Blitz Mode Only): 100% of the 77 Meme Players (+ any custom entries)
  if (rules.memeLordsEnabled && rules.memePoolType === 'ALL_MEME_BLITZ' && config.mode === 'BLITZ') {
    const memeGrouped = groupPlayersByAuctionSet([...getMemePlayers(), ...customAddon]);
    const orderedMemePool: Player[] = [];
    for (const setId of AUCTION_SET_ORDER) {
      orderedMemePool.push(...shuffleWithinSet(memeGrouped[setId], rng));
    }
    return orderedMemePool;
  }

  const allCurated = loadCuratedPlayers();
  let rawCurated =
    config.selectedYears && config.selectedYears.length > 0
      ? filterPlayersBySelectedYears(config.selectedYears, allCurated, config.selectedEras)
      : filterAndDeduplicatePlayers(config.selectedEras, allCurated).map((p) =>
          resolvePlayerForSelectedYears(p, config.selectedYears),
        );
  if (rawCurated.length === 0) {
    rawCurated = allCurated.map((p) => resolvePlayerForSelectedYears(p, undefined));
  }
  const existingIds = new Set(rawCurated.map((p) => p.id));
  const rookies = generateSeasonalRookieBatch(config.mode, existingIds, year, rng);
  const balancedCurated = rebalanceOverseasForSetWisePool(
    rawCurated,
    rookies.length,
    rng,
    config.totalTeams + 2,
  );
  // Guarantee 0 meme players when OFF; blend all 77 meme players seamlessly when MIXED
  const memeAddon =
    rules.memeLordsEnabled && rules.memePoolType === 'MIXED' ? getMemePlayers() : [];
  const grouped = groupPlayersByAuctionSet([
    ...balancedCurated,
    ...rookies,
    ...memeAddon,
    ...customAddon,
  ]);

  const orderedPool: Player[] = [];
  for (const setId of AUCTION_SET_ORDER) {
    orderedPool.push(...sortPlayersIndianFirst(grouped[setId], rng));
  }
  return orderedPool;
}

type RoleBucketKey = 'wk' | 'bat' | 'pace' | 'all' | 'spin';
const BUCKET_PRIORITY: RoleBucketKey[] = ['bat', 'pace', 'all', 'spin', 'wk'];

/**
 * Computes exact Balanced Shuffle Deck sizing & 5-role distribution:
 * - TotalDeckPlayers = (requiredSquadSizePerTeam * totalTeams) + 10
 *   (e.g. Blitz 4 teams: 7*4+10 = 38; Standard 6 teams: 15*6+10 = 100; Super Realistic 10 teams: 18*10+10 = 190)
 * - Minimum Wicketkeeper floor strictly locked at totalTeams + 1 (e.g. 5 WKs for 4 teams).
 * - Remaining slots distribute across BAT, ALL, PACE, SPIN (plus optional extra WKs if wk weight > 0).
 */
export function computeBalancedDeckSpec(
  config: RoomConfig,
  overrideDeckConfig?: BalancedShuffleDeckConfig,
  allPlayers: Player[] = loadCuratedPlayers(),
): BalancedDeckSpec {
  const modeSpec = resolveModeSpec(config);
  const totalTeams = config.totalTeams;

  const rawDeckSize = modeSpec.minSquadSize * totalTeams + 10;
  const minWkFloor = totalTeams + 1;

  const avail: Record<RoleBucketKey, number> = {
    wk: allPlayers.filter((p) => p.role === 'WK').length,
    bat: allPlayers.filter((p) => p.role === 'BAT').length,
    all: allPlayers.filter((p) => p.role === 'AR').length,
    pace: allPlayers.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE').length,
    spin: allPlayers.filter((p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN').length,
  };
  const totalMaxPossible = avail.wk + avail.bat + avail.all + avail.pace + avail.spin;
  const deckSize = Math.min(rawDeckSize, totalMaxPossible);
  const baseWkCount = Math.min(minWkFloor, avail.wk, deckSize);
  let remaining = Math.max(0, deckSize - baseWkCount);

  const deckCfg = overrideDeckConfig ?? config.shuffleDeckConfig ?? DEFAULT_SHUFFLE_DECK_CONFIG;
  const rawWeights: Record<RoleBucketKey, number> =
    deckCfg.ratioMode === 'CUSTOM_RATIOS'
      ? {
          wk: Math.max(0, deckCfg.weights.wk ?? 0),
          bat: Math.max(0, deckCfg.weights.bat),
          all: Math.max(0, deckCfg.weights.all),
          pace: Math.max(0, deckCfg.weights.pace),
          spin: Math.max(0, deckCfg.weights.spin),
        }
      : {
          wk: 0,
          bat: DEFAULT_SHUFFLE_WEIGHTS.bat,
          all: DEFAULT_SHUFFLE_WEIGHTS.all,
          pace: DEFAULT_SHUFFLE_WEIGHTS.pace,
          spin: DEFAULT_SHUFFLE_WEIGHTS.spin,
        };

  const nonWkSum = rawWeights.bat + rawWeights.all + rawWeights.pace + rawWeights.spin;
  const effectiveWeights: Record<RoleBucketKey, number> =
    nonWkSum + rawWeights.wk > 0
      ? rawWeights
      : {
          wk: 0,
          bat: DEFAULT_SHUFFLE_WEIGHTS.bat,
          all: DEFAULT_SHUFFLE_WEIGHTS.all,
          pace: DEFAULT_SHUFFLE_WEIGHTS.pace,
          spin: DEFAULT_SHUFFLE_WEIGHTS.spin,
        };

  const extraAvail: Record<RoleBucketKey, number> = {
    wk: Math.max(0, avail.wk - baseWkCount),
    bat: avail.bat,
    all: avail.all,
    pace: avail.pace,
    spin: avail.spin,
  };

  const counts: Record<RoleBucketKey, number> = {
    wk: 0,
    bat: 0,
    all: 0,
    pace: 0,
    spin: 0,
  };

  let guard = 0;
  while (remaining > 0 && guard < 12) {
    guard++;
    const weightedEligible = BUCKET_PRIORITY.filter(
      (k) => counts[k] < extraAvail[k] && effectiveWeights[k] > 0,
    );
    const active =
      weightedEligible.length > 0
        ? weightedEligible
        : BUCKET_PRIORITY.filter(
            (k) => k !== 'wk' && counts[k] < extraAvail[k],
          );
    if (active.length === 0) break;

    const useEqualFallback = weightedEligible.length === 0;
    const sumW = useEqualFallback
      ? active.length
      : active.reduce((acc, k) => acc + effectiveWeights[k], 0);

    const remainders: Array<{ key: RoleBucketKey; frac: number }> = [];
    let assignedThisPass = 0;

    for (const k of active) {
      const w = useEqualFallback ? 1 : effectiveWeights[k];
      const exact = (remaining * w) / sumW;
      const room = extraAvail[k] - counts[k];
      const add = Math.min(room, Math.floor(exact));
      counts[k] += add;
      assignedThisPass += add;
      remainders.push({
        key: k,
        frac: counts[k] < extraAvail[k] ? exact - Math.floor(exact) : -1,
      });
    }

    let leftover = remaining - assignedThisPass;
    remainders.sort(
      (a, b) =>
        b.frac - a.frac ||
        BUCKET_PRIORITY.indexOf(a.key) - BUCKET_PRIORITY.indexOf(b.key),
    );
    for (const item of remainders) {
      if (leftover <= 0) break;
      if (counts[item.key] < extraAvail[item.key]) {
        counts[item.key] += 1;
        leftover -= 1;
      }
    }

    remaining = leftover;
  }

  return {
    deckSize,
    wkCount: baseWkCount + counts.wk,
    minWkFloor,
    batCount: counts.bat,
    allCount: counts.all,
    paceCount: counts.pace,
    spinCount: counts.spin,
  };
}

/**
 * Builds the mode-aware, team-scaled Balanced Shuffle Deck:
 * Uses 100% pure random Fisher-Yates selection across config.selectedEras first
 * (falling back randomly to remaining curated pool only if an era bucket is short),
 * shuffled into a single unified deck with no popularity bias.
 * Balanced Shuffle Deck is strictly exclusive: never queues standard sets (`remainingPool: []`).
 */
export function buildDynamicBalancedDeck(
  config: RoomConfig,
  overrideDeckConfig?: BalancedShuffleDeckConfig,
  rng: () => number = Math.random,
  overridePlayers?: Player[],
): { deck: Player[]; remainingPool: Player[]; spec: BalancedDeckSpec } {
  const rules = normalizeActiveRules(config.activeRules, config.mode);

  const customAddon =
    !overridePlayers && Array.isArray(rules.customPlayers) ? rules.customPlayers : [];

  // ALL-MEME BLITZ (Blitz Mode Only): strictly all 77 Meme Players (+ any custom entries)
  if (
    !overridePlayers &&
    rules.memeLordsEnabled &&
    rules.memePoolType === 'ALL_MEME_BLITZ' &&
    config.mode === 'BLITZ'
  ) {
    const memeDeck = shuffleWithinSet([...getMemePlayers(), ...customAddon], rng);
    const memeSpec = computeBalancedDeckSpec(config, overrideDeckConfig, memeDeck);
    return {
      deck: memeDeck,
      remainingPool: [],
      spec: {
        ...memeSpec,
        deckSize: memeDeck.length,
      },
    };
  }

  const baseReal = overridePlayers ?? loadCuratedPlayers();
  const memeAddon =
    !overridePlayers && rules.memeLordsEnabled && rules.memePoolType === 'MIXED'
      ? getMemePlayers()
      : [];
  const allPlayers = [...baseReal, ...memeAddon, ...customAddon];
  const hasExplicitYears =
    Boolean(config.selectedYears && config.selectedYears.length > 0) &&
    config.selectedYears!.length < SELECTABLE_ERA_YEARS.length;
  const eraPlayers =
    config.selectedYears && config.selectedYears.length > 0
      ? [
          ...filterPlayersBySelectedYears(config.selectedYears, baseReal, config.selectedEras),
          ...memeAddon,
          ...customAddon,
        ]
      : [
          ...filterAndDeduplicatePlayers(config.selectedEras, baseReal).map((p) =>
            resolvePlayerForSelectedYears(p, config.selectedYears),
          ),
          ...memeAddon,
          ...customAddon,
        ];
  const eraIds = new Set(eraPlayers.map((p) => p.id));
  const candidateUniverse = hasExplicitYears ? eraPlayers : allPlayers;
  const spec = computeBalancedDeckSpec(config, overrideDeckConfig, candidateUniverse);

  const pickBalancedN = (
    count: number,
    predicate: (p: Player) => boolean,
    usedIds: Set<string>,
  ): Player[] => {
    if (count <= 0) return [];
    const targetIndCount = Math.round(count * 0.73);
    const targetOvsCount = count - targetIndCount;

    const filterBucket = (pool: Player[], isOvs: boolean) =>
      pool.filter((p) => !usedIds.has(p.id) && predicate(p) && p.isOverseas === isOvs);

    const sortTopOverseas = (list: Player[]) =>
      list
        .map((p) => ({ p, q: getPlayerQualityScore(p), j: rng() }))
        .sort((a, b) => b.q - a.q || a.j - b.j)
        .map((x) => x.p);

    const indCandidates = [
      ...shuffleWithinSet(filterBucket(eraPlayers, false), rng),
      ...(hasExplicitYears
        ? []
        : shuffleWithinSet(filterBucket(allPlayers.filter((p) => !eraIds.has(p.id)), false), rng)),
    ];
    const ovsCandidates = [
      ...sortTopOverseas(filterBucket(eraPlayers, true)),
      ...(hasExplicitYears
        ? []
        : sortTopOverseas(filterBucket(allPlayers.filter((p) => !eraIds.has(p.id)), true))),
    ];

    const chosenInd = indCandidates.slice(0, targetIndCount);
    const chosenOvs = ovsCandidates.slice(0, targetOvsCount);
    const chosen: Player[] = [...chosenInd, ...chosenOvs];
    for (const c of chosen) usedIds.add(c.id);

    // If either side was short, fill remaining slots preferring Indian players first
    let shortfall = count - chosen.length;
    if (shortfall > 0) {
      const indRest = indCandidates.slice(chosenInd.length).filter((p) => !usedIds.has(p.id));
      for (const p of indRest) {
        if (shortfall <= 0) break;
        chosen.push(p);
        usedIds.add(p.id);
        shortfall -= 1;
      }
    }
    if (shortfall > 0) {
      const ovsRest = ovsCandidates.slice(chosenOvs.length).filter((p) => !usedIds.has(p.id));
      for (const p of ovsRest) {
        if (shortfall <= 0) break;
        chosen.push(p);
        usedIds.add(p.id);
        shortfall -= 1;
      }
    }

    return chosen;
  };

  const used = new Set<string>();
  const wks = pickBalancedN(spec.wkCount, (p) => p.role === 'WK', used);
  const bats = pickBalancedN(spec.batCount, (p) => p.role === 'BAT', used);
  const alls = pickBalancedN(spec.allCount, (p) => p.role === 'AR', used);
  const paces = pickBalancedN(
    spec.paceCount,
    (p) => p.role === 'BOWL' && p.bowlingStyle === 'PACE',
    used,
  );
  const spins = pickBalancedN(
    spec.spinCount,
    (p) => p.role === 'BOWL' && p.bowlingStyle === 'SPIN',
    used,
  );

  const deck = sortPlayersIndianFirst([...wks, ...bats, ...alls, ...paces, ...spins], rng);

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
