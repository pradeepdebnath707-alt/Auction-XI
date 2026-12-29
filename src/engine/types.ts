export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export type BowlingStyle = 'PACE' | 'SPIN';

export type AuctionSetId = 'MARQUEE' | 'BAT' | 'ALL' | 'WK' | 'BOWL';

export type AuctionDeckMode = 'SET_WISE' | 'BALANCED_SHUFFLE';

export type ShuffleRatioMode = 'AUTO_BALANCED' | 'CUSTOM_RATIOS';

export interface BalancedShuffleRoleWeights {
  wk?: number;
  bat: number;
  all: number;
  pace: number;
  spin: number;
}

export const DEFAULT_SHUFFLE_WEIGHTS: BalancedShuffleRoleWeights = {
  wk: 0,
  bat: 25,
  all: 25,
  pace: 25,
  spin: 25,
};

export interface BalancedShuffleDeckConfig {
  ratioMode: ShuffleRatioMode;
  weights: BalancedShuffleRoleWeights;
}

export const DEFAULT_SHUFFLE_DECK_CONFIG: BalancedShuffleDeckConfig = {
  ratioMode: 'AUTO_BALANCED',
  weights: { ...DEFAULT_SHUFFLE_WEIGHTS },
};

export interface BalancedDeckSpec {
  deckSize: number;
  wkCount: number;
  minWkFloor: number;
  batCount: number;
  allCount: number;
  paceCount: number;
  spinCount: number;
}

export const AUCTION_SET_ORDER: AuctionSetId[] = [
  'MARQUEE',
  'BAT',
  'ALL',
  'WK',
  'BOWL',
];

export const AUCTION_SET_META: Record<
  AuctionSetId | 'UNSOLD_RECALL' | 'BALANCED_SHUFFLE',
  { setNumber: number; title: string; subtitle: string }
> = {
  MARQUEE: {
    setNumber: 1,
    title: 'SET 1: MARQUEE SET',
    subtitle: 'All-time IPL captains, icon match-winners & top-bracket superstars.',
  },
  BAT: {
    setNumber: 2,
    title: 'SET 2: SPECIALIST BATTERS',
    subtitle: 'Top-order anchors, powerplay aggressors & middle-order finishers.',
  },
  ALL: {
    setNumber: 3,
    title: 'SET 3: ALL-ROUNDERS',
    subtitle: 'Dual-threat seam and spin all-rounders balancing XI combinations.',
  },
  WK: {
    setNumber: 4,
    title: 'SET 4: WICKETKEEPERS',
    subtitle: 'Glovework specialists & explosive keeper-batters (1 WK mandatory per squad).',
  },
  BOWL: {
    setNumber: 5,
    title: 'SET 5: SPECIALIST BOWLERS',
    subtitle: 'Express quicks, death-over yorker aces & mystery spinners.',
  },
  BALANCED_SHUFFLE: {
    setNumber: 1,
    title: 'BALANCED SHUFFLE DECK',
    subtitle: 'Mode-scaled star pool shuffled into one unified auction deck with locked WK floor.',
  },
  UNSOLD_RECALL: {
    setNumber: 6,
    title: 'ACCELERATED SET: UNSOLD RECALL',
    subtitle: 'Unsold players return at ₹0.20 Cr base price with a 6s timer to complete squads.',
  },
};

export type EraPool = '2008-2010' | '2011-2015' | '2016-2020' | '2021-2027';

export const ALL_ERAS: EraPool[] = [
  '2008-2010',
  '2011-2015',
  '2016-2020',
  '2021-2027',
];

export const SELECTABLE_ERA_YEARS = [
  2008,
  2010,
  2016,
  2019,
  2020,
  2024,
  2026,
] as const;

export type SelectableEraYear = (typeof SELECTABLE_ERA_YEARS)[number];

export type OvrDisplayMode = 'YEAR' | 'AVG' | 'PEAK';

export function yearsToEraPools(years: number[]): EraPool[] {
  if (years.length === 0 || years.length >= SELECTABLE_ERA_YEARS.length) {
    return [...ALL_ERAS];
  }
  const set = new Set<EraPool>();
  for (const y of years) {
    if (y <= 2010) set.add('2008-2010');
    else if (y <= 2015) set.add('2011-2015');
    else if (y <= 2020) set.add('2016-2020');
    else set.add('2021-2027');
  }
  return set.size > 0 ? Array.from(set) : [...ALL_ERAS];
}

export type SeasonEraPresetId =
  | '2008'
  | '2010'
  | '2016'
  | '2020'
  | '2026'
  | 'ALL_TIME_MIX';

export interface SeasonEraPresetSpec {
  id: SeasonEraPresetId;
  label: string;
  subtitle: string;
  eras: EraPool[];
}

export const SEASON_ERA_PRESETS: SeasonEraPresetSpec[] = [
  { id: '2008', label: '2008', subtitle: 'Inaugural Icons', eras: ['2008-2010'] },
  {
    id: '2010',
    label: '2010',
    subtitle: 'Classic Dynasty',
    eras: ['2008-2010', '2011-2015'],
  },
  { id: '2016', label: '2016', subtitle: 'Peak T20 Legends', eras: ['2016-2020'] },
  {
    id: '2020',
    label: '2020',
    subtitle: 'Modern Transition',
    eras: ['2016-2020', '2021-2027'],
  },
  { id: '2026', label: '2026', subtitle: 'Current Meta Stars', eras: ['2021-2027'] },
  {
    id: 'ALL_TIME_MIX',
    label: 'ALL-TIME MIX',
    subtitle: 'Full Curated Pool',
    eras: [...ALL_ERAS],
  },
];

export function resolveSeasonEraPresetId(eras: EraPool[]): SeasonEraPresetId {
  const key = [...eras].sort().join(',');
  for (const preset of SEASON_ERA_PRESETS) {
    if ([...preset.eras].sort().join(',') === key) {
      return preset.id;
    }
  }
  return 'ALL_TIME_MIX';
}

export const INDIAN_ARMY_NAVY_TRIBUTE_BADGE = 'StudyPilot AI';
export const STANDARD_LOCKED_SPONSOR_NAME = 'StudyPilot AI';
export const INDIAN_ARMY_NAVY_TRIBUTE_MESSAGE =
  'Jai Hind! This custom franchise honors the bravery and dedication of the Indian Army & Indian Navy.';
export const DEFAULT_TRIBUTE_PRIMARY_HEX = '#0B0B0D';
export const DEFAULT_TRIBUTE_SECONDARY_HEX = '#047857';
export const DEFAULT_VENOM_JADE_HEX = '#10B981';
export const DEFAULT_VENOM_GOLD_TRIM_HEX = '#D4AF37';

export interface CustomFranchiseConfig {
  id: string;
  name: string;
  shortCode: string;
  primaryHex: string;
  secondaryHex: string;
  isCustomTribute: true;
  tributeBadge: string;
  sponsorName?: string;
  colorsLocked?: boolean;
}

export interface CustomGroundProfile {
  name: string;
  spinPct: number; // 0..100
  pacePct: number; // 0..100
  battingPct: number; // 0..100
}

export interface OfficialFranchise {
  id: string;
  name: string;
  shortCode: string;
  homeFortress: string;
  primaryHex: string;
  secondaryHex: string;
  status: 'ACTIVE' | 'HISTORIC';
  isCustomTribute?: boolean;
  tributeBadge?: string;
}

export const OFFICIAL_IPL_FRANCHISES: OfficialFranchise[] = [
  {
    id: 'csk',
    name: 'Chennai Super Kings',
    shortCode: 'CSK',
    homeFortress: 'Chepauk Fortress',
    primaryHex: '#FDB913',
    secondaryHex: '#0081E9',
    status: 'ACTIVE',
  },
  {
    id: 'dc',
    name: 'Delhi Capitals',
    shortCode: 'DC',
    homeFortress: 'Kotla Arena',
    primaryHex: '#17449B',
    secondaryHex: '#D71920',
    status: 'ACTIVE',
  },
  {
    id: 'gt',
    name: 'Gujarat Titans',
    shortCode: 'GT',
    homeFortress: 'Motera Colosseum',
    primaryHex: '#1B2133',
    secondaryHex: '#B89D59',
    status: 'ACTIVE',
  },
  {
    id: 'kkr',
    name: 'Kolkata Knight Riders',
    shortCode: 'KKR',
    homeFortress: 'Eden Gardens',
    primaryHex: '#3A225D',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'lsg',
    name: 'Lucknow Super Giants',
    shortCode: 'LSG',
    homeFortress: 'Ekana Oval',
    primaryHex: '#0057E2',
    secondaryHex: '#D6336C',
    status: 'ACTIVE',
  },
  {
    id: 'mi',
    name: 'Mumbai Indians',
    shortCode: 'MI',
    homeFortress: 'Wankhede Cauldron',
    primaryHex: '#004BA0',
    secondaryHex: '#D1AB3E',
    status: 'ACTIVE',
  },
  {
    id: 'pbks',
    name: 'Punjab Kings',
    shortCode: 'PBKS',
    homeFortress: 'Mullanpur Den',
    primaryHex: '#DD1F2D',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'rr',
    name: 'Rajasthan Royals',
    shortCode: 'RR',
    homeFortress: 'Sawai Mansingh',
    primaryHex: '#EA1A85',
    secondaryHex: '#254AA5',
    status: 'ACTIVE',
  },
  {
    id: 'rcb',
    name: 'Royal Challengers Bengaluru',
    shortCode: 'RCB',
    homeFortress: 'Chinnaswamy Bowl',
    primaryHex: '#EC1C24',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'srh',
    name: 'Sunrisers Hyderabad',
    shortCode: 'SRH',
    homeFortress: 'Uppal Fortress',
    primaryHex: '#FF822A',
    secondaryHex: '#1A1A1A',
    status: 'ACTIVE',
  },
  {
    id: 'dcg',
    name: 'Deccan Chargers',
    shortCode: 'DCG',
    homeFortress: 'LBS Hyderabad',
    primaryHex: '#3B4D7B',
    secondaryHex: '#B4C2D8',
    status: 'HISTORIC',
  },
  {
    id: 'pwi',
    name: 'Pune Warriors India',
    shortCode: 'PWI',
    homeFortress: 'Subrata Sahara',
    primaryHex: '#008B8B',
    secondaryHex: '#D4AF37',
    status: 'HISTORIC',
  },
  {
    id: 'rps',
    name: 'Rising Pune Supergiant',
    shortCode: 'RPS',
    homeFortress: 'Gahunje Stadium',
    primaryHex: '#6B2D5C',
    secondaryHex: '#E5397E',
    status: 'HISTORIC',
  },
  {
    id: 'gl',
    name: 'Gujarat Lions',
    shortCode: 'GL',
    homeFortress: 'Rajkot Khanderi',
    primaryHex: '#F36F21',
    secondaryHex: '#1D428A',
    status: 'HISTORIC',
  },
  {
    id: 'ktk',
    name: 'Kochi Tuskers Kerala',
    shortCode: 'KTK',
    homeFortress: 'Kaloor Stadium',
    primaryHex: '#EA6A20',
    secondaryHex: '#5F259F',
    status: 'HISTORIC',
  },
];

export type RankTierCode = 'S' | 'A' | 'B' | 'C';

export type BattingStyle = 'RHB' | 'LHB';

export interface PlayerAttributes {
  consistency: number; // 0-100
  strikeTempo: number; // 0-100
  boundaryHit: number; // 0-100
}

export interface PublicStats {
  matches?: number;
  runs?: number;
  average?: number;
  strikeRate?: number;
  wickets?: number;
  economy?: number;
  catches?: number;
}

export interface CareerSaveStats {
  seasonsPlayed: number;
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  wickets: number;
  oversBalls: number;
  runsConceded: number;
  catches: number;
  stumpings: number;
  mvpAwards: number;
}

export interface HiddenEngine {
  hittingRate: number;
  boundaryBias: number;
  wicketAccuracy: number;
  economyControl: number;
  fieldingImpact: number;
}

export interface Player {
  id: string;
  name: string;
  shortName?: string;
  role: PlayerRole;
  battingStyle?: BattingStyle;
  bowlingStyle?: BowlingStyle;
  auctionSet: AuctionSetId;
  nationality: string;
  isOverseas: boolean;
  basePriceCr: number;
  eras: EraPool[];
  abilities: string[];
  abilityTag?: string | null;
  attributes?: PlayerAttributes;
  publicStats: PublicStats;
  base2026Stats?: PublicStats;
  careerSaveStats?: CareerSaveStats;
  rank?: RankTierCode;
  rankTier?: RankTierCode;
  rankTitle?: string;
  ovr?: number;
  activeYears?: number[];
  debutYear?: number;
  peakYear?: number;
  yearlyRatings?: Record<number, number>;
  baseEraOvr?: number;
  currentFranchiseOVR?: number;
  ovrMode?: OvrDisplayMode;
  ovrModeLabel?: string;
  age?: number;
  retiredYear?: number;
  isRookie?: boolean;
  rookieOriginYear?: number;
  isMemePlayer?: boolean;
  quote?: string;
  memeSpecialty?: string;
  previousTeam?: string | null;
  currentTeamId?: string | null;
  isCustomUserPlayer?: boolean;
  customClassLabel?: 'S' | 'A' | 'B' | 'C' | 'D';
  skinTone?: 'fair' | 'medium_tan' | 'deep_dark';
  bodyBuild?: 'lean' | 'athletic' | 'muscular';
  /** v1.3 Career Dynasty player jersey number (random by default, paid override in Jersey Studio; supports 0-99 and '00') */
  jerseyNumber?: number;
  jerseyNumberLabel?: string;
  /** v1.3 Styling Salon appearance customization */
  appearance?: PlayerAppearanceCustomization;
  /** v1.3 Automated retirement age (38–40) */
  retirementAge?: number;
  /** v1.3 Veteran Mentorship tracking */
  mentoredByPlayerId?: string;
  mentorBoostApplied?: boolean;
  mentorTraitGranted?: string;
  /** v1.3 Multi-cycle retention tracking (3-cycle rule before mandatory release) */
  cycleRetentionCount?: number;
  mandatoryReleaseDue?: boolean;
  /** v1.3.00+ Career Dynasty Anchor Star & Loyalty tracking */
  isAnchorStar?: boolean;
  anchorTraits?: AnchorStarTrait[];
  seasonsWithUserClub?: number;
  potentialCeiling?: number;
  hiddenEngine: HiddenEngine;
}

export type AnchorStarTrait = 'Captain Material' | 'Clutch' | 'Tactician';

export type MemePoolType = 'ALL_MEME_BLITZ' | 'MIXED';

export interface ActiveRulesConfig {
  impactPlayer: boolean;
  bashBoost: boolean;
  blazeOver: boolean;
  memeLordsEnabled: boolean;
  memePoolType: MemePoolType;
  customPlayers?: Player[];
}

export const DEFAULT_ACTIVE_RULES: ActiveRulesConfig = {
  impactPlayer: true,
  bashBoost: false,
  blazeOver: false,
  memeLordsEnabled: false,
  memePoolType: 'MIXED',
  customPlayers: [],
};

export function normalizeActiveRules(
  rules: Partial<ActiveRulesConfig> | undefined,
  mode: GameModeId,
): ActiveRulesConfig {
  const base: ActiveRulesConfig = {
    impactPlayer: rules?.impactPlayer !== false,
    bashBoost: Boolean(rules?.bashBoost),
    blazeOver: Boolean(rules?.blazeOver),
    memeLordsEnabled: Boolean(rules?.memeLordsEnabled),
    memePoolType: rules?.memePoolType === 'ALL_MEME_BLITZ' ? 'ALL_MEME_BLITZ' : 'MIXED',
    customPlayers: Array.isArray(rules?.customPlayers) ? [...rules.customPlayers] : [],
  };
  // ALL-MEME BLITZ is exclusive to BLITZ mode
  if (base.memePoolType === 'ALL_MEME_BLITZ' && mode !== 'BLITZ') {
    base.memePoolType = 'MIXED';
  }
  return base;
}

export type GameModeId = 'BLITZ' | 'STANDARD' | 'SUPER_REALISTIC' | 'FREESTYLE';

export type AuctionMode = 'blitz' | 'standard' | 'super_realistic' | 'freestyle';

export const AUCTION_MODES: readonly AuctionMode[] = [
  'blitz',
  'standard',
  'super_realistic',
  'freestyle',
] as const;

export const AUCTION_MODE_LABELS: Record<AuctionMode, string> = {
  blitz: 'Blitz',
  standard: 'Standard',
  super_realistic: 'Super Realistic',
  freestyle: 'Freestyle',
};

export function auctionModeToGameModeId(mode: AuctionMode): GameModeId {
  switch (mode) {
    case 'blitz':
      return 'BLITZ';
    case 'standard':
      return 'STANDARD';
    case 'super_realistic':
      return 'SUPER_REALISTIC';
    case 'freestyle':
      return 'FREESTYLE';
  }
}

export function gameModeIdToAuctionMode(mode: GameModeId): AuctionMode {
  switch (mode) {
    case 'BLITZ':
      return 'blitz';
    case 'STANDARD':
      return 'standard';
    case 'SUPER_REALISTIC':
      return 'super_realistic';
    case 'FREESTYLE':
      return 'freestyle';
  }
}

export interface FreestyleRules {
  purseCr: number;
  minSquadSize: number;
  maxSquadSize: number;
  playingCount: number;
  maxOverseasSquad: number;
  maxOverseasPlaying: number;
  oversPerInnings: number;
  maxOversPerBowler: number;
  matchesPerTeam: number;
  isTestFormat?: boolean;
  bidTimerSeconds?: number;
  unlimitedTimer?: boolean;
  retentionsEnabled?: boolean;
  rtmEnabled?: boolean;
  acceleratedBidding?: boolean;
  dynamicAiBidding?: boolean;
}

export const DEFAULT_FREESTYLE_RULES: FreestyleRules = {
  purseCr: 100,
  minSquadSize: 15,
  maxSquadSize: 22,
  playingCount: 11,
  maxOverseasSquad: 6,
  maxOverseasPlaying: 4,
  oversPerInnings: 20,
  maxOversPerBowler: 3,
  matchesPerTeam: 7,
  isTestFormat: false,
  bidTimerSeconds: 12,
  unlimitedTimer: false,
  retentionsEnabled: true,
  rtmEnabled: false,
  acceleratedBidding: true,
  dynamicAiBidding: true,
};

export const DEFAULT_TEST_FORMAT_RULES: FreestyleRules = {
  purseCr: 120,
  minSquadSize: 15,
  maxSquadSize: 25,
  playingCount: 11,
  maxOverseasSquad: 6,
  maxOverseasPlaying: 4,
  oversPerInnings: 100,
  maxOversPerBowler: 20,
  matchesPerTeam: 3,
  isTestFormat: true,
  bidTimerSeconds: 15,
  unlimitedTimer: false,
  retentionsEnabled: true,
  rtmEnabled: false,
  acceleratedBidding: true,
  dynamicAiBidding: true,
};

export interface AuctionLaunchPayload {
  franchiseId: string;
  era: EraPool[];
  peakOvr: { mode: 'PEAK' | 'AVG' | 'YEAR'; label: string };
  auctionMode: AuctionMode;
  rules: GameModeSpec;
  isCustom: boolean;
  freestyleConfig?: FreestyleRules;
}

export interface GameModeSpec {
  id: GameModeId;
  label: string;
  minSquadSize: number;
  maxSquadSize: number;
  playingCount: number;
  maxNamedSubs: number;
  startingPurseCr: number;
  maxOverseasSquad: number;
  maxOverseasPlaying: number;
  oversPerInnings: number;
  maxOversPerBowler: number;
  isTestFormat?: boolean;
  bidTimerSeconds: number;
  acceleratedTimerSeconds: number;
  unlimitedTimer?: boolean;
  retentionsEnabled?: boolean;
  rtmEnabled?: boolean;
  acceleratedBidding?: boolean;
  dynamicAiBidding?: boolean;
  minMatchesPerTeam: number;
  maxMatchesPerTeam: number;
  hasFullPlayoffs: true;
  formatSummary: string;
}

export const GAME_MODES: Record<GameModeId, GameModeSpec> = {
  BLITZ: {
    id: 'BLITZ',
    label: 'Blitz Mode',
    minSquadSize: 7,
    maxSquadSize: 7,
    playingCount: 5,
    maxNamedSubs: 2,
    startingPurseCr: 20,
    maxOverseasSquad: 2,
    maxOverseasPlaying: 2,
    oversPerInnings: 12,
    maxOversPerBowler: 3,
    bidTimerSeconds: 8,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 2,
    maxMatchesPerTeam: 3,
    hasFullPlayoffs: true,
    formatSummary:
      '7 Players (5 XI + 2 Subs) · 12 Overs/inn (Max 3/bowler) · Top-4 Playoffs',
  },
  STANDARD: {
    id: 'STANDARD',
    label: 'Standard Mode',
    minSquadSize: 15,
    maxSquadSize: 15,
    playingCount: 11,
    maxNamedSubs: 4,
    startingPurseCr: 60,
    maxOverseasSquad: 5,
    maxOverseasPlaying: 3,
    oversPerInnings: 16,
    maxOversPerBowler: 3,
    bidTimerSeconds: 12,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 4,
    maxMatchesPerTeam: 8,
    hasFullPlayoffs: true,
    formatSummary: '16 Overs/inn (Max 3/bowler) · Min 4 League Matches + Top-4 Playoffs',
  },
  SUPER_REALISTIC: {
    id: 'SUPER_REALISTIC',
    label: 'Super Realistic Mode',
    minSquadSize: 18,
    maxSquadSize: 25,
    playingCount: 11,
    maxNamedSubs: 4,
    startingPurseCr: 130,
    maxOverseasSquad: 8,
    maxOverseasPlaying: 4,
    oversPerInnings: 20,
    maxOversPerBowler: 3,
    bidTimerSeconds: 15,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 3,
    maxMatchesPerTeam: 18,
    hasFullPlayoffs: true,
    formatSummary: '20 Overs/inn (Max 3/bowler) · Full League Rounds + Top-4 Playoffs',
  },
  FREESTYLE: {
    id: 'FREESTYLE',
    label: 'Freestyle Mode',
    minSquadSize: DEFAULT_FREESTYLE_RULES.minSquadSize,
    maxSquadSize: DEFAULT_FREESTYLE_RULES.maxSquadSize,
    playingCount: DEFAULT_FREESTYLE_RULES.playingCount,
    maxNamedSubs: 4,
    startingPurseCr: DEFAULT_FREESTYLE_RULES.purseCr,
    maxOverseasSquad: DEFAULT_FREESTYLE_RULES.maxOverseasSquad,
    maxOverseasPlaying: DEFAULT_FREESTYLE_RULES.maxOverseasPlaying,
    oversPerInnings: DEFAULT_FREESTYLE_RULES.oversPerInnings,
    maxOversPerBowler: DEFAULT_FREESTYLE_RULES.maxOversPerBowler,
    bidTimerSeconds: 12,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 1,
    maxMatchesPerTeam: 14,
    hasFullPlayoffs: true,
    formatSummary:
      'Custom Sandbox · Configure Purse, Squad, Dual Overseas Caps, Overs & Matches',
  },
};

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function normalizeFreestyleRules(
  rules?: Partial<FreestyleRules> | null,
): FreestyleRules {
  const base = { ...DEFAULT_FREESTYLE_RULES, ...(rules ?? {}) };
  const purseCr = clampInt(Number(base.purseCr ?? 100), 10, 250);
  const minSquadSize = clampInt(Number(base.minSquadSize ?? 15), 5, 30);
  const maxSquadSize = clampInt(Number(base.maxSquadSize ?? 22), minSquadSize, 30);
  const playingCount = clampInt(
    Number(base.playingCount ?? 11),
    5,
    Math.min(15, minSquadSize),
  );
  const maxOverseasSquad = clampInt(
    Number(base.maxOverseasSquad ?? 6),
    0,
    maxSquadSize,
  );
  const maxOverseasPlaying = clampInt(
    Number(base.maxOverseasPlaying ?? 4),
    0,
    Math.min(playingCount, maxOverseasSquad),
  );
  const isTestFormat = Boolean(base.isTestFormat);
  const oversPerInnings = clampInt(Number(base.oversPerInnings ?? 20), 5, 100);
  const defaultBowlerCap =
    oversPerInnings > 20 ? Math.ceil(oversPerInnings / 5) : Number(base.maxOversPerBowler ?? 3);
  const maxOversPerBowler = clampInt(
    defaultBowlerCap > 0 ? defaultBowlerCap : Math.max(1, Math.ceil(oversPerInnings / 5)),
    1,
    oversPerInnings,
  );
  const matchesPerTeam = clampInt(Number(base.matchesPerTeam ?? 7), 1, 14);
  const bidTimerSeconds = clampInt(Number(base.bidTimerSeconds ?? 12), 5, 30);
  return {
    purseCr,
    minSquadSize,
    maxSquadSize,
    playingCount,
    maxOverseasSquad,
    maxOverseasPlaying,
    oversPerInnings,
    maxOversPerBowler,
    matchesPerTeam,
    isTestFormat,
    bidTimerSeconds,
    unlimitedTimer: Boolean(base.unlimitedTimer),
    retentionsEnabled: base.retentionsEnabled !== false,
    rtmEnabled: Boolean(base.rtmEnabled),
    acceleratedBidding: base.acceleratedBidding !== false,
    dynamicAiBidding: base.dynamicAiBidding !== false,
  };
}

export function resolveModeSpec(config: RoomConfig): GameModeSpec {
  if (config.mode !== 'FREESTYLE') {
    return GAME_MODES[config.mode];
  }
  const r = normalizeFreestyleRules(config.customRules);
  const matchesPerTeam = clampInt(
    config.customRules?.matchesPerTeam ?? config.matchesPerTeam ?? r.matchesPerTeam,
    1,
    14,
  );
  const maxNamedSubs = Math.min(4, Math.max(0, r.maxSquadSize - r.playingCount));
  const formatTag = r.isTestFormat ? 'Test (2 Inn/Team) · ' : '';
  const bidTimerSeconds = r.bidTimerSeconds ?? 12;

  return {
    id: 'FREESTYLE',
    label: r.isTestFormat ? 'Freestyle Test Format' : 'Freestyle Mode',
    minSquadSize: r.minSquadSize,
    maxSquadSize: r.maxSquadSize,
    playingCount: r.playingCount,
    maxNamedSubs,
    startingPurseCr: r.purseCr,
    maxOverseasSquad: r.maxOverseasSquad,
    maxOverseasPlaying: r.maxOverseasPlaying,
    oversPerInnings: r.oversPerInnings,
    maxOversPerBowler: r.maxOversPerBowler,
    isTestFormat: r.isTestFormat,
    bidTimerSeconds,
    acceleratedTimerSeconds: Math.min(6, bidTimerSeconds),
    unlimitedTimer: r.unlimitedTimer,
    retentionsEnabled: r.retentionsEnabled,
    rtmEnabled: r.rtmEnabled,
    acceleratedBidding: r.acceleratedBidding,
    dynamicAiBidding: r.dynamicAiBidding,
    minMatchesPerTeam: 1,
    maxMatchesPerTeam: 14,
    hasFullPlayoffs: true,
    formatSummary: `${formatTag}${r.minSquadSize}–${r.maxSquadSize} Squad (${r.playingCount} Lineup) · ${r.oversPerInnings} Ov (Max ${r.maxOversPerBowler}/bowler) · ${r.maxOverseasSquad}/${r.maxOverseasPlaying} OVS · ${matchesPerTeam} Matches`,
  };
}

export function getPresetTeamCount(mode: GameModeId): 4 | 6 | 8 | 10 | null {
  if (mode === 'BLITZ') return 4;
  if (mode === 'STANDARD') return 6;
  if (mode === 'SUPER_REALISTIC') return 10;
  return null;
}

export type DifficultyLevel =
  | 'CASUAL'
  | 'PRO'
  | 'HARD'
  | 'HARDCORE'
  | 'LEGEND'
  | 'NORMAL'
  | 'INDIAN_LEVEL';

export const ACTIVE_DIFFICULTY_TIERS = [
  'CASUAL',
  'PRO',
  'HARD',
  'HARDCORE',
] as const;

export type ActiveDifficultyTier = (typeof ACTIVE_DIFFICULTY_TIERS)[number];

export type ShotIntent =
  | 'DEFEND'
  | 'SINGLE'
  | 'DOUBLE'
  | 'FOUR'
  | 'SIX'
  | 'SUPER_HIT';

export type PaceDeliveryType =
  | 'OUTSWINGER'
  | 'INSWINGER'
  | 'YORKER'
  | 'BOUNCER'
  | 'OFF_CUTTER'
  | 'KNUCKLE_BALL';

export type SpinDeliveryType =
  | 'STOCK_SPIN'
  | 'GOOGLY_DOOSRA'
  | 'CARROM_BALL'
  | 'ARM_BALL'
  | 'FLIGHTED'
  | 'FLAT_DART';

export type DeliveryType = PaceDeliveryType | SpinDeliveryType;

export type PitchId =
  | 'wankhede'
  | 'chepauk'
  | 'chinnaswamy'
  | 'eden'
  | 'narendra_modi'
  | 'lords'
  | 'mcg'
  | 'gabba'
  | 'wanderers'
  | 'dubai'
  | 'neutral_championship'
  | 'custom_home';

export interface PitchProfile {
  id: PitchId;
  name: string;
  city: string;
  tagline: string;
  description: string;
  pitchType: 'BOWLER_FRIENDLY' | 'BALANCED' | 'BATTING_PARADISE';
  batMultiplier: number;
  paceMultiplier: number;
  spinMultiplier: number;
  wicketFactor: number;
  spinTurn: number; // 0..100
  paceBounce: number; // 0..100
  battingFlatness: number; // 0..100
  outfieldSpeed: number; // 0..100
  sixBoundaryFactor?: number;
  bigBoundary?: boolean;
  dewChasingBonus?: boolean;
  isNeutralChampionship?: boolean;
  isCustomGround?: boolean;
  customGround?: CustomGroundProfile | null;
}

export type TransportMode = 'WIFI_HOTSPOT' | 'NEARBY_P2P' | 'ONLINE_RELAY';

export interface RoomConfig {
  roomId: string;
  roomPin: string;
  hostFranchiseName: string;
  totalTeams: 4 | 6 | 8 | 10;
  botAllowance: number; // 0 up to totalTeams - 1
  mode: GameModeId;
  selectedEras: EraPool[];
  selectedYears?: number[];
  seasonEraId?: SeasonEraPresetId;
  matchesPerTeam: number;
  leagueRounds: 1 | 2;
  rtmEnabled: false;
  difficulty?: DifficultyLevel;
  transportMode?: TransportMode;
  customRules?: FreestyleRules;
  shuffleDeckConfig?: BalancedShuffleDeckConfig;
  activeRules?: ActiveRulesConfig;
  customFranchise?: CustomFranchiseConfig | null;
  customGround?: CustomGroundProfile | null;
}

export interface AcquiredPlayer {
  player: Player;
  boughtPriceCr: number;
}

export type BowlingPlanPresetId = 'plan_1' | 'plan_2';

export type BowlingSelectionMode = 'PLAN' | 'MANUAL';

export interface BowlingPlanPreset {
  id: BowlingPlanPresetId;
  name: string;
  /** 1-indexed over number (1..maxOvers) mapped to assigned bowler playerId */
  overs: Record<number, string | null>;
}

export interface Franchise {
  id: string;
  name: string;
  shortCode: string;
  accentHex: string;
  secondaryHex?: string;
  isCustomTribute?: boolean;
  tributeBadge?: string;
  isBot: boolean;
  isHost: boolean;
  purseRemainingCr: number;
  captainId: string | null;
  viceCaptainId?: string | null;
  captainTenureYears?: number;
  lastCaptainId?: string | null;
  homePitchId?: PitchId;
  customGround?: CustomGroundProfile | null;
  seasonalFormFactor?: number;
  savedTournamentXI?: MatchLineup | null;
  /** v1.3+ per-franchise reusable over-by-over bowling plan presets (Plan 1 & Plan 2) */
  savedBowlingPlans?: BowlingPlanPreset[];
  activeBowlingPlanId?: BowlingPlanPresetId | null;
  bowlingSelectionMode?: BowlingSelectionMode;
  /** v1.3 Career Dynasty custom franchise kit (never applied in standard IPL mode) */
  customJerseyKit?: JerseyKitConfig | null;
  squad: AcquiredPlayer[];
}

export interface AuctionState {
  deckMode: AuctionDeckMode;
  balancedDeckSpec?: BalancedDeckSpec;
  pool: Player[];
  deferredSetPlayers: Player[];
  unsoldPool: Player[];
  isAcceleratedRound: boolean;
  activeSet: AuctionSetId | 'UNSOLD_RECALL' | 'BALANCED_SHUFFLE';
  currentIndex: number;
  currentBidCr: number;
  highestBidderId: string | null;
  skippedByFranchiseIds: string[];
  skippedSetByFranchiseIds: string[];
  secondsRemaining: number;
  soldLog: Array<{
    player: Player;
    franchiseId: string | null;
    franchiseName: string;
    priceCr: number;
    sold: boolean;
    viaBotResolution?: boolean;
  }>;
  status: 'DECK_SELECT' | 'SET_PREVIEW' | 'BIDDING' | 'COMPLETE';
}

export interface MatchLineup {
  franchiseId: string;
  playingIds: string[];
  designatedWkId: string | null;
  namedSubIds: string[];
  primaryImpactId: string | null;
  bowlingSelectionMode?: BowlingSelectionMode;
  activeBowlingPlanId?: BowlingPlanPresetId | null;
  bowlingPlanOvers?: Record<number, string | null>;
}

export interface BattingLine {
  playerId: string;
  name: string;
  role: PlayerRole;
  isOverseas: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissalText: string;
  isImpactSubIn?: boolean;
  subbedOut?: boolean;
}

export interface BowlingLine {
  playerId: string;
  name: string;
  role: PlayerRole;
  isOverseas: boolean;
  isDesignatedWk: boolean;
  subbedOut?: boolean;
  oversBalls: number;
  maidens: number;
  dotsBowled?: number;
  runsConceded: number;
  wickets: number;
  foursConceded?: number;
  sixesConceded?: number;
  catches?: number;
  stumpings?: number;
}

export interface BallOutcomeEvent {
  innings: 1 | 2 | 3 | 4;
  overNumber: number;
  ballInOver: number;
  runs: number;
  isWicket: boolean;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isExtra: boolean;
  isNoBall?: boolean;
  isFreeHit?: boolean;
  commentary: string;
  batterName: string;
  bowlerName: string;
  impactTriggeredText?: string;
  /** Immutable audit provenance recorded when this delivery committed */
  simulationModeAtEvent?: SimulationMode;
}

export interface OverSummary {
  overNumber: number;
  bowlerId: string;
  bowlerName: string;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  wicketDescriptions: string[];
  balls: string[];
}

export interface InningsState {
  battingFranchiseId: string;
  bowlingFranchiseId: string;
  designatedWkId: string | null;
  lastBowlerId: string | null;
  runs: number;
  wickets: number;
  ballsBowled: number;
  maxOvers: number;
  maxOversPerBowler: number;
  maxWickets: number;
  battingCard: BattingLine[];
  bowlingCard: BowlingLine[];
  strikerIndex: number;
  nonStrikerIndex: number;
  currentBowlerIndex: number;
  impactSubUsed: boolean;
  impactSubInId: string | null;
  impactSubInName: string | null;
  impactSubOutId: string | null;
  impactSubOutName: string | null;
  blazeOverUsed?: boolean;
  blazeOverNumber?: number | null;
  bowlingImpactSubUsed?: boolean;
  bowlingImpactSubInId?: string | null;
  bowlingImpactSubInName?: string | null;
  bowlingImpactSubOutId?: string | null;
  bowlingImpactSubOutName?: string | null;
  currentOverBalls: string[];
  currentOverRuns: number;
  currentOverWickets: number;
  currentOverFours: number;
  currentOverSixes: number;
  currentOverWicketTexts: string[];
  overSummaries: OverSummary[];
  events: BallOutcomeEvent[];
  partnershipRuns?: number;
  partnershipBalls?: number;
  batterSetMeters?: Record<string, number>;
  batterBoundaries?: Record<string, number>;
  battingReviewsLeft?: number;
  bowlingReviewsLeft?: number;
  superHitUsedIds?: string[];
  freeHitActive?: boolean;
}

export type FixtureStage =
  | 'LEAGUE'
  | 'QUALIFIER_1'
  | 'ELIMINATOR'
  | 'QUALIFIER_2'
  | 'FINAL';

export interface ManOfTheMatchAward {
  playerId: string;
  playerName: string;
  franchiseId: string;
  franchiseName: string;
  franchiseShortCode: string;
  franchiseAccentHex: string;
  impactPoints: number;
  rawImpactPoints: number;
  isWinningTeam: boolean;
  primaryFigures: string;
  battingFigures: string | null;
  bowlingFigures: string | null;
  fieldingFigures: string | null;
}

export interface SuperOverState {
  phase: 'SETUP' | 'INNINGS_1' | 'INNINGS_2' | 'COMPLETE';
  firstBattingTeamId: string;
  secondBattingTeamId: string;
  team1BatIds: string[];
  team1BowlerId: string;
  team2BatIds: string[];
  team2BowlerId: string;
  innings1: InningsState | null;
  innings2: InningsState | null;
  winnerId: string | null;
  tieCount: number;
  summaryText: string;
}

export interface MatchFixture {
  id: string;
  stage: FixtureStage;
  label: string;
  homeFranchiseId: string;
  awayFranchiseId: string;
  pitch?: PitchProfile;
  isTestMatch?: boolean;
  tossWinnerId?: string | null;
  tossDecision?: 'BAT' | 'BOWL' | null;
  firstInningsTeamId?: string | null;
  secondInningsTeamId?: string | null;
  completed: boolean;
  isDraw?: boolean;
  winnerId: string | null;
  bashBoostWinnerId?: string | null;
  resultSummary: string | null;
  manOfTheMatch?: ManOfTheMatchAward | null;
  innings1: InningsState | null;
  innings2: InningsState | null;
  innings3?: InningsState | null;
  innings4?: InningsState | null;
  superOver?: SuperOverState | null;
  /** Immutable audit provenance recorded when this fixture completed */
  simulationModeAtEvent?: SimulationMode;
}

export interface PointsRow {
  franchiseId: string;
  franchiseName: string;
  shortCode: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  bonusPoints?: number;
  runsScored: number;
  ballsFaced: number;
  runsConceded: number;
  ballsBowled: number;
  nrr: number;
}

export interface OrangeCapRow {
  playerId: string;
  playerName: string;
  franchiseId: string;
  franchiseName: string;
  franchiseShortCode: string;
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  strikeRate: number;
  mvpAwardsCount: number;
}

export interface PurpleCapRow {
  playerId: string;
  playerName: string;
  franchiseId: string;
  franchiseName: string;
  franchiseShortCode: string;
  matches: number;
  oversBalls: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  foursConceded: number;
  sixesConceded: number;
  bestWickets: number;
  bestRuns: number;
  mvpAwardsCount: number;
}

export interface SquadPlayerTournamentStat {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  isOverseas: boolean;
  franchiseId: string;
  franchiseName: string;
  franchiseShortCode: string;
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  wickets: number;
  oversBalls: number;
  economy: number;
  foursConceded: number;
  sixesConceded: number;
  catches: number;
  stumpings: number;
  mvpPoints: number;
  mvpAwardsCount: number;
}

export type CareerPhase =
  | 'REGULAR_OFFSEASON'
  | 'MEGA_RETENTION'
  | 'MINI_AUCTION'
  | 'MEGA_AUCTION'
  | 'SEASON'
  | 'CAREER_COMPLETE';

export interface PlayerSeasonPerformance {
  playerId: string;
  playerName: string;
  franchiseId: string;
  role: PlayerRole;
  matches: number;
  runs: number;
  balls: number;
  strikeRate: number;
  wickets: number;
  oversBalls: number;
  economy: number;
  impactPoints: number;
  mvpAwardsCount: number;
  seasonScore: number; // 0..100+ normalized strictly from on-field season performance
  marketValueCr: number; // Performance-driven trade valuation independent of auction price
  isBreakout: boolean; // True for high-performing low-price / rookie gems
  breakoutTag?: string;
}

export type TradeOfferType = 'ALL_CASH' | 'PLAYER_SWAP' | 'HYBRID_SWAP_CASH';

export interface TradeOffer {
  id: string;
  fromFranchiseId: string;
  fromFranchiseName: string;
  fromShortCode: string;
  fromAccentHex: string;
  toFranchiseId: string;
  offerType: TradeOfferType;
  requestedPlayerId: string;
  requestedPlayerName: string;
  requestedPlayerRole: PlayerRole;
  requestedPlayerPriceCr: number;
  offeredPlayerId?: string;
  offeredPlayerName?: string;
  offeredPlayerRole?: PlayerRole;
  offeredPlayerPriceCr?: number;
  offeredPlayerIds?: string[];
  offeredPlayers?: Array<{
    id: string;
    name: string;
    role: PlayerRole;
    priceCr: number;
    seasonScore?: number;
  }>;
  fairnessBadge?: 'STEAL' | 'FAIR' | 'LOWBALL';
  performanceScore?: number;
  marketValueCr?: number;
  breakoutTag?: string;
  cashAmountCr: number; // +ve = cash paid by proposer to receiver
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  rationale: string;
  isPlayerRequest?: boolean;
  appealText?: string;
}

export interface CareerYearArchive {
  year: number;
  championId: string;
  championName: string;
  championShortCode: string;
  championAccentHex: string;
  userFinishRank: number;
  mvpName: string | null;
  mvpPoints: number;
  orangeCapName: string | null;
  purpleCapName: string | null;
}

export interface CareerState {
  careerId: string;
  currentYear: number; // 1..50
  maxYears: number; // 50
  phase: CareerPhase;
  completedCycles: CareerYearArchive[];
  expansionLog?: string[];
}

export type ScreenRoute =
  | 'HOME'
  | 'FRANCHISE_SELECT'
  | 'CAREER_HUB'
  | 'AUCTION'
  | 'CAPTAIN_SELECT'
  | 'TOURNAMENT_HUB'
  | 'LINEUP'
  | 'TOSS'
  | 'MATCH_SIM'
  | 'CHAMPION'
  | 'OFFSEASON';

export interface LiveMatchSnapshot {
  fixtureId: string;
  inningsNum: 1 | 2 | 3 | 4;
  scorecardTab: 1 | 2 | 3 | 4;
  innings1: InningsState;
  innings2: InningsState | null;
  innings3: InningsState | null;
  innings4: InningsState | null;
  lineupMap: Record<string, MatchLineup>;
  pickedOverKey: string | null;
  superOver?: SuperOverState | null;
}

export interface SessionState {
  seasonId: string;
  route: ScreenRoute;
  career: CareerState;
  config: RoomConfig | null;
  selectedFranchiseId?: string | null;
  pendingLaunchDeckMode?: AuctionDeckMode;
  franchises: Franchise[];
  userFranchiseId: string;
  auction: AuctionState | null;
  fixtures: MatchFixture[];
  releasedPlayers: Player[];
  incomingOffers: TradeOffer[];
  lastSeasonPerformances?: Record<string, PlayerSeasonPerformance>;
  legacyVault?: FranchiseLegacyVault | null;
  pendingSquadAudit?: SeasonSquadAudit | null;
  playerRatings?: Record<string, number>;
  activeFixtureId: string | null;
  activeHomeLineup: MatchLineup | null;
  activeAwayLineup: MatchLineup | null;
  restoredMatchSnapshot?: LiveMatchSnapshot | null;
  /** v1.3 Separate Career Dynasty Mode state & Developer Mode safeguards */
  isCareerDynasty?: boolean;
  careerDynasty?: CareerDynastyState | null;
  pendingCareerDynastyStart?: boolean;
  devModeEnabled?: boolean;
  devModeUsed?: boolean;
  devModified?: boolean;
  simulationMode?: SimulationMode;
  devModeSnapshot?: {
    clubTreasuryCr?: number;
    purseRemainingCr?: number;
    devModeUsedBefore?: boolean;
  } | null;
}

export interface LegacyPlayerTotals {
  playerId: string;
  playerName: string;
  role: string;
  matches: number;
  runs: number;
  balls: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  bestBowlingWkts: number;
  bestBowlingRuns: number;
  mvpPoints: number;
  lastYear: number;
}

export interface LegacyPairTotals {
  key: string;
  category: 'BATTING' | 'SPIN' | 'PACE';
  playerAId: string;
  playerAName: string;
  playerBId: string;
  playerBName: string;
  matches: number;
  partnershipRuns: number;
  partnershipBalls: number;
  combinedWickets: number;
  combinedRunsConceded: number;
  combinedBallsBowled: number;
}

export interface FranchiseLegacyVault {
  franchiseId: string;
  seasonsTracked: number[];
  allTimePlayers: Record<string, LegacyPlayerTotals>;
  allTimePairs: Record<string, LegacyPairTotals>;
  currentSeasonPlayers: Record<string, LegacyPlayerTotals>;
  currentSeasonPairs: Record<string, LegacyPairTotals>;
}

export interface SeasonOvrChange {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  previousOvr: number;
  newOvr: number;
  delta: number;
  reason: 'HOT_FORM' | 'COLD_FORM' | 'BENCH_RUST' | 'STEADY';
  note: string;
  matchesPlayed: number;
  teamMatches: number;
}

export interface SeasonSquadAudit {
  year: number;
  biggestRiser: SeasonOvrChange | null;
  biggestDropper: SeasonOvrChange | null;
  unusedBenchAlert: SeasonOvrChange | null;
  allChanges: SeasonOvrChange[];
}

export type SimulationMode = 'real' | 'unreal';
export type SimulationMatchPhase =
  | 'IDLE'
  | 'LINEUP'
  | 'TOSS'
  | 'LIVE_OVERS'
  | 'MID_BALL'
  | 'INNINGS_BREAK'
  | 'POST_MATCH';

export interface SaveSlotRecord {
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6;
  franchiseName: string;
  franchiseShortCode: string;
  franchiseAccentHex: string;
  gameModeLabel: string;
  currentYear: number;
  maxYears: number;
  phaseLabel: string;
  savedAtIso: string;
  activeRules?: ActiveRulesConfig;
  selectedAuctionMode?: AuctionMode;
  freestyleConfig?: FreestyleRules;
  simulationMode?: SimulationMode;
  playerRatings?: Record<string, number>;
  customGround?: CustomGroundProfile | null;
  customFranchise?: CustomFranchiseConfig | null;
  customPlayers?: Player[];
  isCareerDynasty?: boolean;
  clubTreasuryCr?: number;
  devModeUsed?: boolean;
  devModified?: boolean;
  session: SessionState;
}

/* ============================================================================
   v1.3.00 — Jersey Customization Studio (Career Dynasty Mode ONLY)
   ============================================================================ */

export type JerseyTier = 'STARTER' | 'PRO' | 'SIGNATURE';

export type JerseyStyleId =
  | 'classic_collar'
  | 'pinstripe'
  | 'diagonal_sash'
  | 'color_block_split'
  | 'solar_gradient'
  | 'apex_chevron'
  | 'hex_mesh'
  | 'asymmetric_blaze'
  | 'dragon'
  | 'tribal_armor'
  | 'horizon_sunrise'
  | 'elemental_ember'
  | 'storm_vortex'
  | 'champion_gold_trim'
  | 'dynasty_legend';

export type JerseyMaterialId =
  | 'matte'
  | 'micro_perforated'
  | 'satin_sheen'
  | 'jacquard_weave'
  | 'ribbed'
  | 'carbon_weave'
  | 'metallic_gold_foil';

export type JerseyFontId =
  | 'athletic_block'
  | 'modern_geometric'
  | 'heritage_serif'
  | 'dynamic_velocity_italic';

export type JerseyCollarId =
  | 'crew_neck'
  | 'classic_v_neck'
  | 'mandarin_band'
  | 'folded_polo'
  | 'split_ribbed_pro';

export type JerseyTrimId =
  | 'solid_cuff'
  | 'dual_stripe'
  | 'angled_chevron'
  | 'contrast_raglan'
  | 'elemental_piping';

export interface JerseyColorPalette {
  id: string;
  group:
    | 'Signature & Elemental'
    | 'Classic Franchise'
    | 'Bold & Modern'
    | 'Heritage & Royal'
    | 'Neon & Night-Match';
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  textHex: string;
  contrastRatio: number;
}

export interface JerseyKitConfig {
  styleId: JerseyStyleId;
  paletteId: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  customSwatchesUnlocked: boolean;
  materialId: JerseyMaterialId;
  fontId: JerseyFontId;
  collarId: JerseyCollarId;
  trimId: JerseyTrimId;
  prestigeGoldFoil: boolean;
  unlockedStyleIds: JerseyStyleId[];
  unlockedMaterialIds: JerseyMaterialId[];
  unlockedFontIds: JerseyFontId[];
  unlockedCollarIds: JerseyCollarId[];
  unlockedTrimIds: JerseyTrimId[];
  customNumberPlayerIds: string[];
}

/* ============================================================================
   v1.3.00 — Styling Salon & Career Dynasty Mode (16-Season Arc)
   ============================================================================ */

export type BeardStyleId = 'clean' | 'stubble' | 'full_beard' | 'goatee' | 'imperial';
export type HairStyleId =
  | 'short_crop'
  | 'fade_pomp'
  | 'slick_back'
  | 'curly_volume'
  | 'buzz'
  | 'long_hair'
  | 'man_bun';
export type SpecsStyleId = 'none' | 'aviator_shades' | 'sport_visor' | 'classic_frames';
export type CapeStyleId =
  | 'none'
  | 'universe_boss_royal'
  | 'star_mantle'
  | 'captain_sovereign'
  | 'imperial_gold';

export interface PlayerAppearanceCustomization {
  beardStyle: BeardStyleId;
  hairStyle: HairStyleId;
  specsStyle: SpecsStyleId;
  capeStyle?: CapeStyleId;
  accessoryGoldChain?: boolean;
  wristbandColor?: string;
  nickname?: string;
}

export type SponsorshipTier = 'TIER_1' | 'TIER_2';

export interface SponsorshipDeal {
  id: string;
  tier: SponsorshipTier;
  brandName: string;
  seasonalRevenueCr: number;
  targetDescription: string;
  targetMetric: 'WIN_RATE' | 'PLAYOFFS' | 'VALUATION' | 'FAN_LOYALTY';
  targetValue: number;
  active: boolean;
  metLastSeason?: boolean;
}

export interface ClubTreasuryLedgerEntry {
  id: string;
  season: number;
  category:
    | 'TICKETING'
    | 'SPONSORSHIP'
    | 'PRIZE_MONEY'
    | 'MERCH_LICENSING'
    | 'FACILITY_UPKEEP'
    | 'UPGRADE'
    | 'OFF_BOOKS_TRADE'
    | 'JERSEY_STUDIO'
    | 'STYLING_SALON'
    | 'DEV_MODE';
  label: string;
  amountCr: number; // +ve income, -ve expense
  createdAtIso: string;
}

export interface MedicalFacilityState {
  tier: 1 | 2 | 3 | 4 | 5;
  injuryReductionPct: number;
  fatigueRecoveryPct: number;
  seasonalUpkeepCr: number;
}

export type ScoutingFocus = 'DOMESTIC_GEMS' | 'INTERNATIONAL' | 'ROLE_SPECIFIC';

export interface ScoutingNetworkState {
  tier: 1 | 2 | 3 | 4 | 5;
  focus: ScoutingFocus;
  accuracyBandPct: number; // ±OVR error band narrows per tier
  seasonalUpkeepCr: number;
}

export interface CoachingStaffState {
  headCoachTier: 1 | 2 | 3 | 4 | 5;
  battingCoachTier: 1 | 2 | 3 | 4 | 5;
  bowlingCoachTier: 1 | 2 | 3 | 4 | 5;
  fieldingCoachTier: 1 | 2 | 3 | 4 | 5;
  seasonalUpkeepCr: number;
}

export type ModularPitchVariant =
  | 'BALANCED'
  | 'SPIN_FRIENDLY'
  | 'PACE_BOUNCE'
  | 'BATTING_PARADISE';

export interface StadiumExpansionState {
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  seatCapacity: number;
  hospitalitySuites: number;
  fanLoyaltyPct: number; // 0..100
  gateReceiptCeilingCr: number;
  activePitch: ModularPitchVariant;
  unlockedPitches: ModularPitchVariant[];
  seasonalUpkeepCr: number;
}

export interface MentorshipPairing {
  id: string;
  mentorPlayerId: string;
  mentorName: string;
  rookiePlayerId: string;
  rookieName: string;
  boostType: 'BATTING_COMPOSURE' | 'DEATH_BOWLING' | 'ALL_ROUND_IQ' | 'GLOVEWORK';
  ovrBoost: number;
  traitGranted: string;
  seasonStarted: number;
}

export interface RetirementForecast {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  currentAge: number;
  predictedRetirementAge: number;
  seasonsRemaining: number;
  ovr: number;
  projectedOvrNextSeason: number;
  projectedOvrTwoSeasons: number;
  declinePerSeason: number;
  declineRiskLabel: 'STEEP_DECLINE' | 'TAPERING' | 'RETIREMENT_IMMINENT' | 'STABLE';
}

export interface OffBooksSwapPreview {
  valid: boolean;
  error?: string;
  cashPaidCr: number;
  outgoingPlayerValueCr: number;
  incomingPlayerValueCr: number;
  netTreasuryAfterCr: number;
  treasurySolvent: boolean;
  auctionCapDeltaCr: number;
  userOverseasAfter: number;
  userKeepersAfter: number;
  isCombinedSwap: boolean;
}

export interface CycleRetentionPlayerEntry {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  ovr: number;
  cycleRetentionCount: number;
  maxCyclesAllowed: 3;
  mandatoryReleaseDue: boolean;
  releaseClauseCr: number;
}

export interface CycleRetentionSummary {
  seasonNumber: number;
  cycleNumber: number;
  seasonInCycle: 1 | 2 | 3;
  isMegaAuctionSeason: boolean;
  seasonsUntilMegaAuction: number;
  maxRetentionsPerCycle: 3;
  mandatoryReleaseCount: number;
  entries: CycleRetentionPlayerEntry[];
}

export type QuickModeDifficulty = 'CASUAL' | 'STANDARD' | 'PRO';
export type QuickModeRulePreset = 'STANDARD' | 'BLITZ' | 'SUPER_REALISTIC';

export interface BatchAuctionLot {
  lotId: string;
  player: Player;
  basePriceCr: number;
  currentBidCr: number;
  minIncrementCr: number;
  leadingFranchiseId: string | null;
  leadingShortCode: string | null;
  bidCount: number;
  lastBidByUser: boolean;
  lastBidTick: number;
  status: 'LIVE' | 'WON' | 'UNSOLD';
  winningFranchiseId?: string | null;
}

export interface BatchAuctionState {
  batchNumber: number;
  difficulty: QuickModeDifficulty;
  rulesPreset: QuickModeRulePreset;
  userFranchiseId: string;
  franchises: Franchise[];
  lots: BatchAuctionLot[];
  remainingPool: Player[];
  countdownSec: number;
  totalCountdownSec: number;
  tickCount: number;
  paused: boolean;
  finalized: boolean;
  lastEventMessage: string | null;
  wonInLastBatch: { playerId: string; playerName: string; franchiseId: string; priceCr: number }[];
}

export interface HallOfFameEntry {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  jerseyNumber: number;
  retiredSeason: number;
  ageAtRetirement: number;
  matches: number;
  runs: number;
  wickets: number;
  mvpAwards: number;
  keyFeat: string;
  franchiseName: string;
  franchiseShortCode: string;
  isDevFlagged?: boolean;
}

export interface BoardEvaluationReport {
  season: number;
  commercialSolvencyPassed: boolean;
  treasuryBalanceCr: number;
  sponsorshipTargetsPassed: boolean;
  tier1Met: boolean;
  tier2Met: boolean;
  valuationMilestoneCr: number;
  actualValuationCr: number;
  valuationPassed: boolean;
  overallGrade: 'A+' | 'A' | 'B' | 'C' | 'D';
  boardConfidenceAfter: number;
  verdictText: string;
  revenueBreakdown: {
    ticketingCr: number;
    sponsorshipCr: number;
    prizeMoneyCr: number;
    merchLicensingCr: number;
    upkeepCr: number;
    netCashflowCr: number;
  };
}

export interface DynastyCareerPlayerTotals {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  jerseyNumber: number;
  matches: number;
  runs: number;
  wickets: number;
  seasonsWithUserClub: number;
  isRetired: boolean;
}

export interface Season16ClosingSummary {
  completedSeason: number;
  franchiseName: string;
  franchiseShortCode: string;
  chairpersonName: string;
  titlesWon: number;
  finalValuationCr: number;
  finalTreasuryCr: number;
  finalBoardGrade: BoardEvaluationReport['overallGrade'];
  leagueGrowthLabel: string;
  hallOfFameCount: number;
  topRunScorers: DynastyCareerPlayerTotals[];
  topWicketTakers: DynastyCareerPlayerTotals[];
  loyaltyLeaderboard: DynastyCareerPlayerTotals[];
}

export interface CareerDynastyState {
  chairpersonName: string;
  seasonNumber: number; // 1..16
  maxDynastySeasons: 16;
  clubTreasuryCr: number;
  clubValuationCr: number;
  boardConfidence: number; // 0..100
  titlesWon: number;
  merchLicensingRateCr: number;
  sponsorships: SponsorshipDeal[];
  medical: MedicalFacilityState;
  scouting: ScoutingNetworkState;
  coaching: CoachingStaffState;
  stadium: StadiumExpansionState;
  jerseyKit: JerseyKitConfig;
  mentorships: MentorshipPairing[];
  hallOfFame: HallOfFameEntry[];
  ledger: ClubTreasuryLedgerEntry[];
  boardReports: BoardEvaluationReport[];
  academyLevel: 1 | 2 | 3 | 4 | 5;
  rookiesCreatedCount: number;
  retiredNumbers?: string[];
  preSeasonStageCompleted: boolean;
  seasonArchivedForCurrentYear: boolean;
  offBooksTradesThisSeason: number;
  /** v1.3.00+ streamlined 4-path upgrades, expansion pipeline, 24/7 trade surge, and S16 legacy */
  trainingFacilityTier?: 1 | 2 | 3 | 4 | 5;
  expansionWavesCompleted?: number[];
  pendingExpansionAnnouncement?: string[];
  tradeWindowSurgeActive?: boolean;
  careerPlayerTotals?: Record<string, DynastyCareerPlayerTotals>;
  closingCeremonySummary?: Season16ClosingSummary | null;
  activeJerseyPresetId?: string;
}

