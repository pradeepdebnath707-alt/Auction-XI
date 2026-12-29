import { DeliveryType, PitchProfile, ShotIntent } from './types';
import type { FielderPlacement, ShotPowerMode } from './interactiveMatchEngine';

export type TurfSurfaceId = 'HARD_TURF' | 'DRY_SPIN' | 'DAMP_SEAM' | 'BALANCED';

export type BatContactZone =
  | 'MIDDLE'
  | 'OUTER_EDGE'
  | 'INNER_EDGE'
  | 'TOE'
  | 'HIGH_BAT'
  | 'TOP_EDGE';

export type FielderActionStyle =
  | 'RUN_CLEAN'
  | 'SLIDE_STOP'
  | 'DIVE_SAVE'
  | 'DIVE_CATCH'
  | 'RELAY_THROW';

export interface TurfSurfaceProfile {
  id: TurfSurfaceId;
  label: string;
  /** Vertical coefficient of restitution on pitch impact (0.50 .. 0.80) */
  restitution: number;
  /** Lateral surface grip for spin/cutters (0.20 .. 0.90) */
  frictionGrip: number;
  /** Seam/swing lateral deviation multiplier */
  seamDeviationMult: number;
  /** Spin turn bite multiplier post-bounce */
  spinBiteMult: number;
  /** Outfield grass deceleration drag per meter/segment (higher = slower outfield) */
  outfieldDrag: number;
  /** Outfield bounce restitution (grass is softer than clay pitch strip) */
  outfieldRestitution: number;
  /** How fast ball skids off turf without losing pace (0.76 .. 0.96) */
  carryRetention: number;
  /** Match pitch dust color prefix for bounce particles */
  dustColorRgba: string;
  /** Skid mark dust color prefix for slides/dives */
  skidColorRgba: string;
}

export interface DeliveryFlightInput {
  pitch?: PitchProfile;
  deliveryType?: DeliveryType | null;
  bowlingAction?: 'FAST' | 'SPIN';
  speedKmh?: number;
  swingDirDeg?: number;
  targetX: number; // -1 (leg/off side normalized) .. 1
  targetY01: number; // 0 (yorker) .. 1 (bouncer)
  startX: number;
  startY: number;
  bounceX: number;
  bounceY: number;
  endX: number;
  endY: number;
  /** Normalized time when ball strikes the pitch (default ~0.62) */
  bounceT?: number;
}

export interface DeliveryFlightPoint {
  t: number; // 0..1
  x: number;
  y: number;
  heightZ: number;
  phase: 'PRE_BOUNCE' | 'BOUNCE' | 'POST_BOUNCE';
}

export interface DeliveryFlightResult {
  surface: TurfSurfaceProfile;
  bounceT: number;
  bounceX: number;
  bounceY: number;
  bounceHeightPx: number;
  swingPeakPx: number;
  lateralDeviationPx: number;
  skidSpeedRatio: number;
  points: DeliveryFlightPoint[];
  /** Helper to sample continuous interpolated position at any normalized flightT (0..1) */
  sampleAt: (flightT: number) => {
    x: number;
    y: number;
    heightZ: number;
    phase: 'PRE_BOUNCE' | 'BOUNCE' | 'POST_BOUNCE';
    lateralOffsetPx: number;
  };
}

export interface BatContactInput {
  pitch?: PitchProfile;
  powerMode: ShotPowerMode;
  timingQuality: number; // 0..1
  timingDeltaMs?: number; // negative = early, positive = late
  shotAngleDeg: number;
  deliverySpeedKmh?: number;
  deliveryType?: DeliveryType | null;
  bounceHeightPx?: number;
  batterPower?: number; // 0..100
  batterTiming?: number; // 0..100
  outcome?: string;
}

export interface BatContactResult {
  contactZone: BatContactZone;
  batSpeedKmh: number;
  bladeAngleDeg: number;
  exitVelocityKmh: number;
  launchAngleDeg: number;
  deflectionAngleDeg: number;
  sweetSpotScore: number; // 0..1
  followThroughIntensity: number; // 0.3..1.0
}

export interface OutfieldBouncePoint {
  t: number; // normalized progress 0..1 along shot path
  x: number; // normalized oval x (-1..1)
  y: number; // normalized oval y (-1..1)
  heightZ: number;
  restitutionScale: number;
}

export interface AiBatterShotEvaluationInput {
  pitch?: PitchProfile;
  deliverySpeedKmh: number;
  deliveryType: DeliveryType;
  targetX: number; // -1..1
  targetY01: number; // 0 (yorker) .. 1 (short/bouncer)
  fieldPlacements: FielderPlacement[];
  ballsRemaining?: number;
  requiredRunRate?: number;
  batterPower?: number; // 0..100
  batterTechnique?: number; // 0..100
  rng?: () => number;
}

export interface AiBatterShotEvaluation {
  shotIntent: ShotIntent;
  powerMode: ShotPowerMode;
  targetAngleDeg: number;
  gapWidthDeg: number;
  confidence: number; // 0..1
  reason: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  return a;
}

/**
 * Classifies any stadium PitchProfile into one of four physical turf surface archetypes
 * governing bounce restitution, seam/swing movement, spin bite, and outfield grass drag.
 */
export function resolveTurfSurfaceProfile(pitch?: PitchProfile): TurfSurfaceProfile {
  if (!pitch) {
    return {
      id: 'BALANCED',
      label: 'Balanced Turf',
      restitution: 0.64,
      frictionGrip: 0.5,
      seamDeviationMult: 1.0,
      spinBiteMult: 1.0,
      outfieldDrag: 0.048,
      outfieldRestitution: 0.42,
      carryRetention: 0.87,
      dustColorRgba: 'rgba(214, 192, 152, ',
      skidColorRgba: 'rgba(134, 239, 172, ',
    };
  }

  const pace = pitch.paceBounce ?? 60;
  const spin = pitch.spinTurn ?? 55;
  const flat = pitch.battingFlatness ?? 60;
  const outfield = pitch.outfieldSpeed ?? 70;
  const dew = Boolean(pitch.dewChasingBonus);

  // Outfield speed 0..100 -> grass drag 0.032 (lightning fast) .. 0.072 (heavy/lush)
  const outfieldDrag = clamp(0.076 - (outfield / 100) * 0.042, 0.032, 0.074);

  if (spin >= 68 && spin >= pace + 4) {
    return {
      id: 'DRY_SPIN',
      label: 'Dry Spinning Track',
      restitution: clamp(0.56 + (pace - 40) * 0.002, 0.52, 0.64),
      frictionGrip: clamp(0.76 + (spin - 68) * 0.004, 0.72, 0.92),
      seamDeviationMult: 0.88,
      spinBiteMult: clamp(1.32 + (spin - 68) * 0.012, 1.25, 1.68),
      outfieldDrag: clamp(outfieldDrag - 0.005, 0.03, 0.068),
      outfieldRestitution: 0.46,
      carryRetention: 0.82,
      dustColorRgba: 'rgba(219, 188, 134, ',
      skidColorRgba: 'rgba(202, 184, 146, ',
    };
  }

  if (dew || (pitch.pitchType === 'BOWLER_FRIENDLY' && pace >= 62 && spin < 66)) {
    return {
      id: 'DAMP_SEAM',
      label: 'Damp Seam Track',
      restitution: clamp(0.60 + (pace - 55) * 0.0022, 0.56, 0.68),
      frictionGrip: 0.58,
      seamDeviationMult: clamp(1.36 + (pace - 60) * 0.009, 1.25, 1.62),
      spinBiteMult: 0.92,
      outfieldDrag: clamp(outfieldDrag + 0.011, 0.044, 0.078),
      outfieldRestitution: 0.34,
      carryRetention: 0.89,
      dustColorRgba: 'rgba(176, 166, 140, ',
      skidColorRgba: 'rgba(110, 210, 148, ',
    };
  }

  if (pace >= 72 || (flat >= 76 && outfield >= 72)) {
    return {
      id: 'HARD_TURF',
      label: 'Hard Bounce Turf',
      restitution: clamp(0.73 + (pace - 70) * 0.0028, 0.70, 0.81),
      frictionGrip: 0.36,
      seamDeviationMult: 1.08,
      spinBiteMult: 0.78,
      outfieldDrag: clamp(outfieldDrag - 0.008, 0.028, 0.056),
      outfieldRestitution: 0.52,
      carryRetention: 0.94,
      dustColorRgba: 'rgba(232, 214, 178, ',
      skidColorRgba: 'rgba(167, 243, 208, ',
    };
  }

  return {
    id: 'BALANCED',
    label: 'Balanced Turf',
    restitution: clamp(0.62 + (pace - 55) * 0.002, 0.58, 0.7),
    frictionGrip: clamp(0.46 + (spin - 45) * 0.0035, 0.42, 0.62),
    seamDeviationMult: 1.0,
    spinBiteMult: clamp(0.95 + (spin - 50) * 0.008, 0.85, 1.15),
    outfieldDrag,
    outfieldRestitution: 0.42,
    carryRetention: 0.87,
    dustColorRgba: 'rgba(214, 192, 152, ',
    skidColorRgba: 'rgba(134, 239, 172, ',
  };
}

/**
 * Computes a multi-point delivery trajectory incorporating Magnus swing arc before pitching,
 * surface-dependent restitution bounce height, and post-bounce seam/spin lateral deviation.
 */
export function simulateDeliveryFlight(input: DeliveryFlightInput): DeliveryFlightResult {
  const surface = resolveTurfSurfaceProfile(input.pitch);
  const deliveryType = input.deliveryType ?? 'OUTSWINGER';
  const bowlingAction =
    input.bowlingAction ??
    (deliveryType === 'STOCK_SPIN' ||
    deliveryType === 'GOOGLY_DOOSRA' ||
    deliveryType === 'CARROM_BALL' ||
    deliveryType === 'ARM_BALL' ||
    deliveryType === 'FLIGHTED' ||
    deliveryType === 'FLAT_DART'
      ? 'SPIN'
      : 'FAST');

  const speedKmh = input.speedKmh ?? (bowlingAction === 'SPIN' ? 88 : 138);
  const swingDirRad = ((input.swingDirDeg ?? 0) * Math.PI) / 180;
  const bounceT = clamp(input.bounceT ?? (bowlingAction === 'SPIN' ? 0.64 : 0.60), 0.48, 0.74);

  // Magnus swing peaks around release-to-pitching for faster deliveries, especially on damp/swinging decks
  const speedSwingFactor = clamp((speedKmh - 75) / 70, 0.25, 1.15);
  const typeSwingMult =
    deliveryType === 'OUTSWINGER' || deliveryType === 'INSWINGER'
      ? 1.38
      : deliveryType === 'YORKER'
        ? 0.92
        : bowlingAction === 'SPIN'
          ? 0.68
          : 0.85;
  const swingPeakPx =
    Math.sin(swingDirRad) * 14.5 * speedSwingFactor * typeSwingMult * surface.seamDeviationMult;

  // Post-bounce deviation: seam kicks on DAMP_SEAM, spin rips sharply on DRY_SPIN
  let lateralDeviationPx = 0;
  if (bowlingAction === 'SPIN') {
    const turnDir =
      deliveryType === 'GOOGLY_DOOSRA'
        ? 1
        : deliveryType === 'ARM_BALL' || deliveryType === 'FLAT_DART'
          ? -0.45
          : -1;
    const carromMult = deliveryType === 'CARROM_BALL' ? 1.18 : deliveryType === 'FLIGHTED' ? 1.12 : 1;
    lateralDeviationPx = turnDir * carromMult * 12.5 * surface.spinBiteMult;
  } else {
    const seamSign =
      deliveryType === 'OUTSWINGER'
        ? 1
        : deliveryType === 'INSWINGER'
          ? -1
          : Math.sin(swingDirRad) >= 0
            ? 1
            : -1;
    const seamBase =
      deliveryType === 'OFF_CUTTER' || deliveryType === 'KNUCKLE_BALL'
        ? 8.8
        : deliveryType === 'OUTSWINGER' || deliveryType === 'INSWINGER'
          ? 7.2
          : deliveryType === 'BOUNCER'
            ? 5.4
            : 4.5;
    lateralDeviationPx = seamSign * seamBase * surface.seamDeviationMult;
  }

  // Height scaling: shorter balls (higher targetY01) bounce higher, magnified on HARD_TURF
  const lengthBounceFactor = 0.65 + clamp(input.targetY01, 0, 1) * 0.95;
  const preBounceArcPx = bowlingAction === 'SPIN' ? 24 : 15;
  const bounceHeightPx = clamp(
    (bowlingAction === 'SPIN' ? 11.5 : 13.5) *
      lengthBounceFactor *
      (surface.restitution / 0.64),
    7,
    24,
  );

  const skidSpeedRatio = clamp(
    surface.carryRetention *
      (deliveryType === 'OFF_CUTTER' || deliveryType === 'KNUCKLE_BALL' ? 0.82 : 1.0) *
      (bowlingAction === 'SPIN' ? 0.92 : 1.0),
    0.66,
    0.97,
  );

  const sampleAt = (rawT: number) => {
    const t = clamp(rawT, 0, 1);
    if (t < bounceT) {
      const u = t / bounceT;
      // Asymmetric Magnus curve: bends slightly stronger in second half of air flight
      const magnusCurve = Math.sin(Math.pow(u, 1.18) * Math.PI);
      const lat = swingPeakPx * magnusCurve;
      return {
        x: input.startX + (input.bounceX - input.startX) * u + lat,
        y: input.startY + (input.bounceY - input.startY) * u,
        heightZ: Math.sin(u * Math.PI) * preBounceArcPx,
        phase: 'PRE_BOUNCE' as const,
        lateralOffsetPx: lat,
      };
    }

    const u = (t - bounceT) / Math.max(0.01, 1 - bounceT);
    // Lateral kick off the deck curves sharply immediately post-bounce and then straightens toward bat
    const kickFactor = Math.sin(u * Math.PI * 0.72);
    const lat = lateralDeviationPx * kickFactor;
    const heightEnvelope = Math.sin(u * Math.PI) * bounceHeightPx;
    return {
      x: input.bounceX + (input.endX - input.bounceX) * u + lat,
      y: input.bounceY + (input.endY - input.bounceY) * u,
      heightZ: heightEnvelope,
      phase: u < 0.08 ? ('BOUNCE' as const) : ('POST_BOUNCE' as const),
      lateralOffsetPx: lat,
    };
  };

  // Sample 12 discrete multi-point waypoints along the flight path
  const points: DeliveryFlightPoint[] = [];
  const totalSamples = 12;
  for (let i = 0; i <= totalSamples; i++) {
    const t = i / totalSamples;
    const s = sampleAt(t);
    points.push({ t, x: s.x, y: s.y, heightZ: s.heightZ, phase: s.phase });
  }

  return {
    surface,
    bounceT,
    bounceX: input.bounceX,
    bounceY: input.bounceY,
    bounceHeightPx,
    swingPeakPx,
    lateralDeviationPx,
    skidSpeedRatio,
    points,
    sampleAt,
  };
}

/**
 * Evaluates micro-second bat-ball collision physics: bat speed, blade angle, contact zone,
 * exit velocity, launch angle, deflection angle, and follow-through intensity.
 */
export function resolveBatBallContact(input: BatContactInput): BatContactResult {
  const surface = resolveTurfSurfaceProfile(input.pitch);
  const timing = clamp(input.timingQuality, 0, 1);
  const deltaMs = input.timingDeltaMs ?? (timing > 0.72 ? 0 : (1 - timing) * 48);
  const batterPower = clamp(input.batterPower ?? 72, 30, 100);
  const deliverySpeed = clamp(input.deliverySpeedKmh ?? 132, 72, 158);
  const bounceH = clamp(input.bounceHeightPx ?? 12, 5, 26);

  const powerBaseBatSpeed =
    input.powerMode === 'LOFT' ? 114 : input.powerMode === 'DEFENSIVE' ? 54 : 94;
  const batSpeedKmh = clamp(
    powerBaseBatSpeed + (batterPower - 65) * 0.48 + timing * 14,
    40,
    144,
  );

  let contactZone: BatContactZone = 'MIDDLE';
  let deflectionAngleDeg = 0;
  let sweetSpotScore = timing;

  if (input.outcome === 'W' && input.powerMode !== 'DEFENSIVE' && timing < 0.56) {
    contactZone = deltaMs < 0 ? 'TOP_EDGE' : 'OUTER_EDGE';
    deflectionAngleDeg = deltaMs < 0 ? -18 : 26;
    sweetSpotScore = 0.22;
  } else if (timing >= 0.74) {
    contactZone = 'MIDDLE';
    deflectionAngleDeg = deltaMs * 0.14;
    sweetSpotScore = clamp(0.8 + (timing - 0.74) * 0.76, 0.8, 1.0);
  } else if (bounceH >= 19 && input.powerMode === 'LOFT') {
    contactZone = 'TOP_EDGE';
    deflectionAngleDeg = deltaMs >= 0 ? 18 : -16;
    sweetSpotScore = clamp(timing * 0.58, 0.2, 0.55);
  } else if (bounceH >= 17) {
    contactZone = 'HIGH_BAT';
    deflectionAngleDeg = deltaMs * 0.22;
    sweetSpotScore = clamp(timing * 0.72, 0.3, 0.68);
  } else if (bounceH <= 8 && timing < 0.62) {
    contactZone = 'TOE';
    deflectionAngleDeg = deltaMs * 0.18;
    sweetSpotScore = clamp(timing * 0.62, 0.24, 0.56);
  } else if (deltaMs > 18) {
    contactZone = 'OUTER_EDGE';
    deflectionAngleDeg = clamp(16 + deltaMs * 0.42, 16, 48);
    sweetSpotScore = clamp(timing * 0.55, 0.2, 0.55);
  } else if (deltaMs < -18) {
    contactZone = 'INNER_EDGE';
    deflectionAngleDeg = clamp(-16 + deltaMs * 0.42, -48, -16);
    sweetSpotScore = clamp(timing * 0.55, 0.2, 0.55);
  } else {
    contactZone = 'MIDDLE';
    deflectionAngleDeg = deltaMs * 0.16;
    sweetSpotScore = clamp(0.65 + timing * 0.25, 0.6, 0.9);
  }

  // COR coefficient drops drastically outside the sweet spot
  const corMult =
    contactZone === 'MIDDLE'
      ? 1.0
      : contactZone === 'HIGH_BAT'
        ? 0.78
        : contactZone === 'TOE'
          ? 0.64
          : contactZone === 'INNER_EDGE' || contactZone === 'OUTER_EDGE'
            ? 0.54
            : 0.46;

  // Combined restitution from bat speed + incoming ball momentum + pitch hardness carry
  const rawExitV =
    (batSpeedKmh * 0.76 + deliverySpeed * 0.46 * surface.carryRetention) * corMult;
  const exitVelocityKmh = clamp(
    input.outcome === '6'
      ? Math.max(rawExitV, 134)
      : input.outcome === '4'
        ? Math.max(rawExitV, 112)
        : input.powerMode === 'DEFENSIVE'
          ? Math.min(rawExitV, 62)
          : rawExitV,
    34,
    172,
  );

  // Blade angle: open face for late cuts/edges, closed face for drives/pulls
  const bladeAngleDeg = clamp(
    (input.powerMode === 'LOFT' ? -24 : input.powerMode === 'DEFENSIVE' ? 14 : -4) +
      deltaMs * 0.35,
    -38,
    38,
  );

  let launchAngleDeg =
    input.powerMode === 'LOFT'
      ? 28 + timing * 10
      : input.powerMode === 'DEFENSIVE'
        ? 4
        : 9 + timing * 5;
  if (contactZone === 'TOP_EDGE') launchAngleDeg = 46 + (1 - timing) * 18;
  else if (contactZone === 'TOE') launchAngleDeg = Math.min(launchAngleDeg, 7);
  else if (contactZone === 'OUTER_EDGE' || contactZone === 'INNER_EDGE') {
    launchAngleDeg = Math.max(12, launchAngleDeg * 0.85);
  }
  if (input.outcome === '6') launchAngleDeg = clamp(launchAngleDeg, 26, 40);

  const followThroughIntensity = clamp(
    (batSpeedKmh - 42) / 96 * (0.65 + sweetSpotScore * 0.35),
    0.28,
    1.0,
  );

  return {
    contactZone,
    batSpeedKmh: Math.round(batSpeedKmh),
    bladeAngleDeg: Math.round(bladeAngleDeg),
    exitVelocityKmh: Math.round(exitVelocityKmh),
    launchAngleDeg: Math.round(launchAngleDeg),
    deflectionAngleDeg: Math.round(deflectionAngleDeg),
    sweetSpotScore,
    followThroughIntensity,
  };
}

/**
 * Generates surface-damped multi-bounce outfield waypoints (replacing simple single quadratic ease-out).
 */
export function simulateOutfieldBounces(params: {
  startX: number;
  startY: number;
  landingX: number;
  landingY: number;
  peakHeight: number;
  pitch?: PitchProfile;
  isLofted?: boolean;
  isSix?: boolean;
  dewLevel?: number; // 0..1 lowers grass friction so ball skids faster
}): OutfieldBouncePoint[] {
  const { startX, startY, landingX, landingY, peakHeight, pitch, isLofted, isSix, dewLevel = 0 } = params;
  const surface = resolveTurfSurfaceProfile(pitch);

  if (isSix) {
    return [
      { t: 0, x: startX, y: startY, heightZ: 6, restitutionScale: 1 },
      { t: 0.5, x: (startX + landingX) * 0.5, y: (startY + landingY) * 0.5, heightZ: peakHeight, restitutionScale: 1 },
      { t: 1, x: landingX, y: landingY, heightZ: 2, restitutionScale: 0 },
    ];
  }

  const dx = landingX - startX;
  const dy = landingY - startY;
  const bounceT1 = isLofted ? 0.56 : 0.24;
  const bounceT2 = isLofted ? 0.78 : 0.52;
  const bounceT3 = isLofted ? 0.91 : 0.76;

  // Apply outfield grass drag adjusted by dew level (dew makes turf slicker)
  const effectiveDrag = clamp(surface.outfieldDrag * (1 - clamp(dewLevel, 0, 1) * 0.34), 0.02, 0.08);
  const dragCurve = (t: number) => {
    const exp = 1.6 + effectiveDrag * 14;
    return 1 - Math.pow(1 - clamp(t, 0, 1), exp);
  };

  const r1 = surface.outfieldRestitution;
  const r2 = r1 * surface.outfieldRestitution;

  return [
    { t: 0, x: startX, y: startY, heightZ: 4, restitutionScale: 1 },
    {
      t: bounceT1 * 0.5,
      x: startX + dx * dragCurve(bounceT1 * 0.5),
      y: startY + dy * dragCurve(bounceT1 * 0.5),
      heightZ: peakHeight,
      restitutionScale: 1,
    },
    {
      t: bounceT1,
      x: startX + dx * dragCurve(bounceT1),
      y: startY + dy * dragCurve(bounceT1),
      heightZ: 0,
      restitutionScale: r1,
    },
    {
      t: (bounceT1 + bounceT2) * 0.5,
      x: startX + dx * dragCurve((bounceT1 + bounceT2) * 0.5),
      y: startY + dy * dragCurve((bounceT1 + bounceT2) * 0.5),
      heightZ: Math.max(3, peakHeight * r1 * 0.72),
      restitutionScale: r1,
    },
    {
      t: bounceT2,
      x: startX + dx * dragCurve(bounceT2),
      y: startY + dy * dragCurve(bounceT2),
      heightZ: 0,
      restitutionScale: r2,
    },
    {
      t: bounceT3,
      x: startX + dx * dragCurve(bounceT3),
      y: startY + dy * dragCurve(bounceT3),
      heightZ: Math.max(1.5, peakHeight * r2 * 0.48),
      restitutionScale: r2 * 0.5,
    },
    { t: 1, x: landingX, y: landingY, heightZ: 0, restitutionScale: 0 },
  ];
}

/**
 * Context-aware AI batter shot evaluator: inspects bowler pace, line, length, pitch surface,
 * and live outfielder positions to find genuine open gaps and choose realistic shot intents.
 */
export function evaluateContextualAiBatterShot(
  input: AiBatterShotEvaluationInput,
): AiBatterShotEvaluation {
  const {
    pitch,
    deliverySpeedKmh,
    deliveryType,
    targetX,
    targetY01,
    fieldPlacements,
    ballsRemaining = 18,
    requiredRunRate = 8.5,
    batterPower = 74,
    batterTechnique = 74,
    rng = Math.random,
  } = input;

  const surface = resolveTurfSurfaceProfile(pitch);
  const outfielders = fieldPlacements.filter((f) => f.role === 'OUTFIELDER');

  // Scan 12 scoring sectors across the batting arc (-135° to +135°; 0° = straight down ground)
  const sectorAngles = [-130, -108, -86, -62, -38, -16, 16, 38, 62, 86, 108, 130];

  let bestAngle = 0;
  let bestScore = -999;
  let bestGapDeg = 32;

  for (const angDeg of sectorAngles) {
    const rad = (angDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);

    // Measure angular separation & boundary rider cover from active fielders
    let nearestDeg = 180;
    let boundaryBlocked = false;
    for (const f of outfielders) {
      const fAng = (Math.atan2(f.x, -f.y) * 180) / Math.PI;
      const sep = Math.abs(normalizeAngleDeg(fAng - angDeg));
      if (sep < nearestDeg) nearestDeg = sep;
      const dist = Math.hypot(f.x, f.y);
      if (dist > 0.68 && sep < 19) boundaryBlocked = true;
    }

    // Physical line suitability: wide off-side (targetX > 0.25) favours cover/point (+angles),
    // leg-side (targetX < -0.25) favours midwicket/square leg (-angles)
    const lineMatch =
      targetX > 0.25
        ? angDeg > 15 && angDeg < 120
          ? 18
          : -8
        : targetX < -0.25
          ? angDeg < -15 && angDeg > -120
            ? 18
            : -8
          : Math.abs(angDeg) < 60
            ? 12
            : 2;

    // Length suitability: bouncers (targetY01 >= 0.72) favor pull/hook/cut; yorkers favor straight drives/dig-out
    const lengthMatch =
      targetY01 >= 0.72
        ? Math.abs(angDeg) >= 72
          ? 20
          : -14
        : targetY01 <= 0.2
          ? Math.abs(angDeg) <= 44
            ? 16
            : -6
          : 6;

    // Surface adaptation: against turning balls on DRY_SPIN, favor sweeping/straight play with the spin
    const spinAdjust =
      surface.id === 'DRY_SPIN' &&
      (deliveryType === 'STOCK_SPIN' ||
        deliveryType === 'GOOGLY_DOOSRA' ||
        deliveryType === 'CARROM_BALL' ||
        deliveryType === 'FLIGHTED')
        ? Math.abs(angDeg) <= 75
          ? 9
          : -4
        : 0;

    // Subtle human unpredictability so AI never picks the identical shot blindly every ball
    const jitter = (rng() - 0.5) * 11;
    const score =
      nearestDeg * 1.15 -
      (boundaryBlocked ? 22 : 0) +
      lineMatch +
      lengthMatch +
      spinAdjust +
      jitter +
      (dx * 0 + dy * 0);

    if (score > bestScore) {
      bestScore = score;
      bestAngle = angDeg;
      bestGapDeg = nearestDeg;
    }
  }

  // Decide powerMode & shotIntent based on pressure, delivery length, pace & gap size
  const isYorker = targetY01 <= 0.16;
  const isBouncer = targetY01 >= 0.76;
  const isHighPace = deliverySpeedKmh >= 142;
  const highPressure = requiredRunRate >= 10.5 || ballsRemaining <= 6;

  let powerMode: ShotPowerMode = 'STROKE';
  let shotIntent: ShotIntent = 'SINGLE';
  let reason = 'Gap placement';

  if (isYorker && (isHighPace || surface.id === 'DAMP_SEAM') && !highPressure) {
    powerMode = 'DEFENSIVE';
    shotIntent = 'DEFEND';
    reason = 'Respecting rapid yorker';
  } else if (isBouncer && batterPower >= 70 && bestGapDeg >= 24) {
    powerMode = 'LOFT';
    shotIntent = 'SIX';
    reason = 'Hooking short ball into open gap';
  } else if (highPressure && batterPower >= 66) {
    powerMode = 'LOFT';
    shotIntent = 'SIX';
    reason = 'Clearing rope under run-rate pressure';
  } else if (bestGapDeg >= 30 && !isYorker && surface.id !== 'DAMP_SEAM') {
    powerMode = batterPower >= 82 && rng() < 0.52 ? 'LOFT' : 'STROKE';
    shotIntent = powerMode === 'LOFT' ? 'SIX' : 'FOUR';
    reason = 'Exploiting large outfield gap';
  } else if (surface.id === 'DRY_SPIN' && targetY01 >= 0.35 && targetY01 <= 0.65) {
    powerMode = 'STROKE';
    shotIntent = bestGapDeg >= 22 ? 'DOUBLE' : 'SINGLE';
    reason = 'Playing with turn on spinning deck';
  } else if (batterTechnique >= 78 && bestGapDeg < 18) {
    powerMode = 'DEFENSIVE';
    shotIntent = 'DEFEND';
    reason = 'Tight field, rotating strike safely';
  } else {
    powerMode = 'STROKE';
    shotIntent = bestGapDeg >= 24 ? 'DOUBLE' : 'SINGLE';
    reason = 'Piercing ring for controlled runs';
  }

  return {
    shotIntent,
    powerMode,
    targetAngleDeg: Math.round(bestAngle),
    gapWidthDeg: Math.round(bestGapDeg),
    confidence: clamp(0.42 + bestGapDeg / 70 + (batterTechnique - 60) * 0.005, 0.35, 0.96),
    reason,
  };
}

export interface KinematicInterceptionInput {
  fielderX: number;
  fielderY: number;
  targetX: number;
  targetY: number;
  exitVelocityKmh: number;
  dewLevel?: number; // 0..1 reduces ball friction & stretches pursuit arc
  fielderSpeed?: number; // normalized oval units per second (~0.36..0.52)
  reactionMs?: number;
}

export interface KinematicInterceptionResult {
  interceptX: number;
  interceptY: number;
  pursuitDistance: number;
  pursuitTimeMs: number;
  arcCurvature: number; // lateral pursuit arc curve toward ball line
  dewFrictionFactor: number;
  requiresDive: boolean;
  recommendedAction: FielderActionStyle;
}

/**
 * Kinematics-based fielder interception solver computing dew-aware pursuit arcs,
 * sprint interception time, and slide/dive thresholds from ball velocity & distance.
 */
export function solveKinematicInterception(
  input: KinematicInterceptionInput,
): KinematicInterceptionResult {
  const dew = clamp(input.dewLevel ?? 0, 0, 1);
  const dewFrictionFactor = clamp(1 - dew * 0.28, 0.68, 1.0);
  const baseSpeed = clamp(input.fielderSpeed ?? 0.42, 0.3, 0.58);
  const reactionMs = clamp(input.reactionMs ?? 150, 90, 260);

  // When dew is high, the ball skids slightly further along its radial line before stopping
  const skidBoost = 1 + dew * 0.045;
  const interceptX = clamp(input.targetX * skidBoost, -0.94, 0.94);
  const interceptY = clamp(input.targetY * skidBoost, -0.92, 0.88);
  const pursuitDistance = Math.hypot(interceptX - input.fielderX, interceptY - input.fielderY);

  // Sprinting toward a fast ball requires slightly curving pursuit arc to cut off boundary angle
  const velFactor = clamp(input.exitVelocityKmh / 120, 0.55, 1.4);
  const arcCurvature = clamp(pursuitDistance * 0.14 * velFactor, 0, 0.09);

  // Higher dew lowers traction slightly for sharp cuts, modestly extending pursuit time
  const effectiveSpeed = baseSpeed * (1 - dew * 0.06);
  const pursuitTimeMs = Math.round(reactionMs + (pursuitDistance / effectiveSpeed) * 1000);

  const reach = Math.hypot(interceptX, interceptY);
  const requiresDive = pursuitDistance > 0.32 || (reach > 0.72 && input.exitVelocityKmh >= 106);
  let recommendedAction: FielderActionStyle = 'RUN_CLEAN';
  if (pursuitDistance > 0.34 && input.exitVelocityKmh >= 102) {
    recommendedAction = 'DIVE_SAVE';
  } else if (reach >= 0.6 && pursuitDistance > 0.18) {
    recommendedAction = 'SLIDE_STOP';
  } else if (requiresDive) {
    recommendedAction = 'DIVE_SAVE';
  }

  return {
    interceptX,
    interceptY,
    pursuitDistance,
    pursuitTimeMs: clamp(pursuitTimeMs, 380, 2400),
    arcCurvature,
    dewFrictionFactor,
    requiresDive,
    recommendedAction,
  };
}

