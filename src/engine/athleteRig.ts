import {
  CustomFranchiseConfig,
  INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  JerseyKitConfig,
  OFFICIAL_IPL_FRANCHISES,
  Player,
} from './types';
import { JERSEY_FONTS } from './jerseyStudioEngine';
import {
  AthleteLodTier,
  resolveAthleteLodTier,
  resolveCharacterProfile,
} from './characterProfileEngine';

export type PlayerSkinTone = 'fair' | 'medium_tan' | 'deep_dark';
export type PlayerBodyBuild = 'lean' | 'athletic' | 'muscular';

export type AthletePose =
  | 'auction_idle'
  | 'bat_stance'
  | 'bat_drive'
  | 'bat_loft'
  | 'bowl_runup'
  | 'bowl_release'
  | 'field_ready'
  | 'field_sprint'
  | 'wk_crouch';

export type AthleteVisualInput = Pick<
  Player,
  'id' | 'name' | 'previousTeam' | 'skinTone' | 'bodyBuild' | 'isMemePlayer'
> & {
  currentTeamId?: string | null;
  jerseyNumber?: number;
  jerseyNumberLabel?: string;
  role?: Player['role'];
  ovr?: number;
  rank?: Player['rank'];
  abilityTag?: string | null;
  appearance?: Player['appearance'];
};

export interface SkinPalette {
  highlight: string;
  lit: string;
  mid: string;
  shadow: string;
  deep: string;
  line: string;
}

export interface BuildMetrics {
  /** Authentic ~7.5-head athletic human proportions in SVG 220×340 coordinate space */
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
}

export interface ResolvedAthleteKit {
  code: string;
  chestLabel: string;
  isWhiteKit: boolean;
  isMemeKit: boolean;
  hasMandatoryHelmet: boolean;
  isCustomTribute?: boolean;
  tributeBadge?: string;
  customTeamName?: string;
  primary: string;
  primaryLight: string;
  primaryMid: string;
  primaryDark: string;
  secondary: string;
  trim: string;
  collar: string;
  trouser: string;
  trouserLight: string;
  trouserDark: string;
  shoeBody: string;
  shoeHighlight: string;
  shoeAccent: string;
  shoeSole: string;
  chestText: string;
  padColor: string;
  padTrim: string;
  gloveColor: string;
  helmetShell: string;
  helmetLight: string;
  helmetVisor: string;
  grilleColor: string;
}

export const SKIN_PALETTES: Record<PlayerSkinTone, SkinPalette> = {
  fair: {
    highlight: '#FBE3CF',
    lit: '#F1C5A2',
    mid: '#D8A27A',
    shadow: '#AC734E',
    deep: '#7E4D30',
    line: '#6E432A',
  },
  medium_tan: {
    highlight: '#E2AC80',
    lit: '#CB8F62',
    mid: '#AD6F45',
    shadow: '#7F4B2A',
    deep: '#573119',
    line: '#492713',
  },
  deep_dark: {
    highlight: '#9A6547',
    lit: '#7D4E33',
    mid: '#5C3620',
    shadow: '#3B2012',
    deep: '#231108',
    line: '#1B0D06',
  },
};

/**
 * Authentic ~7.5-head athletic human proportions:
 * Total height ~304 units (crown y=22 to cleat contact y=326), head height ~41 units (304/41 ≈ 7.42 heads).
 */
export const BUILD_METRICS: Record<PlayerBodyBuild, BuildMetrics> = {
  lean: {
    headHalfW: 13.8,
    headHalfH: 19.5,
    neckHalf: 7.4,
    shoulderHalf: 33.5,
    chestHalf: 28.5,
    waistHalf: 22.5,
    hipHalf: 24.5,
    bicepR: 9.8,
    forearmR: 7.8,
    thighHalf: 11.8,
    calfHalf: 8.2,
  },
  athletic: {
    headHalfW: 14.3,
    headHalfH: 20.0,
    neckHalf: 8.4,
    shoulderHalf: 39.0,
    chestHalf: 33.0,
    waistHalf: 25.0,
    hipHalf: 27.0,
    bicepR: 11.8,
    forearmR: 9.1,
    thighHalf: 13.4,
    calfHalf: 9.1,
  },
  muscular: {
    headHalfW: 14.8,
    headHalfH: 20.4,
    neckHalf: 9.6,
    shoulderHalf: 44.5,
    chestHalf: 37.5,
    waistHalf: 28.0,
    hipHalf: 29.5,
    bicepR: 13.8,
    forearmR: 10.6,
    thighHalf: 15.2,
    calfHalf: 10.2,
  },
};

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

export const MEME_LORDS_KIT: ResolvedAthleteKit = {
  code: 'MEME',
  chestLabel: 'MEME LORDS',
  isWhiteKit: false,
  isMemeKit: true,
  hasMandatoryHelmet: true,
  primary: '#0D0F12',
  primaryLight: '#282D37',
  primaryMid: '#15181E',
  primaryDark: '#060709',
  secondary: '#F5D26A',
  trim: '#23272F',
  collar: '#1E222A',
  trouser: '#0B0D10',
  trouserLight: '#1E222A',
  trouserDark: '#050608',
  shoeBody: '#101216',
  shoeHighlight: '#323742',
  shoeAccent: '#D4AF37',
  shoeSole: '#07080A',
  chestText: '#F5D26A',
  padColor: '#12151B',
  padTrim: '#D4AF37',
  gloveColor: '#181C24',
  helmetShell: '#101318',
  helmetLight: '#3B4250',
  helmetVisor: '#08090C',
  grilleColor: '#9CA3AF',
};

export const WHITE_KIT_FALLBACK: ResolvedAthleteKit = {
  code: 'XI',
  chestLabel: 'CRICKET',
  isWhiteKit: true,
  isMemeKit: false,
  hasMandatoryHelmet: false,
  primary: '#E8EDF3',
  primaryLight: '#FFFFFF',
  primaryMid: '#DCE3EC',
  primaryDark: '#B8C4D4',
  secondary: '#C9A448',
  trim: '#8A7336',
  collar: '#1E293B',
  trouser: '#E2E8F0',
  trouserLight: '#F8FAFC',
  trouserDark: '#AEB9C9',
  shoeBody: '#F1F5F9',
  shoeHighlight: '#FFFFFF',
  shoeAccent: '#C9A448',
  shoeSole: '#1E293B',
  chestText: '#1E293B',
  padColor: '#F1F5F9',
  padTrim: '#94A3B8',
  gloveColor: '#F8FAFC',
  helmetShell: '#1E293B',
  helmetLight: '#475569',
  helmetVisor: '#0F172A',
  grilleColor: '#CBD5E1',
};

const KIT_SPECIALS: Record<string, Partial<ResolvedAthleteKit>> = {
  MI: {
    primary: '#004BA0',
    secondary: '#D4AF37',
    trouser: '#00326E',
    collar: '#D4AF37',
    shoeAccent: '#D4AF37',
    helmetShell: '#003270',
    helmetLight: '#1E64BA',
  },
  KKR: {
    primary: '#3A225D',
    secondary: '#E2BE57',
    trouser: '#24143B',
    collar: '#E2BE57',
    shoeAccent: '#E2BE57',
    helmetShell: '#2B1648',
    helmetLight: '#5E388E',
  },
  SRH: {
    primary: '#F26522',
    secondary: '#17191E',
    trouser: '#14171D',
    collar: '#17191E',
    chestText: '#121316',
    shoeAccent: '#F26522',
    helmetShell: '#17191E',
    helmetLight: '#424754',
  },
  CSK: {
    primary: '#FDB913',
    secondary: '#006FC6',
    trouser: '#DC9A06',
    collar: '#006FC6',
    chestText: '#0A2C5E',
    shoeAccent: '#006FC6',
    helmetShell: '#D99B08',
    helmetLight: '#FFE066',
  },
  RCB: {
    primary: '#C8102E',
    secondary: '#D4AF37',
    trouser: '#14161B',
    collar: '#14161B',
    shoeAccent: '#D4AF37',
    helmetShell: '#181A20',
    helmetLight: '#474D5C',
  },
  DC: {
    primary: '#17449B',
    secondary: '#D71920',
    trouser: '#0F2E6A',
    collar: '#D71920',
    shoeAccent: '#D71920',
    helmetShell: '#103170',
    helmetLight: '#3165C9',
  },
  RR: {
    primary: '#E01E84',
    secondary: '#254AA5',
    trouser: '#1B3880',
    collar: '#254AA5',
    shoeAccent: '#E01E84',
    helmetShell: '#1D3C8A',
    helmetLight: '#426CD1',
  },
  PBKS: {
    primary: '#D71920',
    secondary: '#D4AF37',
    trouser: '#1D2029',
    collar: '#D4AF37',
    shoeAccent: '#D4AF37',
    helmetShell: '#9B1117',
    helmetLight: '#DF3D44',
  },
  GT: {
    primary: '#1B2336',
    secondary: '#D1B164',
    trouser: '#111726',
    collar: '#D1B164',
    shoeAccent: '#D1B164',
    helmetShell: '#111726',
    helmetLight: '#33405E',
  },
  LSG: {
    primary: '#0057E2',
    secondary: '#D6336C',
    trouser: '#003CA0',
    collar: '#00C8F8',
    shoeAccent: '#D6336C',
    helmetShell: '#003999',
    helmetLight: '#2877FA',
  },
};

const customFranchiseKitRegistry = new Map<string, CustomFranchiseConfig>();

export function registerCustomFranchiseKit(
  franchise: CustomFranchiseConfig | null | undefined,
): void {
  if (!franchise) return;
  customFranchiseKitRegistry.set(franchise.id.toUpperCase(), franchise);
  customFranchiseKitRegistry.set(franchise.shortCode.toUpperCase(), franchise);
  customFranchiseKitRegistry.set(franchise.name.toUpperCase(), franchise);
}

export function clearCustomFranchiseKits(): void {
  customFranchiseKitRegistry.clear();
}

export function findRegisteredCustomFranchise(
  key?: string | null,
): CustomFranchiseConfig | null {
  if (!key) return null;
  return customFranchiseKitRegistry.get(key.trim().toUpperCase()) ?? null;
}

function buildFranchiseKit(
  code: string,
  primaryRaw: string,
  secondaryRaw: string,
  opts?: {
    hasMandatoryHelmet?: boolean;
    isCustomTribute?: boolean;
    tributeBadge?: string;
    customTeamName?: string;
  },
): ResolvedAthleteKit {
  const upperCode = code.toUpperCase();
  const special = opts?.isCustomTribute ? undefined : KIT_SPECIALS[upperCode];
  const primary = special?.primary ?? primaryRaw;
  const secondary = special?.secondary ?? secondaryRaw;
  const trouser = special?.trouser ?? adjustHex(primary, -34);
  const helmetShell = special?.helmetShell ?? adjustHex(primary, -28);

  return {
    code: upperCode,
    chestLabel: opts?.isCustomTribute && opts.customTeamName
      ? opts.customTeamName.toUpperCase()
      : upperCode,
    isWhiteKit: false,
    isMemeKit: false,
    hasMandatoryHelmet: Boolean(opts?.hasMandatoryHelmet),
    isCustomTribute: Boolean(opts?.isCustomTribute),
    tributeBadge: opts?.isCustomTribute
      ? opts.tributeBadge ?? INDIAN_ARMY_NAVY_TRIBUTE_BADGE
      : undefined,
    customTeamName: opts?.customTeamName,
    primary,
    primaryLight: adjustHex(primary, 42),
    primaryMid: adjustHex(primary, 8),
    primaryDark: adjustHex(primary, -44),
    secondary,
    trim: adjustHex(secondary, -18),
    collar: special?.collar ?? secondary,
    trouser,
    trouserLight: adjustHex(trouser, 28),
    trouserDark: adjustHex(trouser, -30),
    shoeBody: '#EEF2F7',
    shoeHighlight: '#FFFFFF',
    shoeAccent: special?.shoeAccent ?? secondary,
    shoeSole: '#12161E',
    chestText:
      special?.chestText ??
      (isLightColor(primary) ? '#0D1320' : '#FBE497'),
    padColor: isLightColor(primary) ? '#F1F5F9' : adjustHex(primary, -12),
    padTrim: secondary,
    gloveColor: '#F8FAFC',
    helmetShell,
    helmetLight: special?.helmetLight ?? adjustHex(helmetShell, 44),
    helmetVisor: adjustHex(helmetShell, -28),
    grilleColor: '#B8C2D1',
  };
}

function resolveTeamKey(
  rawKey: string,
  customOverride?: CustomFranchiseConfig | null,
  hasMandatoryHelmet = false,
): ResolvedAthleteKit | null {
  const normalized = rawKey.trim().toUpperCase();
  if (!normalized) return null;

  // Check explicit custom override first
  if (
    customOverride &&
    (customOverride.shortCode.toUpperCase() === normalized ||
      customOverride.id.toUpperCase() === normalized ||
      customOverride.name.toUpperCase() === normalized)
  ) {
    return buildFranchiseKit(
      customOverride.shortCode,
      customOverride.primaryHex,
      customOverride.secondaryHex,
      {
        hasMandatoryHelmet,
        isCustomTribute: true,
        tributeBadge: customOverride.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
        customTeamName: customOverride.name,
      },
    );
  }

  // Check registered custom tribute franchises
  const regCustom = findRegisteredCustomFranchise(normalized);
  if (regCustom) {
    return buildFranchiseKit(
      regCustom.shortCode,
      regCustom.primaryHex,
      regCustom.secondaryHex,
      {
        hasMandatoryHelmet,
        isCustomTribute: true,
        tributeBadge: regCustom.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
        customTeamName: regCustom.name,
      },
    );
  }

  // Match official IPL franchises
  const aliased = normalized === 'DEC' ? 'DCG' : normalized;
  const matched = OFFICIAL_IPL_FRANCHISES.find(
    (f) =>
      f.shortCode.toUpperCase() === aliased ||
      f.id.toUpperCase() === aliased ||
      f.name.toUpperCase() === aliased,
  );
  if (!matched) return null;

  return buildFranchiseKit(
    matched.shortCode,
    matched.primaryHex,
    matched.secondaryHex,
    { hasMandatoryHelmet },
  );
}

export function resolveAthleteKit(
  player?: Partial<
    Pick<Player, 'previousTeam' | 'isMemePlayer' | 'currentTeamId'>
  > | null,
  contextTeamCode?: string | null,
  customFranchiseOverride?: CustomFranchiseConfig | null,
): ResolvedAthleteKit {
  const isMeme = player?.isMemePlayer === true;

  // Priority 1: Active/Purchased Franchise Override (applies to ALL players, including Meme Lords!)
  // Meme Lords KEEP their helmet, recolored cleanly in the buying franchise's team colors.
  const purchasedCode =
    contextTeamCode?.trim() || player?.currentTeamId?.trim() || '';
  if (purchasedCode) {
    const resolvedPurchased = resolveTeamKey(
      purchasedCode,
      customFranchiseOverride,
      isMeme,
    );
    if (resolvedPurchased) {
      return resolvedPurchased;
    }
  }

  // Priority 2: Unsold Meme Lords on the Auction Block wear the matte-black MEME LORDS helmeted kit
  if (isMeme) {
    return MEME_LORDS_KIT;
  }

  // Priority 3: Unsold real players wear their previousTeam kit
  const prevTeam = player?.previousTeam?.trim() || '';
  if (prevTeam) {
    const resolvedPrev = resolveTeamKey(prevTeam, customFranchiseOverride, false);
    if (resolvedPrev) {
      return resolvedPrev;
    }
  }

  // Priority 4: Unattached player wears crisp all-white cricket kit
  return WHITE_KIT_FALLBACK;
}

export function stableAthleteHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Shared Jersey Studio kit override applied identically by BOTH SVG and Canvas rigs.
 */
export function applyJerseyKitConfigToResolvedKit(
  baseKit: ResolvedAthleteKit,
  customJerseyKit?: JerseyKitConfig | null,
): ResolvedAthleteKit {
  if (!customJerseyKit) return baseKit;
  const isObsidianVenom = customJerseyKit.paletteId === 'obsidian_venom';
  return {
    ...baseKit,
    isWhiteKit: false,
    primary: customJerseyKit.primaryHex,
    primaryLight: adjustHex(customJerseyKit.primaryHex, 36),
    primaryMid: adjustHex(customJerseyKit.primaryHex, 6),
    primaryDark: adjustHex(customJerseyKit.primaryHex, -46),
    secondary: customJerseyKit.secondaryHex,
    trim: customJerseyKit.accentHex,
    collar: customJerseyKit.accentHex,
    trouser: adjustHex(customJerseyKit.primaryHex, -30),
    trouserLight: adjustHex(customJerseyKit.primaryHex, 14),
    trouserDark: adjustHex(customJerseyKit.primaryHex, -54),
    chestText: customJerseyKit.prestigeGoldFoil
      ? '#F5B041'
      : isObsidianVenom
        ? '#FFFFFF'
        : customJerseyKit.secondaryHex,
    shoeAccent: isObsidianVenom ? '#10B981' : customJerseyKit.secondaryHex,
    padColor: isLightColor(customJerseyKit.primaryHex)
      ? '#F1F5F9'
      : adjustHex(customJerseyKit.primaryHex, -12),
    padTrim: isObsidianVenom ? '#10B981' : customJerseyKit.secondaryHex,
    helmetShell: adjustHex(customJerseyKit.primaryHex, -26),
    helmetLight: adjustHex(customJerseyKit.primaryHex, 34),
    helmetVisor: adjustHex(customJerseyKit.primaryHex, -50),
  };
}

export interface CanvasAthleteRenderOpts {
  player?: Partial<AthleteVisualInput> | null;
  teamCode?: string | null;
  customJerseyKit?: JerseyKitConfig | null;
  fallbackColor?: string;
  pose: AthletePose;
  view?: 'FRONT' | 'BACK';
  batAngle?: number;
  armAngle?: number;
  stridePhase?: number;
  idleBobPhase?: number;
  shotType?: 'DEFENSIVE' | 'STROKE' | 'LOFT';
  swingProgress?: number; // 0..1 from backlift -> impact -> follow-through
  bowlingAction?: 'FAST' | 'SPIN';
  throwing?: boolean;
  diveSide?: -1 | 1;
  diving?: boolean;
  umpireSignal?: 'NONE' | 'OUT' | 'BOUNDARY';
  isUmpire?: boolean;
  wearsHelmet?: boolean;
  forceHighLod?: boolean;
  /** v1.3.00+ subtle character realism props (all optional, default 0/undefined) */
  sweatLevel?: number; // 0..1 progressive match exertion sheen
  dirtLevel?: number; // 0..1 turf scuff weathering on knees/trousers
  windPhase?: number; // continuous ambient wind phase for cloth sway
  actionStyle?: 'RUN_CLEAN' | 'SLIDE_STOP' | 'DIVE_SAVE' | 'DIVE_CATCH' | 'RELAY_THROW';
  contactFollowThrough?: number; // 0.3..1.0 bat follow-through energy
  /** v1.3.00+ milestone celebration kinematics & real-time cloth ripple physics */
  celebrationPose?: 'NONE' | 'BAT_RAISE_50' | 'BAT_RAISE_100' | 'BALL_RAISE_3W';
  celebrationBlend?: number; // 0..1 smooth cubic-eased skeletal interpolation
  clothEnergy?: number; // 0.35..1.35 fabric ripple stiffness-damped energy
  shoulderTension?: number; // 0..1 subtle trapezius lift during raised arms
  windKmh?: number; // coupled crosswind velocity for directional cloth sway
  /** Optional Real vs Unreal shading multipliers (default 1.0) */
  sssStrength?: number;
  clothAmplitudeMult?: number;
}

function drawCanvasJerseyPatternAndFinish(
  ctx: CanvasRenderingContext2D,
  kitCfg: JerseyKitConfig,
  sL: number,
  sR: number,
  hL: number,
  hR: number,
  shoulderY: number,
  pecY: number,
  waistY: number,
  hipY: number,
  lod: AthleteLodTier,
): void {
  const w = sR - sL;
  const h = hipY - shoulderY;
  const style = kitCfg.styleId;

  ctx.save();
  // Clip cleanly inside torso silhouette
  ctx.beginPath();
  ctx.moveTo(sL, shoulderY + 6);
  ctx.lineTo(sR, shoulderY + 6);
  ctx.lineTo(hR, hipY + 4);
  ctx.lineTo(hL, hipY + 4);
  ctx.closePath();
  ctx.clip();

  if (style !== 'classic_collar') {
    if (style === 'pinstripe') {
      ctx.strokeStyle = kitCfg.secondaryHex;
      ctx.globalAlpha = 0.56;
      ctx.lineWidth = 1.4;
      for (let dx = -24; dx <= 24; dx += 8) {
        ctx.beginPath();
        ctx.moveTo(dx, shoulderY + 2);
        ctx.lineTo(dx, hipY);
        ctx.stroke();
      }
    } else if (style === 'diagonal_sash') {
      ctx.fillStyle = kitCfg.secondaryHex;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.moveTo(sL + 4, shoulderY + 8);
      ctx.lineTo(sL + 22, shoulderY + 2);
      ctx.lineTo(hR - 2, hipY - 4);
      ctx.lineTo(hR - 20, hipY);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'color_block_split') {
      ctx.fillStyle = kitCfg.secondaryHex;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(0, shoulderY - 4, w * 0.6, h + 12);
    } else if (style === 'solar_gradient') {
      const sg = ctx.createLinearGradient(0, pecY, 0, hipY);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, kitCfg.accentHex);
      sg.addColorStop(1, kitCfg.secondaryHex);
      ctx.fillStyle = sg;
      ctx.globalAlpha = 0.34;
      ctx.fillRect(sL, pecY, w, hipY - pecY + 8);
    } else if (style === 'apex_chevron') {
      ctx.strokeStyle = kitCfg.secondaryHex;
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.78;
      for (let i = 0; i < 3; i++) {
        const y0 = pecY + 4 + i * 16;
        ctx.beginPath();
        ctx.moveTo(sL + 6 + i * 2, y0);
        ctx.lineTo(0, y0 + 16);
        ctx.lineTo(sR - 6 - i * 2, y0);
        ctx.stroke();
      }
    } else if (style === 'hex_mesh' && lod !== 'LOW') {
      ctx.strokeStyle = kitCfg.accentHex;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.52;
      const drawHex = (hx: number, hy: number) => {
        ctx.beginPath();
        ctx.moveTo(hx, hy - 8);
        ctx.lineTo(hx + 8, hy - 3);
        ctx.lineTo(hx + 8, hy + 5);
        ctx.lineTo(hx, hy + 10);
        ctx.lineTo(hx - 8, hy + 5);
        ctx.lineTo(hx - 8, hy - 3);
        ctx.closePath();
        ctx.stroke();
      };
      drawHex(-18, pecY + 14);
      drawHex(0, pecY + 14);
      drawHex(18, pecY + 14);
      drawHex(-9, pecY + 30);
      drawHex(9, pecY + 30);
    } else if (style === 'asymmetric_blaze') {
      ctx.fillStyle = kitCfg.secondaryHex;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(sR - 18, shoulderY + 2);
      ctx.lineTo(sR + 2, shoulderY + 12);
      ctx.lineTo(hR - 2, hipY - 2);
      ctx.lineTo(2, waistY + 12);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'tribal_armor') {
      ctx.fillStyle = kitCfg.secondaryHex;
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(sL + 4, shoulderY + 12);
      ctx.lineTo(0, pecY + 12);
      ctx.lineTo(sR - 4, shoulderY + 12);
      ctx.lineTo(0, pecY + 24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sL + 10, pecY + 18);
      ctx.lineTo(0, waistY + 4);
      ctx.lineTo(sR - 10, pecY + 18);
      ctx.lineTo(0, waistY + 14);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'horizon_sunrise') {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#F5B041';
      ctx.fillRect(sL + 2, waistY - 12, w - 4, 6);
      ctx.fillStyle = '#D9822B';
      ctx.fillRect(sL + 4, waistY - 4, w - 8, 4);
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(0, waistY - 12, 20, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (style === 'dragon') {
      ctx.strokeStyle = '#E85D3F';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(sL + 6, hipY - 6);
      ctx.bezierCurveTo(sL + 20, waistY - 4, -18, pecY + 18, 10, pecY + 8);
      ctx.bezierCurveTo(sR - 14, pecY - 2, sR - 8, shoulderY + 14, 2, shoulderY + 8);
      ctx.stroke();
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.92;
      ctx.stroke();
    } else if (style === 'elemental_ember') {
      ctx.strokeStyle = '#E85D3F';
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.moveTo(-24, hipY - 2);
      ctx.quadraticCurveTo(-10, waistY - 16, -2, pecY + 18);
      ctx.moveTo(24, hipY - 2);
      ctx.quadraticCurveTo(10, waistY - 16, 2, pecY + 18);
      ctx.stroke();
    } else if (style === 'storm_vortex') {
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 3.4;
      ctx.setLineDash([7, 4]);
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.ellipse(0, pecY + 24, 22, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (style === 'champion_gold_trim') {
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(sL + 5, shoulderY + 6);
      ctx.lineTo(hL + 4, hipY - 4);
      ctx.moveTo(sR - 5, shoulderY + 6);
      ctx.lineTo(hR - 4, hipY - 4);
      ctx.stroke();
    } else if (style === 'dynasty_legend') {
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.94;
      ctx.beginPath();
      ctx.moveTo(sL + 4, shoulderY + 8);
      ctx.lineTo(0, waistY + 12);
      ctx.lineTo(sR - 4, shoulderY + 8);
      ctx.stroke();
      ctx.fillStyle = '#F5B041';
      ctx.beginPath();
      ctx.moveTo(-10, shoulderY + 18);
      ctx.lineTo(0, shoulderY + 8);
      ctx.lineTo(10, shoulderY + 18);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 7 Fabric Material Finish Overlays
  if (lod !== 'LOW') {
    const mat = kitCfg.materialId;
    ctx.globalAlpha = 1;
    if (mat === 'micro_perforated') {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let dx = -18; dx <= 18; dx += 9) {
        for (let dy = 0; dy <= 24; dy += 12) {
          ctx.beginPath();
          ctx.arc(dx, pecY + 10 + dy, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (mat === 'satin_sheen') {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(sL + 4, shoulderY + 6);
      ctx.lineTo(-4, hipY - 6);
      ctx.lineTo(10, hipY - 6);
      ctx.lineTo(sL + 24, shoulderY + 2);
      ctx.closePath();
      ctx.fill();
    } else if (mat === 'jacquard_weave') {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-22, pecY + 8);
      ctx.lineTo(0, pecY + 26);
      ctx.lineTo(22, pecY + 8);
      ctx.moveTo(-22, pecY + 26);
      ctx.lineTo(0, pecY + 44);
      ctx.lineTo(22, pecY + 26);
      ctx.stroke();
    } else if (mat === 'ribbed') {
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 0.9;
      for (let dx = -24; dx <= 24; dx += 6) {
        ctx.beginPath();
        ctx.moveTo(dx, shoulderY + 4);
        ctx.lineTo(dx, hipY - 4);
        ctx.stroke();
      }
    } else if (mat === 'carbon_weave') {
      ctx.strokeStyle = 'rgba(248,246,240,0.13)';
      ctx.lineWidth = 0.9;
      for (let dx = -20; dx <= 16; dx += 12) {
        ctx.beginPath();
        ctx.moveTo(dx, shoulderY + 4);
        ctx.lineTo(dx + 18, hipY - 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dx + 12, shoulderY + 4);
        ctx.lineTo(dx - 6, hipY - 4);
        ctx.stroke();
      }
    } else if (mat === 'metallic_gold_foil') {
      ctx.fillStyle = 'rgba(245,176,65,0.28)';
      ctx.beginPath();
      ctx.moveTo(sL + 4, shoulderY + 6);
      ctx.lineTo(14, hipY - 6);
      ctx.lineTo(28, hipY - 6);
      ctx.lineTo(sL + 22, shoulderY + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Shared 2.5D Canvas Athlete Renderer — mirrors CricketAthleteRig's exact 7.5-head proportions,
 * directional top-left shading gradients, skin tones, body builds, Meme Lords matte-black kit &
 * mandatory helmet with metallic grille/visor, pads, gloves, and willow bat.
 */
export function drawCricketAthleteOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts: CanvasAthleteRenderOpts,
): void {
  const player = opts.player;
  const isMeme = Boolean(player?.isMemePlayer);
  const profile = resolveCharacterProfile(player);
  const lod = resolveAthleteLodTier(scale, opts.forceHighLod);
  const skinKey: PlayerSkinTone = profile.skinTone;
  const skin = SKIN_PALETTES[skinKey] ?? SKIN_PALETTES.medium_tan;
  const build = profile.metrics;
  const face = profile.face;
  const activeKitCfg = opts.isUmpire ? null : opts.customJerseyKit ?? null;

  let kit = resolveAthleteKit(player, opts.teamCode);
  if (activeKitCfg) {
    kit = applyJerseyKitConfigToResolvedKit(kit, activeKitCfg);
  } else if (!isMeme && !opts.teamCode && !player?.previousTeam && opts.fallbackColor) {
    const fc = opts.fallbackColor;
    kit = {
      ...kit,
      isWhiteKit: false,
      primary: fc,
      primaryLight: adjustHex(fc, 38),
      primaryMid: adjustHex(fc, 6),
      primaryDark: adjustHex(fc, -40),
      trouser: adjustHex(fc, -34),
      trouserLight: adjustHex(fc, -8),
      trouserDark: adjustHex(fc, -56),
      helmetShell: adjustHex(fc, -28),
      helmetLight: adjustHex(fc, 28),
      padColor: adjustHex(fc, -10),
    };
  }
  if (opts.isUmpire) {
    kit = {
      ...WHITE_KIT_FALLBACK,
      primary: '#DC2626',
      primaryLight: '#F87171',
      primaryMid: '#DC2626',
      primaryDark: '#881337',
      secondary: '#F8FAFC',
      trouser: '#1E293B',
      trouserLight: '#334155',
      trouserDark: '#0F172A',
      helmetShell: '#F8FAFC',
      helmetLight: '#FFFFFF',
      chestLabel: 'UMP',
      chestText: '#FFFFFF',
    };
  }

  const wearsHelmet =
    !opts.isUmpire &&
    (kit.hasMandatoryHelmet ||
      Boolean(opts.wearsHelmet) ||
      opts.pose === 'bat_stance' ||
      opts.pose === 'bat_drive' ||
      opts.pose === 'bat_loft' ||
      opts.pose === 'wk_crouch');

  // Scale factor mapping 220x340 athlete rig units into stadium canvas units (~34px tall at scale=1)
  // multiplied by each player's unique parametric heightScale so stature differs realistically!
  const s = scale * 0.118 * (opts.isUmpire ? 1 : build.heightScale);
  const shoulderW = build.shoulderHalf;
  const waistW = build.waistHalf;
  const hipW = build.hipHalf;
  const legW = build.thighHalf * 0.92;
  const isCrouch = opts.pose === 'wk_crouch';
  const isSprint = opts.pose === 'field_sprint' || opts.pose === 'bowl_runup';
  const isBackView = opts.view === 'BACK';
  const isBatting =
    opts.pose === 'bat_stance' ||
    opts.pose === 'bat_drive' ||
    opts.pose === 'bat_loft';

  const strideSin = opts.stridePhase ? Math.sin(opts.stridePhase) : 0;
  const strideCos = opts.stridePhase ? Math.cos(opts.stridePhase) : 0;
  const bobSin = opts.idleBobPhase !== undefined ? Math.sin(opts.idleBobPhase) : 0;
  const breathCycle = opts.idleBobPhase !== undefined ? Math.sin(opts.idleBobPhase * 0.68) : 0;
  const windSway = opts.windPhase !== undefined ? Math.sin(opts.windPhase + profile.hash * 0.01) : bobSin * 0.5;
  const sweatLevel = Math.max(0, Math.min(1, opts.sweatLevel ?? 0));
  const dirtLevel = Math.max(0, Math.min(1, opts.dirtLevel ?? 0));
  const followThrough = Math.max(0.3, Math.min(1, opts.contactFollowThrough ?? 0.85));
  const celebPose = opts.celebrationPose ?? 'NONE';
  const celebBlend = celebPose !== 'NONE' ? Math.max(0, Math.min(1, opts.celebrationBlend ?? 0)) : 0;
  const clothEnergy = Math.max(0.25, Math.min(1.5, opts.clothEnergy ?? (celebBlend > 0 ? 0.95 : 0.4)));
  const shoulderTension = Math.max(0, Math.min(1, opts.shoulderTension ?? celebBlend * 0.82));
  const windForce = Math.max(-1, Math.min(1, (opts.windKmh ?? 0) / 18));
  const isSliding = opts.actionStyle === 'SLIDE_STOP';
  const isSpinBowler = opts.bowlingAction === 'SPIN';
  const swingP = opts.swingProgress ?? 0;

  // Fluid knee pump & athletic weight shift
  const strideAmt = isSprint
    ? strideSin * (isSpinBowler ? 20 : 34)
    : strideSin * 18;
  const kneeLiftL = isSprint ? Math.max(0, strideCos) * 16 : 0;
  const kneeLiftR = isSprint ? Math.max(0, -strideCos) * 16 : 0;

  // Living breathing / ready-stance crouch bounce (no static statues!)
  const readyBounce =
    !isSprint && !opts.diving && !isSliding && opts.pose !== 'bat_drive' && opts.pose !== 'bat_loft'
      ? Math.abs(bobSin) * (isCrouch ? 5.5 : 4.2)
      : 0;

  // Batting dynamic weight shift during backlift -> stride -> follow-through
  const batWeightShiftX = isBatting
    ? opts.pose === 'bat_stance'
      ? bobSin * 3.5
      : opts.shotType === 'LOFT'
        ? (swingP - 0.35) * (14 * followThrough)
        : opts.shotType === 'DEFENSIVE'
          ? swingP * 6
          : swingP * (12 * followThrough)
    : 0;

  const bodyDrop =
    opts.diving && !isSliding
      ? 92
      : isSliding
        ? 58
        : isCrouch
          ? 48 + readyBounce
          : opts.pose === 'bat_drive'
            ? 16 + swingP * 6
            : opts.pose === 'bat_loft'
              ? 10 - Math.sin(swingP * Math.PI) * 8
              : opts.pose === 'bowl_release'
                ? (isSpinBowler ? 10 : 18)
                : isSprint
                  ? Math.abs(strideSin) * 8
                  : readyBounce * (1 - celebBlend * 0.72) - celebBlend * 3.5;

  const diveDir = opts.diveSide ?? 1;
  const leanAngle =
    opts.diving && !isSliding
      ? diveDir * 1.18
      : isSliding
        ? -diveDir * 0.44
        : opts.throwing
          ? opts.actionStyle === 'RELAY_THROW'
            ? -0.28
            : -0.22
          : celebBlend > 0.01
            ? (celebPose === 'BALL_RAISE_3W' ? -0.05 : 0.04) * celebBlend
            : opts.pose === 'bat_drive'
              ? 0.14 + swingP * 0.08 * followThrough
              : opts.pose === 'bat_loft'
                ? -0.10 - swingP * 0.12 * followThrough
                : opts.pose === 'bowl_release'
                  ? (isSpinBowler ? 0.10 : 0.22)
                  : isSprint
                    ? (isSpinBowler ? 0.05 : 0.12)
                    : bobSin * 0.025 + breathCycle * 0.012;

  ctx.save();
  ctx.translate(x + batWeightShiftX * s, y);

  // Dynamic ground contact shadow (stretches horizontally during dives/slides, shifts with spotlight)
  const shadowRx = isSliding
    ? (hipW + 58) * s
    : opts.diving
      ? (hipW + 86) * s
      : (hipW + 32) * s;
  const shadowRy = isSliding ? 11 * s : opts.diving ? 10 * s : 14 * s;
  const shadowShiftX = isSliding ? diveDir * 14 * s : opts.diving ? diveDir * 24 * s : 4 * s;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.46)';
  ctx.beginPath();
  ctx.ellipse(shadowShiftX, 3 * s, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim shadow anchor right under cleats
  ctx.fillStyle = 'rgba(2, 6, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1.5 * s, (hipW + 18) * s, 6.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(leanAngle);
  ctx.scale(s, s);

  const hipY = -126 + bodyDrop;
  const waistY = -148 + bodyDrop;
  // Subtle chest/shoulder breath expansion + celebration trapezius/shoulder tension lift
  const breathLift = !isSprint && !opts.diving && !isSliding ? breathCycle * 2.2 : 0;
  const tensionLift = shoulderTension * 4.5;
  const shoulderWBreath = shoulderW * (1 + breathCycle * 0.022 + shoulderTension * 0.032);
  // Multi-node jersey cloth displacement (damped spring ripple + wind force)
  const clothAmp = Math.max(0, Math.min(1.5, opts.clothAmplitudeMult ?? 1));
  const clothPhase = (opts.windPhase ?? 0) * 1.45 + profile.hash * 0.01;
  const clothHemSway =
    ((isSprint ? -strideSin * 5.2 : windSway * 2.8) +
      windForce * 5.5 * clothEnergy +
      (isSliding ? -diveDir * 6.5 : 0)) *
    clothAmp;
  const clothRippleMid = Math.sin(clothPhase * 2.1) * 2.8 * clothEnergy * clothAmp;
  const clothRippleHem = Math.sin(clothPhase * 2.8 - 1.1) * 4.2 * clothEnergy * clothAmp;
  const shoulderY = -222 + bodyDrop * 0.9 - breathLift - tensionLift;
  const headY = -268 + bodyDrop * 0.85 - breathLift * 0.8 - tensionLift * 0.45;
  const kneeY = -64 + bodyDrop * 0.45;
  const soleY = 0;

  // ==================== SIGNATURE MARQUEE CAPE (BEHIND TORSO & LEGS) ====================
  if (!opts.isUmpire && profile.cape.style !== 'none') {
    const capeLen = 158 * profile.cape.lengthRatio;
    const capeSway = isSprint
      ? -strideSin * 20 - 10 + windSway * 6
      : opts.pose === 'bat_drive' || opts.pose === 'bat_loft'
        ? -swingP * 26 * followThrough - 6 + windSway * 4
        : windSway * 9 + bobSin * 3.5;
    const capeFlare = isSprint ? 24 : 14;
    const capeGrad = ctx.createLinearGradient(-shoulderW, shoulderY, shoulderW, shoulderY + capeLen);
    capeGrad.addColorStop(0, profile.cape.primaryHex);
    capeGrad.addColorStop(0.7, adjustHex(profile.cape.primaryHex, -22));
    capeGrad.addColorStop(1, adjustHex(profile.cape.primaryHex, -38));

    ctx.save();
    ctx.fillStyle = capeGrad;
    ctx.strokeStyle = profile.cape.trimHex;
    ctx.lineWidth = lod === 'LOW' ? 2.4 : 3.2;
    ctx.beginPath();
    ctx.moveTo(-shoulderW * 0.92, shoulderY + 4);
    ctx.quadraticCurveTo(
      -shoulderW - capeFlare * 0.6 + capeSway * 0.5,
      shoulderY + capeLen * 0.55,
      -shoulderW - capeFlare + capeSway,
      shoulderY + capeLen,
    );
    ctx.quadraticCurveTo(
      capeSway * 0.9,
      shoulderY + capeLen + (isSprint ? 10 : 6),
      shoulderW + capeFlare + capeSway,
      shoulderY + capeLen - (isSprint ? 6 : 0),
    );
    ctx.quadraticCurveTo(
      shoulderW + capeFlare * 0.6 + capeSway * 0.5,
      shoulderY + capeLen * 0.55,
      shoulderW * 0.92,
      shoulderY + 4,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Long hair silhouette behind shoulders (back layer for front view)
  if (!opts.isUmpire && !wearsHelmet && profile.hairStyle === 'long_hair') {
    ctx.fillStyle = profile.hairColor;
    ctx.beginPath();
    ctx.roundRect(-build.headHalfW - 4, headY - 8, (build.headHalfW + 4) * 2, 54, 10);
    ctx.fill();
  }

  // ==================== LEGS, TROUSERS & PADS ====================
  const batStrideSpread =
    opts.pose === 'bat_drive'
      ? 14 + swingP * 18
      : opts.pose === 'bat_loft'
        ? 12 + swingP * 14
        : 0;
  const leftFootX = isSliding
    ? -hipW * 0.35 + diveDir * 48
    : -hipW * 0.68 - strideAmt * 0.68 - batStrideSpread * 0.55;
  const rightFootX = isSliding
    ? hipW * 0.5 - diveDir * 14
    : hipW * 0.68 + strideAmt * 0.68 + batStrideSpread * 0.45;
  const leftKneeX = isSliding
    ? -hipW * 0.28 + diveDir * 24
    : -hipW * 0.72 - (isCrouch ? 18 : strideAmt * 0.3 + batStrideSpread * 0.35);
  const rightKneeX = isSliding
    ? hipW * 0.62 - diveDir * 8
    : hipW * 0.72 + (isCrouch ? 18 : strideAmt * 0.3 + batStrideSpread * 0.25);

  const trGrad = ctx.createLinearGradient(-hipW, hipY, hipW, soleY);
  trGrad.addColorStop(0, kit.trouserLight);
  trGrad.addColorStop(0.5, kit.trouser);
  trGrad.addColorStop(1, kit.trouserDark);

  const drawLeg = (hipX: number, kX: number, fX: number, liftY = 0) => {
    const legKneeY = kneeY - liftY * 0.65;
    const legFootY = soleY - 12 - liftY;
    ctx.strokeStyle = trGrad;
    ctx.lineWidth = legW * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kX, legKneeY);
    ctx.lineTo(fX, legFootY);
    ctx.stroke();

    // Side team stripe
    ctx.strokeStyle = kit.isMemeKit ? '#D4AF37' : kit.secondary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    const outDir = hipX < 0 ? -1 : 1;
    ctx.moveTo(hipX + outDir * legW * 0.78, hipY + 8);
    ctx.lineTo(kX + outDir * legW * 0.68, kneeY);
    ctx.lineTo(fX + outDir * legW * 0.58, soleY - 16);
    ctx.stroke();

    // Dynamic turf dirt scuff weathering on knees & lower trousers after slides/dives
    if (!opts.isUmpire && dirtLevel > 0.05 && lod !== 'LOW') {
      ctx.fillStyle = `rgba(92, 68, 42, ${(dirtLevel * 0.42).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(kX, legKneeY + 4, legW * 0.82, 11.5, outDir * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(54, 108, 62, ${(dirtLevel * 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(kX + outDir * 2, legKneeY + 18, legW * 0.62, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Batting / WK Protective Leg Pads
    if (isBatting || isCrouch) {
      const padGrad = ctx.createLinearGradient(kX - legW, kneeY - 12, kX + legW, soleY);
      padGrad.addColorStop(0, adjustHex(kit.padColor, 26));
      padGrad.addColorStop(0.5, kit.padColor);
      padGrad.addColorStop(1, adjustHex(kit.padColor, -26));
      ctx.fillStyle = padGrad;
      ctx.strokeStyle = kit.padTrim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(kX - legW * 1.05, kneeY - 18, legW * 2.1, soleY - kneeY + 6, 8);
      ctx.fill();
      ctx.stroke();
      // Horizontal knee-roll ridges
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(kX - legW * 0.85, kneeY - 2);
      ctx.lineTo(kX + legW * 0.85, kneeY - 2);
      ctx.moveTo(kX - legW * 0.85, kneeY + 12);
      ctx.lineTo(kX + legW * 0.85, kneeY + 12);
      ctx.stroke();
    }

    // Spiked Cricket Boot
    ctx.fillStyle = kit.shoeBody;
    ctx.strokeStyle = kit.shoeAccent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(fX + (hipX < 0 ? -4 : 4), soleY - 5, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kit.shoeSole;
    ctx.beginPath();
    ctx.ellipse(fX + (hipX < 0 ? -4 : 4), soleY, 16, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLeg(-hipW * 0.56, leftKneeX, leftFootX, kneeLiftL);
  drawLeg(hipW * 0.56, rightKneeX, rightFootX, kneeLiftR);

  // ==================== SCULPTED TORSO & JERSEY (WITH CLOTH RIPPLE DISPLACEMENT) ====================
  const jerseyGrad = ctx.createLinearGradient(-shoulderWBreath, shoulderY, shoulderWBreath, hipY);
  jerseyGrad.addColorStop(0, kit.primaryLight);
  jerseyGrad.addColorStop(0.45, kit.primary);
  jerseyGrad.addColorStop(1, kit.primaryDark);

  ctx.fillStyle = jerseyGrad;
  ctx.strokeStyle = kit.isMemeKit ? 'rgba(245,210,106,0.45)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-build.neckHalf - 6, shoulderY - 8);
  ctx.quadraticCurveTo(-shoulderWBreath * 0.65, shoulderY - 5 - tensionLift * 0.35, -shoulderWBreath, shoulderY + 10);
  // Multi-node damped vertex wave along left torso seam (chest safe-zone untouched)
  ctx.quadraticCurveTo(
    -waistW * 1.04 + clothHemSway * 0.28 + clothRippleMid,
    (shoulderY + waistY) * 0.5 + 8,
    -waistW + clothHemSway * 0.38 + clothRippleMid * 0.6,
    waistY,
  );
  ctx.lineTo(-hipW + clothHemSway + clothRippleHem, hipY + 4);
  ctx.quadraticCurveTo(
    clothHemSway * 0.9 + clothRippleHem * 0.5,
    hipY + 12 + Math.abs(clothRippleHem) * 0.4,
    hipW + clothHemSway + clothRippleHem * 0.75,
    hipY + 4,
  );
  ctx.lineTo(waistW + clothHemSway * 0.38 - clothRippleMid * 0.5, waistY);
  // Multi-node damped vertex wave along right torso seam
  ctx.quadraticCurveTo(
    waistW * 1.04 + clothHemSway * 0.28 - clothRippleMid,
    (shoulderY + waistY) * 0.5 + 8,
    shoulderWBreath,
    shoulderY + 10,
  );
  ctx.quadraticCurveTo(shoulderWBreath * 0.65, shoulderY - 5 - tensionLift * 0.35, build.neckHalf + 6, shoulderY - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Real-time subtle horizontal fabric tension ripple folds during celebration hold / sprint / wind
  if (lod !== 'LOW' && !opts.isUmpire && (celebBlend > 0.05 || clothEnergy > 0.6)) {
    const foldAlpha = Math.min(0.28, 0.09 + clothEnergy * 0.1 + celebBlend * 0.08);
    ctx.strokeStyle = `rgba(255, 255, 255, ${foldAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-waistW * 0.76 + clothRippleMid * 0.3, waistY - 16);
    ctx.quadraticCurveTo(clothHemSway * 0.3, waistY - 21 + clothRippleMid * 0.7, waistW * 0.76 + clothRippleMid * 0.2, waistY - 15);
    ctx.moveTo(-hipW * 0.72 + clothHemSway * 0.5, hipY - 8);
    ctx.quadraticCurveTo(clothHemSway * 0.7, hipY - 3 + clothRippleHem * 0.5, hipW * 0.72 + clothHemSway * 0.5, hipY - 9);
    ctx.stroke();
  }

  // Full 15-style Jersey Studio Pattern & 7 Material Finishes synchronized on Match Field
  if (activeKitCfg) {
    drawCanvasJerseyPatternAndFinish(
      ctx,
      activeKitCfg,
      -shoulderW,
      shoulderW,
      -hipW,
      hipW,
      shoulderY,
      shoulderY + 26,
      waistY,
      hipY,
      lod,
    );
  } else {
    // Subtle fabric chest chevron & side panel (standard franchised kits)
    ctx.fillStyle = kit.secondary;
    ctx.globalAlpha = kit.isMemeKit ? 0.92 : 0.84;
    ctx.beginPath();
    ctx.moveTo(-shoulderW + 4, shoulderY + 14);
    ctx.lineTo(-waistW + 7, waistY);
    ctx.lineTo(-waistW + 1, waistY + 2);
    ctx.lineTo(-shoulderW + 1, shoulderY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(shoulderW - 4, shoulderY + 14);
    ctx.lineTo(waistW - 7, waistY);
    ctx.lineTo(waistW - 1, waistY + 2);
    ctx.lineTo(shoulderW - 1, shoulderY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Muscular pectoral/deltoid contour shading driven by player's parametric muscleDefinition
  if (lod !== 'LOW' && !opts.isUmpire && build.muscleDefinition > 0.5) {
    const mAlpha = (build.muscleDefinition - 0.42) * 0.34;
    ctx.strokeStyle = `rgba(0,0,0,${mAlpha.toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-shoulderW * 0.62, shoulderY + 28);
    ctx.quadraticCurveTo(-shoulderW * 0.25, shoulderY + 40, -3, shoulderY + 34);
    ctx.moveTo(shoulderW * 0.62, shoulderY + 28);
    ctx.quadraticCurveTo(shoulderW * 0.25, shoulderY + 40, 3, shoulderY + 34);
    ctx.stroke();
  }

  // Fabric seam highlight & natural top-left stadium rim lighting across jersey
  const fabricSheen = ctx.createLinearGradient(-shoulderW, shoulderY, shoulderW, waistY);
  fabricSheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  fabricSheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.03)');
  fabricSheen.addColorStop(0.75, 'rgba(0, 0, 0, 0.06)');
  fabricSheen.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = fabricSheen;
  ctx.beginPath();
  ctx.moveTo(-shoulderW + 2, shoulderY + 10);
  ctx.lineTo(shoulderW - 2, shoulderY + 10);
  ctx.lineTo(waistW, waistY);
  ctx.lineTo(-waistW, waistY);
  ctx.closePath();
  ctx.fill();

  // Subtle horizontal torso fold crease line for athletic cloth depth
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-waistW * 0.72, waistY - 12);
  ctx.quadraticCurveTo(0, waistY - 5, waistW * 0.72, waistY - 12);
  ctx.stroke();

  // Collar (synced to JerseyKitConfig collarId when available)
  ctx.fillStyle = activeKitCfg ? activeKitCfg.accentHex : kit.collar;
  if (activeKitCfg && activeKitCfg.collarId === 'mandarin_band') {
    ctx.beginPath();
    ctx.roundRect(-build.neckHalf - 4, shoulderY - 10, (build.neckHalf + 4) * 2, 7, 3);
    ctx.fill();
  } else if (activeKitCfg && activeKitCfg.collarId === 'folded_polo') {
    ctx.beginPath();
    ctx.roundRect(-build.neckHalf - 5, shoulderY - 11, (build.neckHalf + 5) * 2, 11, 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-build.neckHalf - 5, shoulderY - 9);
    ctx.lineTo(0, shoulderY + 16);
    ctx.lineTo(build.neckHalf + 5, shoulderY - 9);
    ctx.lineTo(0, shoulderY + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Cape Shoulder Clasp & Signature Gold Chain (front view)
  if (!isBackView && !opts.isUmpire) {
    if (profile.cape.style !== 'none') {
      ctx.fillStyle = profile.cape.claspHex;
      ctx.beginPath();
      ctx.arc(-shoulderW * 0.56, shoulderY + 6, 4.2, 0, Math.PI * 2);
      ctx.arc(shoulderW * 0.56, shoulderY + 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (profile.hasGoldChain && lod !== 'LOW') {
      ctx.strokeStyle = '#F5B041';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-build.neckHalf - 1, shoulderY - 4);
      ctx.quadraticCurveTo(0, shoulderY + 24, build.neckHalf + 1, shoulderY - 4);
      ctx.stroke();
      ctx.fillStyle = '#FBE497';
      ctx.beginPath();
      ctx.arc(0, shoulderY + 14, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const activeFont =
    JERSEY_FONTS.find((f) => f.id === activeKitCfg?.fontId) ?? JERSEY_FONTS[0];

  // Bold Chest Wordmark (FRONT) or Font-Synced Back Name & Jersey Number (BACK)
  if (!isBackView) {
    if (kit.isCustomTribute) {
      const displayName = (kit.customTeamName || kit.chestLabel || kit.code).toUpperCase();
      const fontSize = displayName.length > 14 ? 8.2 : displayName.length > 10 ? 9.5 : 11;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${fontSize}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayName, 0, shoulderY + 34, build.chestHalf * 1.62);
      const badgeText = kit.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE;
      ctx.fillStyle = '#FBE497';
      ctx.font = '800 4.6px "JetBrains Mono", monospace';
      ctx.fillText(badgeText, 0, shoulderY + 45, build.chestHalf * 1.66);
    } else if (lod !== 'LOW' || kit.isMemeKit) {
      ctx.fillStyle = kit.chestText;
      ctx.font = kit.isMemeKit
        ? '900 10.5px "Space Grotesk", sans-serif'
        : `${activeFont.italic ? 'italic ' : ''}800 13px ${activeFont.cssFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kit.chestLabel, 0, shoulderY + 38);
    }
  } else {
    // Synchronized back jersey number + name using player's exact jerseyNumberLabel & studio font
    const useGold = Boolean(activeKitCfg?.prestigeGoldFoil) || kit.isMemeKit || kit.isCustomTribute;
    ctx.fillStyle = useGold ? '#F5B041' : 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lod === 'HIGH') {
      ctx.font = `${activeFont.italic ? 'italic ' : ''}800 8.5px ${activeFont.cssFamily}`;
      ctx.fillText(profile.displayBackName, 0, shoulderY + 23, build.chestHalf * 1.5);
    }
    ctx.font = `${activeFont.italic ? 'italic ' : ''}900 ${lod === 'LOW' ? 20 : 22}px ${activeFont.cssFamily}`;
    ctx.fillText(profile.jerseyNumberLabel, 0, shoulderY + 44);
  }

  // Belt & Metallic Buckle
  ctx.fillStyle = kit.isMemeKit ? '#1E222A' : '#0F131C';
  ctx.fillRect(-hipW, hipY - 4, hipW * 2, 7);
  ctx.fillStyle = kit.isMemeKit || activeKitCfg?.prestigeGoldFoil ? '#F5D26A' : '#D4AF37';
  ctx.fillRect(-6, hipY - 5, 12, 9);

  // ==================== ARMS, GLOVES & PROPS ====================
  const armGrad = ctx.createLinearGradient(-shoulderW - 10, shoulderY, -shoulderW + 10, waistY);
  armGrad.addColorStop(0, skin.lit);
  armGrad.addColorStop(0.55, skin.mid);
  armGrad.addColorStop(1, skin.shadow);

  const drawLimb = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    radius: number,
    isSleeve: boolean,
  ) => {
    ctx.strokeStyle = isSleeve ? jerseyGrad : armGrad;
    ctx.lineWidth = radius * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  };

  if (celebBlend > 0.01 && (celebPose === 'BAT_RAISE_50' || celebPose === 'BAT_RAISE_100')) {
    // Smooth kinematic interpolation from batting stance -> raised bat celebration (50 / 100)
    const b = celebBlend;
    const isCentury = celebPose === 'BAT_RAISE_100';
    // Non-dominant hand lifts helmet/salute slightly for 100 or waves modestly for 50
    const leftElbowX = -shoulderWBreath * 0.55 + (-shoulderWBreath * 0.6 - -shoulderWBreath * 0.55) * b;
    const leftElbowY = shoulderY + 52 + (shoulderY - 12 - (shoulderY + 52)) * b;
    drawLimb(-shoulderWBreath, shoulderY + 10, leftElbowX, leftElbowY, build.bicepR * 0.86, true);
    if (b > 0.25) {
      const wave = isCentury ? Math.sin(clothPhase * 2.5) * 14 * b : 0;
      drawLimb(
        leftElbowX,
        leftElbowY,
        leftElbowX - 10 * b + wave,
        leftElbowY - (isCentury ? 48 : 30) * b,
        build.forearmR * 0.82,
        false,
      );
      ctx.fillStyle = kit.gloveColor;
      ctx.beginPath();
      ctx.arc(leftElbowX - 10 * b + wave, leftElbowY - (isCentury ? 52 : 34) * b, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dominant arm rises smoothly overhead holding willow bat high toward pavilion
    const rElbowX = shoulderWBreath * 0.55 + (shoulderWBreath * 0.58 - shoulderWBreath * 0.55) * b;
    const rElbowY = shoulderY + 52 + (shoulderY - 38 - (shoulderY + 52)) * b;
    const rHandX = shoulderWBreath * 0.68 + Math.sin(clothPhase * 2.2) * 5 * b;
    const rHandY = shoulderY + 52 + (shoulderY - 86 - (shoulderY + 52)) * b;
    drawLimb(shoulderWBreath, shoulderY + 10, rElbowX, rElbowY, build.bicepR * 0.9, true);
    drawLimb(rElbowX, rElbowY, rHandX, rHandY, build.forearmR * 0.86, false);

    ctx.save();
    const startPivotX = 10;
    const startPivotY = shoulderY + 54;
    ctx.translate(
      startPivotX + (rHandX - startPivotX) * b,
      startPivotY + (rHandY - startPivotY) * b,
    );
    const baseBatAngle = opts.batAngle ?? -0.45;
    const targetBatAngle = isCentury ? Math.PI * 0.96 : Math.PI * 0.88;
    ctx.rotate(baseBatAngle + (targetBatAngle - baseBatAngle) * b);

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, 10);
    ctx.stroke();

    const batGrad = ctx.createLinearGradient(-11, 8, 11, 8);
    batGrad.addColorStop(0, '#C79B5B');
    batGrad.addColorStop(0.5, '#F5DEB3');
    batGrad.addColorStop(1, '#A6783C');
    ctx.fillStyle = batGrad;
    ctx.strokeStyle = '#784E1D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-11, 8, 22, 92, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = kit.secondary;
    ctx.fillRect(-10.5, 22, 21, 9);

    ctx.fillStyle = kit.gloveColor;
    ctx.strokeStyle = kit.padTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (celebBlend > 0.01 && celebPose === 'BALL_RAISE_3W') {
    // Smooth kinematic interpolation from bowling pose -> raised ball aloft (3-wicket haul)
    const b = celebBlend;
    const pulseWave = Math.sin(clothPhase * 2.4) * 5 * b;
    // Lead arm bends outward for athletic balance
    drawLimb(-shoulderWBreath, shoulderY + 10, -shoulderWBreath - 18 - 10 * b, shoulderY + 42 - 22 * b, build.bicepR * 0.85, true);
    drawLimb(-shoulderWBreath - 18 - 10 * b, shoulderY + 42 - 22 * b, -shoulderWBreath - 28 * b, shoulderY + 10 - 28 * b, build.forearmR * 0.82, false);

    // Bowling arm raises high straight up showcasing match ball aloft
    const rElbowX = shoulderWBreath + 10 * b;
    const rElbowY = shoulderY + 10 - 42 * b;
    const rHandX = shoulderWBreath + 14 * b + pulseWave;
    const rHandY = shoulderY + 10 - 94 * b;
    drawLimb(shoulderWBreath, shoulderY + 10, rElbowX, rElbowY, build.bicepR * 0.9, true);
    drawLimb(rElbowX, rElbowY, rHandX, rHandY, build.forearmR * 0.86, false);

    // Skin hand + raised leather cricket ball
    ctx.fillStyle = skin.mid;
    ctx.beginPath();
    ctx.arc(rHandX, rHandY, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(rHandX, rHandY - 9, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.pose === 'bowl_release' || opts.pose === 'bowl_runup' || opts.armAngle !== undefined) {
    // Bowling windmill arm action
    const rot = opts.armAngle ?? (opts.pose === 'bowl_release' ? -0.35 : -2.2);
    // Non-bowling lead arm
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 14, shoulderY + 52, build.bicepR * 0.85, true);
    drawLimb(-shoulderW - 14, shoulderY + 52, -shoulderW - 6, shoulderY + 86, build.forearmR * 0.85, false);

    // Bowling arm windmill
    ctx.save();
    ctx.translate(shoulderW, shoulderY + 10);
    ctx.rotate(rot);
    drawLimb(0, 0, 0, -40, build.bicepR * 0.9, true);
    drawLimb(0, -36, 0, -86, build.forearmR * 0.88, false);
    ctx.fillStyle = skin.mid;
    ctx.beginPath();
    ctx.arc(0, -89, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (opts.umpireSignal === 'OUT') {
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 12, shoulderY + 62, build.bicepR * 0.82, true);
    drawLimb(shoulderW, shoulderY + 10, shoulderW + 14, shoulderY - 56, build.bicepR * 0.82, false);
  } else if (opts.umpireSignal === 'BOUNDARY') {
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 44, shoulderY - 26, build.bicepR * 0.82, false);
    drawLimb(shoulderW, shoulderY + 10, shoulderW + 44, shoulderY - 26, build.bicepR * 0.82, false);
  } else if (isBatting) {
    // Articulated batting arms with subtle shoulder/elbow rotation through shot arc
    const elbowLift = opts.pose === 'bat_loft' ? -14 * swingP : opts.pose === 'bat_drive' ? -6 * swingP : 0;
    drawLimb(-shoulderWBreath, shoulderY + 10, -shoulderWBreath * 0.55 - swingP * 6, shoulderY + 52 + elbowLift, build.bicepR * 0.88, true);
    drawLimb(shoulderWBreath, shoulderY + 10, shoulderWBreath * 0.55 + swingP * 8, shoulderY + 52 + elbowLift * 0.8, build.bicepR * 0.88, true);

    const swingAngle = opts.batAngle ?? (opts.pose === 'bat_loft' ? 0.95 : opts.pose === 'bat_drive' ? 0.35 : -0.45);
    ctx.save();
    ctx.translate(10, shoulderY + 54);
    ctx.rotate(swingAngle);

    // Bat handle
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, 10);
    ctx.stroke();

    // Willow bat blade with spine highlight
    const batGrad = ctx.createLinearGradient(-11, 8, 11, 8);
    batGrad.addColorStop(0, '#C79B5B');
    batGrad.addColorStop(0.5, '#F5DEB3');
    batGrad.addColorStop(1, '#A6783C');
    ctx.fillStyle = batGrad;
    ctx.strokeStyle = '#784E1D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-11, 8, 22, 92, 5);
    ctx.fill();
    ctx.stroke();

    // Batting grip emblem band
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(-10.5, 22, 21, 9);

    // Protective batting gloves
    ctx.fillStyle = kit.gloveColor;
    ctx.strokeStyle = kit.padTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (isCrouch) {
    // Wicketkeeper gloved hands ready
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 18, shoulderY + 50, build.bicepR * 0.85, true);
    drawLimb(shoulderW, shoulderY + 10, shoulderW + 18, shoulderY + 50, build.bicepR * 0.85, true);
    ctx.fillStyle = kit.gloveColor;
    ctx.strokeStyle = kit.padTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-shoulderW - 18, shoulderY + 54, 12.5, 0, Math.PI * 2);
    ctx.arc(shoulderW + 18, shoulderY + 54, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.throwing) {
    // Realistic overarm fielder throwing follow-through
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 24, shoulderY + 34, build.bicepR * 0.84, true);
    drawLimb(-shoulderW - 24, shoulderY + 34, -shoulderW - 36, shoulderY + 58, build.forearmR * 0.84, false);
    drawLimb(shoulderW, shoulderY + 10, shoulderW + 22, shoulderY - 34, build.bicepR * 0.86, true);
    drawLimb(shoulderW + 22, shoulderY - 34, shoulderW + 30, shoulderY - 76, build.forearmR * 0.84, false);
  } else if (opts.diving && !isSliding) {
    // Full-stretch diving boundary save arms
    const reachDir = diveDir;
    drawLimb(-shoulderWBreath, shoulderY + 10, reachDir * (shoulderWBreath + 26), shoulderY - 32, build.bicepR * 0.84, true);
    drawLimb(reachDir * (shoulderWBreath + 26), shoulderY - 32, reachDir * (shoulderWBreath + 46), shoulderY - 62, build.forearmR * 0.82, false);
    drawLimb(shoulderWBreath, shoulderY + 10, reachDir * (shoulderWBreath + 32), shoulderY - 22, build.bicepR * 0.84, true);
    drawLimb(reachDir * (shoulderWBreath + 32), shoulderY - 22, reachDir * (shoulderWBreath + 52), shoulderY - 50, build.forearmR * 0.82, false);
  } else if (isSliding) {
    // Athletic boundary sliding stop: trailing brace arm + low scooping reach arm
    const reachDir = diveDir;
    drawLimb(-shoulderWBreath, shoulderY + 10, -reachDir * (shoulderWBreath + 26), shoulderY + 42, build.bicepR * 0.82, true);
    drawLimb(-reachDir * (shoulderWBreath + 26), shoulderY + 42, -reachDir * (shoulderWBreath + 38), shoulderY + 72, build.forearmR * 0.82, false);
    drawLimb(shoulderWBreath, shoulderY + 10, reachDir * (shoulderWBreath + 22), shoulderY + 46, build.bicepR * 0.84, true);
    drawLimb(reachDir * (shoulderWBreath + 22), shoulderY + 46, reachDir * (shoulderWBreath + 40), shoulderY + 74, build.forearmR * 0.82, false);
  } else {
    // Alert ready bounce or high-tempo sprinting fielders
    const armSwing = isSprint ? strideSin * 28 : bobSin * 5;
    const readySpread = isSprint ? 16 : 22;
    drawLimb(-shoulderWBreath, shoulderY + 10, -shoulderWBreath - readySpread, shoulderY + 46 - armSwing, build.bicepR * 0.82, true);
    drawLimb(-shoulderWBreath - readySpread, shoulderY + 46 - armSwing, -shoulderWBreath - readySpread + 2, shoulderY + 78 - armSwing, build.forearmR * 0.82, false);
    drawLimb(shoulderWBreath, shoulderY + 10, shoulderWBreath + readySpread, shoulderY + 46 + armSwing, build.bicepR * 0.82, true);
    drawLimb(shoulderWBreath + readySpread, shoulderY + 46 + armSwing, shoulderWBreath + readySpread - 2, shoulderY + 78 + armSwing, build.forearmR * 0.82, false);
  }

  // ==================== NECK, HEAD & HELMET ====================
  ctx.fillStyle = skin.mid;
  ctx.fillRect(-build.neckHalf, headY + 14, build.neckHalf * 2, shoulderY - headY - 10);

  if (wearsHelmet) {
    // Sleek Protective Cricket Helmet + Visor + Metallic Grille
    const helmGrad = ctx.createRadialGradient(-7, headY - 10, 2, 0, headY, build.headHalfH + 10);
    helmGrad.addColorStop(0, kit.helmetLight);
    helmGrad.addColorStop(0.55, kit.helmetShell);
    helmGrad.addColorStop(1, '#07080B');
    ctx.fillStyle = helmGrad;
    ctx.strokeStyle = kit.isMemeKit ? 'rgba(245,210,106,0.55)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, headY - 2, build.headHalfW + 5, build.headHalfH + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!isBackView) {
      // Exposed lower face behind grille
      ctx.fillStyle = skin.shadow;
      ctx.beginPath();
      ctx.ellipse(0, headY + 7, build.headHalfW - 2, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Visor peak
      ctx.fillStyle = kit.helmetVisor;
      ctx.beginPath();
      ctx.ellipse(0, headY - 3, build.headHalfW + 7, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Metallic Face Grille bars
      ctx.strokeStyle = kit.grilleColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-build.headHalfW - 1, headY + 4);
      ctx.lineTo(build.headHalfW + 1, headY + 4);
      ctx.moveTo(-build.headHalfW + 2, headY + 10);
      ctx.lineTo(build.headHalfW - 2, headY + 10);
      ctx.moveTo(-6, headY - 1);
      ctx.lineTo(-4, headY + 14);
      ctx.moveTo(6, headY - 1);
      ctx.lineTo(4, headY + 14);
      ctx.stroke();
    }
  } else {
    // Parametric Athlete Head with unique jawline, cheekbones, brow ridge, hair, beard & specs
    const jawW = build.headHalfW * face.jawWidthRatio;
    const jawSq = face.jawSquareness;
    // Subsurface-inspired skin shading (warm hemoglobin scatter eliminates plastic sheen)
    const headGrad = ctx.createRadialGradient(-5, headY - 7, 2, 0, headY, build.headHalfH + 4);
    headGrad.addColorStop(0, skin.highlight);
    headGrad.addColorStop(0.45, skin.lit);
    headGrad.addColorStop(0.76, skin.mid);
    headGrad.addColorStop(1, skin.shadow);
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(-build.headHalfW, headY - 4);
    ctx.bezierCurveTo(
      -build.headHalfW,
      headY - build.headHalfH - 2,
      build.headHalfW,
      headY - build.headHalfH - 2,
      build.headHalfW,
      headY - 4,
    );
    ctx.lineTo(jawW, headY + 8);
    ctx.bezierCurveTo(
      jawW,
      headY + 14 + jawSq * 6,
      jawW * (0.35 + jawSq * 0.35),
      headY + build.headHalfH + 1,
      0,
      headY + build.headHalfH + 2,
    );
    ctx.bezierCurveTo(
      -jawW * (0.35 + jawSq * 0.35),
      headY + build.headHalfH + 1,
      -jawW,
      headY + 14 + jawSq * 6,
      -jawW,
      headY + 8,
    );
    ctx.closePath();
    ctx.fill();

    // Warm subsurface scattering bloom across cheeks/jaw/ear rim under floodlights
    if (!isBackView && lod !== 'LOW') {
      const sssGrad = ctx.createRadialGradient(
        -build.headHalfW * 0.48,
        headY + 4,
        1,
        -build.headHalfW * 0.48,
        headY + 4,
        build.headHalfW * 0.9,
      );
      const sssAlpha = 0.19 * Math.max(0, Math.min(1.2, opts.sssStrength ?? 1));
      sssGrad.addColorStop(0, `rgba(220, 108, 92, ${sssAlpha.toFixed(3)})`);
      sssGrad.addColorStop(1, 'rgba(220, 108, 92, 0)');
      ctx.fillStyle = sssGrad;
      ctx.fill();

      // Subtle nose bridge geometry scaled per player's FacialAnatomyProfile
      if (lod === 'HIGH' && !opts.isUmpire) {
        ctx.strokeStyle = skin.shadow;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 1.15 * face.noseWidth;
        ctx.beginPath();
        ctx.moveTo(0, headY + 1.5);
        ctx.lineTo(-face.noseWidth * 1.1, headY + 8.5);
        ctx.lineTo(face.noseWidth * 1.4, headY + 8.8);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Dynamic match-exertion sweat sheen highlight on temple & brow
      if (sweatLevel > 0.08 && lod === 'HIGH') {
        ctx.fillStyle = `rgba(255, 252, 240, ${(sweatLevel * 0.24).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(-build.headHalfW * 0.38, headY - 3, 3.2, 1.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(build.headHalfW * 0.34, headY + 6, 2.0, 1.0, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Distinct hairstyles (7 styles: short_crop, fade_pomp, slick_back, curly_volume, buzz, long_hair, man_bun)
    ctx.fillStyle = profile.hairColor;
    if (isBackView) {
      ctx.beginPath();
      ctx.ellipse(0, headY - 4, build.headHalfW + 1, build.headHalfH - 1, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-build.headHalfW, headY - 6, build.headHalfW * 2, profile.hairStyle === 'long_hair' ? 38 : 16, 4);
      ctx.fill();
      if (profile.hairStyle === 'man_bun') {
        ctx.beginPath();
        ctx.arc(0, headY - 4, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const hs = profile.hairStyle;
      if (hs === 'buzz') {
        ctx.beginPath();
        ctx.ellipse(0, headY - 10, build.headHalfW, 10, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else if (hs === 'fade_pomp') {
        ctx.beginPath();
        ctx.moveTo(-build.headHalfW, headY - 6);
        ctx.quadraticCurveTo(-build.headHalfW, headY - 26, 2, headY - 28);
        ctx.quadraticCurveTo(build.headHalfW + 2, headY - 22, build.headHalfW, headY - 6);
        ctx.closePath();
        ctx.fill();
      } else if (hs === 'curly_volume') {
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(i * (build.headHalfW * 0.28), headY - 15 - (3 - Math.abs(i)) * 2.2, 6.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hs === 'man_bun') {
        ctx.beginPath();
        ctx.ellipse(0, headY - 11, build.headHalfW + 0.5, 11, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, headY - 23, 6.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (hs === 'long_hair') {
        ctx.beginPath();
        ctx.ellipse(0, headY - 10, build.headHalfW + 2.5, 12.5, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else if (hs === 'slick_back') {
        ctx.beginPath();
        ctx.ellipse(0, headY - 10, build.headHalfW + 1, 13, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, headY - 9, build.headHalfW + 1, 12, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }

      // Close-up facial bone structure, eyes, beard & signature eyewear (HIGH LOD)
      if (lod === 'HIGH' && !opts.isUmpire) {
        // Cheekbone highlight + brow ridge shadow
        ctx.fillStyle = `rgba(255,255,255,${(face.cheekboneProminence * 0.16).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(-6.4, headY + 5.5, 3.0, 1.5, 0, 0, Math.PI * 2);
        ctx.ellipse(6.4, headY + 5.5, 3.0, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Brow ridge
        ctx.strokeStyle = profile.hairColor;
        ctx.lineWidth = 1.4 + face.browRidgeWeight * 1.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-face.eyeSpacing - 3, headY - 1.8);
        ctx.lineTo(-face.eyeSpacing + 2.6, headY - 1.2);
        ctx.moveTo(face.eyeSpacing - 2.6, headY - 1.2);
        ctx.lineTo(face.eyeSpacing + 3, headY - 1.8);
        ctx.stroke();

        // Eyes or Eyewear
        if (profile.specsStyle === 'aviator_shades') {
          ctx.fillStyle = '#0B0B0D';
          ctx.strokeStyle = '#F5B041';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(-face.eyeSpacing, headY + 2.2, 4.6, 3.0, 0, 0, Math.PI * 2);
          ctx.ellipse(face.eyeSpacing, headY + 2.2, 4.6, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (profile.specsStyle === 'sport_visor') {
          ctx.fillStyle = 'rgba(56,189,248,0.85)';
          ctx.beginPath();
          ctx.roundRect(-10.5, headY - 0.8, 21, 5.2, 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#171212';
          ctx.beginPath();
          ctx.arc(-face.eyeSpacing, headY + 2.2, 1.5 * face.eyeScale, 0, Math.PI * 2);
          ctx.arc(face.eyeSpacing, headY + 2.2, 1.5 * face.eyeScale, 0, Math.PI * 2);
          ctx.fill();
          if (profile.specsStyle === 'classic_frames') {
            ctx.strokeStyle = '#F8F6F0';
            ctx.lineWidth = 1.1;
            ctx.strokeRect(-face.eyeSpacing - 3.6, headY - 0.4, 7.2, 4.8);
            ctx.strokeRect(face.eyeSpacing - 3.6, headY - 0.4, 7.2, 4.8);
          }
        }
      }

      // Beard styles (rendered at HIGH and MEDIUM LOD so identity carries across pitch)
      if (lod !== 'LOW' && !opts.isUmpire && profile.beardStyle !== 'clean') {
        ctx.fillStyle = profile.hairColor;
        ctx.globalAlpha = profile.beardStyle === 'stubble' ? 0.34 : 0.72;
        ctx.beginPath();
        if (profile.beardStyle === 'goatee') {
          ctx.ellipse(0, headY + 16, 5.2, 5.8, 0, 0, Math.PI * 2);
        } else {
          ctx.moveTo(-jawW + 1, headY + 8);
          ctx.quadraticCurveTo(0, headY + build.headHalfH + 6, jawW - 1, headY + 8);
          ctx.lineTo(jawW - 3.5, headY + 10);
          ctx.quadraticCurveTo(0, headY + 16, -jawW + 3.5, headY + 10);
          ctx.closePath();
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Subtle team cap visor for outfielders
      if (opts.pose === 'field_ready' || opts.pose === 'field_sprint') {
        ctx.fillStyle = kit.helmetShell;
        ctx.beginPath();
        ctx.ellipse(0, headY - 12, build.headHalfW + 2.2, 6.8, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
