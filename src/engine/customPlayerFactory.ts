import {
  ALL_ERAS,
  AuctionSetId,
  BowlingStyle,
  Player,
  PlayerRole,
  RankTierCode,
} from './types';

export type CustomClassTier = 'S' | 'A' | 'B' | 'C' | 'D';

const CUSTOM_CLASSES: CustomClassTier[] = ['S', 'A', 'B', 'C', 'D'];
const CUSTOM_ROLES: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'WK'];
const SKIN_TONES: Array<'fair' | 'medium_tan' | 'deep_dark'> = [
  'fair',
  'medium_tan',
  'deep_dark',
];
const BODY_BUILDS: Array<'lean' | 'athletic' | 'muscular'> = [
  'lean',
  'athletic',
  'muscular',
];

const SPECIALTIES_BY_ROLE: Record<PlayerRole, string[]> = {
  BAT: ['Clutch Finisher', 'Powerplay Enforcer', '360° Striker', 'Ice-Cold Anchor', 'Loft Specialist'],
  BOWL: ['Death Over Specialist', 'Swing Virtuoso', 'Mystery Spinner', 'Bouncer Enforcer', 'Wicket-Taker'],
  AR: ['3D Impact Star', 'Finisher & Seamer', 'Spin All-Rounder', 'Big-Match Maverick', 'Momentum Shifter'],
  WK: ['Sharp Gloveman', 'Express Opener-WK', 'Calm Chase Finisher', 'Lightning Stumper', 'Fearless Keeper'],
};

const RANK_BANDS: Record<
  CustomClassTier,
  { ovrMin: number; ovrMax: number; basePriceCr: number; engineRank: RankTierCode; title: string }
> = {
  S: { ovrMin: 92, ovrMax: 96, basePriceCr: 2.0, engineRank: 'S', title: 'Superstar Icon' },
  A: { ovrMin: 85, ovrMax: 90, basePriceCr: 1.5, engineRank: 'A', title: 'Prime Matchwinner' },
  B: { ovrMin: 78, ovrMax: 83, basePriceCr: 1.0, engineRank: 'B', title: 'First-Choice Pro' },
  C: { ovrMin: 68, ovrMax: 74, basePriceCr: 0.5, engineRank: 'C', title: 'Rising Challenger' },
  D: { ovrMin: 56, ovrMax: 65, basePriceCr: 0.2, engineRank: 'C', title: 'Wildcard Prospect' },
};

function pick<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)));
  return arr[idx];
}

function rollInt(min: number, max: number, rng: () => number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20) || 'player'
  );
}

/**
 * Generates a fully randomized custom user player ready to be injected into
 * any auction pool (works across all modes, with or without Meme Lords Mode).
 * Does not touch locked 2026 baseline stats.
 */
export function createCustomUserPlayer(
  rawName: string,
  rng: () => number = Math.random,
  existingIds: Set<string> = new Set(),
): Player {
  const trimmed = rawName.trim().slice(0, 28);
  const name = trimmed || 'Custom Challenger';
  const slug = slugifyName(name);
  let id = `custom_${slug}_${Math.floor(1000 + rng() * 8999)}`;
  while (existingIds.has(id)) {
    id = `custom_${slug}_${Math.floor(1000 + rng() * 8999)}`;
  }

  const rolledClass = pick(CUSTOM_CLASSES, rng);
  const band = RANK_BANDS[rolledClass];
  const ovr = rollInt(band.ovrMin, band.ovrMax, rng);
  const role = pick(CUSTOM_ROLES, rng);
  const battingStyle = rng() < 0.35 ? 'LHB' : 'RHB';
  const bowlingStyle: BowlingStyle = rng() < 0.45 ? 'SPIN' : 'PACE';
  const specialty = pick(SPECIALTIES_BY_ROLE[role], rng);
  const skinTone = pick(SKIN_TONES, rng);
  const bodyBuild = pick(BODY_BUILDS, rng);

  const auctionSet: AuctionSetId =
    rolledClass === 'S'
      ? 'MARQUEE'
      : role === 'BAT'
        ? 'BAT'
        : role === 'BOWL'
          ? 'BOWL'
          : role === 'AR'
            ? 'ALL'
            : 'WK';

  const scaled = (ovr - 56) / 40; // 0..1
  const jitter = () => Math.round((rng() - 0.5) * 14);
  const clampAttr = (v: number) => Math.max(40, Math.min(99, Math.round(v)));

  const batBoost = role === 'BAT' || role === 'WK' ? 10 : role === 'AR' ? 4 : -14;
  const bowlBoost = role === 'BOWL' ? 12 : role === 'AR' ? 4 : -22;

  const isShort = name.split(/\s+/);
  const shortName =
    isShort.length > 1
      ? `${isShort[0][0]}. ${isShort[isShort.length - 1]}`.slice(0, 14)
      : name.slice(0, 14);

  return {
    id,
    name,
    shortName,
    role,
    battingStyle,
    bowlingStyle,
    auctionSet,
    nationality: 'India',
    isOverseas: false,
    basePriceCr: band.basePriceCr,
    eras: [...ALL_ERAS],
    abilities: [specialty, 'Custom Entry'],
    abilityTag: specialty,
    attributes: {
      consistency: clampAttr(50 + scaled * 40 + batBoost * 0.4 + jitter()),
      strikeTempo: clampAttr(52 + scaled * 40 + batBoost * 0.5 + jitter()),
      boundaryHit: clampAttr(48 + scaled * 42 + batBoost * 0.6 + jitter()),
    },
    publicStats: {},
    rank: band.engineRank,
    rankTier: band.engineRank,
    rankTitle: `Class ${rolledClass} · ${band.title}`,
    ovr,
    currentFranchiseOVR: ovr,
    age: rollInt(19, 31, rng),
    isMemePlayer: false,
    isCustomUserPlayer: true,
    customClassLabel: rolledClass,
    previousTeam: null,
    currentTeamId: null,
    skinTone,
    bodyBuild,
    hiddenEngine: {
      hittingRate: Number((0.46 + scaled * 0.38 + batBoost * 0.004).toFixed(3)),
      boundaryBias: Number((0.28 + scaled * 0.38 + batBoost * 0.005).toFixed(3)),
      wicketAccuracy: Number((0.36 + scaled * 0.44 + bowlBoost * 0.005).toFixed(3)),
      economyControl: Number((0.38 + scaled * 0.42 + bowlBoost * 0.004).toFixed(3)),
      fieldingImpact: Number((0.52 + scaled * 0.36).toFixed(3)),
    },
  };
}

export function deriveShortCodeFromTeamName(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return 'IND';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 3) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  if (words.length === 2) {
    const first = words[0];
    const second = words[1];
    return `${first[0]}${second.slice(0, 2)}`.toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}
