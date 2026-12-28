import {
  BeardStyleId,
  CapeStyleId,
  HairStyleId,
  Player,
  PlayerAppearanceCustomization,
  SpecsStyleId,
} from './types';

export type BodyArchetype =
  | 'slender'
  | 'lean'
  | 'athletic'
  | 'stocky'
  | 'broad_shouldered';

export type AthleteLodTier = 'HIGH' | 'MEDIUM' | 'LOW';

export type SignatureGearSource = 'LEGEND' | 'STAR_OVR' | 'CUSTOM_OVERRIDE' | 'NONE';

export interface ParametricBodyMetrics {
  /** Authentic ~7.5-head athletic proportions in SVG 220×340 space */
  headHalfW: number;
  headHalfH: number;
  neckHalf: number;
  shoulderHalf: number;
  chestHalf: number;
  waistHalf: number;
  hipHalf: number;
  bicepR: number;
  forearmR: number;
  thighHalf: number;
  calfHalf: number;
  heightScale: number;
  massIndex: number; // 0.78 (slender) .. 1.28 (heavy broad)
  muscleDefinition: number; // 0.25 .. 1.0
}

export interface FacialAnatomyProfile {
  jawWidthRatio: number; // 0.78 .. 1.14
  jawSquareness: number; // 0.0 (tapered oval) .. 1.0 (chiseled square)
  cheekboneProminence: number; // 0.15 .. 1.0
  browRidgeWeight: number; // 0.2 .. 1.0
  eyeScale: number; // 0.85 .. 1.18
  eyeSpacing: number; // 4.5 .. 6.2
  noseWidth: number; // 0.8 .. 1.25
  lipFullness: number; // 0.75 .. 1.25
}

export interface SignatureCapeProfile {
  style: CapeStyleId;
  source: SignatureGearSource;
  primaryHex: string;
  trimHex: string;
  claspHex: string;
  lengthRatio: number; // 0.65 .. 1.05
  label?: string;
}

export interface ParametricCharacterProfile {
  cacheKey: string;
  hash: number;
  archetype: BodyArchetype;
  skinTone: 'fair' | 'medium_tan' | 'deep_dark';
  hairStyle: HairStyleId;
  hairColor: string;
  beardStyle: BeardStyleId;
  specsStyle: SpecsStyleId;
  metrics: ParametricBodyMetrics;
  face: FacialAnatomyProfile;
  cape: SignatureCapeProfile;
  hasGoldChain: boolean;
  wristbandColor: string | null;
  displayBackName: string;
  jerseyNumberLabel: string;
}

export interface ParametricProfileInput {
  id?: string;
  name?: string;
  role?: Player['role'];
  ovr?: number;
  rank?: Player['rank'];
  skinTone?: 'fair' | 'medium_tan' | 'deep_dark';
  bodyBuild?: 'lean' | 'athletic' | 'muscular';
  isMemePlayer?: boolean;
  abilityTag?: string | null;
  jerseyNumber?: number;
  jerseyNumberLabel?: string;
  appearance?: PlayerAppearanceCustomization;
}

export function stableCharacterHash(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function seededUnit(hash: number, salt: number): number {
  let x = (hash ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967295;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const ARCHETYPE_BASE: Record<BodyArchetype, Omit<ParametricBodyMetrics, 'heightScale' | 'massIndex' | 'muscleDefinition'>> = {
  slender: {
    headHalfW: 13.5,
    headHalfH: 19.6,
    neckHalf: 7.0,
    shoulderHalf: 31.8,
    chestHalf: 27.0,
    waistHalf: 21.2,
    hipHalf: 23.4,
    bicepR: 9.2,
    forearmR: 7.3,
    thighHalf: 11.2,
    calfHalf: 7.8,
  },
  lean: {
    headHalfW: 13.9,
    headHalfH: 19.7,
    neckHalf: 7.6,
    shoulderHalf: 34.8,
    chestHalf: 29.6,
    waistHalf: 22.8,
    hipHalf: 24.8,
    bicepR: 10.4,
    forearmR: 8.1,
    thighHalf: 12.2,
    calfHalf: 8.4,
  },
  athletic: {
    headHalfW: 14.3,
    headHalfH: 20.0,
    neckHalf: 8.5,
    shoulderHalf: 39.2,
    chestHalf: 33.4,
    waistHalf: 25.0,
    hipHalf: 27.0,
    bicepR: 12.0,
    forearmR: 9.2,
    thighHalf: 13.6,
    calfHalf: 9.2,
  },
  stocky: {
    headHalfW: 14.8,
    headHalfH: 19.5,
    neckHalf: 9.5,
    shoulderHalf: 42.2,
    chestHalf: 36.8,
    waistHalf: 30.2,
    hipHalf: 30.8,
    bicepR: 13.4,
    forearmR: 10.3,
    thighHalf: 15.1,
    calfHalf: 10.4,
  },
  broad_shouldered: {
    headHalfW: 14.9,
    headHalfH: 20.5,
    neckHalf: 10.0,
    shoulderHalf: 46.2,
    chestHalf: 39.2,
    waistHalf: 27.8,
    hipHalf: 29.6,
    bicepR: 14.6,
    forearmR: 11.2,
    thighHalf: 15.8,
    calfHalf: 10.6,
  },
};

interface LegendSignaturePreset {
  match: (lowerName: string) => boolean;
  archetype: BodyArchetype;
  heightScale: number;
  massIndex: number;
  muscleDefinition: number;
  hairStyle: HairStyleId;
  beardStyle: BeardStyleId;
  specsStyle: SpecsStyleId;
  cape: Omit<SignatureCapeProfile, 'source'>;
  hasGoldChain: boolean;
  wristbandColor: string;
}

const LEGEND_PRESETS: LegendSignaturePreset[] = [
  {
    match: (n) => n.includes('chris gayle') || n.includes('c. gayle'),
    archetype: 'broad_shouldered',
    heightScale: 1.07,
    massIndex: 1.26,
    muscleDefinition: 0.96,
    hairStyle: 'curly_volume',
    beardStyle: 'full_beard',
    specsStyle: 'aviator_shades',
    cape: {
      style: 'universe_boss_royal',
      primaryHex: '#5B0E1D',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.98,
      label: 'Universe Boss',
    },
    hasGoldChain: true,
    wristbandColor: '#F5B041',
  },
  {
    match: (n) => n.includes('andre russell') || n.includes('a. russell'),
    archetype: 'broad_shouldered',
    heightScale: 1.05,
    massIndex: 1.24,
    muscleDefinition: 1.0,
    hairStyle: 'fade_pomp',
    beardStyle: 'full_beard',
    specsStyle: 'none',
    cape: {
      style: 'universe_boss_royal',
      primaryHex: '#2B1447',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.92,
      label: 'Power Icon',
    },
    hasGoldChain: true,
    wristbandColor: '#F5B041',
  },
  {
    match: (n) => n.includes('ms dhoni') || n.includes('m.s. dhoni'),
    archetype: 'athletic',
    heightScale: 1.01,
    massIndex: 1.04,
    muscleDefinition: 0.84,
    hairStyle: 'long_hair',
    beardStyle: 'stubble',
    specsStyle: 'none',
    cape: {
      style: 'captain_sovereign',
      primaryHex: '#102A4A',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.94,
      label: 'Captain Cool',
    },
    hasGoldChain: false,
    wristbandColor: '#F8F6F0',
  },
  {
    match: (n) => n.includes('virat kohli') || n.includes('v. kohli'),
    archetype: 'lean',
    heightScale: 0.99,
    massIndex: 0.98,
    muscleDefinition: 0.92,
    hairStyle: 'fade_pomp',
    beardStyle: 'imperial',
    specsStyle: 'none',
    cape: {
      style: 'imperial_gold',
      primaryHex: '#6E1118',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.88,
      label: 'King',
    },
    hasGoldChain: true,
    wristbandColor: '#111827',
  },
  {
    match: (n) => n.includes('ab de villiers'),
    archetype: 'athletic',
    heightScale: 1.0,
    massIndex: 1.01,
    muscleDefinition: 0.88,
    hairStyle: 'short_crop',
    beardStyle: 'stubble',
    specsStyle: 'none',
    cape: {
      style: 'star_mantle',
      primaryHex: '#0F2E28',
      trimHex: '#F5B041',
      claspHex: '#FDE68A',
      lengthRatio: 0.86,
      label: 'Mr 360',
    },
    hasGoldChain: false,
    wristbandColor: '#F8F6F0',
  },
  {
    match: (n) => n.includes('rohit sharma') || n.includes('r. sharma'),
    archetype: 'stocky',
    heightScale: 0.98,
    massIndex: 1.12,
    muscleDefinition: 0.72,
    hairStyle: 'short_crop',
    beardStyle: 'full_beard',
    specsStyle: 'none',
    cape: {
      style: 'captain_sovereign',
      primaryHex: '#00326E',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.88,
      label: 'Hitman',
    },
    hasGoldChain: false,
    wristbandColor: '#38BDF8',
  },
  {
    match: (n) => n.includes('lasith malinga'),
    archetype: 'stocky',
    heightScale: 0.95,
    massIndex: 1.15,
    muscleDefinition: 0.68,
    hairStyle: 'curly_volume',
    beardStyle: 'stubble',
    specsStyle: 'none',
    cape: {
      style: 'star_mantle',
      primaryHex: '#0A2540',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.84,
      label: 'Slinga',
    },
    hasGoldChain: true,
    wristbandColor: '#F5B041',
  },
  {
    match: (n) => n.includes('jasprit bumrah') || n.includes('j. bumrah'),
    archetype: 'slender',
    heightScale: 1.01,
    massIndex: 0.9,
    muscleDefinition: 0.78,
    hairStyle: 'slick_back',
    beardStyle: 'full_beard',
    specsStyle: 'none',
    cape: {
      style: 'star_mantle',
      primaryHex: '#0F254A',
      trimHex: '#F5B041',
      claspHex: '#FDE68A',
      lengthRatio: 0.85,
      label: 'Yorker King',
    },
    hasGoldChain: false,
    wristbandColor: '#F8F6F0',
  },
  {
    match: (n) => n.includes('hardik pandya') || n.includes('h. pandya'),
    archetype: 'lean',
    heightScale: 1.02,
    massIndex: 0.94,
    muscleDefinition: 0.9,
    hairStyle: 'man_bun',
    beardStyle: 'goatee',
    specsStyle: 'aviator_shades',
    cape: {
      style: 'star_mantle',
      primaryHex: '#18181B',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.82,
    },
    hasGoldChain: true,
    wristbandColor: '#F5B041',
  },
  {
    match: (n) => n.includes('sunil narine') || n.includes('s. narine'),
    archetype: 'lean',
    heightScale: 1.01,
    massIndex: 0.98,
    muscleDefinition: 0.8,
    hairStyle: 'buzz',
    beardStyle: 'goatee',
    specsStyle: 'none',
    cape: {
      style: 'star_mantle',
      primaryHex: '#24143B',
      trimHex: '#E2BE57',
      claspHex: '#FBE497',
      lengthRatio: 0.84,
    },
    hasGoldChain: true,
    wristbandColor: '#E2BE57',
  },
  {
    match: (n) => n.includes('pollard') || n.includes('kieron pollard'),
    archetype: 'broad_shouldered',
    heightScale: 1.08,
    massIndex: 1.24,
    muscleDefinition: 0.94,
    hairStyle: 'buzz',
    beardStyle: 'stubble',
    specsStyle: 'aviator_shades',
    cape: {
      style: 'universe_boss_royal',
      primaryHex: '#00326E',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0.94,
    },
    hasGoldChain: true,
    wristbandColor: '#F5B041',
  },
];

const CAPE_STYLE_DEFAULTS: Record<Exclude<CapeStyleId, 'none'>, Omit<SignatureCapeProfile, 'source'>> = {
  universe_boss_royal: {
    style: 'universe_boss_royal',
    primaryHex: '#5B0E1D',
    trimHex: '#F5B041',
    claspHex: '#FBE497',
    lengthRatio: 0.96,
  },
  captain_sovereign: {
    style: 'captain_sovereign',
    primaryHex: '#102A4A',
    trimHex: '#F5B041',
    claspHex: '#FBE497',
    lengthRatio: 0.91,
  },
  imperial_gold: {
    style: 'imperial_gold',
    primaryHex: '#1B1917',
    trimHex: '#F5B041',
    claspHex: '#FDE68A',
    lengthRatio: 0.9,
  },
  star_mantle: {
    style: 'star_mantle',
    primaryHex: '#1E293B',
    trimHex: '#F5B041',
    claspHex: '#FBE497',
    lengthRatio: 0.85,
  },
};

const ALL_HAIR_STYLES: HairStyleId[] = [
  'short_crop',
  'fade_pomp',
  'slick_back',
  'curly_volume',
  'buzz',
  'long_hair',
  'man_bun',
];

const ALL_BEARD_STYLES: BeardStyleId[] = [
  'clean',
  'stubble',
  'full_beard',
  'goatee',
  'imperial',
];

const HAIR_PALETTE_FAIR = ['#2C2018', '#4A3423', '#61452C', '#1C1714'];
const HAIR_PALETTE_MID = ['#161212', '#1F1815', '#281E19', '#111012'];
const HAIR_PALETTE_DEEP = ['#0F0C0C', '#171211', '#1D1715'];

function pickArchetype(
  input: ParametricProfileInput,
  h: number,
  preset: LegendSignaturePreset | null,
): BodyArchetype {
  if (preset) return preset.archetype;
  const r = seededUnit(h, 11);
  if (input.bodyBuild === 'muscular') {
    return r > 0.42 ? 'broad_shouldered' : 'stocky';
  }
  if (input.bodyBuild === 'lean') {
    return r > 0.56 ? 'slender' : 'lean';
  }
  // Spread athletic players realistically by role + seeded hash
  if (input.role === 'BOWL') {
    return r < 0.34 ? 'slender' : r < 0.72 ? 'lean' : 'athletic';
  }
  if (input.role === 'WK') {
    return r < 0.42 ? 'stocky' : r < 0.78 ? 'athletic' : 'lean';
  }
  if (input.role === 'AR') {
    return r < 0.25 ? 'broad_shouldered' : r < 0.5 ? 'lean' : 'athletic';
  }
  return r < 0.18 ? 'slender' : r < 0.38 ? 'lean' : r < 0.72 ? 'athletic' : r < 0.88 ? 'stocky' : 'broad_shouldered';
}

function buildCacheKey(input: ParametricProfileInput): string {
  const a = input.appearance;
  return [
    input.id ?? '',
    input.name ?? '',
    input.role ?? '',
    input.ovr ?? '',
    input.rank ?? '',
    input.skinTone ?? '',
    input.bodyBuild ?? '',
    input.isMemePlayer ? 'M' : '',
    input.jerseyNumberLabel ?? input.jerseyNumber ?? '',
    a?.hairStyle ?? '',
    a?.beardStyle ?? '',
    a?.specsStyle ?? '',
    a?.capeStyle ?? '',
    a?.accessoryGoldChain === undefined ? '' : a.accessoryGoldChain ? 'C1' : 'C0',
    a?.wristbandColor ?? '',
    a?.nickname ?? '',
  ].join('|');
}

const MAX_CACHE_ENTRIES = 600;
const profileCache = new Map<string, ParametricCharacterProfile>();

export function clearCharacterProfileCache(): void {
  profileCache.clear();
}

export function resolveCharacterProfile(
  input?: Partial<ParametricProfileInput> | null,
): ParametricCharacterProfile {
  const safeInput: ParametricProfileInput = input ?? {};
  const cacheKey = buildCacheKey(safeInput);
  const cached = profileCache.get(cacheKey);
  if (cached) return cached;

  const idSeed = `${safeInput.id ?? 'anon'}::${safeInput.name ?? 'player'}`;
  const hash = stableCharacterHash(idSeed);
  const lowerName = (safeInput.name ?? '').toLowerCase();
  const preset = LEGEND_PRESETS.find((p) => p.match(lowerName)) ?? null;

  const skinTone: 'fair' | 'medium_tan' | 'deep_dark' =
    safeInput.skinTone ??
    (seededUnit(hash, 3) < 0.28 ? 'fair' : seededUnit(hash, 3) < 0.78 ? 'medium_tan' : 'deep_dark');

  const archetype = pickArchetype(safeInput, hash, preset);
  const base = ARCHETYPE_BASE[archetype];

  // Continuous anthropometric modulation per player so NO two athletes share clones
  const wMod = lerp(0.94, 1.07, seededUnit(hash, 19));
  const waistMod = lerp(0.92, 1.09, seededUnit(hash, 23));
  const limbMod = lerp(0.92, 1.11, seededUnit(hash, 29));
  const headMod = lerp(0.96, 1.05, seededUnit(hash, 31));
  const muscleDefinition = preset
    ? preset.muscleDefinition
    : clamp(
        (archetype === 'broad_shouldered'
          ? 0.85
          : archetype === 'athletic'
            ? 0.68
            : archetype === 'lean'
              ? 0.62
              : archetype === 'stocky'
                ? 0.5
                : 0.44) +
          (seededUnit(hash, 37) - 0.5) * 0.28,
        0.25,
        1.0,
      );

  const heightScale = preset
    ? preset.heightScale
    : clamp(lerp(0.94, 1.07, seededUnit(hash, 41)), 0.92, 1.09);
  const massIndex = preset
    ? preset.massIndex
    : clamp(
        (archetype === 'slender'
          ? 0.84
          : archetype === 'lean'
            ? 0.94
            : archetype === 'athletic'
              ? 1.04
              : archetype === 'stocky'
                ? 1.15
                : 1.22) +
          (seededUnit(hash, 43) - 0.5) * 0.1,
        0.78,
        1.28,
      );

  const metrics: ParametricBodyMetrics = {
    headHalfW: Number((base.headHalfW * headMod).toFixed(2)),
    headHalfH: Number((base.headHalfH * headMod).toFixed(2)),
    neckHalf: Number((base.neckHalf * lerp(0.94, 1.08, seededUnit(hash, 47))).toFixed(2)),
    shoulderHalf: Number((base.shoulderHalf * wMod).toFixed(2)),
    chestHalf: Number((base.chestHalf * wMod).toFixed(2)),
    waistHalf: Number((base.waistHalf * waistMod).toFixed(2)),
    hipHalf: Number((base.hipHalf * waistMod).toFixed(2)),
    bicepR: Number((base.bicepR * limbMod).toFixed(2)),
    forearmR: Number((base.forearmR * limbMod).toFixed(2)),
    thighHalf: Number((base.thighHalf * limbMod).toFixed(2)),
    calfHalf: Number((base.calfHalf * limbMod).toFixed(2)),
    heightScale: Number(heightScale.toFixed(3)),
    massIndex: Number(massIndex.toFixed(3)),
    muscleDefinition: Number(muscleDefinition.toFixed(3)),
  };

  // Distinct facial bone structures (jawlines, cheekbones, brow ridges, eyes)
  const face: FacialAnatomyProfile = {
    jawWidthRatio: Number(
      clamp(
        (archetype === 'broad_shouldered' || archetype === 'stocky' ? 1.02 : 0.9) +
          (seededUnit(hash, 53) - 0.5) * 0.2,
        0.78,
        1.14,
      ).toFixed(3),
    ),
    jawSquareness: Number(clamp(seededUnit(hash, 59), 0.08, 0.96).toFixed(3)),
    cheekboneProminence: Number(clamp(seededUnit(hash, 61), 0.18, 0.98).toFixed(3)),
    browRidgeWeight: Number(clamp(seededUnit(hash, 67), 0.22, 0.96).toFixed(3)),
    eyeScale: Number(clamp(lerp(0.88, 1.16, seededUnit(hash, 71)), 0.85, 1.18).toFixed(3)),
    eyeSpacing: Number(clamp(lerp(4.7, 6.0, seededUnit(hash, 73)), 4.5, 6.2).toFixed(2)),
    noseWidth: Number(clamp(lerp(0.84, 1.22, seededUnit(hash, 79)), 0.8, 1.25).toFixed(3)),
    lipFullness: Number(clamp(lerp(0.8, 1.2, seededUnit(hash, 83)), 0.75, 1.25).toFixed(3)),
  };

  const appearance = safeInput.appearance;
  const hairPalette =
    skinTone === 'fair'
      ? HAIR_PALETTE_FAIR
      : skinTone === 'deep_dark'
        ? HAIR_PALETTE_DEEP
        : HAIR_PALETTE_MID;
  const hairColor = hairPalette[Math.floor(seededUnit(hash, 89) * hairPalette.length)];

  const isYoungTeen = lowerName.includes('sooryavanshi');
  const hairStyle: HairStyleId =
    appearance?.hairStyle ??
    preset?.hairStyle ??
    ALL_HAIR_STYLES[Math.floor(seededUnit(hash, 97) * ALL_HAIR_STYLES.length)];

  const beardStyle: BeardStyleId =
    appearance?.beardStyle ??
    preset?.beardStyle ??
    (isYoungTeen
      ? 'clean'
      : ALL_BEARD_STYLES[Math.floor(seededUnit(hash, 101) * ALL_BEARD_STYLES.length)]);

  const specsStyle: SpecsStyleId =
    appearance?.specsStyle ?? preset?.specsStyle ?? 'none';

  // Signature cape priority:
  // 1. Explicit Chairperson/Salon override (including 'none' to remove a cape)
  // 2. Iconic Legend curated preset (e.g., Chris Gayle Universe Boss cape)
  // 3. Top OVR Star auto-cape (ovr >= 92 or Rank S marquee)
  let cape: SignatureCapeProfile;
  if (appearance?.capeStyle !== undefined) {
    if (appearance.capeStyle === 'none') {
      cape = {
        style: 'none',
        source: 'CUSTOM_OVERRIDE',
        primaryHex: '#18181B',
        trimHex: '#F5B041',
        claspHex: '#FBE497',
        lengthRatio: 0,
      };
    } else {
      const def = CAPE_STYLE_DEFAULTS[appearance.capeStyle];
      cape = { ...def, source: 'CUSTOM_OVERRIDE' };
    }
  } else if (preset) {
    cape = { ...preset.cape, source: 'LEGEND' };
  } else if ((safeInput.ovr ?? 0) >= 92 || safeInput.rank === 'S') {
    const isBoss = (safeInput.ovr ?? 0) >= 96;
    const def = isBoss
      ? CAPE_STYLE_DEFAULTS.imperial_gold
      : CAPE_STYLE_DEFAULTS.star_mantle;
    cape = { ...def, source: 'STAR_OVR', label: isBoss ? 'Legend' : 'Star' };
  } else {
    cape = {
      style: 'none',
      source: 'NONE',
      primaryHex: '#18181B',
      trimHex: '#F5B041',
      claspHex: '#FBE497',
      lengthRatio: 0,
    };
  }

  const hasGoldChain =
    appearance?.accessoryGoldChain !== undefined
      ? appearance.accessoryGoldChain
      : preset?.hasGoldChain ?? (cape.source === 'STAR_OVR' && seededUnit(hash, 107) > 0.45);

  const wristbandColor =
    appearance?.wristbandColor ??
    preset?.wristbandColor ??
    (seededUnit(hash, 109) > 0.68 ? '#F8F6F0' : null);

  const rawName = (safeInput.name ?? 'PLAYER').trim();
  const displayBackName = (
    appearance?.nickname?.trim() ||
    rawName.split(/\s+/).pop() ||
    rawName
  )
    .toUpperCase()
    .slice(0, 12);

  const numValue =
    typeof safeInput.jerseyNumber === 'number'
      ? safeInput.jerseyNumber
      : (hash % 99) + 1;
  const jerseyNumberLabel =
    safeInput.jerseyNumberLabel?.trim() || String(numValue);

  const profile: ParametricCharacterProfile = {
    cacheKey,
    hash,
    archetype,
    skinTone,
    hairStyle,
    hairColor,
    beardStyle,
    specsStyle,
    metrics,
    face,
    cape,
    hasGoldChain,
    wristbandColor,
    displayBackName,
    jerseyNumberLabel,
  };

  if (profileCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = profileCache.keys().next().value;
    if (oldestKey !== undefined) {
      profileCache.delete(oldestKey);
    }
  }
  profileCache.set(cacheKey, profile);
  return profile;
}

/**
 * Adaptive 3-tier LOD selector for locked 60 FPS rendering:
 * - HIGH: Auction Podium, Milestone portraits, zoomed batters/bowler/keeper
 * - MEDIUM: Mid-field zoom & active close outfielders
 * - LOW: Distant outfielders (preserves silhouette mass, cape, hair, team colors & number)
 */
export function resolveAthleteLodTier(
  canvasScale: number,
  forceHigh = false,
): AthleteLodTier {
  if (forceHigh || canvasScale >= 1.25) return 'HIGH';
  if (canvasScale >= 0.85) return 'MEDIUM';
  return 'LOW';
}
