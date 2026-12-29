import { DeliveryType, PitchProfile, Player } from './types';
import { MatchPhase } from './ballResolutionEngine';
import { DetectedMilestone } from './milestoneEngine';

export type BatterArchetype = 'ANCHOR' | 'AGGRESSOR' | 'FINISHER' | 'BALANCED';
export type BowlerArchetype = 'EXPRESS_PACE' | 'SWING_SEAM' | 'WRIST_SPIN' | 'FINGER_SPIN';

export type CelebrationKind = 'BAT_RAISE_50' | 'BAT_RAISE_100' | 'BALL_RAISE_3W';

export const CELEBRATION_DURATION_MS = 2600;
const CELEBRATION_RAMP_IN_MS = 350;
const CELEBRATION_RAMP_OUT_MS = 350;

export interface MatchChemistrySnapshot {
  /** Cumulative pitch abrasion from overs bowled (0..1) */
  wear: number;
  /** Surface/air moisture coupling to swing and ball grip (0..1) */
  moisture: number;
  /** Evening/chase dew factor lowering grass friction and spin grip (0..1) */
  dewLevel: number;
  /** Crosswind component in km/h (-18..+18) */
  windKmh: number;
  /** Ambient pitch temperature in Celsius (18..42) */
  temperatureC: number;
  /** Progressive dry crack line visibility for canvas rendering (0..0.42) */
  pitchCrackOpacity: number;
  /** Progressive popping-crease footmark opacity (0.24..0.62) */
  footmarkWearOpacity: number;
  /** Dew-aware outfield grass friction coefficient (higher = slows ball more) */
  ballFrictionCoef: number;
  /** Coupled swing multiplier derived from moisture + wind + temperature */
  swingBoostMult: number;
  /** Coupled spin turn multiplier derived from wear + dew */
  spinGripMult: number;
  /** Coupled pitch bounce multiplier derived from wear + moisture + temp */
  bounceFactor: number;
  /** Subtle outfield deceleration multiplier (dew makes grass slick/fast) */
  outfieldDragMult: number;
  /** Bowler workload fatigue (0..1) */
  bowlerFatigue: number;
  /** Batter running/innings fatigue (0..1) */
  batterFatigue: number;
}

export interface ArchetypeMatchupResult {
  phase: MatchPhase;
  batterArchetype: BatterArchetype;
  bowlerArchetype: BowlerArchetype;
  handednessAdvantage: 'BATTER' | 'BOWLER' | 'NEUTRAL';
  /** Multiplicative run-rate & boundary bias (0.86 .. 1.18) */
  runBiasMult: number;
  /** Multiplicative wicket chance bias (0.86 .. 1.22) */
  wicketBiasMult: number;
  /** Short readable broadcast descriptor */
  matchupLabel: string;
}

export interface DeliveryTelemetrySnapshot {
  speedKmh: number;
  rpm: number;
  turnOrDriftDeg: number;
  movementKind: 'Turn' | 'Drift' | 'Swing' | 'Seam';
  bounceVarianceCm: number;
  surfaceFriction: number;
  matchupTag: string;
}

export interface ActiveCelebrationState {
  dedupeKey: string;
  kind: CelebrationKind;
  role: 'STRIKER' | 'BOWLER';
  playerName: string;
  startedAt: number;
  durationMs: number;
}

export interface CelebrationPoseBlend {
  active: boolean;
  blend: number; // 0..1 smooth cubic-eased skeletal blend
  phase: 'RAMP_IN' | 'HOLD' | 'RAMP_OUT' | 'DONE';
  clothEnergy: number; // 0.35..1.35 dynamic wave amplitude multiplier
  shoulderTension: number; // 0..1 subtle trapezius/shoulder elevation
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function inferHandedness(player?: Partial<Player> | null): 'L' | 'R' {
  const raw = String(
    (player as { battingStyle?: string; hand?: string } | null)?.battingStyle ??
      (player as { hand?: string } | null)?.hand ??
      '',
  ).toLowerCase();
  if (raw.includes('left') || raw.includes('lhb') || raw.includes('la')) return 'L';
  // Deterministic fallback from player id so roster handedness stays stable ball-to-ball
  const id = player?.id ?? player?.name ?? 'p';
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return sum % 4 === 0 ? 'L' : 'R';
}

export function resolveBatterArchetype(player?: Partial<Player> | null): BatterArchetype {
  const pwr = player?.attributes?.boundaryHit ?? player?.ovr ?? 68;
  const tech = player?.attributes?.consistency ?? player?.ovr ?? 70;
  const strike = player?.attributes?.strikeTempo ?? player?.ovr ?? 70;
  if (pwr >= 82 && strike >= 76) return 'FINISHER';
  if (pwr >= 78 && pwr >= tech + 4) return 'AGGRESSOR';
  if (tech >= 78 && pwr <= 74) return 'ANCHOR';
  return 'BALANCED';
}

export function resolveBowlerArchetype(player?: Partial<Player> | null): BowlerArchetype {
  const style = String(player?.bowlingStyle ?? '').toUpperCase();
  const isSpin = style.includes('SPIN') || style.includes('ORTHODOX') || style.includes('BREAK');
  if (isSpin) {
    const id = player?.id ?? player?.name ?? '';
    let h = 0;
    for (let i = 0; i < id.length; i++) h += id.charCodeAt(i);
    return h % 3 === 0 ? 'WRIST_SPIN' : 'FINGER_SPIN';
  }
  const paceRating = player?.ovr ?? player?.hiddenEngine?.wicketAccuracy ?? 72;
  return paceRating >= 82 ? 'EXPRESS_PACE' : 'SWING_SEAM';
}

/**
 * Derives live real-life pitch chemistry from venue traits, innings progression,
 * dew window, crosswind, temperature, and athlete workload.
 */
export function computeMatchChemistry(params: {
  pitch?: PitchProfile | null;
  inningsNumber: number;
  oversCompleted: number;
  maxOvers?: number;
  bowlerOversBalls?: number;
  batterBallsFaced?: number;
}): MatchChemistrySnapshot {
  const {
    pitch,
    inningsNumber,
    oversCompleted,
    maxOvers = 20,
    bowlerOversBalls = 0,
    batterBallsFaced = 0,
  } = params;

  const spinTurn = pitch?.spinTurn ?? 55;
  const paceBounce = pitch?.paceBounce ?? 62;
  const flat = pitch?.battingFlatness ?? 62;
  const dewVenue = Boolean(pitch?.dewChasingBonus);

  // Wear progresses across both innings (second innings starts with first-innings wear retained)
  const totalGameOvers = (inningsNumber === 2 ? maxOvers : 0) + oversCompleted;
  const wearDenom = Math.max(12, maxOvers * 1.85);
  const rawWear = totalGameOvers / wearDenom;
  const wear = clamp(rawWear * (0.78 + (spinTurn / 100) * 0.42), 0.04, 0.96);

  // Dew rises gently during the 2nd innings, stronger at dew-prone coastal/night venues
  const dewLevel =
    inningsNumber === 2
      ? clamp((oversCompleted / Math.max(6, maxOvers * 0.72)) * (dewVenue ? 0.92 : 0.48), 0.06, 0.94)
      : clamp(dewVenue ? 0.14 : 0.05, 0, 0.25);

  const moisture = clamp(
    (pitch?.pitchType === 'BOWLER_FRIENDLY' && spinTurn < 64 ? 0.56 : 0.28) +
      dewLevel * 0.48 -
      wear * 0.18,
    0.1,
    0.92,
  );

  // Deterministic gentle crosswind wave tied to over progression (-16..+16 km/h)
  const windWave = Math.sin(totalGameOvers * 0.43 + (paceBounce * 0.07));
  const windKmh = Math.round(windWave * (10 + (pitch?.city?.length ?? 5) * 0.4) * 10) / 10;

  // Evening cool-down across innings (23°C to 34°C range)
  const baseTemp = spinTurn >= 70 ? 33 : paceBounce >= 76 ? 25 : 29;
  const temperatureC = Math.round((baseTemp - (inningsNumber === 2 ? 3.2 : 0) - (oversCompleted / Math.max(10, maxOvers)) * 1.8) * 10) / 10;

  // Subtle visual intensities for canvas (preserving locked stadium lighting)
  const pitchCrackOpacity = clamp((wear - 0.18) * (spinTurn >= 64 ? 0.52 : 0.34), 0, 0.42);
  const footmarkWearOpacity = clamp(0.26 + wear * 0.36, 0.24, 0.62);

  // Ball friction drops when outfield carries dew (skiddier faster grass)
  const baseFriction = clamp(0.84 - ((pitch?.outfieldSpeed ?? 70) / 100) * 0.28, 0.44, 0.88);
  const ballFrictionCoef = clamp(baseFriction * (1 - dewLevel * 0.32), 0.34, 0.88);
  const outfieldDragMult = clamp(1 - dewLevel * 0.24 + (1 - (flat / 100)) * 0.08, 0.72, 1.16);

  // Physical movement multipliers
  const swingBoostMult = clamp(
    0.92 + moisture * 0.32 + Math.abs(windKmh) * 0.008 - wear * 0.06,
    0.84,
    1.36,
  );
  const spinGripMult = clamp(
    0.88 + wear * 0.44 - dewLevel * 0.28 + (spinTurn - 55) * 0.004,
    0.68,
    1.48,
  );
  const bounceFactor = clamp(
    0.94 + (paceBounce - 60) * 0.004 - wear * 0.14 + (temperatureC - 26) * 0.004,
    0.78,
    1.18,
  );

  const bowlerFatigue = clamp(bowlerOversBalls / 30, 0, 0.85);
  const batterFatigue = clamp(batterBallsFaced / 55, 0, 0.78);

  return {
    wear,
    moisture,
    dewLevel,
    windKmh,
    temperatureC,
    pitchCrackOpacity,
    footmarkWearOpacity,
    ballFrictionCoef,
    swingBoostMult,
    spinGripMult,
    bounceFactor,
    outfieldDragMult,
    bowlerFatigue,
    batterFatigue,
  };
}

/**
 * Resolves phase-aware Player Archetype × Handedness × Chemistry matchup modifiers.
 */
export function resolveArchetypeMatchup(params: {
  batter?: Partial<Player> | null;
  bowler?: Partial<Player> | null;
  overNumber: number;
  maxOvers?: number;
  chemistry: MatchChemistrySnapshot;
}): ArchetypeMatchupResult {
  const { batter, bowler, overNumber, maxOvers = 20, chemistry } = params;
  const ppEnd = maxOvers <= 6 ? 2 : maxOvers <= 10 ? 3 : 6;
  const deathStart = maxOvers <= 6 ? 5 : maxOvers <= 10 ? 8 : 16;
  const phase: MatchPhase =
    overNumber < ppEnd ? 'PP' : overNumber >= deathStart ? 'DEATH' : 'MID';

  const batterArchetype = resolveBatterArchetype(batter);
  const bowlerArchetype = resolveBowlerArchetype(bowler);
  const batHand = inferHandedness(batter);
  const bowlHand = inferHandedness(bowler);

  let runBiasMult = 1.0;
  let wicketBiasMult = 1.0;
  let handednessAdvantage: 'BATTER' | 'BOWLER' | 'NEUTRAL' = 'NEUTRAL';
  let matchupLabel = 'Balanced';

  // Phase × Archetype coupling
  if (phase === 'PP') {
    if (bowlerArchetype === 'SWING_SEAM' && chemistry.moisture >= 0.42) {
      wicketBiasMult += 0.1;
      runBiasMult -= 0.06;
      matchupLabel = 'New-ball swing';
    } else if (batterArchetype === 'AGGRESSOR') {
      runBiasMult += 0.08;
      matchupLabel = 'Powerplay attack';
    }
  } else if (phase === 'MID') {
    if (
      (bowlerArchetype === 'WRIST_SPIN' || bowlerArchetype === 'FINGER_SPIN') &&
      chemistry.wear >= 0.34 &&
      chemistry.dewLevel < 0.55
    ) {
      wicketBiasMult += 0.09;
      runBiasMult -= 0.07;
      matchupLabel = 'Spin choke';
    } else if (batterArchetype === 'ANCHOR') {
      wicketBiasMult -= 0.08;
      matchupLabel = 'Anchor control';
    }
  } else {
    if (batterArchetype === 'FINISHER') {
      runBiasMult += 0.11;
      matchupLabel = 'Finisher window';
    } else if (bowlerArchetype === 'EXPRESS_PACE' && chemistry.bowlerFatigue < 0.65) {
      wicketBiasMult += 0.08;
      runBiasMult -= 0.05;
      matchupLabel = 'Death pace';
    }
  }

  // Handedness spin/angle matchups
  if (bowlerArchetype === 'FINGER_SPIN' && batHand !== bowlHand) {
    handednessAdvantage = 'BOWLER';
    wicketBiasMult += 0.05;
    runBiasMult -= 0.03;
  } else if (bowlerArchetype === 'WRIST_SPIN' && batHand === 'L') {
    handednessAdvantage = 'BATTER';
    runBiasMult += 0.04;
  }

  // Dew penalty for spinners trying to grip wet seam
  if (
    chemistry.dewLevel >= 0.55 &&
    (bowlerArchetype === 'FINGER_SPIN' || bowlerArchetype === 'WRIST_SPIN')
  ) {
    wicketBiasMult -= 0.07;
    runBiasMult += 0.06;
    matchupLabel = 'Wet ball dew';
  }

  return {
    phase,
    batterArchetype,
    bowlerArchetype,
    handednessAdvantage,
    runBiasMult: clamp(runBiasMult, 0.86, 1.18),
    wicketBiasMult: clamp(wicketBiasMult, 0.86, 1.22),
    matchupLabel,
  };
}

/**
 * Generates coupled live broadcast telemetry (velocity km/h, RPM, turn/drift deg, bounce variance cm)
 * from chemistry, delivery type, and bowler attributes.
 */
export function computeDeliveryTelemetry(params: {
  bowler?: Partial<Player> | null;
  deliveryType?: DeliveryType | null;
  chemistry: MatchChemistrySnapshot;
  matchupLabel?: string;
  baseSpeedKmh?: number;
}): DeliveryTelemetrySnapshot {
  const { bowler, deliveryType, chemistry, matchupLabel = 'Balanced', baseSpeedKmh } = params;
  const archetype = resolveBowlerArchetype(bowler);
  const isSpin = archetype === 'WRIST_SPIN' || archetype === 'FINGER_SPIN';
  const fatigueDrop = chemistry.bowlerFatigue * (isSpin ? 3.2 : 7.8);

  const rawSpeed =
    baseSpeedKmh ??
    (isSpin
      ? deliveryType === 'FLAT_DART'
        ? 98
        : deliveryType === 'FLIGHTED'
          ? 81
          : 89
      : archetype === 'EXPRESS_PACE'
        ? deliveryType === 'KNUCKLE_BALL'
          ? 122
          : deliveryType === 'OFF_CUTTER'
            ? 129
            : 145
        : deliveryType === 'OFF_CUTTER'
          ? 124
          : 136);

  const speedKmh = Math.round(clamp(rawSpeed - fatigueDrop, 74, 156) * 10) / 10;

  let rpm = 1480;
  let turnOrDriftDeg = 1.4;
  let movementKind: DeliveryTelemetrySnapshot['movementKind'] = 'Seam';

  if (isSpin) {
    const baseRpm = archetype === 'WRIST_SPIN' ? 2380 : 1960;
    const typeRpmMult =
      deliveryType === 'FLIGHTED'
        ? 1.12
        : deliveryType === 'CARROM_BALL'
          ? 1.08
          : deliveryType === 'FLAT_DART'
            ? 0.84
            : 1.0;
    rpm = Math.round(clamp(baseRpm * typeRpmMult * (0.94 + chemistry.spinGripMult * 0.14), 1200, 3150));
    turnOrDriftDeg =
      Math.round(clamp(2.4 * chemistry.spinGripMult + (archetype === 'WRIST_SPIN' ? 1.1 : 0.4), 0.6, 7.8) * 10) / 10;
    movementKind = deliveryType === 'ARM_BALL' || deliveryType === 'FLAT_DART' ? 'Drift' : 'Turn';
  } else {
    const isSwing = deliveryType === 'OUTSWINGER' || deliveryType === 'INSWINGER';
    const baseRpm = deliveryType === 'OFF_CUTTER' ? 1760 : isSwing ? 1420 : 1280;
    rpm = Math.round(baseRpm * (0.9 + chemistry.swingBoostMult * 0.12));
    turnOrDriftDeg =
      Math.round(clamp((isSwing ? 1.85 : 1.05) * chemistry.swingBoostMult, 0.3, 4.9) * 10) / 10;
    movementKind = isSwing ? 'Swing' : 'Seam';
  }

  // Bounce variance increases on cracked/worn decks and shifts positively on bouncy hard strips
  const bounceVarianceCm =
    Math.round(((chemistry.bounceFactor - 1) * 11 + chemistry.wear * (isSpin ? -2.2 : 1.4)) * 10) / 10;

  return {
    speedKmh,
    rpm,
    turnOrDriftDeg,
    movementKind,
    bounceVarianceCm,
    surfaceFriction: Math.round(chemistry.ballFrictionCoef * 100) / 100,
    matchupTag: matchupLabel,
  };
}

/**
 * Maps existing DetectedMilestone events onto 2.6-second athletic celebration kinematics.
 */
export function createCelebrationFromMilestone(
  milestone: DetectedMilestone | null | undefined,
  nowMs: number,
): ActiveCelebrationState | null {
  if (!milestone) return null;
  if (milestone.kind === 'FIFTY') {
    return {
      dedupeKey: milestone.dedupeKey,
      kind: 'BAT_RAISE_50',
      role: 'STRIKER',
      playerName: milestone.playerName,
      startedAt: nowMs,
      durationMs: CELEBRATION_DURATION_MS,
    };
  }
  if (milestone.kind === 'CENTURY') {
    return {
      dedupeKey: milestone.dedupeKey,
      kind: 'BAT_RAISE_100',
      role: 'STRIKER',
      playerName: milestone.playerName,
      startedAt: nowMs,
      durationMs: CELEBRATION_DURATION_MS,
    };
  }
  if (milestone.kind === 'THREE_WICKETS' || milestone.kind === 'FIVE_WICKETS') {
    return {
      dedupeKey: milestone.dedupeKey,
      kind: 'BALL_RAISE_3W',
      role: 'BOWLER',
      playerName: milestone.playerName,
      startedAt: nowMs,
      durationMs: CELEBRATION_DURATION_MS,
    };
  }
  return null;
}

/**
 * Computes smooth cubic-eased skeletal blend factor & cloth energy envelope
 * for milestone celebrations: 350ms ramp-in → 1900ms hold → 350ms ramp-out.
 */
export function evaluateCelebrationPoseBlend(
  celebration: ActiveCelebrationState | null | undefined,
  nowMs: number,
): CelebrationPoseBlend {
  if (!celebration) {
    return { active: false, blend: 0, phase: 'DONE', clothEnergy: 0.35, shoulderTension: 0 };
  }
  const elapsed = nowMs - celebration.startedAt;
  const dur = Math.max(1200, celebration.durationMs);
  if (elapsed < 0 || elapsed >= dur) {
    return { active: false, blend: 0, phase: 'DONE', clothEnergy: 0.35, shoulderTension: 0 };
  }

  if (elapsed < CELEBRATION_RAMP_IN_MS) {
    const b = easeInOutCubic(elapsed / CELEBRATION_RAMP_IN_MS);
    return {
      active: true,
      blend: b,
      phase: 'RAMP_IN',
      clothEnergy: 0.45 + b * 0.9,
      shoulderTension: b * 0.85,
    };
  }
  if (elapsed > dur - CELEBRATION_RAMP_OUT_MS) {
    const rem = dur - elapsed;
    const b = easeInOutCubic(rem / CELEBRATION_RAMP_OUT_MS);
    return {
      active: true,
      blend: b,
      phase: 'RAMP_OUT',
      clothEnergy: 0.45 + b * 0.72,
      shoulderTension: b * 0.8,
    };
  }

  const holdWave = Math.sin((elapsed - CELEBRATION_RAMP_IN_MS) * 0.0052);
  return {
    active: true,
    blend: 1,
    phase: 'HOLD',
    clothEnergy: 0.92 + Math.abs(holdWave) * 0.36,
    shoulderTension: 0.82 + holdWave * 0.14,
  };
}
