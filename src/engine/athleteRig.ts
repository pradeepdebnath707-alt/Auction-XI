import {
  CustomFranchiseConfig,
  INDIAN_ARMY_NAVY_TRIBUTE_BADGE,
  OFFICIAL_IPL_FRANCHISES,
  Player,
} from './types';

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

export interface CanvasAthleteRenderOpts {
  player?: Partial<AthleteVisualInput> | null;
  teamCode?: string | null;
  fallbackColor?: string;
  pose: AthletePose;
  view?: 'FRONT' | 'BACK';
  batAngle?: number;
  armAngle?: number;
  stridePhase?: number;
  diving?: boolean;
  umpireSignal?: 'NONE' | 'OUT' | 'BOUNDARY';
  isUmpire?: boolean;
  wearsHelmet?: boolean;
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
  const skinKey: PlayerSkinTone = player?.skinTone ?? 'medium_tan';
  const buildKey: PlayerBodyBuild = player?.bodyBuild ?? 'athletic';
  const skin = SKIN_PALETTES[skinKey] ?? SKIN_PALETTES.medium_tan;
  const build = BUILD_METRICS[buildKey] ?? BUILD_METRICS.athletic;

  let kit = resolveAthleteKit(player, opts.teamCode);
  if (!isMeme && !opts.teamCode && !player?.previousTeam && opts.fallbackColor) {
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
  const s = scale * 0.118;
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
  const strideAmt = isSprint ? strideSin * 28 : strideSin * 16;
  const bodyDrop = isCrouch ? 46 : opts.pose === 'bat_drive' ? 14 : opts.pose === 'bat_loft' ? 8 : 0;
  const leanAngle =
    opts.diving
      ? 0.68
      : opts.pose === 'bat_drive'
        ? 0.12
        : opts.pose === 'bat_loft'
          ? -0.09
          : opts.pose === 'bowl_release'
            ? 0.15
            : isSprint
              ? 0.08
              : 0;

  ctx.save();
  ctx.translate(x, y);

  // Ground contact shadow (directional from top-left spotlight)
  ctx.fillStyle = 'rgba(2, 6, 16, 0.48)';
  ctx.beginPath();
  ctx.ellipse(3 * s, 3 * s, (hipW + 30) * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(leanAngle);
  ctx.scale(s, s);

  const hipY = -126 + bodyDrop;
  const waistY = -148 + bodyDrop;
  const shoulderY = -222 + bodyDrop * 0.9;
  const headY = -268 + bodyDrop * 0.85;
  const kneeY = -64 + bodyDrop * 0.45;
  const soleY = 0;

  // ==================== LEGS, TROUSERS & PADS ====================
  const leftFootX = -hipW * 0.68 - strideAmt * 0.65;
  const rightFootX = hipW * 0.68 + strideAmt * 0.65;
  const leftKneeX = -hipW * 0.72 - (isCrouch ? 16 : strideAmt * 0.25);
  const rightKneeX = hipW * 0.72 + (isCrouch ? 16 : strideAmt * 0.25);

  const trGrad = ctx.createLinearGradient(-hipW, hipY, hipW, soleY);
  trGrad.addColorStop(0, kit.trouserLight);
  trGrad.addColorStop(0.5, kit.trouser);
  trGrad.addColorStop(1, kit.trouserDark);

  const drawLeg = (hipX: number, kX: number, fX: number) => {
    ctx.strokeStyle = trGrad;
    ctx.lineWidth = legW * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kX, kneeY);
    ctx.lineTo(fX, soleY - 12);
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

  drawLeg(-hipW * 0.56, leftKneeX, leftFootX);
  drawLeg(hipW * 0.56, rightKneeX, rightFootX);

  // ==================== SCULPTED TORSO & JERSEY ====================
  const jerseyGrad = ctx.createLinearGradient(-shoulderW, shoulderY, shoulderW, hipY);
  jerseyGrad.addColorStop(0, kit.primaryLight);
  jerseyGrad.addColorStop(0.45, kit.primary);
  jerseyGrad.addColorStop(1, kit.primaryDark);

  ctx.fillStyle = jerseyGrad;
  ctx.strokeStyle = kit.isMemeKit ? 'rgba(245,210,106,0.45)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-build.neckHalf - 6, shoulderY - 8);
  ctx.quadraticCurveTo(-shoulderW * 0.65, shoulderY - 5, -shoulderW, shoulderY + 10);
  ctx.lineTo(-waistW, waistY);
  ctx.lineTo(-hipW, hipY + 4);
  ctx.quadraticCurveTo(0, hipY + 12, hipW, hipY + 4);
  ctx.lineTo(waistW, waistY);
  ctx.lineTo(shoulderW, shoulderY + 10);
  ctx.quadraticCurveTo(shoulderW * 0.65, shoulderY - 5, build.neckHalf + 6, shoulderY - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle fabric chest chevron & side panel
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

  // V-Neck collar
  ctx.fillStyle = kit.collar;
  ctx.beginPath();
  ctx.moveTo(-build.neckHalf - 5, shoulderY - 9);
  ctx.lineTo(0, shoulderY + 16);
  ctx.lineTo(build.neckHalf + 5, shoulderY - 9);
  ctx.lineTo(0, shoulderY + 2);
  ctx.closePath();
  ctx.fill();

  // Bold Chest Wordmark (Custom Tribute Team Name + INDIAN ARMY • NAVY badge, MEME LORDS, or Franchise Code)
  if (!isBackView) {
    if (kit.isCustomTribute) {
      const displayName = (kit.customTeamName || kit.chestLabel || kit.code).toUpperCase();
      const fontSize = displayName.length > 14 ? 8.2 : displayName.length > 10 ? 9.5 : 11;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${fontSize}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayName, 0, shoulderY + 34, build.chestHalf * 1.62);
      // Small crisp tribute badge beneath custom team name
      const badgeText = kit.tributeBadge || INDIAN_ARMY_NAVY_TRIBUTE_BADGE;
      ctx.fillStyle = '#FBE497';
      ctx.font = '800 4.6px "JetBrains Mono", monospace';
      ctx.fillText(badgeText, 0, shoulderY + 45, build.chestHalf * 1.66);
    } else {
      ctx.fillStyle = kit.chestText;
      ctx.font = kit.isMemeKit
        ? '900 10.5px "Space Grotesk", sans-serif'
        : '800 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kit.chestLabel, 0, shoulderY + 38);
    }
  } else {
    // Jersey back number glint for bowlers/back-view athletes
    ctx.fillStyle = kit.isMemeKit || kit.isCustomTribute ? '#F5D26A' : 'rgba(255,255,255,0.85)';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const num = (stableAthleteHash(player?.id ?? player?.name ?? '7') % 99) + 1;
    ctx.fillText(String(num), 0, shoulderY + 42);
  }

  // Belt & Metallic Buckle
  ctx.fillStyle = kit.isMemeKit ? '#1E222A' : '#0F131C';
  ctx.fillRect(-hipW, hipY - 4, hipW * 2, 7);
  ctx.fillStyle = kit.isMemeKit ? '#F5D26A' : '#D4AF37';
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

  if (opts.pose === 'bowl_release' || opts.pose === 'bowl_runup' || opts.armAngle !== undefined) {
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
    // Batting arms holding detailed English willow bat
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW * 0.55, shoulderY + 52, build.bicepR * 0.88, true);
    drawLimb(shoulderW, shoulderY + 10, shoulderW * 0.55, shoulderY + 52, build.bicepR * 0.88, true);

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
  } else {
    // Ready / sprinting fielders
    const armSwing = isSprint ? strideSin * 24 : 0;
    drawLimb(-shoulderW, shoulderY + 10, -shoulderW - 16, shoulderY + 48 - armSwing, build.bicepR * 0.82, true);
    drawLimb(-shoulderW - 16, shoulderY + 48 - armSwing, -shoulderW - 14, shoulderY + 80 - armSwing, build.forearmR * 0.82, false);
    drawLimb(shoulderW, shoulderY + 10, shoulderW + 16, shoulderY + 48 + armSwing, build.bicepR * 0.82, true);
    drawLimb(shoulderW + 16, shoulderY + 48 + armSwing, shoulderW + 14, shoulderY + 80 + armSwing, build.forearmR * 0.82, false);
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
    // Realistic Athlete Head with Directional Shading
    const headGrad = ctx.createRadialGradient(-5, headY - 7, 2, 0, headY, build.headHalfH + 4);
    headGrad.addColorStop(0, skin.highlight);
    headGrad.addColorStop(0.45, skin.lit);
    headGrad.addColorStop(0.8, skin.mid);
    headGrad.addColorStop(1, skin.shadow);
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY, build.headHalfW, build.headHalfH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Athletic hair crown / back fade
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(0, headY - (isBackView ? 4 : 9), build.headHalfW + 1, isBackView ? build.headHalfH - 1 : 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    if (isBackView) {
      ctx.beginPath();
      ctx.roundRect(-build.headHalfW, headY - 6, build.headHalfW * 2, 16, 4);
      ctx.fill();
    } else if (opts.pose === 'field_ready' || opts.pose === 'field_sprint') {
      // Subtle team cap visor for outfielders
      ctx.fillStyle = kit.helmetShell;
      ctx.beginPath();
      ctx.ellipse(0, headY - 11, build.headHalfW + 2, 7.5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
