import {
  BowlingStyle,
  DeliveryType,
  PitchProfile,
  Player,
  ShotIntent,
} from './types';
import {
  DeliveryOutcome,
  calculateBatterBaseScore,
  calculateBowlerBaseScore,
  getAllowedDeliveriesForBowler,
  normalizeDifficulty,
} from './ballResolutionEngine';
import type { DifficultyLevel } from './types';
import {
  BatContactResult,
  FielderActionStyle,
  OutfieldBouncePoint,
  resolveBatBallContact,
  resolveTurfSurfaceProfile,
  simulateOutfieldBounces,
  solveKinematicInterception,
  TurfSurfaceId,
} from './cricketPhysicsEngine';

export {
  evaluateContextualAiBatterShot,
  resolveBatBallContact,
  resolveTurfSurfaceProfile,
  simulateDeliveryFlight,
  simulateOutfieldBounces,
  solveKinematicInterception,
} from './cricketPhysicsEngine';
export type {
  AiBatterShotEvaluation,
  AiBatterShotEvaluationInput,
  BatContactInput,
  BatContactResult,
  BatContactZone,
  DeliveryFlightInput,
  DeliveryFlightPoint,
  DeliveryFlightResult,
  FielderActionStyle,
  KinematicInterceptionInput,
  KinematicInterceptionResult,
  OutfieldBouncePoint,
  TurfSurfaceId,
  TurfSurfaceProfile,
} from './cricketPhysicsEngine';

export type FieldPresetId =
  | 'AGGRESSIVE_4'
  | 'BALANCED'
  | 'SPIN_CHOKE'
  | 'DEFENSIVE'
  | 'DEATH_OVERS'
  | 'POWERPLAY_SPIN';

export type ShotPowerMode = 'DEFENSIVE' | 'STROKE' | 'LOFT' | 'SUPER_HIT';
export type TimingZone = 'EARLY' | 'PERFECT' | 'LATE';
export type BowlerSide = 'OVER' | 'ROUND';
export type PitchTargetZone = 'YORKER' | 'FULL' | 'GOOD' | 'SHORT';

export interface FielderPlacement {
  id: string;
  label: string;
  /** Normalized oval X: -1 (leg-side boundary) to +1 (off-side boundary) */
  x: number;
  /** Normalized oval Y: -1 (straight/bowler boundary) to +1 (behind wicketkeeper) */
  y: number;
  role: 'BOWLER' | 'WK' | 'OUTFIELDER';
  inCircle: boolean;
}

export interface FieldPresetSpec {
  id: FieldPresetId;
  name: string;
  subtitle: string;
  /** 9 dynamic outfielders (WK & Bowler are always added by getFieldPlacements) */
  outfielders: ReadonlyArray<{
    id: string;
    label: string;
    x: number;
    y: number;
    inCircle: boolean;
  }>;
}

export const FIELD_PRESETS: readonly FieldPresetSpec[] = [
  {
    id: 'AGGRESSIVE_4',
    name: 'AGGRESSIVE 4',
    subtitle: '4 Catchers • Attacking Ring',
    outfielders: [
      { id: 'f1', label: '1st Slip', x: 0.14, y: 0.24, inCircle: true },
      { id: 'f2', label: 'Point', x: 0.44, y: 0.04, inCircle: true },
      { id: 'f3', label: 'Cover', x: 0.38, y: -0.25, inCircle: true },
      { id: 'f4', label: 'Mid-Off', x: 0.18, y: -0.44, inCircle: true },
      { id: 'f5', label: 'Mid-On', x: -0.18, y: -0.44, inCircle: true },
      { id: 'f6', label: 'Short Mid-Wkt', x: -0.34, y: -0.18, inCircle: true },
      { id: 'f7', label: 'Square Leg', x: -0.46, y: 0.06, inCircle: true },
      { id: 'f8', label: 'Third Man', x: 0.56, y: 0.62, inCircle: false },
      { id: 'f9', label: 'Deep Fine Leg', x: -0.54, y: 0.64, inCircle: false },
    ],
  },
  {
    id: 'BALANCED',
    name: 'BALANCED',
    subtitle: '5 Ring • 4 Boundary Patrol',
    outfielders: [
      { id: 'f1', label: 'Backward Point', x: 0.45, y: 0.14, inCircle: true },
      { id: 'f2', label: 'Extra Cover', x: 0.36, y: -0.26, inCircle: true },
      { id: 'f3', label: 'Mid-Off', x: 0.17, y: -0.44, inCircle: true },
      { id: 'f4', label: 'Mid-On', x: -0.18, y: -0.44, inCircle: true },
      { id: 'f5', label: 'Square Leg', x: -0.44, y: 0.06, inCircle: true },
      { id: 'f6', label: 'Deep Cover', x: 0.78, y: -0.36, inCircle: false },
      { id: 'f7', label: 'Long-On', x: -0.26, y: -0.84, inCircle: false },
      { id: 'f8', label: 'Deep Mid-Wkt', x: -0.76, y: -0.26, inCircle: false },
      { id: 'f9', label: 'Third Man', x: 0.56, y: 0.66, inCircle: false },
    ],
  },
  {
    id: 'SPIN_CHOKE',
    name: 'SPIN CHOKE',
    subtitle: 'Middle-Over Web • Boundary Traps',
    outfielders: [
      { id: 'f1', label: 'Short Point', x: 0.34, y: 0.08, inCircle: true },
      { id: 'f2', label: 'Short Cover', x: 0.30, y: -0.22, inCircle: true },
      { id: 'f3', label: 'Mid-Off', x: 0.16, y: -0.44, inCircle: true },
      { id: 'f4', label: 'Mid-On', x: -0.16, y: -0.44, inCircle: true },
      { id: 'f5', label: 'Short Mid-Wkt', x: -0.32, y: -0.18, inCircle: true },
      { id: 'f6', label: 'Deep Cover', x: 0.80, y: -0.34, inCircle: false },
      { id: 'f7', label: 'Long-Off', x: 0.24, y: -0.84, inCircle: false },
      { id: 'f8', label: 'Deep Mid-Wkt', x: -0.82, y: -0.22, inCircle: false },
      { id: 'f9', label: 'Deep Square', x: -0.84, y: 0.16, inCircle: false },
    ],
  },
  {
    id: 'DEFENSIVE',
    name: 'DEFENSIVE',
    subtitle: '5 Boundary Riders • Gap Lock',
    outfielders: [
      { id: 'f1', label: 'Point', x: 0.42, y: 0.04, inCircle: true },
      { id: 'f2', label: 'Cover', x: 0.34, y: -0.28, inCircle: true },
      { id: 'f3', label: 'Mid-Wicket', x: -0.36, y: -0.22, inCircle: true },
      { id: 'f4', label: 'Short Fine', x: -0.32, y: 0.34, inCircle: true },
      { id: 'f5', label: 'Deep Point', x: 0.86, y: 0.08, inCircle: false },
      { id: 'f6', label: 'Long-Off', x: 0.28, y: -0.84, inCircle: false },
      { id: 'f7', label: 'Long-On', x: -0.28, y: -0.84, inCircle: false },
      { id: 'f8', label: 'Deep Mid-Wkt', x: -0.82, y: -0.24, inCircle: false },
      { id: 'f9', label: 'Deep Fine Leg', x: -0.58, y: 0.64, inCircle: false },
    ],
  },
  {
    id: 'DEATH_OVERS',
    name: 'DEATH OVERS',
    subtitle: 'Yorker Shield • Straight Sweepers',
    outfielders: [
      { id: 'f1', label: 'Short Third', x: 0.34, y: 0.34, inCircle: true },
      { id: 'f2', label: 'Extra Cover', x: 0.38, y: -0.24, inCircle: true },
      { id: 'f3', label: 'Short Mid-Wkt', x: -0.35, y: -0.22, inCircle: true },
      { id: 'f4', label: 'Short Fine', x: -0.36, y: 0.30, inCircle: true },
      { id: 'f5', label: 'Deep Cover', x: 0.80, y: -0.34, inCircle: false },
      { id: 'f6', label: 'Long-Off', x: 0.24, y: -0.87, inCircle: false },
      { id: 'f7', label: 'Long-On', x: -0.24, y: -0.87, inCircle: false },
      { id: 'f8', label: 'Cow Corner', x: -0.74, y: -0.46, inCircle: false },
      { id: 'f9', label: 'Deep Square', x: -0.86, y: 0.14, inCircle: false },
    ],
  },
  {
    id: 'POWERPLAY_SPIN',
    name: 'POWERPLAY SPIN',
    subtitle: 'Slip & Catchers • Tight Ring',
    outfielders: [
      { id: 'f1', label: '1st Slip', x: 0.13, y: 0.23, inCircle: true },
      { id: 'f2', label: 'Short Cover', x: 0.32, y: -0.18, inCircle: true },
      { id: 'f3', label: 'Mid-Off', x: 0.16, y: -0.43, inCircle: true },
      { id: 'f4', label: 'Mid-On', x: -0.17, y: -0.43, inCircle: true },
      { id: 'f5', label: 'Short Mid-Wkt', x: -0.31, y: -0.16, inCircle: true },
      { id: 'f6', label: 'Square Leg', x: -0.43, y: 0.08, inCircle: true },
      { id: 'f7', label: 'Backward Point', x: 0.44, y: 0.12, inCircle: true },
      { id: 'f8', label: 'Long-On', x: -0.26, y: -0.84, inCircle: false },
      { id: 'f9', label: 'Deep Cover', x: 0.78, y: -0.32, inCircle: false },
    ],
  },
] as const;

export function getFieldPreset(id: FieldPresetId): FieldPresetSpec {
  return FIELD_PRESETS.find((p) => p.id === id) ?? FIELD_PRESETS[1];
}

export function cycleFieldPreset(
  currentId: FieldPresetId,
  direction: -1 | 1,
): FieldPresetSpec {
  const idx = FIELD_PRESETS.findIndex((p) => p.id === currentId);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextIdx =
    (safeIdx + direction + FIELD_PRESETS.length) % FIELD_PRESETS.length;
  return FIELD_PRESETS[nextIdx];
}

export function getFieldPlacements(
  presetId: FieldPresetId,
  bowlerSide: BowlerSide = 'OVER',
  overridePlacements?: FielderPlacement[] | null,
): FielderPlacement[] {
  const bowlerX = bowlerSide === 'OVER' ? -0.045 : 0.045;
  if (overridePlacements && overridePlacements.length === 11) {
    return overridePlacements.map((f) =>
      f.role === 'BOWLER' ? { ...f, x: bowlerX } : { ...f },
    );
  }
  const preset = getFieldPreset(presetId);
  return [
    {
      id: 'bowler',
      label: 'Bowler',
      x: bowlerX,
      y: -0.24,
      role: 'BOWLER',
      inCircle: true,
    },
    {
      id: 'wk',
      label: 'Keeper',
      x: 0.0,
      y: 0.25,
      role: 'WK',
      inCircle: true,
    },
    ...preset.outfielders.map((f) => ({
      ...f,
      role: 'OUTFIELDER' as const,
    })),
  ];
}

export interface ShotDirectionSector {
  id: string;
  label: string;
  shortLabel: string;
  /** Angle in degrees: 0 = straight toward bowler (-Y), 90 = Point (+X), 180 = Fine Leg (+Y), 270 = Mid-Wicket (-X) */
  angleDeg: number;
}

export const SHOT_DIRECTION_SECTORS: readonly ShotDirectionSector[] = [
  { id: 'STRAIGHT', label: 'Straight', shortLabel: 'STR', angleDeg: 0 },
  { id: 'COVER', label: 'Cover', shortLabel: 'COV', angleDeg: 45 },
  { id: 'POINT', label: 'Point', shortLabel: 'PNT', angleDeg: 90 },
  { id: 'THIRD_MAN', label: 'Third Man', shortLabel: '3RD', angleDeg: 135 },
  { id: 'FINE_LEG', label: 'Fine Leg', shortLabel: 'FIN', angleDeg: 180 },
  { id: 'SQUARE_LEG', label: 'Square Leg', shortLabel: 'SQR', angleDeg: 225 },
  { id: 'MID_WICKET', label: 'Mid-Wicket', shortLabel: 'MID', angleDeg: 270 },
  { id: 'LONG_ON', label: 'Long-On', shortLabel: 'LON', angleDeg: 315 },
] as const;

export function normalizeAngleDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function angleFromVector(dx: number, dy: number): number {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 0;
  // Screen dy < 0 is Straight (0 deg), dx > 0 is Point (90 deg)
  const rad = Math.atan2(dx, -dy);
  return normalizeAngleDeg((rad * 180) / Math.PI);
}

export function resolveShotSector(angleDeg: number): ShotDirectionSector {
  const norm = normalizeAngleDeg(angleDeg);
  let best = SHOT_DIRECTION_SECTORS[0];
  let bestDiff = 999;
  for (const s of SHOT_DIRECTION_SECTORS) {
    const raw = Math.abs(norm - s.angleDeg);
    const diff = Math.min(raw, 360 - raw);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = s;
    }
  }
  return best;
}

export function getTimingSweetSpotHalfWidth(
  difficulty?: DifficultyLevel,
  isFreeHit = false,
): number {
  const norm = normalizeDifficulty(difficulty);
  const base =
    norm === 'CASUAL'
      ? 0.175
      : norm === 'HARD'
        ? 0.125
        : norm === 'HARDCORE'
          ? 0.105
          : 0.14; // PRO default
  return isFreeHit ? Math.min(0.24, base * 1.22) : base;
}

export function evaluateTimingZone(
  timingPos01: number,
  difficulty?: DifficultyLevel,
  isFreeHit = false,
): {
  zone: TimingZone;
  quality: number;
  label: string;
} {
  const clamped = Math.max(0, Math.min(1, timingPos01));
  const dist = Math.abs(clamped - 0.5);
  const sweetHalf = getTimingSweetSpotHalfWidth(difficulty, isFreeHit);
  if (dist <= sweetHalf) {
    const quality = Math.max(0.84, Math.min(1, 1 - (dist / sweetHalf) * 0.154));
    return { zone: 'PERFECT', quality, label: 'PERFECT!' };
  }
  if (clamped < 0.5) {
    const quality = Math.max(0.18, 0.78 - (dist - sweetHalf) * 1.65);
    return { zone: 'EARLY', quality, label: 'EARLY' };
  }
  const quality = Math.max(0.18, 0.78 - (dist - sweetHalf) * 1.65);
  return { zone: 'LATE', quality, label: 'LATE' };
}

/**
 * Computes how open the field is at `shotAngleDeg` (0 = Straight, 90 = Point, 180 = Fine, 270 = Mid-Wicket).
 * Returns 0.15 (tightly guarded) to 1.0 (wide open gap).
 */
export function computeFieldGapScore(
  shotAngleDeg: number,
  presetId: FieldPresetId,
  overridePlacements?: FielderPlacement[] | null,
): number {
  const outfielders =
    overridePlacements && overridePlacements.length >= 9
      ? overridePlacements.filter((f) => f.role === 'OUTFIELDER')
      : getFieldPreset(presetId).outfielders;
  const rad = (normalizeAngleDeg(shotAngleDeg) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = -Math.cos(rad);

  let minAngularDist = Math.PI;
  for (const f of outfielders) {
    const len = Math.hypot(f.x, f.y);
    if (len < 0.05) continue;
    const dot = Math.max(-1, Math.min(1, (f.x / len) * dirX + (f.y / len) * dirY));
    const ang = Math.acos(dot);
    if (ang < minAngularDist) minAngularDist = ang;
  }

  // 0 rad -> 0.15, >= 0.45 rad (~26 deg) -> 1.0
  return Math.max(0.15, Math.min(1, 0.15 + (minAngularDist / 0.45) * 0.85));
}

export interface BattingControlMapping {
  shotIntent: ShotIntent;
  timingZone: TimingZone;
  timingQuality: number;
  loftScale: number;
  gapScore: number;
  sector: ShotDirectionSector;
}

export function mapBattingControlsToEngine(params: {
  powerMode: ShotPowerMode;
  timingPos01: number;
  shotAngleDeg: number;
  creaseOffset: number; // -1 (leg) .. +1 (off)
  batter?: Player | { name: string; role?: string; attributes?: Player['attributes']; ovr?: number } | null;
  fieldPresetId?: FieldPresetId;
  superHitAvailable?: boolean;
  difficulty?: DifficultyLevel;
  isFreeHit?: boolean;
}): BattingControlMapping {
  const {
    powerMode,
    timingPos01,
    shotAngleDeg,
    creaseOffset,
    batter,
    fieldPresetId = 'BALANCED',
    superHitAvailable = false,
    difficulty = 'PRO',
    isFreeHit = false,
  } = params;

  const timing = evaluateTimingZone(timingPos01, difficulty, isFreeHit);
  const sector = resolveShotSector(shotAngleDeg);
  const gapScore = computeFieldGapScore(shotAngleDeg, fieldPresetId);

  // Crease offset bonus when backing away to open off-side or stepping inside leg-side
  const rad = (normalizeAngleDeg(shotAngleDeg) * Math.PI) / 180;
  const offShot = Math.sin(rad); // +1 off-side, -1 leg-side
  const roomAligned =
    (creaseOffset < -0.2 && offShot > 0.2) || (creaseOffset > 0.2 && offShot < -0.2)
      ? 0.06
      : 0;

  const batBase = batter
    ? calculateBatterBaseScore(batter as Player).BatBase
    : 65;
  const boundaryHit =
    batter && 'attributes' in batter && batter.attributes
      ? batter.attributes.boundaryHit
      : batBase;
  const batterPower = Math.max(0.6, Math.min(1.45, 0.72 + (boundaryHit - 45) / 110));

  const effectiveTiming = Math.max(
    0.15,
    Math.min(1, timing.quality * (0.86 + gapScore * 0.22) + roomAligned),
  );

  let shotIntent: ShotIntent = 'SINGLE';
  let loftScale = 0.22;

  if (powerMode === 'DEFENSIVE') {
    shotIntent = 'DEFEND';
    loftScale = 0.05;
  } else if (powerMode === 'STROKE') {
    if (timing.zone === 'PERFECT' && gapScore >= 0.62) {
      shotIntent = 'FOUR';
    } else if (timing.zone === 'PERFECT' || gapScore >= 0.55) {
      shotIntent = 'DOUBLE';
    } else {
      shotIntent = 'SINGLE';
    }
    loftScale = 0.28 * batterPower;
  } else if (powerMode === 'LOFT') {
    shotIntent = 'SIX';
    const fhBoost = isFreeHit ? 1.18 : 1.0;
    loftScale = Math.min(1.62, 0.95 * batterPower * fhBoost * (0.75 + timing.quality * 0.35));
  } else {
    shotIntent = superHitAvailable ? 'SUPER_HIT' : 'SIX';
    loftScale = Math.min(1.65, 1.18 * batterPower * (isFreeHit ? 1.12 : 1.0));
  }

  return {
    shotIntent,
    timingZone: timing.zone,
    timingQuality: effectiveTiming,
    loftScale,
    gapScore,
    sector,
  };
}

export interface BowlingControlMapping {
  deliveryType: DeliveryType;
  targetZone: PitchTargetZone;
  speedKmh: number;
  accuracyQuality: number; // 0.2 .. 1.0
  speedZone?: 'SLOW' | 'OPTIMAL' | 'OVERCOOK';
  style: BowlingStyle;
  swingLabel: string;
}

export function resolvePitchTargetZone(targetY01: number): PitchTargetZone {
  const y = Math.max(0, Math.min(1, targetY01));
  if (y < 0.22) return 'YORKER';
  if (y < 0.48) return 'FULL';
  if (y < 0.78) return 'GOOD';
  return 'SHORT';
}

export function computeBowlingSpeedometerReading(params: {
  needlePos01: number; // 0 = bottom slow, 0.5..0.75 = sweet spot fast/accurate, 1 = red overcook
  style: BowlingStyle;
  bowler?: Player | null;
}): {
  speedKmh: number;
  accuracyQuality: number;
  zone: 'SLOW' | 'OPTIMAL' | 'OVERCOOK';
} {
  const { needlePos01, style, bowler } = params;
  const pos = Math.max(0, Math.min(1, needlePos01));
  const bowlProfile = bowler ? calculateBowlerBaseScore(bowler) : null;
  const paceSkill = bowlProfile ? (bowlProfile.B_wkt + bowlProfile.B_ctrl) * 0.5 : 68;

  if (style === 'PACE') {
    const minKmh = 114 + (paceSkill - 55) * 0.12;
    const maxKmh = 148 + (paceSkill - 55) * 0.16;
    const speedKmh = Math.round(minKmh + pos * (maxKmh - minKmh));
    if (pos >= 0.44 && pos <= 0.78) {
      return {
        speedKmh,
        accuracyQuality: Math.min(1, 0.86 + (1 - Math.abs(pos - 0.61) / 0.17) * 0.14),
        zone: 'OPTIMAL',
      };
    }
    if (pos > 0.78) {
      return {
        speedKmh,
        accuracyQuality: Math.max(0.28, 0.72 - (pos - 0.78) * 1.8),
        zone: 'OVERCOOK',
      };
    }
    return {
      speedKmh,
      accuracyQuality: Math.max(0.42, 0.55 + pos * 0.65),
      zone: 'SLOW',
    };
  }

  // Spin
  const minKmh = 74;
  const maxKmh = 98 + (paceSkill - 55) * 0.08;
  const speedKmh = Math.round(minKmh + pos * (maxKmh - minKmh));
  if (pos >= 0.38 && pos <= 0.74) {
    return {
      speedKmh,
      accuracyQuality: Math.min(1, 0.86 + (1 - Math.abs(pos - 0.56) / 0.18) * 0.14),
      zone: 'OPTIMAL',
    };
  }
  if (pos > 0.74) {
    return {
      speedKmh,
      accuracyQuality: Math.max(0.32, 0.74 - (pos - 0.74) * 1.5),
      zone: 'OVERCOOK',
    };
  }
  return {
    speedKmh,
    accuracyQuality: Math.max(0.46, 0.58 + pos * 0.65),
    zone: 'SLOW',
  };
}

export function mapBowlingControlsToEngine(params: {
  bowler?: Player | { name: string; bowlingStyle?: BowlingStyle; abilities?: string[] } | null;
  targetX: number; // -1 (leg) .. +1 (off)
  targetY01: number; // 0 (yorker) .. 1 (bouncer/short)
  swingAngleDeg: number; // 8-way wheel
  needlePos01: number;
  selectedDelivery?: DeliveryType | null;
}): BowlingControlMapping {
  const {
    bowler,
    targetX,
    targetY01,
    swingAngleDeg,
    needlePos01,
    selectedDelivery,
  } = params;

  const allowed = getAllowedDeliveriesForBowler(
    bowler ?? { name: 'Bowler', abilities: [] },
  );
  const style: BowlingStyle = allowed[0]?.style ?? 'PACE';
  const targetZone = resolvePitchTargetZone(targetY01);
  const speedInfo = computeBowlingSpeedometerReading({
    needlePos01,
    style,
    bowler: bowler && 'id' in bowler ? (bowler as Player) : null,
  });

  const normDeg = normalizeAngleDeg(swingAngleDeg);
  const lateralX = Math.sin((normDeg * Math.PI) / 180); // +ve off-side movement, -ve leg-side movement

  let deliveryType: DeliveryType = selectedDelivery ?? allowed[0].id;
  let swingLabel = allowed[0].shortLabel;

  if (style === 'PACE') {
    if (targetZone === 'YORKER') {
      deliveryType = 'YORKER';
      swingLabel = 'Yorker';
    } else if (targetZone === 'SHORT') {
      deliveryType = 'BOUNCER';
      swingLabel = 'Bouncer';
    } else if (speedInfo.zone === 'SLOW') {
      deliveryType = Math.abs(lateralX) > 0.35 ? 'OFF_CUTTER' : 'KNUCKLE_BALL';
      swingLabel = deliveryType === 'OFF_CUTTER' ? 'Off-Cutter' : 'Knuckle Ball';
    } else if (lateralX >= 0.2 || targetX > 0.22) {
      deliveryType = 'OUTSWINGER';
      swingLabel = 'Outswing';
    } else {
      deliveryType = 'INSWINGER';
      swingLabel = 'Inswing';
    }
  } else {
    if (targetZone === 'YORKER' || targetZone === 'FULL') {
      deliveryType = speedInfo.zone === 'OVERCOOK' ? 'FLAT_DART' : 'FLIGHTED';
      swingLabel = deliveryType === 'FLAT_DART' ? 'Flat Dart' : 'Flighted';
    } else if (lateralX > 0.38) {
      deliveryType = 'GOOGLY_DOOSRA';
      swingLabel = 'Googly / Doosra';
    } else if (lateralX < -0.38) {
      deliveryType = 'STOCK_SPIN';
      swingLabel = 'Sharp Turn';
    } else if (Math.abs(lateralX) <= 0.25) {
      deliveryType = 'ARM_BALL';
      swingLabel = 'Arm Ball';
    } else {
      deliveryType = 'CARROM_BALL';
      swingLabel = 'Carrom Ball';
    }
  }

  return {
    deliveryType,
    targetZone,
    speedKmh: speedInfo.speedKmh,
    accuracyQuality: speedInfo.accuracyQuality,
    speedZone: speedInfo.zone,
    style,
    swingLabel,
  };
}

export interface BallPlayPhysicsPlan {
  kind:
    | 'WICKET_STUMPS'
    | 'WICKET_CAUGHT'
    | 'SIX'
    | 'FOUR'
    | 'OUTFIELD'
    | 'INFIELD_DOT';
  shotAngleDeg: number;
  landingX: number;
  landingY: number;
  peakHeight: number;
  chaseDurationMs: number;
  interceptFielderIdx: number; // 0..8 inside preset.outfielders
  interceptX: number;
  interceptY: number;
  fielderDive: boolean;
  throwTimeMs: number;
  naturalRuns: 0 | 1 | 2 | 3 | 4 | 6;
  allowsRunningHud: boolean;
  /** Optional v1.3.00+ physical realism metadata (backward-compatible) */
  surfaceId?: TurfSurfaceId;
  contact?: BatContactResult;
  bouncePoints?: OutfieldBouncePoint[];
  fielderAction?: FielderActionStyle;
  relayFielderIdx?: number | null;
  relayPoint?: { x: number; y: number } | null;
  exitVelocityKmh?: number;
  pursuitArcCurvature?: number;
}

function findBestRelayFielder(
  outfielders: ReadonlyArray<{ x: number; y: number }>,
  interceptIdx: number,
  interceptX: number,
  interceptY: number,
): { idx: number; point: { x: number; y: number } } | null {
  const throwDistToStumps = Math.hypot(interceptX, 0.24 - interceptY);
  if (throwDistToStumps < 0.72) return null;

  let bestIdx = -1;
  let bestScore = 999;
  outfielders.forEach((f, idx) => {
    if (idx === interceptIdx) return;
    const distFromFielderToStumps = Math.hypot(f.x, 0.24 - f.y);
    // Ideal cutoff fielder stands inside the 30-yard / mid-outfield ring along the throw corridor
    if (distFromFielderToStumps < 0.22 || distFromFielderToStumps > throwDistToStumps * 0.78) {
      return;
    }
    const leg1 = Math.hypot(f.x - interceptX, f.y - interceptY);
    const totalPath = leg1 + distFromFielderToStumps;
    const detourPenalty = totalPath - throwDistToStumps;
    if (detourPenalty > 0.22) return;
    // Prefer midpoint relay roughly 45–55% back from the boundary
    const midScore = Math.abs(leg1 / throwDistToStumps - 0.5) + detourPenalty * 1.4;
    if (midScore < bestScore) {
      bestScore = midScore;
      bestIdx = idx;
    }
  });

  if (bestIdx === -1) return null;
  const rf = outfielders[bestIdx];
  return { idx: bestIdx, point: { x: rf.x, y: rf.y } };
}

export function simulateBallTrajectoryAndFielding(params: {
  outcome: DeliveryOutcome;
  shotAngleDeg: number;
  powerMode: ShotPowerMode;
  timingQuality: number;
  presetId: FieldPresetId;
  pitch?: PitchProfile;
  dewLevel?: number;
  overridePlacements?: FielderPlacement[] | null;
  rng?: () => number;
}): BallPlayPhysicsPlan {
  const {
    outcome,
    shotAngleDeg,
    powerMode,
    timingQuality,
    presetId,
    pitch,
    dewLevel = 0,
    overridePlacements,
    rng = Math.random,
  } = params;
  const surface = resolveTurfSurfaceProfile(pitch);
  const outfieldersList =
    overridePlacements && overridePlacements.length >= 9
      ? overridePlacements.filter((f) => f.role === 'OUTFIELDER')
      : getFieldPreset(presetId).outfielders;
  const preset = { outfielders: outfieldersList };
  const normAngle = normalizeAngleDeg(shotAngleDeg);

  // Micro-contact physics drives real dispersion, bat speed, exit velocity, and launch arc
  const contact = resolveBatBallContact({
    pitch,
    powerMode,
    timingQuality,
    shotAngleDeg: normAngle,
    outcome,
  });
  const jitter = (rng() - 0.5) * (contact.contactZone === 'MIDDLE' ? 12 : 18);
  const effectiveAngle = normalizeAngleDeg(normAngle + contact.deflectionAngleDeg * 0.35 + jitter);
  const rad = (effectiveAngle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);

  if (outcome === 'W') {
    const caughtRoll = rng();
    if (caughtRoll < 0.52) {
      // Caught in ring / outfield
      const reach = powerMode === 'LOFT' ? 0.66 + rng() * 0.16 : 0.34 + rng() * 0.22;
      const lx = Math.max(-0.92, Math.min(0.92, dx * reach));
      const ly = Math.max(-0.88, Math.min(0.75, dy * reach));
      let bestIdx = 0;
      let bestDist = 999;
      preset.outfielders.forEach((f, idx) => {
        const d = Math.hypot(f.x - lx, f.y - ly);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      const isDiveCatch = bestDist > 0.2;
      return {
        kind: 'WICKET_CAUGHT',
        shotAngleDeg: effectiveAngle,
        landingX: lx,
        landingY: ly,
        peakHeight: powerMode === 'LOFT' ? 62 : 26,
        chaseDurationMs: 1150,
        interceptFielderIdx: bestIdx,
        interceptX: lx,
        interceptY: ly,
        fielderDive: isDiveCatch,
        throwTimeMs: 420,
        naturalRuns: 0,
        allowsRunningHud: false,
        surfaceId: surface.id,
        contact,
        fielderAction: isDiveCatch ? 'DIVE_CATCH' : 'RUN_CLEAN',
        relayFielderIdx: null,
        relayPoint: null,
        exitVelocityKmh: contact.exitVelocityKmh,
      };
    }

    return {
      kind: 'WICKET_STUMPS',
      shotAngleDeg: effectiveAngle,
      landingX: 0,
      landingY: 0.24,
      peakHeight: 8,
      chaseDurationMs: 650,
      interceptFielderIdx: 0,
      interceptX: 0,
      interceptY: 0.25,
      fielderDive: false,
      throwTimeMs: 0,
      naturalRuns: 0,
      allowsRunningHud: false,
      surfaceId: surface.id,
      contact,
      fielderAction: 'RUN_CLEAN',
      relayFielderIdx: null,
      relayPoint: null,
      exitVelocityKmh: contact.exitVelocityKmh,
    };
  }

  if (outcome === '6') {
    const reach = 1.08 + timingQuality * 0.12;
    const peakHeight = 88 + timingQuality * 22;
    return {
      kind: 'SIX',
      shotAngleDeg: effectiveAngle,
      landingX: dx * reach,
      landingY: dy * reach,
      peakHeight,
      chaseDurationMs: 1250,
      interceptFielderIdx: 0,
      interceptX: dx * 0.94,
      interceptY: dy * 0.94,
      fielderDive: false,
      throwTimeMs: 0,
      naturalRuns: 6,
      allowsRunningHud: false,
      surfaceId: surface.id,
      contact,
      bouncePoints: simulateOutfieldBounces({
        startX: 0,
        startY: 0.24,
        landingX: dx * reach,
        landingY: dy * reach,
        peakHeight,
        pitch,
        isSix: true,
      }),
      fielderAction: 'RUN_CLEAN',
      relayFielderIdx: null,
      relayPoint: null,
      exitVelocityKmh: contact.exitVelocityKmh,
    };
  }

  if (outcome === '4') {
    const reach = 1.01;
    const lx = dx * reach;
    const ly = dy * reach;
    const peakHeight = powerMode === 'LOFT' ? 40 : 12;
    let bestIdx = 0;
    let bestDist = 999;
    preset.outfielders.forEach((f, idx) => {
      const d = Math.hypot(f.x - lx * 0.85, f.y - ly * 0.85);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    const fielderAction: FielderActionStyle =
      bestDist > 0.26 ? 'DIVE_SAVE' : 'SLIDE_STOP';
    return {
      kind: 'FOUR',
      shotAngleDeg: effectiveAngle,
      landingX: lx,
      landingY: ly,
      peakHeight,
      chaseDurationMs: 1200,
      interceptFielderIdx: bestIdx,
      interceptX: lx * 0.92,
      interceptY: ly * 0.92,
      fielderDive: true,
      throwTimeMs: 0,
      naturalRuns: 4,
      allowsRunningHud: false,
      surfaceId: surface.id,
      contact,
      bouncePoints: simulateOutfieldBounces({
        startX: 0,
        startY: 0.24,
        landingX: lx,
        landingY: ly,
        peakHeight,
        pitch,
        isLofted: powerMode === 'LOFT',
      }),
      fielderAction,
      relayFielderIdx: null,
      relayPoint: null,
      exitVelocityKmh: contact.exitVelocityKmh,
    };
  }

  // 0, 1, 2, or 3 runs into infield / outfield (influenced subtly by outfield surface drag)
  const naturalRuns = (outcome === '3'
    ? 3
    : outcome === '2'
      ? 2
      : outcome === '1'
        ? 1
        : 0) as 0 | 1 | 2 | 3;

  const surfaceSpeedBonus = surface.id === 'HARD_TURF' ? 0.04 : surface.id === 'DAMP_SEAM' ? -0.04 : 0;
  const reach =
    naturalRuns === 3
      ? 0.84 + rng() * 0.08
      : naturalRuns === 2
        ? Math.min(0.88, Math.max(0.64, 0.72 + surfaceSpeedBonus + rng() * 0.12))
        : naturalRuns === 1
          ? Math.max(0.38, 0.48 + surfaceSpeedBonus * 0.6 + rng() * 0.18)
          : powerMode === 'DEFENSIVE'
            ? 0.14 + rng() * 0.08
            : 0.26 + rng() * 0.14;

  const lx = Math.max(-0.92, Math.min(0.92, dx * reach));
  const ly = Math.max(-0.9, Math.min(0.84, dy * reach));
  const peakHeight = powerMode === 'LOFT' ? 32 : 10;

  let bestIdx = 0;
  let bestDist = 999;
  preset.outfielders.forEach((f, idx) => {
    const d = Math.hypot(f.x - lx, f.y - ly);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  });

  // Kinematics-based dew-aware interception solver
  const nearestFielder = preset.outfielders[bestIdx];
  const interceptSolve = solveKinematicInterception({
    fielderX: nearestFielder?.x ?? 0,
    fielderY: nearestFielder?.y ?? 0,
    targetX: lx,
    targetY: ly,
    exitVelocityKmh: contact.exitVelocityKmh,
    dewLevel,
  });
  const fielderAction: FielderActionStyle = interceptSolve.recommendedAction;
  const fielderDive = interceptSolve.requiresDive;

  // Deep boundary retrievals trigger a realistic two-stage cutoff relay throw
  const relay = findBestRelayFielder(preset.outfielders, bestIdx, interceptSolve.interceptX, interceptSolve.interceptY);

  const chaseMs = Math.round(900 + reach * 820 + interceptSolve.pursuitDistance * 720);
  const throwMs = Math.round(440 + reach * 480 + (relay ? 180 : 0));

  return {
    kind: naturalRuns === 0 && reach < 0.22 ? 'INFIELD_DOT' : 'OUTFIELD',
    shotAngleDeg: effectiveAngle,
    landingX: interceptSolve.interceptX,
    landingY: interceptSolve.interceptY,
    peakHeight,
    chaseDurationMs: Math.max(1050, Math.min(2400, chaseMs)),
    interceptFielderIdx: bestIdx,
    interceptX: interceptSolve.interceptX,
    interceptY: interceptSolve.interceptY,
    fielderDive,
    throwTimeMs: throwMs,
    naturalRuns,
    allowsRunningHud: naturalRuns > 0 || reach >= 0.22,
    surfaceId: surface.id,
    contact,
    bouncePoints: simulateOutfieldBounces({
      startX: 0,
      startY: 0.24,
      landingX: interceptSolve.interceptX,
      landingY: interceptSolve.interceptY,
      peakHeight,
      pitch,
      dewLevel,
      isLofted: powerMode === 'LOFT',
    }),
    fielderAction: relay ? 'RELAY_THROW' : fielderAction,
    relayFielderIdx: relay ? relay.idx : null,
    relayPoint: relay ? relay.point : null,
    exitVelocityKmh: contact.exitVelocityKmh,
    pursuitArcCurvature: interceptSolve.arcCurvature,
  };
}

export interface RunningBetweenWicketsState {
  runsCompleted: number;
  /** Progress of current shuttle 0 (striker crease) -> 1 (non-striker crease) or vice versa */
  shuttleProgress: number;
  /** +1 advancing toward target crease, -1 cancelling back to safe crease, 0 stationary at crease */
  direction: -1 | 0 | 1;
  /** Number of shuttles requested so far */
  requestedRuns: number;
  isCancelled: boolean;
}

export function resolveRunningOutcomeAtThrowImpact(
  state: RunningBetweenWicketsState,
): {
  outcome: DeliveryOutcome;
  isRunOut: boolean;
  runsAwarded: number;
} {
  // If stationary at crease, safe with completed runs
  if (state.direction === 0) {
    const clamped = Math.min(3, Math.max(0, state.runsCompleted));
    return {
      outcome: String(clamped) as DeliveryOutcome,
      isRunOut: false,
      runsAwarded: clamped,
    };
  }

  // If advancing (+1) and reached >= 0.88 of the crease, made ground safely!
  if (state.direction === 1 && state.shuttleProgress >= 0.88) {
    const clamped = Math.min(3, Math.max(0, state.runsCompleted + 1));
    return {
      outcome: String(clamped) as DeliveryOutcome,
      isRunOut: false,
      runsAwarded: clamped,
    };
  }

  // If returning (-1) and got back within <= 0.14 of safe crease, made ground back safely!
  if (state.direction === -1 && state.shuttleProgress <= 0.14) {
    const clamped = Math.min(3, Math.max(0, state.runsCompleted));
    return {
      outcome: String(clamped) as DeliveryOutcome,
      isRunOut: false,
      runsAwarded: clamped,
    };
  }

  // Caught short of the crease when stumps are broken by throw!
  return {
    outcome: 'W',
    isRunOut: true,
    runsAwarded: state.runsCompleted,
  };
}

// ---------------------------------------------------------------------------
// ADAPTIVE BOT FIELDING, BOWLING VARIATION & SHOT-MAP TARGETING AI
// ---------------------------------------------------------------------------

export interface BatterHitZoneStats {
  balls: number;
  runs: number;
  fours: number;
  sixes: number;
}

export type BatterHitZoneMap = Record<string, BatterHitZoneStats>;
export type BatterHitZoneHeatmap = Record<string, BatterHitZoneMap>;

export function recordShotIntoHeatmap(
  heatmaps: BatterHitZoneHeatmap,
  batterId: string,
  shotAngleDeg: number,
  runs: number,
  isFour: boolean,
  isSix: boolean,
): BatterHitZoneHeatmap {
  if (!batterId) return heatmaps;
  const sector = resolveShotSector(shotAngleDeg);
  const currentBatter = heatmaps[batterId] ?? {};
  const prev = currentBatter[sector.id] ?? { balls: 0, runs: 0, fours: 0, sixes: 0 };
  return {
    ...heatmaps,
    [batterId]: {
      ...currentBatter,
      [sector.id]: {
        balls: prev.balls + 1,
        runs: prev.runs + Math.max(0, runs),
        fours: prev.fours + (isFour ? 1 : 0),
        sixes: prev.sixes + (isSix ? 1 : 0),
      },
    },
  };
}

export function getBatterHotSector(
  heatmaps: BatterHitZoneHeatmap,
  batterId: string,
): { sector: ShotDirectionSector; stats: BatterHitZoneStats; threatScore: number } | null {
  const bMap = heatmaps[batterId];
  if (!bMap) return null;
  let best: { sector: ShotDirectionSector; stats: BatterHitZoneStats; threatScore: number } | null = null;
  for (const sector of SHOT_DIRECTION_SECTORS) {
    const stats = bMap[sector.id];
    if (!stats || stats.runs < 4) continue;
    const threatScore = stats.runs + stats.fours * 4 + stats.sixes * 7;
    if (!best || threatScore > best.threatScore) {
      best = { sector, stats, threatScore };
    }
  }
  return best;
}

export interface BotAdaptivePlan {
  presetId: FieldPresetId;
  placements: FielderPlacement[];
  phase: 'POWERPLAY' | 'MIDDLE' | 'DEATH';
  deliveryType: DeliveryType;
  deliveryLabel: string;
  targetX: number; // -1..1
  targetY01: number; // 0..1
  swingAngleDeg: number;
  adaptedToHotSectorId: string | null;
  targetingRough: boolean;
  reasonTag: string;
}

interface BowlingVariationTemplate {
  deliveryType: DeliveryType;
  label: string;
  targetX: number;
  targetY01: number;
  swingAngleDeg: number;
}

const PACE_VARIATION_ROTATION: readonly BowlingVariationTemplate[] = [
  {
    deliveryType: 'OUTSWINGER',
    label: 'Good Length Out-Off',
    targetX: 0.42,
    targetY01: 0.58,
    swingAngleDeg: 65,
  },
  {
    deliveryType: 'INSWINGER',
    label: 'Hard Length Bodyline',
    targetX: -0.22,
    targetY01: 0.72,
    swingAngleDeg: 285,
  },
  {
    deliveryType: 'YORKER',
    label: 'Wide Yorker',
    targetX: 0.54,
    targetY01: 0.10,
    swingAngleDeg: 20,
  },
  {
    deliveryType: 'OFF_CUTTER',
    label: 'Slower Off-Cutter',
    targetX: 0.30,
    targetY01: 0.48,
    swingAngleDeg: 145,
  },
  {
    deliveryType: 'BOUNCER',
    label: 'Steep Bouncer',
    targetX: -0.10,
    targetY01: 0.90,
    swingAngleDeg: 0,
  },
];

const SPIN_VARIATION_ROTATION: readonly BowlingVariationTemplate[] = [
  {
    deliveryType: 'FLIGHTED',
    label: 'Flighted Wide Off-Break',
    targetX: 0.48,
    targetY01: 0.42,
    swingAngleDeg: 18,
  },
  {
    deliveryType: 'FLAT_DART',
    label: 'Flat Leg-Stump Dart',
    targetX: -0.34,
    targetY01: 0.52,
    swingAngleDeg: 258,
  },
  {
    deliveryType: 'GOOGLY_DOOSRA',
    label: 'Googly / Doosra',
    targetX: 0.24,
    targetY01: 0.56,
    swingAngleDeg: 92,
  },
  {
    deliveryType: 'ARM_BALL',
    label: 'Skidding Arm Ball',
    targetX: 0.06,
    targetY01: 0.46,
    swingAngleDeg: 355,
  },
];

export function selectAdaptiveBotFieldAndPlan(params: {
  bowler?: Player | { name: string; bowlingStyle?: BowlingStyle; abilities?: string[] } | null;
  oversBowled: number;
  maxOvers: number;
  pitch?: PitchProfile;
  difficulty?: DifficultyLevel;
  batterHeatmap?: BatterHitZoneHeatmap;
  batterId?: string;
  ballIndex?: number;
  bowlerSide?: BowlerSide;
  rng?: () => number;
}): BotAdaptivePlan {
  const {
    bowler,
    oversBowled,
    maxOvers,
    pitch,
    difficulty = 'PRO',
    batterHeatmap = {},
    batterId = '',
    ballIndex = 0,
    bowlerSide = 'OVER',
    rng = Math.random,
  } = params;

  const normDiff = normalizeDifficulty(difficulty);
  const allowed = getAllowedDeliveriesForBowler(
    bowler ?? { name: 'Bowler', abilities: [] },
  );
  const style: BowlingStyle = allowed[0]?.style ?? 'PACE';

  const progress = maxOvers > 0 ? oversBowled / maxOvers : 0;
  const phase: 'POWERPLAY' | 'MIDDLE' | 'DEATH' =
    progress < 0.30 ? 'POWERPLAY' : progress < 0.75 ? 'MIDDLE' : 'DEATH';

  // 1. Over-by-over field preset progression
  let presetId: FieldPresetId = 'BALANCED';
  if (phase === 'POWERPLAY') {
    presetId = style === 'SPIN' ? 'POWERPLAY_SPIN' : 'AGGRESSIVE_4';
  } else if (phase === 'MIDDLE') {
    presetId = style === 'SPIN' ? 'SPIN_CHOKE' : 'BALANCED';
  } else {
    presetId = style === 'PACE' && progress >= 0.85 ? 'DEATH_OVERS' : 'DEFENSIVE';
  }

  const basePlacements = getFieldPlacements(presetId, bowlerSide);

  // 2. Dynamic line/length & variation rotation ball-by-ball
  const rotation =
    style === 'SPIN' ? SPIN_VARIATION_ROTATION : PACE_VARIATION_ROTATION;
  const pickIdx = Math.abs(Math.floor(ballIndex + oversBowled)) % rotation.length;
  const baseTpl = rotation[pickIdx];

  // Softer AI line/length precision on CASUAL so new players enjoy high-scoring fun
  const targetJitterX = normDiff === 'CASUAL' ? 0.22 : normDiff === 'HARDCORE' ? 0.05 : 0.08;
  const targetJitterY = normDiff === 'CASUAL' ? 0.18 : normDiff === 'HARDCORE' ? 0.04 : 0.06;
  let targetX = Math.max(-0.85, Math.min(0.85, baseTpl.targetX + (rng() - 0.5) * targetJitterX));
  let targetY01 = Math.max(0.08, Math.min(0.92, baseTpl.targetY01 + (rng() - 0.5) * targetJitterY));
  if (normDiff === 'CASUAL' && targetY01 < 0.22) {
    // Shift punishing toe-crushing yorkers slightly fuller/slot on CASUAL
    targetY01 = Math.min(0.55, targetY01 + 0.18);
  }
  let deliveryType = baseTpl.deliveryType;
  let deliveryLabel = baseTpl.label;
  let swingAngleDeg = baseTpl.swingAngleDeg;
  let targetingRough = false;

  // Dusty rough-patch targeting for spinners
  if (style === 'SPIN' && pitch && pitch.spinTurn >= 70) {
    targetingRough = true;
    const roughSign = targetX >= 0 ? 1 : -1;
    targetX = roughSign * Math.max(0.50, Math.min(0.72, Math.abs(targetX) + 0.18));
    if (ballIndex % 3 === 0) {
      deliveryLabel = `${baseTpl.label} (Rough)`;
    }
  }

  // 3. Difficulty-scaled shot-map targeting (CASUAL uses phase templates only)
  const placements = basePlacements.map((f) => ({ ...f }));
  let adaptedToHotSectorId: string | null = null;
  let reasonTag = `${phase}: ${deliveryLabel}`;

  if (normDiff !== 'CASUAL' && batterId) {
    const hot = getBatterHotSector(batterHeatmap, batterId);
    if (hot) {
      adaptedToHotSectorId = hot.sector.id;
      const rad = (hot.sector.angleDeg * Math.PI) / 180;
      const dirX = Math.sin(rad);
      const dirY = -Math.cos(rad);

      // Desired boundary rider spot directly inside the batter's favorite scoring zone
      const shiftCount = normDiff === 'PRO' ? 1 : 2;
      const ringCandidates = placements
        .map((f, idx) => ({ f, idx }))
        .filter(({ f }) => f.role === 'OUTFIELDER');

      // Sort by farthest angular distance from the hot arc so we borrow non-essential fielders
      const ranked = ringCandidates
        .map((c) => {
          const len = Math.max(0.01, Math.hypot(c.f.x, c.f.y));
          const dot = (c.f.x / len) * dirX + (c.f.y / len) * dirY;
          return { ...c, alignment: dot };
        })
        .sort((a, b) => a.alignment - b.alignment);

      for (let k = 0; k < Math.min(shiftCount, ranked.length); k++) {
        const pick = ranked[k];
        const radialOffset = k === 0 ? 0.86 : 0.72;
        const spreadAngle = k === 0 ? 0 : (k % 2 === 1 ? 0.22 : -0.22);
        const modRad = rad + spreadAngle;
        placements[pick.idx] = {
          ...pick.f,
          label: `Deep ${hot.sector.shortLabel}`,
          x: Math.max(-0.92, Math.min(0.92, Math.sin(modRad) * radialOffset)),
          y: Math.max(-0.90, Math.min(0.82, -Math.cos(modRad) * radialOffset)),
          inCircle: false,
        };
      }

      // Steer bowling target away from the batter's strong scoring arc
      const isLegSideStrong =
        hot.sector.id === 'MID_WICKET' ||
        hot.sector.id === 'SQUARE_LEG' ||
        hot.sector.id === 'FINE_LEG';
      const isStraightStrong =
        hot.sector.id === 'STRAIGHT' || hot.sector.id === 'LONG_ON';
      const isOffSideStrong =
        hot.sector.id === 'COVER' ||
        hot.sector.id === 'POINT' ||
        hot.sector.id === 'THIRD_MAN';

      if (isLegSideStrong) {
        // Keep away wide outside off!
        targetX = Math.max(0.56, Math.abs(targetX));
        targetY01 = style === 'PACE' ? 0.24 : 0.44;
        if (style === 'PACE') {
          deliveryType = 'YORKER';
          deliveryLabel = 'Wide Off Yorker';
        } else {
          deliveryType = 'FLIGHTED';
          deliveryLabel = 'Wide Outside Off Spin';
        }
      } else if (isOffSideStrong) {
        // Cramp into body / leg-stump dart
        targetX = -Math.max(0.32, Math.min(0.58, Math.abs(targetX)));
        targetY01 = style === 'PACE' ? 0.72 : 0.50;
        if (style === 'PACE') {
          deliveryType = 'INSWINGER';
          deliveryLabel = 'Cramping Bodyline';
        } else {
          deliveryType = 'FLAT_DART';
          deliveryLabel = 'Flat Leg-Stump Dart';
        }
      } else if (isStraightStrong) {
        // Shorten or go wider with change of pace
        targetX = 0.48;
        targetY01 = style === 'PACE' ? 0.86 : 0.58;
        if (style === 'PACE') {
          deliveryType = 'BOUNCER';
          deliveryLabel = 'Wide Short / Cutter';
        } else {
          deliveryType = 'GOOGLY_DOOSRA';
          deliveryLabel = 'Wide Googly';
        }
      }

      reasonTag = `HOT ZONE: ${hot.sector.shortLabel} → ${deliveryLabel}`;
    }
  }

  return {
    presetId,
    placements,
    phase,
    deliveryType,
    deliveryLabel,
    targetX: Math.max(-0.9, Math.min(0.9, targetX)),
    targetY01: Math.max(0.05, Math.min(0.95, targetY01)),
    swingAngleDeg,
    adaptedToHotSectorId,
    targetingRough,
    reasonTag,
  };
}

