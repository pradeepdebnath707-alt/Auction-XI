import {
  BowlingStyle,
  DeliveryType,
  DifficultyLevel,
  GameModeId,
  HiddenEngine,
  PaceDeliveryType,
  PitchProfile,
  Player,
  PlayerAttributes,
  PlayerRole,
  PublicStats,
  RankTierCode,
  ShotIntent,
  SpinDeliveryType,
} from './types';

export type DeliveryOutcome = '0' | '1' | '2' | '3' | '4' | '6' | 'W';

export type MatchPhase = 'PP' | 'MID' | 'DEATH';

export type PitchType = 'BOWLER_FRIENDLY' | 'BALANCED' | 'BATTING_PARADISE';

export type RankTier = RankTierCode | 'NONE';

export type NormalizedDifficulty = 'CASUAL' | 'PRO' | 'HARD' | 'HARDCORE';

export function normalizeDifficulty(
  difficulty?: DifficultyLevel | null,
): NormalizedDifficulty {
  if (difficulty === 'CASUAL') return 'CASUAL';
  if (difficulty === 'HARD') return 'HARD';
  if (
    difficulty === 'HARDCORE' ||
    difficulty === 'LEGEND' ||
    difficulty === 'INDIAN_LEVEL'
  ) {
    return 'HARDCORE';
  }
  return 'PRO';
}

export interface InteractiveDeliveryOption {
  id: DeliveryType;
  style: BowlingStyle;
  label: string;
  shortLabel: string;
  hint: string;
  wicketDelta: number;
  dotDelta: number;
  boundarySuppress: number;
  preferredPitchAttr: 'spinTurn' | 'paceBounce' | 'battingFlatness';
}

export const PACE_DELIVERY_OPTIONS: readonly InteractiveDeliveryOption[] = [
  {
    id: 'OUTSWINGER',
    style: 'PACE',
    label: 'Outswinger',
    shortLabel: 'Outswing',
    hint: 'Outside off seam edge',
    wicketDelta: 0.032,
    dotDelta: 0.055,
    boundarySuppress: 0.04,
    preferredPitchAttr: 'paceBounce',
  },
  {
    id: 'INSWINGER',
    style: 'PACE',
    label: 'Inswinger',
    shortLabel: 'Inswing',
    hint: 'LBW / Bowled threat',
    wicketDelta: 0.036,
    dotDelta: 0.045,
    boundarySuppress: 0.035,
    preferredPitchAttr: 'paceBounce',
  },
  {
    id: 'YORKER',
    style: 'PACE',
    label: 'Toe-Crushing Yorker',
    shortLabel: 'Yorker',
    hint: 'Death-over boundary killer',
    wicketDelta: 0.035,
    dotDelta: 0.075,
    boundarySuppress: 0.09,
    preferredPitchAttr: 'battingFlatness',
  },
  {
    id: 'BOUNCER',
    style: 'PACE',
    label: 'Steep Bouncer',
    shortLabel: 'Bouncer',
    hint: 'Top-edge trap on bounce',
    wicketDelta: 0.03,
    dotDelta: 0.06,
    boundarySuppress: 0.045,
    preferredPitchAttr: 'paceBounce',
  },
  {
    id: 'OFF_CUTTER',
    style: 'PACE',
    label: 'Slower Off-Cutter',
    shortLabel: 'Off-Cutter',
    hint: 'Grips & deceives hitters',
    wicketDelta: 0.025,
    dotDelta: 0.068,
    boundarySuppress: 0.07,
    preferredPitchAttr: 'spinTurn',
  },
  {
    id: 'KNUCKLE_BALL',
    style: 'PACE',
    label: 'Knuckle Ball',
    shortLabel: 'Knuckle',
    hint: 'Dipping change of pace',
    wicketDelta: 0.028,
    dotDelta: 0.065,
    boundarySuppress: 0.075,
    preferredPitchAttr: 'battingFlatness',
  },
] as const;

export const SPIN_DELIVERY_OPTIONS: readonly InteractiveDeliveryOption[] = [
  {
    id: 'STOCK_SPIN',
    style: 'SPIN',
    label: 'Off / Leg-Break',
    shortLabel: 'Stock Spin',
    hint: 'Sharp turn off rough',
    wicketDelta: 0.026,
    dotDelta: 0.065,
    boundarySuppress: 0.055,
    preferredPitchAttr: 'spinTurn',
  },
  {
    id: 'GOOGLY_DOOSRA',
    style: 'SPIN',
    label: 'Googly / Doosra',
    shortLabel: 'Googly',
    hint: 'Wrong-un deceives batters',
    wicketDelta: 0.042,
    dotDelta: 0.05,
    boundarySuppress: 0.05,
    preferredPitchAttr: 'spinTurn',
  },
  {
    id: 'CARROM_BALL',
    style: 'SPIN',
    label: 'Carrom Ball',
    shortLabel: 'Carrom',
    hint: 'Flicked mystery break',
    wicketDelta: 0.034,
    dotDelta: 0.062,
    boundarySuppress: 0.06,
    preferredPitchAttr: 'spinTurn',
  },
  {
    id: 'ARM_BALL',
    style: 'SPIN',
    label: 'Arm Ball',
    shortLabel: 'Arm Ball',
    hint: 'Skids straight on for LBW',
    wicketDelta: 0.032,
    dotDelta: 0.068,
    boundarySuppress: 0.055,
    preferredPitchAttr: 'battingFlatness',
  },
  {
    id: 'FLIGHTED',
    style: 'SPIN',
    label: 'Flighted Toss-Up',
    shortLabel: 'Flighted',
    hint: 'Tempts lofted catch',
    wicketDelta: 0.048,
    dotDelta: 0.02,
    boundarySuppress: 0.02,
    preferredPitchAttr: 'spinTurn',
  },
  {
    id: 'FLAT_DART',
    style: 'SPIN',
    label: 'Flat Stump Dart',
    shortLabel: 'Flat Dart',
    hint: 'Stifles boundaries',
    wicketDelta: 0.015,
    dotDelta: 0.09,
    boundarySuppress: 0.095,
    preferredPitchAttr: 'battingFlatness',
  },
] as const;

export const SHOT_INTENT_OPTIONS: ReadonlyArray<{
  id: ShotIntent;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  { id: 'DEFEND', label: 'Defend (0)', shortLabel: 'DEFEND', hint: '+Set Meter' },
  { id: 'SINGLE', label: 'Single (1)', shortLabel: '1 RUN', hint: 'Safe Rotate' },
  { id: 'DOUBLE', label: 'Double (2)', shortLabel: '2 RUNS', hint: 'Gap Push' },
  { id: 'FOUR', label: 'Boundary (4)', shortLabel: 'FOUR (4)', hint: 'Drive / Cut' },
  { id: 'SIX', label: 'Lofted Six (6)', shortLabel: 'SIX (6)', hint: 'High Risk' },
  { id: 'SUPER_HIT', label: 'Super Hit', shortLabel: 'SUPER HIT', hint: '+45% Power' },
];

export function getAllowedDeliveriesForBowler(bowler: {
  name?: string;
  bowlingStyle?: BowlingStyle;
  abilities?: string[];
}): readonly InteractiveDeliveryOption[] {
  const style =
    bowler.bowlingStyle ??
    inferBowlingStyle({
      name: bowler.name ?? '',
      role: 'BOWL',
      abilities: bowler.abilities ?? [],
    });
  return style === 'SPIN' ? SPIN_DELIVERY_OPTIONS : PACE_DELIVERY_OPTIONS;
}

export function isPaceDelivery(d: DeliveryType): d is PaceDeliveryType {
  return PACE_DELIVERY_OPTIONS.some((o) => o.id === d);
}

export function isSpinDelivery(d: DeliveryType): d is SpinDeliveryType {
  return SPIN_DELIVERY_OPTIONS.some((o) => o.id === d);
}

export type OutcomeProbabilities = Record<DeliveryOutcome, number>;

export type ProbabilityDeltas = Partial<Record<DeliveryOutcome, number>>;

export interface BatterBaseProfile {
  A_avg: number;
  A_sr: number;
  A_hit: number;
  A_bias: number;
  BatBase: number;
}

export interface BowlerBaseProfile {
  B_ctrl: number;
  B_wkt: number;
  B_econ: number;
  BowlBase: number;
}

/**
 * Extended stats/profile input accepted by normalization & delivery resolution helpers.
 * Accepts canonical codebase `Player` objects directly as well as raw/flat stat inputs.
 */
export interface EnginePlayerStatsInput extends Partial<PublicStats> {
  inningsBatted?: number;
  runsPerInnings?: number;
  boundaryPct?: number;
  fours?: number;
  sixes?: number;
  totalBoundaries?: number;
  wicketsPerMatch?: number;
  MAT?: number;
  RUNS?: number;
  SR?: number;
  WKTS?: number;
  ECON?: number;
  CT?: number;
}

export interface EnginePlayerInput {
  id?: string;
  name: string;
  role: PlayerRole | 'Batter' | 'Bowler' | 'All-Rounder' | 'WK-Batter';
  bowlingStyle?: BowlingStyle;
  basePriceCr?: number;
  abilities?: string[];
  abilityTag?: string | null;
  attributes?: PlayerAttributes;
  rank?: RankTierCode;
  rankTier?: RankTierCode;
  rankTitle?: string;
  ovr?: number;
  publicStats?: EnginePlayerStatsInput;
  base2026Stats?: EnginePlayerStatsInput;
  hiddenEngine?: Partial<HiddenEngine>;
  // Optional flat raw fields
  MAT?: number;
  RUNS?: number;
  SR?: number;
  WKTS?: number;
  ECON?: number;
  CT?: number;
  ROLE?: 'Batter' | 'Bowler' | 'All-Rounder' | 'WK-Batter' | PlayerRole;
  runsPerInnings?: number;
  boundaryPct?: number;
  sixes?: number;
  totalBoundaries?: number;
}

export interface MatchDeliveryContext {
  /** 1-based over number (e.g. 1..20 for T20; scaled proportionally if maxOvers !== 20) */
  overNumber: number;
  /** 1-based legal ball within current over (1..6) */
  ballInOver?: number;
  /** Total scheduled overs per innings (defaults to 20) */
  maxOvers?: number;
  /** 1-based innings number */
  inningsNumber?: 1 | 2 | 3 | 4;
  /** Striker's 1-based batting slot (#1..#11) */
  slot?: number;
  /** Balls already faced by striker in this innings */
  ballsFaced?: number;
  /** Wickets lost by batting side so far */
  teamWickets?: number;
  /** Required run rate (in 2nd innings chases) */
  requiredRunRate?: number;
  /** Current partnership runs */
  partnershipRuns?: number;
  /** Dot balls already bowled in the current over */
  dotsInCurrentOver?: number;
  /** Consecutive wickets taken immediately prior to this ball */
  consecutiveWickets?: number;
  /** Consecutive sixes struck by this striker immediately prior to this ball */
  consecutiveSixes?: number;
  /** Pitch archetype */
  pitchType?: PitchType;
  /** Optional rich venue pitch profile from Top-10 World Pitches database */
  pitch?: PitchProfile;
  /** Active AI difficulty tier */
  difficulty?: DifficultyLevel;
  /** Which side (if any) belongs to AI vs User for HARD / LEGEND clutch & edge balancing */
  aiAdvantageSide?: 'BAT' | 'BOWL' | null;
  /** Interactive User Batting Intent */
  shotIntent?: ShotIntent;
  /** Interactive User or AI Delivery Selection */
  deliveryType?: DeliveryType;
  /** Striker Set / Confidence Meter (0..100) */
  batterSetMeter?: number;
  /** Timing window quality (0..1) */
  timingQuality?: number;
  /** True when batter activates once-per-innings SUPER HIT */
  superHitActive?: boolean;
  /** Mean-reverting seasonal form factor for batting team (default 1.0) */
  batFormFactor?: number;
  /** Mean-reverting seasonal form factor for bowling team (default 1.0) */
  bowlFormFactor?: number;
}

export interface ActiveRankTitleResolution {
  title: string | null;
  tier: RankTier;
  deltas: ProbabilityDeltas;
  neutralizesPressure: boolean;
  negatesBigHitterStreak: boolean;
  exemptsPowerplaySpinPenalty: boolean;
  earlySunOutOfPosPenalty: boolean;
  blazeOpenerOutOfPosOverride: boolean;
}

export interface DeliveryResolution {
  outcome: DeliveryOutcome;
  probabilities: OutcomeProbabilities;
  batProfile: BatterBaseProfile;
  bowlProfile: BowlerBaseProfile;
  phase: MatchPhase;
  M_pos: number;
  M_phase: number;
  BatEffective: number;
  BowlEffective: number;
  NetEdge: number;
  PitchModifier: number;
  PressureModifier: number;
  activeBatTitle: ActiveRankTitleResolution;
  activeBowlTitle: ActiveRankTitleResolution;
  flags: {
    isPureBatterBowling: boolean;
    isPureBowlerBatting: boolean;
    isLowerOrderFighter: boolean;
    isWicketkeeperBowlingBlocked: boolean;
  };
}

export const DELIVERY_OUTCOMES: readonly DeliveryOutcome[] = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '6',
  'W',
] as const;

export const BASELINE_PROBABILITIES: Readonly<OutcomeProbabilities> = {
  '0': 0.32,
  '1': 0.36,
  '2': 0.07,
  '3': 0.01,
  '4': 0.12,
  '6': 0.07,
  W: 0.05,
};

export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function normalizeRole(
  role: EnginePlayerInput['role'] | EnginePlayerInput['ROLE'],
): PlayerRole {
  if (role === 'Batter' || role === 'BAT') return 'BAT';
  if (role === 'Bowler' || role === 'BOWL') return 'BOWL';
  if (role === 'WK-Batter' || role === 'WK') return 'WK';
  return 'AR';
}

interface ResolvedRawStats {
  role: PlayerRole;
  matches: number;
  runs: number;
  strikeRate: number;
  wickets: number;
  economy: number;
  catches: number;
  runsPerInnings: number;
  boundaryPct: number;
  sixRatio: number;
  wicketsPerMatch: number;
  boundaryBias: number;
  bowlingStyle?: BowlingStyle;
  basePriceCr: number;
}

function extractRawStats(player: EnginePlayerInput | Player): ResolvedRawStats {
  const role = normalizeRole((player as EnginePlayerInput).ROLE ?? player.role);
  const ps: EnginePlayerStatsInput =
    player.publicStats ?? (player as EnginePlayerInput).base2026Stats ?? {};
  const flat = player as EnginePlayerInput;

  const matches = Math.max(1, ps.matches ?? ps.MAT ?? flat.MAT ?? 1);
  const runs = Math.max(0, ps.runs ?? ps.RUNS ?? flat.RUNS ?? 0);
  const boundaryBias = clamp(player.hiddenEngine?.boundaryBias ?? 0.55, 0.1, 0.99);
  const hittingRate = clamp(player.hiddenEngine?.hittingRate ?? 0.65, 0.1, 0.99);

  const rawSr = ps.strikeRate ?? ps.SR ?? flat.SR;
  const strikeRate =
    rawSr !== undefined && rawSr > 0
      ? rawSr
      : runs === 0
        ? 60
        : 95 + hittingRate * 75;

  const wickets = Math.max(0, ps.wickets ?? ps.WKTS ?? flat.WKTS ?? 0);
  const rawEcon = ps.economy ?? ps.ECON ?? flat.ECON;
  const economy =
    rawEcon !== undefined && rawEcon > 0
      ? rawEcon
      : wickets > 0
        ? 8.5
        : 10.5;
  const catches = Math.max(0, ps.catches ?? ps.CT ?? flat.CT ?? 0);

  const inningsFactor =
    role === 'BAT' || role === 'WK' ? 0.92 : role === 'AR' ? 0.8 : 0.45;
  const explicitRpi = ps.runsPerInnings ?? flat.runsPerInnings;
  const runsPerInnings =
    explicitRpi !== undefined
      ? Math.max(0, explicitRpi)
      : ps.inningsBatted && ps.inningsBatted > 0
        ? runs / ps.inningsBatted
        : runs / Math.max(1, matches * inningsFactor);

  const explicitBoundaryPct = ps.boundaryPct ?? flat.boundaryPct;
  const boundaryPct =
    explicitBoundaryPct !== undefined
      ? clamp(explicitBoundaryPct, 0, 95)
      : runs === 0
        ? 0
        : clamp(38 + (strikeRate - 115) * 0.35 + (boundaryBias - 0.5) * 20, 18, 78);

  const explicitSixes = ps.sixes ?? flat.sixes;
  const explicitTotalB =
    ps.totalBoundaries ??
    flat.totalBoundaries ??
    (ps.fours !== undefined && explicitSixes !== undefined
      ? ps.fours + explicitSixes
      : undefined);

  const sixRatio =
    explicitSixes !== undefined && explicitTotalB !== undefined && explicitTotalB > 0
      ? clamp(explicitSixes / explicitTotalB, 0, 1)
      : clamp(0.18 + (boundaryBias - 0.35) * 0.65, 0.1, 0.72);

  const wicketsPerMatch =
    ps.wicketsPerMatch !== undefined
      ? Math.max(0, ps.wicketsPerMatch)
      : wickets / matches;

  return {
    role,
    matches,
    runs,
    strikeRate,
    wickets,
    economy,
    catches,
    runsPerInnings,
    boundaryPct,
    sixRatio,
    wicketsPerMatch,
    boundaryBias,
    bowlingStyle: player.bowlingStyle,
    basePriceCr: player.basePriceCr ?? 1.0,
  };
}

/**
 * SECTION 1.1: Batter Sub-Attributes & Batter Base Score (0–100 Scale)
 * - A_avg  = clamp((RunsPerInnings / 42.0) * 100, 15, 100)
 * - A_sr   = clamp(((SR - 95.0) / 85.0) * 100, 10, 100)
 * - A_hit  = clamp(((SR * 0.55 + BoundaryPct * 1.2) - 50) * 1.1, 10, 100)
 * - A_bias = clamp((Sixes / TotalBoundaries) * 140, 10, 100)
 * - BatBase = 0.30*A_avg + 0.35*A_sr + 0.20*A_hit + 0.15*A_bias
 */
export function calculateBatterBaseScore(
  player: EnginePlayerInput | Player,
): BatterBaseProfile {
  const s = extractRawStats(player);

  const A_avg = clamp((s.runsPerInnings / 42.0) * 100, 15, 100);
  const A_sr = clamp(((s.strikeRate - 95.0) / 85.0) * 100, 10, 100);
  const A_hit = clamp(
    (s.strikeRate * 0.55 + s.boundaryPct * 1.2 - 50) * 1.1,
    10,
    100,
  );
  const A_bias = clamp(s.sixRatio * 140, 10, 100);

  const BatBase = 0.3 * A_avg + 0.35 * A_sr + 0.2 * A_hit + 0.15 * A_bias;

  return {
    A_avg,
    A_sr,
    A_hit,
    A_bias,
    BatBase,
  };
}

/**
 * SECTION 1.2: Bowler Sub-Attributes & Bowler Base Score (0–100 Scale)
 * - B_ctrl = clamp(((10.5 - ECON) / 4.2) * 100, 10, 100)
 * - B_wkt  = clamp((WicketsPerMatch / 1.45) * 100, 10, 100)
 * - B_econ = clamp(((11.0 - ECON) / 4.8) * 100, 10, 100)
 * - BowlBase = 0.35*B_ctrl + 0.40*B_wkt + 0.25*B_econ
 */
export function calculateBowlerBaseScore(
  player: EnginePlayerInput | Player,
): BowlerBaseProfile {
  const s = extractRawStats(player);

  const B_ctrl = clamp(((10.5 - s.economy) / 4.2) * 100, 10, 100);
  const B_wkt = clamp((s.wicketsPerMatch / 1.45) * 100, 10, 100);
  const B_econ = clamp(((11.0 - s.economy) / 4.8) * 100, 10, 100);

  const BowlBase = 0.35 * B_ctrl + 0.4 * B_wkt + 0.25 * B_econ;

  return {
    B_ctrl,
    B_wkt,
    B_econ,
    BowlBase,
  };
}

/**
 * SECTION 3.1: Non-Bowling Wicketkeeper Rule
 */
export function canPlayerBowl(
  player: EnginePlayerInput | Player,
  designatedWkId?: string | null,
  zeroValidBowlersRemain = false,
): boolean {
  if (zeroValidBowlersRemain) return true;
  const role = normalizeRole((player as EnginePlayerInput).ROLE ?? player.role);
  if (role === 'WK') return false;
  if (designatedWkId && player.id && player.id === designatedWkId) return false;
  return true;
}

/**
 * SECTION 3.4: Lower-Order Fighter Predicate
 * Condition: ROLE === "Bowler" ('BOWL') AND MAT >= 30 AND (RUNS >= 120 OR SR >= 115)
 */
export function isLowerOrderFighterProfile(
  player: EnginePlayerInput | Player,
): boolean {
  const s = extractRawStats(player);
  return s.role === 'BOWL' && s.matches >= 30 && (s.runs >= 120 || s.strikeRate >= 115);
}

/**
 * Determine phase (`PP`, `MID`, `DEATH`), scaling cleanly when maxOvers !== 20.
 */
export function resolveMatchPhase(
  overNumber: number,
  maxOvers = 20,
): { phase: MatchPhase; effectiveOver20: number } {
  const safeMax = Math.max(1, maxOvers);
  const effectiveOver20 =
    safeMax === 20
      ? clamp(Math.round(overNumber), 1, 20)
      : clamp(Math.ceil((overNumber / safeMax) * 20), 1, 20);

  const ppEnd = safeMax === 20 ? 6 : Math.max(2, Math.floor(safeMax * 0.3));
  const deathStart =
    safeMax === 20 ? 16 : Math.max(ppEnd + 2, Math.floor(safeMax * 0.75) + 1);

  if (overNumber <= ppEnd) {
    return { phase: 'PP', effectiveOver20 };
  }
  if (overNumber >= deathStart) {
    return { phase: 'DEATH', effectiveOver20 };
  }
  return { phase: 'MID', effectiveOver20 };
}

type BatArchetype = 'OPENER' | 'ANCHOR' | 'MIDDLE' | 'FINISHER' | 'TAIL';
type BowlPhaseArchetype = 'POWERPLAY' | 'MIDDLE' | 'DEATH' | 'BALANCED';

const CANONICAL_TITLE_BY_NAME: Record<string, { title: string; tier: RankTier }> = {
  // Rank S (15 Unique Signatures)
  'ms dhoni': { title: 'Captain Cool', tier: 'S' },
  'sunil narine': { title: 'The MVP', tier: 'S' },
  'ab de villiers': { title: 'Mr. 360', tier: 'S' },
  'chris gayle': { title: 'Universe Boss', tier: 'S' },
  'virat kohli': { title: 'Run Machine', tier: 'S' },
  'jasprit bumrah': { title: 'Boom Boom', tier: 'S' },
  'rashid khan': { title: 'The Magician', tier: 'S' },
  'lasith malinga': { title: 'Slinga Malinga', tier: 'S' },
  'rohit sharma': { title: 'Hitman', tier: 'S' },
  'glenn maxwell': { title: 'Big Show', tier: 'S' },
  'hardik pandya': { title: 'Kung Fu Pandya', tier: 'S' },
  'ravindra jadeja': { title: 'Sir Jadeja', tier: 'S' },
  'andre russell': { title: 'Dre Russ', tier: 'S' },
  'suryakumar yadav': { title: 'Surya 360', tier: 'S' },
  'suresh raina': { title: 'Mr. IPL', tier: 'S' },

  // Rank A (Max 4 per category)
  'abhishek sharma': { title: 'Early Sun', tier: 'A' },
  'yashasvi jaiswal': { title: 'Early Sun', tier: 'A' },
  'travis head': { title: 'Early Sun', tier: 'A' },
  'vaibhav sooryavanshi': { title: 'Early Sun', tier: 'A' },

  'david warner': { title: 'Blaze Opener', tier: 'A' },
  'phil salt': { title: 'Blaze Opener', tier: 'A' },
  'jake fraser-mcgurk': { title: 'Blaze Opener', tier: 'A' },
  'quinton de kock': { title: 'Blaze Opener', tier: 'A' },

  'trent boult': { title: 'Yorker King', tier: 'A' },
  'matheesha pathirana': { title: 'Yorker King', tier: 'A' },
  't. natarajan': { title: 'Yorker King', tier: 'A' },
  'arshdeep singh': { title: 'Yorker King', tier: 'A' },

  'adam gilchrist': { title: 'Historic Ace', tier: 'A' },
  'sachin tendulkar': { title: 'Historic Ace', tier: 'A' },
  'shane warne': { title: 'Historic Ace', tier: 'A' },
  'jacques kallis': { title: 'Historic Ace', tier: 'A' },

  // Rank B (Tactical Matchup Titles)
  'shubman gill': { title: 'The Anchor', tier: 'B' },
  'kl rahul': { title: 'The Anchor', tier: 'B' },
  'sai sudharsan': { title: 'The Anchor', tier: 'B' },
  'kane williamson': { title: 'The Anchor', tier: 'B' },
  'ruturaj gaikwad': { title: 'The Anchor', tier: 'B' },
  'steve smith': { title: 'The Anchor', tier: 'B' },

  'tilak varma': { title: 'Strike Rotator', tier: 'B' },
  'shreyas iyer': { title: 'Strike Rotator', tier: 'B' },
  'devdutt padikkal': { title: 'Strike Rotator', tier: 'B' },
  'ajinkya rahane': { title: 'Strike Rotator', tier: 'B' },

  'nicholas pooran': { title: 'Big Hitter', tier: 'B' },
  'heinrich klaasen': { title: 'Big Hitter', tier: 'B' },
  'rishabh pant': { title: 'Big Hitter', tier: 'B' },
  'shimron hetmyer': { title: 'Big Hitter', tier: 'B' },
  'liam livingstone': { title: 'Big Hitter', tier: 'B' },
  'tim david': { title: 'Big Hitter', tier: 'B' },
  'rovman powell': { title: 'Big Hitter', tier: 'B' },

  'shivam dube': { title: 'Spin Assassin', tier: 'B' },
  'rajat patidar': { title: 'Spin Assassin', tier: 'B' },

  'jos buttler': { title: 'Pace Punisher', tier: 'B' },
  'jonny bairstow': { title: 'Pace Punisher', tier: 'B' },
  'faf du plessis': { title: 'Pace Punisher', tier: 'B' },
  'prabhsimran singh': { title: 'Pace Punisher', tier: 'B' },

  'varun chakaravarthy': { title: 'Mystic Mystery', tier: 'B' },
  'mujeeb ur rahman': { title: 'Mystic Mystery', tier: 'B' },
  'noor ahmad': { title: 'Mystic Mystery', tier: 'B' },

  'bhuvneshwar kumar': { title: 'Swing Phantom', tier: 'B' },
  'deepak chahar': { title: 'Swing Phantom', tier: 'B' },
  'mohammed shami': { title: 'Swing Phantom', tier: 'B' },
  'khaleel ahmed': { title: 'Swing Phantom', tier: 'B' },

  'zaheer khan': { title: 'Powerplay Knight', tier: 'B' },
  'mitchell starc': { title: 'Powerplay Knight', tier: 'B' },
  'kagiso rabada': { title: 'Powerplay Knight', tier: 'B' },
  'josh hazlewood': { title: 'Powerplay Knight', tier: 'B' },

  'harshal patel': { title: 'Death X Specialist', tier: 'B' },
  'dwayne bravo': { title: 'Death X Specialist', tier: 'B' },
  'mohit sharma': { title: 'Death X Specialist', tier: 'B' },
  'sandeep sharma': { title: 'Death X Specialist', tier: 'B' },

  'shardul thakur': { title: 'Golden Arm', tier: 'B' },
  'yuzvendra chahal': { title: 'Golden Arm', tier: 'B' },
  'kuldeep yadav': { title: 'Golden Arm', tier: 'B' },
  'amit mishra': { title: 'Golden Arm', tier: 'B' },
  'piyush chawla': { title: 'Golden Arm', tier: 'B' },
  'harbhajan singh': { title: 'Golden Arm', tier: 'B' },

  'mayank yadav': { title: 'Speed Demon', tier: 'B' },
  'anrich nortje': { title: 'Speed Demon', tier: 'B' },
  'lockie ferguson': { title: 'Speed Demon', tier: 'B' },
  'dale steyn': { title: 'Speed Demon', tier: 'B' },
  'jofra archer': { title: 'Speed Demon', tier: 'B' },

  'sanju samson': { title: 'The X-Factor', tier: 'B' },
  'ishan kishan': { title: 'The X-Factor', tier: 'B' },
  'axar patel': { title: 'The X-Factor', tier: 'B' },
  'marcus stoinis': { title: 'The X-Factor', tier: 'B' },
  'mitchell marsh': { title: 'The X-Factor', tier: 'B' },
  'sam curran': { title: 'The X-Factor', tier: 'B' },
  'pat cummins': { title: 'The X-Factor', tier: 'B' },

  'rinku singh': { title: 'Endgame Expert', tier: 'B' },
  'dinesh karthik': { title: 'Endgame Expert', tier: 'B' },
  'kieron pollard': { title: 'Endgame Expert', tier: 'B' },
  'david miller': { title: 'Endgame Expert', tier: 'B' },
  'rahul tewatia': { title: 'Endgame Expert', tier: 'B' },
  'ashutosh sharma': { title: 'Endgame Expert', tier: 'B' },
  'tristan stubbs': { title: 'Endgame Expert', tier: 'B' },

  'yuvraj singh': { title: 'Final Boss', tier: 'B' },
  'yusuf pathan': { title: 'Final Boss', tier: 'B' },
  'cameron green': { title: 'Final Boss', tier: 'B' },
  'shashank singh': { title: 'Final Boss', tier: 'B' },
};

export const OFFICIAL_TITLE_TIERS: Array<{ title: string; tier: 'S' | 'A' | 'B' }> = [
  // Rank S
  { title: 'Captain Cool', tier: 'S' },
  { title: 'The MVP', tier: 'S' },
  { title: 'Mr. 360', tier: 'S' },
  { title: 'Universe Boss', tier: 'S' },
  { title: 'Run Machine', tier: 'S' },
  { title: 'Boom Boom', tier: 'S' },
  { title: 'The Magician', tier: 'S' },
  { title: 'Slinga Malinga', tier: 'S' },
  { title: 'Hitman', tier: 'S' },
  { title: 'Big Show', tier: 'S' },
  { title: 'Kung Fu Pandya', tier: 'S' },
  { title: 'Sir Jadeja', tier: 'S' },
  { title: 'Dre Russ', tier: 'S' },
  { title: 'Surya 360', tier: 'S' },
  { title: 'Mr. IPL', tier: 'S' },
  // Rank A
  { title: 'Early Sun', tier: 'A' },
  { title: 'Blaze Opener', tier: 'A' },
  { title: 'Yorker King', tier: 'A' },
  { title: 'Historic Ace', tier: 'A' },
  // Rank B
  { title: 'The Anchor', tier: 'B' },
  { title: 'Strike Rotator', tier: 'B' },
  { title: 'Big Hitter', tier: 'B' },
  { title: 'Spin Assassin', tier: 'B' },
  { title: 'Pace Punisher', tier: 'B' },
  { title: 'Mystic Mystery', tier: 'B' },
  { title: 'Swing Phantom', tier: 'B' },
  { title: 'Powerplay Knight', tier: 'B' },
  { title: 'Death X Specialist', tier: 'B' },
  { title: 'Golden Arm', tier: 'B' },
  { title: 'Speed Demon', tier: 'B' },
  { title: 'The X-Factor', tier: 'B' },
  { title: 'Endgame Expert', tier: 'B' },
  { title: 'Final Boss', tier: 'B' },
];

export const OFFICIAL_ABILITY_TITLE_SET = new Set(
  OFFICIAL_TITLE_TIERS.map((t) => t.title.toLowerCase()),
);

const TIER_PRIORITY: Record<RankTier, number> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
  NONE: 0,
};

export function getOfficialAbilityTag(
  player: EnginePlayerInput | Player,
): { title: string; tier: 'S' | 'A' | 'B' } | null {
  if ((player as Player).isRookie) return null;
  const candidates: Array<{ title: string; tier: 'S' | 'A' | 'B' }> = [];
  const lowerName = player.name.trim().toLowerCase();

  const explicitAbilityTag = (player as EnginePlayerInput).abilityTag;
  if (explicitAbilityTag) {
    const exact = OFFICIAL_TITLE_TIERS.find(
      (t) => t.title.toLowerCase() === explicitAbilityTag.trim().toLowerCase(),
    );
    if (exact) candidates.push(exact);
  }

  const explicitRankTitle = (player as EnginePlayerInput).rankTitle;
  if (explicitRankTitle) {
    const exact = OFFICIAL_TITLE_TIERS.find(
      (t) => t.title.toLowerCase() === explicitRankTitle.trim().toLowerCase(),
    );
    if (exact) candidates.push(exact);
  }

  for (const ab of player.abilities ?? []) {
    const abLower = ab.trim().toLowerCase();
    for (const kt of OFFICIAL_TITLE_TIERS) {
      if (abLower === kt.title.toLowerCase() || abLower.includes(kt.title.toLowerCase())) {
        candidates.push(kt);
      }
    }
  }

  const canonical = CANONICAL_TITLE_BY_NAME[lowerName];
  if (canonical && (canonical.tier === 'S' || canonical.tier === 'A' || canonical.tier === 'B')) {
    candidates.push({ title: canonical.title, tier: canonical.tier });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => TIER_PRIORITY[b.tier] - TIER_PRIORITY[a.tier]);
  return candidates[0];
}

export function hasOfficialAbilityTag(player: EnginePlayerInput | Player): boolean {
  return getOfficialAbilityTag(player) !== null;
}

export function getMaxAbilityTaggedPlayers(
  modeId?: GameModeId | string,
  difficulty?: DifficultyLevel | null,
): number {
  const normDiff = normalizeDifficulty(difficulty);
  if (normDiff === 'HARD' || normDiff === 'HARDCORE' || modeId === 'SUPER_REALISTIC') {
    return 5;
  }
  return 6;
}

export function countAbilityTaggedPlayers(
  players: Array<EnginePlayerInput | Player>,
): number {
  let count = 0;
  for (const p of players) {
    if (hasOfficialAbilityTag(p)) count += 1;
  }
  return count;
}

function inferRankTitleFromAbilities(
  player: EnginePlayerInput | Player,
  _side: 'BAT' | 'BOWL',
): { title: string | null; tier: RankTier } {
  const official = getOfficialAbilityTag(player);
  if (!official) {
    return { title: null, tier: 'NONE' };
  }
  return official;
}

export function computeUnifiedPlayerAttributes(
  player: EnginePlayerInput | Player,
): PlayerAttributes {
  const existing = (player as EnginePlayerInput).attributes;
  if (
    existing &&
    typeof existing.consistency === 'number' &&
    typeof existing.strikeTempo === 'number' &&
    typeof existing.boundaryHit === 'number'
  ) {
    return {
      consistency: Math.round(clamp(existing.consistency, 0, 100)),
      strikeTempo: Math.round(clamp(existing.strikeTempo, 0, 100)),
      boundaryHit: Math.round(clamp(existing.boundaryHit, 0, 100)),
    };
  }

  const role = normalizeRole((player as EnginePlayerInput).ROLE ?? player.role);
  const batProfile = calculateBatterBaseScore(player);
  const bowlProfile = calculateBowlerBaseScore(player);

  if (role === 'BOWL') {
    return {
      consistency: Math.round(clamp(bowlProfile.B_ctrl * 0.5 + bowlProfile.B_econ * 0.5, 15, 99)),
      strikeTempo: Math.round(clamp(bowlProfile.B_wkt, 15, 99)),
      boundaryHit: Math.round(clamp(batProfile.A_hit * 0.55 + bowlProfile.BowlBase * 0.35, 15, 95)),
    };
  }
  if (role === 'AR') {
    return {
      consistency: Math.round(clamp(batProfile.A_avg * 0.55 + bowlProfile.B_ctrl * 0.45, 15, 99)),
      strikeTempo: Math.round(clamp(batProfile.A_sr * 0.6 + bowlProfile.B_wkt * 0.4, 15, 99)),
      boundaryHit: Math.round(clamp(batProfile.A_hit * 0.75 + bowlProfile.BowlBase * 0.25, 15, 99)),
    };
  }
  return {
    consistency: Math.round(clamp(batProfile.A_avg, 15, 99)),
    strikeTempo: Math.round(clamp(batProfile.A_sr, 15, 99)),
    boundaryHit: Math.round(clamp(batProfile.A_hit, 15, 99)),
  };
}

export function getPlayerRankProfile(player: EnginePlayerInput | Player): {
  rankTier: RankTierCode;
  rankTitle: string;
  ovr: number;
} {
  const role = normalizeRole((player as EnginePlayerInput).ROLE ?? player.role);
  const batProfile = calculateBatterBaseScore(player);
  const bowlProfile = calculateBowlerBaseScore(player);

  const explicitTier =
    (player as Player).rank ?? (player as Player).rankTier;
  const isRookie = Boolean((player as Player).isRookie);
  const official = getOfficialAbilityTag(player);

  let rawScore = batProfile.BatBase;
  if (role === 'BOWL') {
    rawScore = bowlProfile.BowlBase;
  } else if (role === 'AR') {
    rawScore = Math.max(
      batProfile.BatBase * 0.55 + bowlProfile.BowlBase * 0.45,
      Math.max(batProfile.BatBase, bowlProfile.BowlBase) * 0.9,
    );
  }

  const basePriceBoost = Math.min(8, ((player.basePriceCr ?? 0.5) - 0.2) * 3.5);
  let tier: RankTierCode =
    explicitTier ??
    (official
      ? official.tier
      : rawScore >= 72
        ? 'B'
        : 'C');

  if (isRookie) {
    tier = 'C';
  }

  const explicitOvr = (player as Player).ovr;
  const isCustomClassD = (player as Player).customClassLabel === 'D';
  let ovr =
    typeof explicitOvr === 'number' &&
    explicitOvr >= (isCustomClassD ? 56 : 60) &&
    explicitOvr <= 99
      ? Math.round(explicitOvr)
      : Math.round(clamp(rawScore * 0.85 + 10 + basePriceBoost, 60, 99));

  if (tier === 'S') ovr = Math.round(clamp(Math.max(92, ovr), 92, 99));
  else if (tier === 'A') ovr = Math.round(clamp(Math.max(85, ovr), 85, 91));
  else if (tier === 'B') ovr = Math.round(clamp(ovr, 78, 84));
  else if (isCustomClassD) ovr = Math.round(clamp(ovr, 56, 65));
  else if (isRookie) ovr = Math.round(clamp(ovr, 60, 72));
  else ovr = Math.round(clamp(ovr, 64, 77));

  return {
    rankTier: tier,
    rankTitle: official?.title ?? '',
    ovr,
  };
}

export function computeBatterTimingWindow(
  striker: EnginePlayerInput | Player,
  bowler: EnginePlayerInput | Player,
  ctx: MatchDeliveryContext,
): number {
  const batProfile = calculateBatterBaseScore(striker);
  const bowlProfile = calculateBowlerBaseScore(bowler);
  const setMeter = clamp(ctx.batterSetMeter ?? 25, 0, 100);
  const pitch = ctx.pitch;
  const bowlerStyle = inferBowlingStyle(bowler);

  let windowScore = 0.56 + (batProfile.BatBase - bowlProfile.BowlBase) * 0.0028;
  windowScore += (setMeter / 100) * 0.2;

  if (pitch) {
    if (bowlerStyle === 'SPIN' && pitch.spinTurn >= 68) {
      windowScore -= ((pitch.spinTurn - 65) / 100) * 0.28;
    } else if (bowlerStyle === 'PACE' && pitch.paceBounce >= 72) {
      windowScore -= ((pitch.paceBounce - 68) / 100) * 0.25;
    } else if (pitch.battingFlatness >= 78) {
      windowScore += ((pitch.battingFlatness - 70) / 100) * 0.22;
    }
  }

  if (ctx.deliveryType) {
    const allDel = [...PACE_DELIVERY_OPTIONS, ...SPIN_DELIVERY_OPTIONS];
    const opt = allDel.find((o) => o.id === ctx.deliveryType);
    if (opt && pitch) {
      const attrVal = pitch[opt.preferredPitchAttr];
      if (attrVal >= 70) {
        windowScore -= 0.12;
      }
    }
  }

  return clamp(windowScore, 0.22, 0.94);
}

function classifyBatArchetype(
  player: EnginePlayerInput | Player,
  title: string | null,
): BatArchetype {
  const s = extractRawStats(player);
  if (s.role === 'BOWL') return 'TAIL';

  const abJoined = (player.abilities ?? []).join(' | ').toLowerCase();
  if (
    title === 'Early Sun' ||
    title === 'Blaze Opener' ||
    title === 'Hitman' ||
    title === 'Universe Boss' ||
    abJoined.includes('powerplay aggressor') ||
    abJoined.includes('opening anchor') ||
    abJoined.includes('powerplay six')
  ) {
    return 'OPENER';
  }
  if (
    title === 'Run Machine' ||
    title === 'Mr. IPL' ||
    title === 'The Anchor' ||
    title === 'Historic Ace' ||
    abJoined.includes('anchor') ||
    abJoined.includes('no.3') ||
    abJoined.includes('proven run-scorer')
  ) {
    return 'ANCHOR';
  }
  if (
    title === 'Captain Cool' ||
    title === 'Dre Russ' ||
    title === 'Kung Fu Pandya' ||
    title === 'Sir Jadeja' ||
    title === 'Endgame Expert' ||
    title === 'Final Boss' ||
    abJoined.includes('finisher') ||
    abJoined.includes('death overs power') ||
    abJoined.includes('lower-order')
  ) {
    return 'FINISHER';
  }
  return 'MIDDLE';
}

function classifyBowlArchetype(
  player: EnginePlayerInput | Player,
  title: string | null,
): BowlPhaseArchetype {
  const s = extractRawStats(player);
  const abJoined = (player.abilities ?? []).join(' | ').toLowerCase();

  if (
    title === 'Slinga Malinga' ||
    title === 'Yorker King' ||
    title === 'Death X Specialist' ||
    title === 'Boom Boom' ||
    abJoined.includes('death yorker') ||
    abJoined.includes('death/middle') ||
    abJoined.includes('death spin') ||
    abJoined.includes('slower-ball')
  ) {
    return 'DEATH';
  }
  if (
    title === 'Swing Phantom' ||
    title === 'Powerplay Knight' ||
    abJoined.includes('powerplay strike')
  ) {
    return 'POWERPLAY';
  }
  if (
    s.bowlingStyle === 'SPIN' ||
    title === 'The Magician' ||
    title === 'Mystic Mystery' ||
    title === 'Sir Jadeja' ||
    abJoined.includes('middle-over') ||
    abJoined.includes('googly')
  ) {
    return 'MIDDLE';
  }
  if (s.bowlingStyle === 'PACE') {
    return 'POWERPLAY';
  }
  return 'BALANCED';
}

function inferBowlingStyle(player: EnginePlayerInput | Player): BowlingStyle {
  if (player.bowlingStyle) return player.bowlingStyle;
  const name = player.name.toLowerCase();
  const ab = (player.abilities ?? []).join(' ').toLowerCase();
  if (
    ab.includes('spin') ||
    ab.includes('googly') ||
    ab.includes('mystery') ||
    name.includes('narine') ||
    name.includes('rashid') ||
    name.includes('jadeja') ||
    name.includes('ashwin') ||
    name.includes('axar') ||
    name.includes('krunal') ||
    name.includes('livingstone') ||
    name.includes('maxwell') ||
    name.includes('chahal') ||
    name.includes('kuldeep') ||
    name.includes('varun') ||
    name.includes('warne')
  ) {
    return 'SPIN';
  }
  return 'PACE';
}

function evaluateTitleEffects(
  player: EnginePlayerInput | Player,
  opponent: EnginePlayerInput | Player,
  side: 'BAT' | 'BOWL',
  ctx: MatchDeliveryContext,
  phase: MatchPhase,
  effectiveOver20: number,
  negateBigHitterStreak = false,
): ActiveRankTitleResolution {
  const assigned = inferRankTitleFromAbilities(player, side);
  const title = assigned.title;
  const s = extractRawStats(player);

  const slot = ctx.slot ?? 1;
  const ballsFaced = ctx.ballsFaced ?? 0;
  const inningsNumber = ctx.inningsNumber ?? 1;
  const rrr = ctx.requiredRunRate ?? 0;
  const teamWickets = ctx.teamWickets ?? 0;
  const partnershipRuns = ctx.partnershipRuns ?? 0;
  const dotsInCurrentOver = ctx.dotsInCurrentOver ?? 0;
  const consecutiveWickets = ctx.consecutiveWickets ?? 0;
  const consecutiveSixes = ctx.consecutiveSixes ?? 0;

  const empty = (
    overrides: Partial<ActiveRankTitleResolution> = {},
  ): ActiveRankTitleResolution => ({
    title: null,
    tier: 'NONE',
    deltas: {},
    neutralizesPressure: false,
    negatesBigHitterStreak: false,
    exemptsPowerplaySpinPenalty: title === 'Powerplay Knight' || title === 'The MVP',
    earlySunOutOfPosPenalty: false,
    blazeOpenerOutOfPosOverride: false,
    ...overrides,
  });

  if (!title) return empty();

  // ---------------- RANK S ----------------
  if (title === 'Captain Cool') {
    if (side === 'BAT' && (phase === 'DEATH' || (inningsNumber === 2 && rrr > 10.0))) {
      return {
        ...empty({ neutralizesPressure: true }),
        title,
        tier: 'S',
        deltas: { '0': -0.105, '4': 0.05, '6': 0.08, W: -0.025 },
      };
    }
    return empty({ neutralizesPressure: true });
  }

  if (title === 'The MVP') {
    return {
      ...empty({ exemptsPowerplaySpinPenalty: true }),
      title,
      tier: 'S',
      deltas:
        side === 'BAT'
          ? { '0': -0.05, '4': 0.03, '6': 0.04, W: -0.02 }
          : { '0': 0.05, '4': -0.04, '6': -0.03, W: 0.02 },
    };
  }

  if (title === 'Mr. 360') {
    if (side === 'BAT' && (phase === 'MID' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.13, '1': 0.04, '4': 0.06, '6': 0.06, W: -0.03 },
      };
    }
    return empty();
  }

  if (title === 'Universe Boss') {
    if (side === 'BAT' && (phase === 'PP' || ballsFaced >= 15)) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': 0.04, '1': -0.08, '2': -0.02, '4': -0.03, '6': 0.09 },
      };
    }
    return empty();
  }

  if (title === 'Run Machine') {
    if (side === 'BAT' && (inningsNumber === 2 || ballsFaced >= 10)) {
      return {
        ...empty({ neutralizesPressure: true }),
        title,
        tier: 'S',
        deltas: { '0': -0.08, '1': 0.06, '2': 0.02, '4': 0.02, W: -0.02 },
      };
    }
    return empty({ neutralizesPressure: true });
  }

  if (title === 'Boom Boom') {
    if (side === 'BOWL' && (phase === 'PP' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': 0.1, '4': -0.08, '6': -0.06, W: 0.04 },
      };
    }
    return empty();
  }

  if (title === 'The Magician') {
    if (side === 'BOWL' && (phase === 'MID' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': 0.09, '4': -0.06, '6': -0.05, W: 0.02 },
      };
    }
    return empty();
  }

  if (title === 'Slinga Malinga') {
    if (side === 'BOWL' && phase === 'DEATH') {
      return {
        ...empty({ negatesBigHitterStreak: true }),
        title,
        tier: 'S',
        deltas: { '0': 0.06, '4': -0.07, '6': -0.05, W: 0.06 },
      };
    }
    return empty();
  }

  if (title === 'Hitman') {
    if (side === 'BAT' && (phase === 'PP' || ballsFaced >= 12)) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.06, '4': 0.03, '6': 0.05, W: -0.02 },
      };
    }
    return empty();
  }

  if (title === 'Big Show') {
    if (side === 'BAT' && (phase === 'MID' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.06, '1': -0.05, '4': 0.04, '6': 0.06, W: 0.01 },
      };
    }
    return empty();
  }

  if (title === 'Kung Fu Pandya') {
    if (side === 'BAT' && phase === 'DEATH') {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.08, '4': 0.03, '6': 0.07, W: -0.02 },
      };
    }
    if (side === 'BOWL' && (phase === 'MID' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '4': -0.02, W: 0.02 },
      };
    }
    return empty();
  }

  if (title === 'Sir Jadeja') {
    if (side === 'BAT' && phase === 'DEATH') {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.08, '1': 0.03, '4': 0.03, '6': 0.04, W: -0.02 },
      };
    }
    if (side === 'BOWL' && phase === 'MID') {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': 0.07, '4': -0.05, '6': -0.03, W: 0.01 },
      };
    }
    return empty();
  }

  if (title === 'Dre Russ') {
    if (side === 'BAT' && (phase === 'DEATH' || effectiveOver20 >= 14)) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.09, '1': -0.04, '4': 0.04, '6': 0.1, W: -0.01 },
      };
    }
    return empty();
  }

  if (title === 'Surya 360') {
    if (side === 'BAT' && (phase === 'MID' || phase === 'DEATH')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.1, '1': 0.02, '4': 0.05, '6': 0.05, W: -0.02 },
      };
    }
    return empty();
  }

  if (title === 'Mr. IPL') {
    if (side === 'BAT' && (phase === 'PP' || phase === 'MID')) {
      return {
        ...empty(),
        title,
        tier: 'S',
        deltas: { '0': -0.08, '1': 0.04, '4': 0.04, '6': 0.02, W: -0.02 },
      };
    }
    return empty();
  }

  // ---------------- RANK A ----------------
  if (title === 'Early Sun') {
    if (side === 'BAT') {
      if (slot >= 4) {
        return empty({ earlySunOutOfPosPenalty: true });
      }
      if (slot <= 3 && phase === 'PP') {
        const ball1Boost4 = ballsFaced === 0 ? 0.03 : 0;
        const ball1Boost6 = ballsFaced === 0 ? 0.03 : 0;
        const ball1Delta0 = ballsFaced === 0 ? -0.06 : 0;
        return {
          ...empty(),
          title,
          tier: 'A',
          deltas: {
            '0': -0.12 + ball1Delta0,
            '4': 0.07 + ball1Boost4,
            '6': 0.08 + ball1Boost6,
            W: -0.03,
          },
        };
      }
    }
    return empty();
  }

  if (title === 'Blaze Opener') {
    if (side === 'BAT') {
      if (slot >= 4) {
        return empty({ blazeOpenerOutOfPosOverride: true });
      }
      if (slot <= 2 && phase === 'PP') {
        return {
          ...empty(),
          title,
          tier: 'A',
          deltas: { '0': -0.09, '4': 0.06, '6': 0.05, W: -0.02 },
        };
      }
    }
    return empty();
  }

  if (title === 'Yorker King') {
    if (side === 'BOWL' && phase === 'DEATH') {
      return {
        ...empty({ negatesBigHitterStreak: true }),
        title,
        tier: 'A',
        deltas: { '0': 0.07, '4': -0.06, '6': -0.05, W: 0.04 },
      };
    }
    return empty();
  }

  if (title === 'Historic Ace') {
    if (phase === 'PP' || phase === 'MID') {
      return {
        ...empty(),
        title,
        tier: 'A',
        deltas:
          side === 'BAT'
            ? { '0': -0.06, '1': 0.03, '4': 0.03, '6': 0.02, W: -0.02 }
            : { '0': 0.06, '4': -0.04, '6': -0.03, W: 0.01 },
      };
    }
    return empty();
  }

  // ---------------- RANK B ----------------
  if (title === 'The Anchor') {
    if (side === 'BAT' && (teamWickets >= 2 || inningsNumber === 2)) {
      return {
        ...empty({ neutralizesPressure: true }),
        title,
        tier: 'B',
        deltas: { '0': -0.07, '1': 0.06, '2': 0.02, '4': 0.01, W: -0.02 },
      };
    }
    return empty({ neutralizesPressure: true });
  }

  if (title === 'Strike Rotator') {
    if (side === 'BAT' && phase === 'MID') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.08, '1': 0.07, '2': 0.02, W: -0.01 },
      };
    }
    return empty();
  }

  if (title === 'Big Hitter') {
    if (side === 'BAT') {
      const streakStacks = negateBigHitterStreak
        ? 0
        : clamp(consecutiveSixes, 0, 2);
      const streakSixBoost = streakStacks * 0.025; // 0 -> +0.04, 1 -> +0.065, 2 -> +0.09
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: {
          '0': -0.05 - streakSixBoost,
          '1': -0.02,
          '4': 0.02,
          '6': 0.04 + streakSixBoost,
          W: 0.01,
        },
      };
    }
    return empty();
  }

  if (title === 'Spin Assassin') {
    if (side === 'BAT' && inferBowlingStyle(opponent) === 'SPIN') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.07, '4': 0.03, '6': 0.06, W: -0.02 },
      };
    }
    return empty();
  }

  if (title === 'Pace Punisher') {
    if (side === 'BAT' && inferBowlingStyle(opponent) === 'PACE') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.07, '4': 0.05, '6': 0.04, W: -0.02 },
      };
    }
    return empty();
  }

  if (title === 'Mystic Mystery') {
    if (side === 'BOWL' && (phase === 'PP' || phase === 'MID')) {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.07, '4': -0.05, '6': -0.04, W: 0.02 },
      };
    }
    return empty();
  }

  if (title === 'Swing Phantom') {
    if (side === 'BOWL' && phase === 'PP') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.07, '4': -0.05, '6': -0.04, W: 0.02 },
      };
    }
    return empty();
  }

  if (title === 'Powerplay Knight') {
    if (side === 'BOWL' && phase === 'PP') {
      return {
        ...empty({ exemptsPowerplaySpinPenalty: true }),
        title,
        tier: 'B',
        deltas: { '0': 0.06, '4': -0.05, '6': -0.03, W: 0.02 },
      };
    }
    return empty({ exemptsPowerplaySpinPenalty: true });
  }

  if (title === 'Death X Specialist') {
    if (side === 'BOWL' && phase === 'DEATH') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.06, '4': -0.06, '6': -0.03, W: 0.03 },
      };
    }
    return empty();
  }

  if (title === 'Golden Arm') {
    if (
      side === 'BOWL' &&
      (partnershipRuns >= 35 || (consecutiveWickets === 0 && effectiveOver20 >= 7))
    ) {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.03, '4': -0.04, '6': -0.02, W: 0.03 },
      };
    }
    return empty();
  }

  if (title === 'Speed Demon') {
    if (side === 'BOWL' && (dotsInCurrentOver >= 2 || phase === 'PP')) {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.05, '4': -0.03, '6': -0.05, W: 0.03 },
      };
    }
    return empty();
  }

  if (title === 'The X-Factor') {
    if (side === 'BAT' && ballsFaced >= 6) {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.05, '4': 0.03, '6': 0.03, W: -0.01 },
      };
    }
    if (side === 'BOWL' && phase === 'MID') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': 0.05, '4': -0.03, '6': -0.03, W: 0.01 },
      };
    }
    return empty();
  }

  if (title === 'Endgame Expert') {
    if (side === 'BAT' && phase === 'DEATH') {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.08, '4': 0.04, '6': 0.06, W: -0.02 },
      };
    }
    return empty();
  }

  if (title === 'Final Boss') {
    if (
      side === 'BAT' &&
      (phase === 'DEATH' || (inningsNumber === 2 && effectiveOver20 >= 14))
    ) {
      return {
        ...empty(),
        title,
        tier: 'B',
        deltas: { '0': -0.07, '4': 0.03, '6': 0.06, W: -0.02 },
      };
    }
    return empty();
  }

  return empty();
}

function computeBatPositionMultiplier(
  archetype: BatArchetype,
  slot: number,
  earlySunPenalty: boolean,
  blazeOpenerOverride: boolean,
): number {
  if (earlySunPenalty && slot >= 4) {
    // Section 4.2: Early Sun at Slot >= 4 drops cleanly by -20% BatEffective
    return 0.8;
  }
  if (blazeOpenerOverride && slot >= 4) {
    // Section 4.2: Blaze Opener pushed to Slot >= 4 -> 0.95
    return 0.95;
  }

  switch (archetype) {
    case 'OPENER':
      if (slot <= 2) return 1.05;
      if (slot === 3) return 0.98;
      return 0.85;
    case 'ANCHOR':
      if (slot >= 1 && slot <= 3) return 1.05;
      if (slot === 4 || slot === 5) return 0.98;
      return 0.85;
    case 'MIDDLE':
      if (slot >= 3 && slot <= 5) return 1.05;
      if (slot === 2 || slot === 6) return 0.98;
      return 0.85;
    case 'FINISHER':
      if (slot >= 5 && slot <= 7) return 1.05;
      if (slot === 4 || slot === 8) return 0.98;
      return 0.85;
    case 'TAIL':
    default:
      if (slot >= 7) return 1.0;
      if (slot >= 4) return 0.98;
      return 0.85;
  }
}

function computeBowlPhaseMultiplier(
  archetype: BowlPhaseArchetype,
  phase: MatchPhase,
  exemptsPowerplaySpinPenalty: boolean,
): number {
  switch (archetype) {
    case 'POWERPLAY':
      if (phase === 'PP') return 1.07;
      if (phase === 'MID') return 0.98;
      return 0.91;
    case 'MIDDLE':
      if (phase === 'PP') return exemptsPowerplaySpinPenalty ? 1.02 : 0.88;
      if (phase === 'MID') return 1.06;
      return 0.95;
    case 'DEATH':
      if (phase === 'PP') return 0.94;
      if (phase === 'MID') return 0.98;
      return 1.08;
    case 'BALANCED':
    default:
      return 1.0;
  }
}

/**
 * SECTION 5: Exact 6-Step Ball-by-Ball Probability Resolution
 */
export function resolveDelivery(
  striker: EnginePlayerInput | Player,
  bowler: EnginePlayerInput | Player,
  matchState: MatchDeliveryContext,
  rng: () => number = Math.random,
): DeliveryResolution {
  const maxOvers = matchState.maxOvers ?? 20;
  const { phase, effectiveOver20 } = resolveMatchPhase(
    matchState.overNumber,
    maxOvers,
  );
  const slot = matchState.slot ?? 1;
  const ballsFaced = matchState.ballsFaced ?? 0;

  // Step 1: Baseline Vector
  const probs: OutcomeProbabilities = { ...BASELINE_PROBABILITIES };

  // Section 1: Attribute Normalization & Base Scores
  const batProfile = calculateBatterBaseScore(striker);
  const bowlProfile = calculateBowlerBaseScore(bowler);

  // Evaluate bowler title first (so Yorker King / Slinga Malinga can negate Big Hitter streak)
  const activeBowlTitle = evaluateTitleEffects(
    bowler,
    striker,
    'BOWL',
    matchState,
    phase,
    effectiveOver20,
    false,
  );
  const activeBatTitle = evaluateTitleEffects(
    striker,
    bowler,
    'BAT',
    matchState,
    phase,
    effectiveOver20,
    activeBowlTitle.negatesBigHitterStreak,
  );

  // Section 2: Position & Phase Multipliers
  const batTitleMeta = inferRankTitleFromAbilities(striker, 'BAT');
  const bowlTitleMeta = inferRankTitleFromAbilities(bowler, 'BOWL');
  const batArchetype = classifyBatArchetype(striker, batTitleMeta.title);
  const bowlArchetype = classifyBowlArchetype(bowler, bowlTitleMeta.title);

  const M_pos = computeBatPositionMultiplier(
    batArchetype,
    slot,
    activeBatTitle.earlySunOutOfPosPenalty,
    activeBatTitle.blazeOpenerOutOfPosOverride,
  );
  const M_phase = computeBowlPhaseMultiplier(
    bowlArchetype,
    phase,
    activeBowlTitle.exemptsPowerplaySpinPenalty,
  );

  let BatEffective = batProfile.BatBase * M_pos;
  let BowlEffective = bowlProfile.BowlBase * M_phase;

  // Section 3: Realistic Role Mismatch Penalties (Hard Overrides)
  const strikerRole = normalizeRole(
    (striker as EnginePlayerInput).ROLE ?? striker.role,
  );
  const bowlerRole = normalizeRole(
    (bowler as EnginePlayerInput).ROLE ?? bowler.role,
  );

  const isWicketkeeperBowlingBlocked = bowlerRole === 'WK';
  const isPureBatterBowling = bowlerRole === 'BAT';
  const isLowerOrderFighter = isLowerOrderFighterProfile(striker);
  const isPureBowlerBatting = strikerRole === 'BOWL' && !isLowerOrderFighter;

  if (isPureBatterBowling) {
    BowlEffective *= 0.35; // -65%
  }
  if (isLowerOrderFighter) {
    BatEffective = batProfile.BatBase * 0.78; // Mild -22%
  } else if (isPureBowlerBatting) {
    BatEffective *= 0.45; // -55%
  }

  // World Venue Pitch Tactical Modifiers (2x Pitch Dominance + +20% Specialty Tag Pitch Surge)
  const venuePitch = matchState.pitch;
  const bowlerStyle = inferBowlingStyle(bowler);
  let venuePitchNetShift = 0;
  if (venuePitch) {
    // Amplify explicit surface DNA physics (2x dominance on Spin turners & Pace green tops)
    const spinDnaSurge =
      bowlerStyle === 'SPIN' && (venuePitch.spinTurn ?? 50) >= 70
        ? 1 + (venuePitch.spinMultiplier - 1) * 1.85
        : venuePitch.spinMultiplier;
    const paceDnaSurge =
      bowlerStyle === 'PACE' && (venuePitch.paceBounce ?? 50) >= 74
        ? 1 + (venuePitch.paceMultiplier - 1) * 1.85
        : venuePitch.paceMultiplier;

    const batPitchMult =
      (venuePitch.battingFlatness ?? 65) >= 82
        ? 1 + (venuePitch.batMultiplier - 1) * 1.35
        : venuePitch.batMultiplier;

    BatEffective *= batPitchMult;
    const bowlPitchMult = bowlerStyle === 'SPIN' ? spinDnaSurge : paceDnaSurge;
    BowlEffective *= bowlPitchMult;

    // +20% Power / Effectiveness Surge when specialty tag matches active pitch conditions
    const batTitle = batTitleMeta.title;
    const bowlTitle = bowlTitleMeta.title;
    const batMatchesSpinTrack =
      (venuePitch.spinTurn ?? 50) >= 68 &&
      (batTitle === 'Spin Assassin' || batTitle === 'Sir Jadeja' || batTitle === 'Surya 360');
    const batMatchesPaceTrack =
      (venuePitch.paceBounce ?? 50) >= 74 &&
      (batTitle === 'Pace Punisher' || batTitle === 'Hitman' || batTitle === 'Mr. 360');
    const batMatchesFlatTrack =
      (venuePitch.battingFlatness ?? 65) >= 78 &&
      (batTitle === 'Run Machine' ||
        batTitle === 'Universe Boss' ||
        batTitle === 'Early Sun' ||
        batTitle === 'Blaze Opener' ||
        batTitle === 'Big Hitter');
    if (batMatchesSpinTrack || batMatchesPaceTrack || batMatchesFlatTrack) {
      BatEffective *= 1.2;
    }

    const bowlMatchesSpinTrack =
      bowlerStyle === 'SPIN' &&
      (venuePitch.spinTurn ?? 50) >= 68 &&
      (bowlTitle === 'The Magician' ||
        bowlTitle === 'Mystic Mystery' ||
        bowlTitle === 'The MVP' ||
        bowlTitle === 'Sir Jadeja' ||
        bowlTitle === 'Golden Arm' ||
        bowlTitle === 'Historic Ace');
    const bowlMatchesPaceTrack =
      bowlerStyle === 'PACE' &&
      (venuePitch.paceBounce ?? 50) >= 74 &&
      (bowlTitle === 'Boom Boom' ||
        bowlTitle === 'Swing Phantom' ||
        bowlTitle === 'Speed Demon' ||
        bowlTitle === 'Powerplay Knight' ||
        bowlTitle === 'Yorker King' ||
        bowlTitle === 'Slinga Malinga');
    if (bowlMatchesSpinTrack || bowlMatchesPaceTrack) {
      BowlEffective *= 1.2;
    }

    venuePitchNetShift += (batPitchMult - 1.0) * 0.28;
    if (bowlerStyle === 'SPIN' && (venuePitch.spinTurn ?? 50) >= 75) {
      venuePitchNetShift -= 0.04;
    } else if (bowlerStyle === 'PACE' && (venuePitch.paceBounce ?? 50) >= 80) {
      venuePitchNetShift -= 0.035;
    }

    if (venuePitch.dewChasingBonus && (matchState.inningsNumber ?? 1) === 2) {
      // Heavy 2nd-innings dew reduces bowler grip & increases chasing boundary rate
      BatEffective *= 1.07;
      BowlEffective *= 0.91;
      venuePitchNetShift += 0.055;
    }
  }

  // Mean-reverting seasonal form factors (prevents snowball dynasty bugs)
  if (matchState.batFormFactor && matchState.batFormFactor !== 1.0) {
    BatEffective *= clamp(matchState.batFormFactor, 0.9, 1.1);
  }
  if (matchState.bowlFormFactor && matchState.bowlFormFactor !== 1.0) {
    BowlEffective *= clamp(matchState.bowlFormFactor, 0.9, 1.1);
  }

  // Interactive Set Meter & Difficulty Scaling (CASUAL / PRO / HARD / HARDCORE)
  const setMeter = clamp(matchState.batterSetMeter ?? 25, 0, 100);
  if (matchState.shotIntent || matchState.superHitActive) {
    BatEffective *= 0.95 + (setMeter / 100) * 0.14;
  }

  const diff = normalizeDifficulty(matchState.difficulty);
  const aiSide = matchState.aiAdvantageSide ?? null;
  if (diff === 'CASUAL' && aiSide) {
    if (aiSide === 'BOWL') {
      // Forgiving CASUAL tier: softer AI bowling & friendlier batting sweet-spot
      BowlEffective *= 0.86;
      BatEffective *= 1.07;
    } else {
      BatEffective *= 0.88;
      BowlEffective *= 1.04;
    }
  } else if (diff === 'HARD' && aiSide) {
    if (aiSide === 'BOWL') {
      BowlEffective *= phase === 'DEATH' ? 1.12 : 1.06;
    } else {
      BatEffective *= phase === 'DEATH' ? 1.12 : 1.06;
    }
  } else if (diff === 'HARDCORE' && aiSide) {
    if (aiSide === 'BOWL') {
      BowlEffective *= phase === 'DEATH' ? 1.22 : 1.15;
    } else {
      BatEffective *= phase === 'DEATH' || (matchState.inningsNumber ?? 1) === 2 ? 1.22 : 1.15;
    }
  }

  // Step 2: Edge & Context Calculation
  const effectivePitchType = venuePitch?.pitchType ?? matchState.pitchType;
  const basePitchModifier =
    effectivePitchType === 'BOWLER_FRIENDLY'
      ? -0.06
      : effectivePitchType === 'BATTING_PARADISE'
        ? 0.06
        : 0.0;
  const PitchModifier = clamp(basePitchModifier + venuePitchNetShift, -0.18, 0.18);

  const rrr = matchState.requiredRunRate ?? 0;
  const PressureModifier =
    rrr > 12.0 && !activeBatTitle.neutralizesPressure ? -0.03 : 0.0;

  const NetEdge =
    clamp((BatEffective - BowlEffective) / 100.0, -0.45, 0.45) +
    PitchModifier +
    PressureModifier;

  // Step 3: Distribution Shift
  const r6 = batProfile.A_bias / 100.0;
  if (NetEdge > 0) {
    probs['0'] -= NetEdge * 0.15;
    probs['W'] -= NetEdge * 0.04;
    probs['1'] += NetEdge * 0.08;
    probs['4'] += NetEdge * 0.11 * (1 - 0.5 * r6);
    probs['6'] += NetEdge * 0.11 * (0.5 * r6);
  } else if (NetEdge < 0) {
    const neg = Math.abs(NetEdge);
    probs['0'] += neg * 0.14;
    probs['W'] += neg * 0.05;
    probs['1'] -= neg * 0.07;
    probs['4'] -= neg * 0.07;
    probs['6'] -= neg * 0.05;
  }

  // Apply explicit venue wicket factor & MCG big-boundary six suppression
  if (venuePitch) {
    if (venuePitch.wicketFactor !== 1.0) {
      const wicketDelta =
        probs['W'] *
        (venuePitch.wicketFactor - 1.0) *
        (bowlerStyle === 'SPIN'
          ? venuePitch.spinMultiplier
          : venuePitch.paceMultiplier);
      probs['W'] += wicketDelta;
      probs['0'] -= wicketDelta * 0.5;
      probs['1'] -= wicketDelta * 0.5;
    }

    if (
      venuePitch.sixBoundaryFactor !== undefined &&
      venuePitch.sixBoundaryFactor < 1.0
    ) {
      const keptSixProb = probs['6'] * venuePitch.sixBoundaryFactor;
      const converted = Math.max(0, probs['6'] - keptSixProb);
      probs['6'] = keptSixProb;
      probs['2'] += converted * 0.6;
      probs['1'] += converted * 0.4;
    }
  }

  // Apply difficulty 50/50 edge shifts
  if (diff === 'CASUAL' && aiSide) {
    if (aiSide === 'BOWL') {
      probs['W'] -= 0.022;
      probs['0'] -= 0.032;
      probs['4'] += 0.028;
      probs['6'] += 0.014;
      probs['1'] += 0.012;
    } else {
      probs['W'] += 0.016;
      probs['0'] += 0.026;
      probs['4'] -= 0.022;
      probs['6'] -= 0.02;
    }
  } else if (diff === 'HARD' && aiSide) {
    if (aiSide === 'BOWL') {
      probs['W'] += 0.015;
      probs['0'] += 0.022;
      probs['4'] -= 0.019;
      probs['6'] -= 0.018;
    } else {
      probs['W'] -= 0.012;
      probs['0'] -= 0.016;
      probs['4'] += 0.015;
      probs['6'] += 0.013;
    }
  } else if (diff === 'HARDCORE' && aiSide) {
    if (aiSide === 'BOWL') {
      probs['W'] += 0.032;
      probs['0'] += 0.044;
      probs['4'] -= 0.04;
      probs['6'] -= 0.036;
    } else {
      probs['W'] -= 0.024;
      probs['0'] -= 0.04;
      probs['4'] += 0.034;
      probs['6'] += 0.03;
    }
  }

  // Step 4: Apply Role Mismatch Overrides
  if (isPureBatterBowling) {
    probs['W'] = Math.min(probs['W'], 0.012);
    probs['4'] += 0.1;
    probs['6'] += 0.08;
  }
  if (isPureBowlerBatting) {
    probs['W'] += 0.015 * Math.max(0, ballsFaced - 6);
  } else if (isLowerOrderFighter) {
    probs['W'] += 0.015 * Math.max(0, ballsFaced - 14);
    if (phase === 'DEATH') {
      probs['4'] += 0.03;
      probs['6'] += 0.02;
    }
  }

  // Step 5: Inject Active Rank Title Deltas
  for (const k of DELIVERY_OUTCOMES) {
    probs[k] +=
      (activeBatTitle.deltas[k] ?? 0) + (activeBowlTitle.deltas[k] ?? 0);
  }

  // Step 5B: Interactive Delivery Type (Discipline-Locked) Modifiers
  if (matchState.deliveryType) {
    const allOpts = [...PACE_DELIVERY_OPTIONS, ...SPIN_DELIVERY_OPTIONS];
    const opt = allOpts.find((o) => o.id === matchState.deliveryType);
    if (opt && opt.style === bowlerStyle) {
      const pitchMatchBoost =
        venuePitch && venuePitch[opt.preferredPitchAttr] >= 70 ? 1.45 : 1.0;
      probs['W'] += opt.wicketDelta * pitchMatchBoost;
      probs['0'] += opt.dotDelta * pitchMatchBoost;
      probs['4'] -= opt.boundarySuppress * 0.55 * pitchMatchBoost;
      probs['6'] -= opt.boundarySuppress * 0.45 * pitchMatchBoost;
    }
  }

  // Step 5C: Interactive Batting Shot Intent & SUPER HIT
  if (matchState.shotIntent) {
    const batSkillRatio = clamp((batProfile.BatBase - 35) / 55, 0, 1);
    const tailPenalty = isPureBowlerBatting ? 0.55 : isLowerOrderFighter ? 0.78 : 1.0;
    const timing = clamp(matchState.timingQuality ?? 0.62, 0.1, 1.0);
    const setBonus = (setMeter / 100) * 0.12;
    const intent = matchState.shotIntent;

    if (intent === 'DEFEND') {
      probs['0'] += 0.36;
      probs['1'] += 0.06;
      probs['4'] -= 0.08;
      probs['6'] -= 0.05;
      probs['W'] -= 0.035 + setBonus * 0.1;
    } else if (intent === 'SINGLE') {
      probs['1'] += 0.32 * tailPenalty + setBonus;
      probs['0'] -= 0.14;
      probs['2'] += 0.03;
      probs['4'] -= 0.04;
      probs['6'] -= 0.04;
      probs['W'] -= 0.02;
    } else if (intent === 'DOUBLE') {
      probs['2'] += 0.24 * tailPenalty + setBonus * 0.5;
      probs['1'] += 0.1;
      probs['0'] -= 0.14;
      probs['6'] -= 0.03;
      probs['W'] += isPureBowlerBatting ? 0.035 : -0.005;
    } else if (intent === 'FOUR') {
      const edge = (0.16 + batSkillRatio * 0.1 + setBonus) * tailPenalty * (0.65 + timing * 0.55);
      probs['4'] += edge;
      probs['0'] -= edge * 0.6;
      probs['1'] -= edge * 0.3;
      probs['W'] += (isPureBowlerBatting ? 0.09 : 0.025) * (1.25 - timing);
    } else if (intent === 'SIX') {
      const edge = (0.14 + batSkillRatio * 0.12 + setBonus) * tailPenalty * (0.55 + timing * 0.65);
      probs['6'] += edge;
      probs['0'] -= edge * 0.4;
      probs['1'] -= edge * 0.4;
      probs['W'] += (isPureBowlerBatting ? 0.16 : 0.045) * (1.35 - timing);
    } else if (intent === 'SUPER_HIT' || matchState.superHitActive) {
      // +45% boundary/six surge when SUPER HIT is triggered
      const superFourBoost = (probs['4'] * 0.45 + 0.1) * tailPenalty;
      const superSixBoost = (probs['6'] * 0.45 + 0.14) * tailPenalty;
      probs['4'] += superFourBoost;
      probs['6'] += superSixBoost;
      probs['0'] -= (superFourBoost + superSixBoost) * 0.55;
      probs['1'] -= (superFourBoost + superSixBoost) * 0.35;
      probs['W'] -= isPureBowlerBatting ? -0.04 : 0.015;
    }
  }

  // Step 6: Floor, Normalize & Sample
  for (const k of DELIVERY_OUTCOMES) {
    probs[k] = Math.max(probs[k], k === '3' ? 0.001 : 0.004);
  }

  if (isPureBatterBowling) {
    probs['W'] = Math.min(probs['W'], 0.012);
  }

  let total = DELIVERY_OUTCOMES.reduce((acc, k) => acc + probs[k], 0);
  for (const k of DELIVERY_OUTCOMES) {
    probs[k] = probs[k] / total;
  }

  // Guarantee Pure Batter P(W) <= 0.012 even post-normalization
  if (isPureBatterBowling && probs['W'] > 0.012) {
    const excess = probs['W'] - 0.012;
    probs['W'] = 0.012;
    const nonWicketTotal = 1 - (0.012 + excess);
    if (nonWicketTotal > 0) {
      for (const k of ['0', '1', '2', '3', '4', '6'] as const) {
        probs[k] += excess * (probs[k] / nonWicketTotal);
      }
    }
    total = DELIVERY_OUTCOMES.reduce((acc, k) => acc + probs[k], 0);
    for (const k of DELIVERY_OUTCOMES) {
      probs[k] = probs[k] / total;
    }
  }

  // Sample CDF using u in [0, 1)
  const u = clamp(rng(), 0, 0.999999999999);
  let cdf = 0;
  let outcome: DeliveryOutcome = 'W';
  for (const k of DELIVERY_OUTCOMES) {
    cdf += probs[k];
    if (u < cdf) {
      outcome = k;
      break;
    }
  }

  return {
    outcome,
    probabilities: probs,
    batProfile,
    bowlProfile,
    phase,
    M_pos,
    M_phase,
    BatEffective,
    BowlEffective,
    NetEdge,
    PitchModifier,
    PressureModifier,
    activeBatTitle,
    activeBowlTitle,
    flags: {
      isPureBatterBowling,
      isPureBowlerBatting,
      isLowerOrderFighter,
      isWicketkeeperBowlingBlocked,
    },
  };
}

export function computeDeliveryProbabilities(
  striker: EnginePlayerInput | Player,
  bowler: EnginePlayerInput | Player,
  matchState: MatchDeliveryContext,
): Omit<DeliveryResolution, 'outcome'> {
  const res = resolveDelivery(striker, bowler, matchState, () => 0.5);
  return {
    probabilities: res.probabilities,
    batProfile: res.batProfile,
    bowlProfile: res.bowlProfile,
    phase: res.phase,
    M_pos: res.M_pos,
    M_phase: res.M_phase,
    BatEffective: res.BatEffective,
    BowlEffective: res.BowlEffective,
    NetEdge: res.NetEdge,
    PitchModifier: res.PitchModifier,
    PressureModifier: res.PressureModifier,
    activeBatTitle: res.activeBatTitle,
    activeBowlTitle: res.activeBowlTitle,
    flags: res.flags,
  };
}

export type BowlingTypeCode = 'RF' | 'RMF' | 'OB' | 'LB' | 'SLA' | 'OS' | 'NO';

export interface BowlerTacticalProfile {
  accuracy: number;
  movementOrTurn: number;
  bowlingCode: BowlingTypeCode;
  isValidBowler: boolean;
  abilityTag: string | null;
}

export function getBowlerTacticalProfile(
  player: EnginePlayerInput | Player,
): BowlerTacticalProfile {
  const role = normalizeRole((player as EnginePlayerInput).ROLE ?? player.role);
  const officialTag = getOfficialAbilityTag(player)?.title ?? null;
  const stats = extractRawStats(player);

  if (role === 'WK' || (role === 'BAT' && stats.wickets < 8 && !player.bowlingStyle)) {
    return {
      accuracy: 0,
      movementOrTurn: 0,
      bowlingCode: 'NO',
      isValidBowler: false,
      abilityTag: officialTag,
    };
  }

  const bowlBase = calculateBowlerBaseScore(player);
  const style = inferBowlingStyle(player);
  const abLower = (player.abilities ?? []).join(' ').toLowerCase();
  const nameLower = player.name.toLowerCase();

  let accuracy = Math.round(
    clamp(bowlBase.B_ctrl * 0.52 + bowlBase.B_econ * 0.48, 35, 98),
  );
  let movementOrTurn = Math.round(
    clamp(bowlBase.B_wkt * 0.55 + bowlBase.B_ctrl * 0.45, 32, 98),
  );

  if (role === 'BAT') {
    accuracy = Math.round(clamp(accuracy * 0.65, 28, 62));
    movementOrTurn = Math.round(clamp(movementOrTurn * 0.62, 24, 58));
  }

  let bowlingCode: BowlingTypeCode = 'RMF';
  if (style === 'SPIN') {
    if (
      abLower.includes('leg') ||
      abLower.includes('googly') ||
      nameLower.includes('rashid') ||
      nameLower.includes('chahal') ||
      nameLower.includes('kuldeep') ||
      nameLower.includes('warne') ||
      nameLower.includes('hasaranga') ||
      nameLower.includes('bishnoi') ||
      nameLower.includes('zampa') ||
      nameLower.includes('noor')
    ) {
      bowlingCode = 'LB';
    } else if (
      abLower.includes('left-arm') ||
      nameLower.includes('jadeja') ||
      nameLower.includes('axar') ||
      nameLower.includes('krunal') ||
      nameLower.includes('santner')
    ) {
      bowlingCode = 'SLA';
    } else if (
      abLower.includes('off') ||
      abLower.includes('carrom') ||
      nameLower.includes('narine') ||
      nameLower.includes('ashwin') ||
      nameLower.includes('varun') ||
      nameLower.includes('maxwell') ||
      nameLower.includes('harbhajan') ||
      nameLower.includes('livingstone')
    ) {
      bowlingCode = 'OB';
    } else {
      bowlingCode = 'OS';
    }
  } else {
    const isExpressPace =
      abLower.includes('express') ||
      abLower.includes('speed') ||
      abLower.includes('yorker') ||
      movementOrTurn >= 76 ||
      nameLower.includes('bumrah') ||
      nameLower.includes('starc') ||
      nameLower.includes('archer') ||
      nameLower.includes('nortje') ||
      nameLower.includes('ferguson') ||
      nameLower.includes('mayank') ||
      nameLower.includes('rabada') ||
      nameLower.includes('shami') ||
      nameLower.includes('boult') ||
      nameLower.includes('malinga') ||
      nameLower.includes('steyn') ||
      nameLower.includes('siraj') ||
      nameLower.includes('cummins') ||
      nameLower.includes('hazlewood');
    bowlingCode = isExpressPace ? 'RF' : 'RMF';
  }

  return {
    accuracy,
    movementOrTurn,
    bowlingCode,
    isValidBowler: true,
    abilityTag: officialTag,
  };
}

export function computeDeliveryExecutionProbability(
  bowler: EnginePlayerInput | Player,
  striker: EnginePlayerInput | Player,
  deliveryType: DeliveryType,
  ctx: MatchDeliveryContext,
): number {
  const tac = getBowlerTacticalProfile(bowler);
  if (!tac.isValidBowler) return 20;

  const allOpts = [...PACE_DELIVERY_OPTIONS, ...SPIN_DELIVERY_OPTIONS];
  const opt = allOpts.find((o) => o.id === deliveryType);
  const pitch = ctx.pitch;
  const batBase = calculateBatterBaseScore(striker).BatBase;
  const bowlBase = calculateBowlerBaseScore(bowler).BowlBase;
  const { phase } = resolveMatchPhase(ctx.overNumber, ctx.maxOvers ?? 20);

  let score = 58 + (bowlBase - batBase) * 0.28 + (tac.accuracy - 60) * 0.25;
  if (opt && pitch) {
    const pitchAttr = pitch[opt.preferredPitchAttr] ?? 60;
    score += (pitchAttr - 60) * 0.35;
  }
  if (deliveryType === 'YORKER' && phase === 'DEATH') score += 9;
  if ((deliveryType === 'OUTSWINGER' || deliveryType === 'INSWINGER') && phase === 'PP') {
    score += 8;
  }
  if ((deliveryType === 'GOOGLY_DOOSRA' || deliveryType === 'CARROM_BALL') && phase === 'MID') {
    score += 7;
  }
  if (ctx.batterSetMeter !== undefined) {
    score -= (ctx.batterSetMeter - 25) * 0.14;
  }

  return Math.round(clamp(score, 18, 96));
}

export interface ShotIntentProbabilityReadout {
  intent: ShotIntent;
  hitProbabilityPct: number;
  wicketRiskPct: number;
  dotFallbackPct: number;
}

export function computeShotIntentHitProbabilities(
  striker: EnginePlayerInput | Player,
  bowler: EnginePlayerInput | Player,
  ctx: MatchDeliveryContext,
): ShotIntentProbabilityReadout[] {
  const intents: ShotIntent[] = [
    'DEFEND',
    'SINGLE',
    'DOUBLE',
    'FOUR',
    'SIX',
    'SUPER_HIT',
  ];

  return intents.map((intent) => {
    const res = resolveDelivery(
      striker,
      bowler,
      {
        ...ctx,
        shotIntent: intent,
        superHitActive: intent === 'SUPER_HIT',
      },
      () => 0.5,
    );
    const p = res.probabilities;
    let rawSuccess = 0.5;
    if (intent === 'DEFEND') {
      rawSuccess = p['0'] + p['1'] * 0.65;
    } else if (intent === 'SINGLE') {
      rawSuccess = p['1'] + p['2'] + p['4'] * 0.35;
    } else if (intent === 'DOUBLE') {
      rawSuccess = p['2'] + p['3'] + p['4'] * 0.5 + p['1'] * 0.22;
    } else if (intent === 'FOUR') {
      rawSuccess = p['4'] + p['6'] * 0.25;
    } else if (intent === 'SIX') {
      rawSuccess = p['6'];
    } else {
      rawSuccess = p['4'] + p['6'];
    }

    return {
      intent,
      hitProbabilityPct: Math.round(clamp(rawSuccess * 100, 4, 96)),
      wicketRiskPct: Math.round(clamp(p['W'] * 100, 1, 85)),
      dotFallbackPct: Math.round(clamp(p['0'] * 100, 2, 90)),
    };
  });
}
