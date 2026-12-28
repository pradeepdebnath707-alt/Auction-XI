import { roundCr, subCr } from './auctionEngine';
import {
  JerseyCollarId,
  JerseyColorPalette,
  JerseyFontId,
  JerseyKitConfig,
  JerseyMaterialId,
  JerseyStyleId,
  JerseyTier,
  JerseyTrimId,
  Player,
} from './types';

export interface JerseyStyleSpec {
  id: JerseyStyleId;
  name: string;
  tier: JerseyTier;
  costCr: number;
  minTitles?: number;
  minSeason?: number;
  description: string;
}

/* ==================== WCAG AA CONTRAST AUTO-PAIRING ==================== */

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function computeWcagContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

export function autoPairContrastText(bgHex: string): {
  textHex: string;
  contrastRatio: number;
} {
  const light = '#F8F6F0';
  const dark = '#0B0B0D';
  const lightRatio = computeWcagContrastRatio(bgHex, light);
  const darkRatio = computeWcagContrastRatio(bgHex, dark);
  return lightRatio >= darkRatio
    ? { textHex: light, contrastRatio: lightRatio }
    : { textHex: dark, contrastRatio: darkRatio };
}

function makePalette(
  id: string,
  group: JerseyColorPalette['group'],
  name: string,
  primary: string,
  secondary: string,
  accent: string,
): JerseyColorPalette {
  const pair = autoPairContrastText(primary);
  return {
    id,
    group,
    name,
    primary,
    secondary,
    accent,
    textHex: pair.textHex,
    contrastRatio: pair.contrastRatio,
  };
}

/* ==================== 15 PREMIUM JERSEY STYLES ==================== */

export const JERSEY_STYLES: JerseyStyleSpec[] = [
  // Starter (5)
  {
    id: 'classic_collar',
    name: 'Classic Collar',
    tier: 'STARTER',
    costCr: 0,
    description: 'Timeless heritage silhouette with structured contrast collar.',
  },
  {
    id: 'pinstripe',
    name: 'Pinstripe',
    tier: 'STARTER',
    costCr: 1.5,
    description: 'Tailored vertical pinstripes honoring classic T20 kits.',
  },
  {
    id: 'diagonal_sash',
    name: 'Diagonal Sash',
    tier: 'STARTER',
    costCr: 2.0,
    description: 'Bold shoulder-to-hip diagonal accent ribbon.',
  },
  {
    id: 'color_block_split',
    name: 'Color-Block Split',
    tier: 'STARTER',
    costCr: 2.2,
    description: 'Crisp two-tone split with architectural seam balance.',
  },
  {
    id: 'solar_gradient',
    name: 'Solar Gradient',
    tier: 'STARTER',
    costCr: 2.5,
    description: 'Warm sunlit vertical fade across chest to hem.',
  },
  // Pro (5)
  {
    id: 'apex_chevron',
    name: 'Apex Chevron',
    tier: 'PRO',
    costCr: 4.0,
    minSeason: 2,
    description: 'Stacked forward-pointing chevrons framing the chest crest.',
  },
  {
    id: 'hex_mesh',
    name: 'Hex-Mesh',
    tier: 'PRO',
    costCr: 4.5,
    minSeason: 2,
    description: 'Micro-hex tactical armor grid engineered for floodlights.',
  },
  {
    id: 'asymmetric_blaze',
    name: 'Asymmetric Blaze',
    tier: 'PRO',
    costCr: 5.0,
    minSeason: 3,
    description: 'Swept flame-cut side blade running shoulder to waist.',
  },
  {
    id: 'tribal_armor',
    name: 'Tribal Armor',
    tier: 'PRO',
    costCr: 6.0,
    minSeason: 3,
    description: 'Layered geometric shoulder plates and torso chevron.',
  },
  {
    id: 'horizon_sunrise',
    name: 'Horizon Sunrise',
    tier: 'PRO',
    costCr: 7.0,
    minSeason: 2,
    description: 'Signature Black & Sunrise Golden horizon bands.',
  },
  // Signature / Graphic Motifs (5)
  {
    id: 'dragon',
    name: 'Dragon',
    tier: 'SIGNATURE',
    costCr: 8.5,
    minSeason: 3,
    description: 'Coiled crimson/gold dragon silhouette climbing the ribs.',
  },
  {
    id: 'elemental_ember',
    name: 'Elemental Ember',
    tier: 'SIGNATURE',
    costCr: 9.5,
    minTitles: 1,
    description: 'Rising solar-flare arcs surging from the lower hem.',
  },
  {
    id: 'storm_vortex',
    name: 'Storm Vortex',
    tier: 'SIGNATURE',
    costCr: 10.5,
    minTitles: 1,
    description: 'Swirling storm-violet geometric vortex centerpiece.',
  },
  {
    id: 'champion_gold_trim',
    name: 'Champion Gold-Trim',
    tier: 'SIGNATURE',
    costCr: 12.0,
    minTitles: 1,
    description: 'Gold-braided sleeves, collar & side piping for holders.',
  },
  {
    id: 'dynasty_legend',
    name: 'Dynasty Legend',
    tier: 'SIGNATURE',
    costCr: 14.0,
    minTitles: 2,
    description: 'Imperial multi-title crest and gold crown motif.',
  },
];

/* ==================== 25 CURATED WCAG AA PALETTES ==================== */

export const JERSEY_COLOR_PALETTES: JerseyColorPalette[] = [
  // Signature & Elemental (6)
  makePalette('obsidian_venom', 'Signature & Elemental', 'Obsidian Venom', '#0B0B0D', '#047857', '#D4AF37'),
  makePalette('obsidian_sunrise', 'Signature & Elemental', 'Obsidian & Sunrise Gold', '#0B0B0D', '#F5B041', '#D9822B'),
  makePalette('solar_ember', 'Signature & Elemental', 'Solar Ember', '#1C1917', '#E85D3F', '#F5B041'),
  makePalette('frost_wave', 'Signature & Elemental', 'Frost Wave', '#0F172A', '#38BDF8', '#F0F9FF'),
  makePalette('verdant_earth', 'Signature & Elemental', 'Verdant Earth', '#064E3B', '#22C55E', '#F8F6F0'),
  makePalette('storm_vortex', 'Signature & Elemental', 'Storm Vortex', '#1E1B4B', '#8B5CF6', '#CBD5E1'),
  // Classic Franchise (4)
  makePalette('royal_blue_gold', 'Classic Franchise', 'Royal Blue & Gold', '#1D4ED8', '#FBBF24', '#FFFFFF'),
  makePalette('crimson_charcoal', 'Classic Franchise', 'Crimson & Charcoal', '#991B1B', '#1F2937', '#F8F6F0'),
  makePalette('emerald_cream', 'Classic Franchise', 'Emerald & Cream', '#065F46', '#FEF3C7', '#D97706'),
  makePalette('sky_slate', 'Classic Franchise', 'Deep Sky & Silver', '#075985', '#CBD5E1', '#F5B041'),
  // Bold & Modern (5)
  makePalette('magenta_obsidian', 'Bold & Modern', 'Magenta & Obsidian', '#831843', '#0B0B0D', '#F9A8D4'),
  makePalette('teal_coral', 'Bold & Modern', 'Teal & Coral', '#115E59', '#FB7185', '#FDE68A'),
  makePalette('lime_slate', 'Bold & Modern', 'Electric Lime & Slate', '#1E293B', '#84CC16', '#F8F6F0'),
  makePalette('burnt_orange_black', 'Bold & Modern', 'Burnt Orange & Jet', '#111827', '#EA580C', '#F8F6F0'),
  makePalette('ruby_pearl', 'Bold & Modern', 'Ruby & Pearl', '#881337', '#F8FAFC', '#FB7185'),
  // Heritage & Royal (5)
  makePalette('maroon_champagne', 'Heritage & Royal', 'Maroon & Champagne', '#4A1432', '#FCD34D', '#FFFBEB'),
  makePalette('purple_antique_gold', 'Heritage & Royal', 'Purple & Antique Gold', '#3B0764', '#D97706', '#DDD6FE'),
  makePalette('ivory_forest', 'Heritage & Royal', 'Ivory & Forest Green', '#F8F6F0', '#14532D', '#0B0B0D'),
  makePalette('bronze_onyx', 'Heritage & Royal', 'Bronze & Onyx', '#18181B', '#B45309', '#F5B041'),
  makePalette('platinum_sapphire', 'Heritage & Royal', 'Platinum & Sapphire', '#1E3A8A', '#E2E8F0', '#F5B041'),
  // Neon & Night-Match (5)
  makePalette('cyber_cyan_pitch', 'Neon & Night-Match', 'Cyber Cyan & Pitch', '#020617', '#38BDF8', '#ECFEFF'),
  makePalette('ultraviolet_chrome', 'Neon & Night-Match', 'Ultraviolet & Chrome', '#2E1065', '#A855F7', '#F1F5F9'),
  makePalette('midnight_teal_volt', 'Neon & Night-Match', 'Midnight Teal & Volt', '#042F2E', '#EAB308', '#5EEAD4'),
  makePalette('carbon_crimson', 'Neon & Night-Match', 'Carbon & Crimson', '#1C1C22', '#E85D3F', '#F5B041'),
  makePalette('arctic_cobalt', 'Neon & Night-Match', 'Arctic White & Cobalt', '#F8FAFC', '#1D4ED8', '#0B0B0D'),
];

/* ==================== 7 MATERIAL FINISHES ==================== */

export const JERSEY_MATERIALS: Array<{
  id: JerseyMaterialId;
  name: string;
  tier: JerseyTier;
  costCr: number;
  sheenNote: string;
}> = [
  { id: 'matte', name: 'Matte', tier: 'STARTER', costCr: 0, sheenNote: 'Low-glare breathable knit base.' },
  { id: 'micro_perforated', name: 'Micro-Perforated', tier: 'STARTER', costCr: 1.5, sheenNote: 'Laser-cut cooling mesh panels.' },
  { id: 'satin_sheen', name: 'Satin Sheen', tier: 'PRO', costCr: 2.5, sheenNote: 'Silky floodlight-catching finish.' },
  { id: 'jacquard_weave', name: 'Jacquard Weave', tier: 'PRO', costCr: 3.0, sheenNote: 'Raised tonal geometric fabric pattern.' },
  { id: 'ribbed', name: 'Ribbed', tier: 'PRO', costCr: 3.2, sheenNote: 'Structured vertical pro-league rib texture.' },
  { id: 'carbon_weave', name: 'Carbon Weave', tier: 'SIGNATURE', costCr: 4.5, sheenNote: 'Cross-hatch matte carbon diagonal weave.' },
  { id: 'metallic_gold_foil', name: 'Metallic Gold-Foil', tier: 'SIGNATURE', costCr: 6.0, sheenNote: 'Mirror-gold embossed foil shimmer.' },
];

/* ==================== 4 TYPOGRAPHY STYLES ==================== */

export const JERSEY_FONTS: Array<{
  id: JerseyFontId;
  name: string;
  costCr: number;
  cssFamily: string;
  letterSpacing: string;
  italic?: boolean;
}> = [
  { id: 'modern_geometric', name: 'Modern Geometric', costCr: 0, cssFamily: '"Plus Jakarta Sans", "Space Grotesk", sans-serif', letterSpacing: '0.07em' },
  { id: 'athletic_block', name: 'Athletic Block', costCr: 1.4, cssFamily: 'Impact, "Arial Black", sans-serif', letterSpacing: '0.04em' },
  { id: 'heritage_serif', name: 'Heritage Serif', costCr: 1.8, cssFamily: 'Georgia, "Times New Roman", serif', letterSpacing: '0.05em' },
  { id: 'dynamic_velocity_italic', name: 'Dynamic Velocity Italic', costCr: 2.2, cssFamily: '"Barlow Condensed", "Oswald", sans-serif', letterSpacing: '0.08em', italic: true },
];

export const JERSEY_COLLARS: Array<{
  id: JerseyCollarId;
  name: string;
  costCr: number;
}> = [
  { id: 'crew_neck', name: 'Crew Neck', costCr: 0 },
  { id: 'classic_v_neck', name: 'Classic V-Neck', costCr: 0.8 },
  { id: 'mandarin_band', name: 'Mandarin / Band Collar', costCr: 1.4 },
  { id: 'folded_polo', name: 'Folded Polo Collar', costCr: 1.6 },
  { id: 'split_ribbed_pro', name: 'Split-Ribbed Pro Collar', costCr: 2.2 },
];

export const JERSEY_TRIMS: Array<{
  id: JerseyTrimId;
  name: string;
  costCr: number;
}> = [
  { id: 'solid_cuff', name: 'Solid Cuff', costCr: 0 },
  { id: 'dual_stripe', name: 'Dual-Stripe Trim', costCr: 0.9 },
  { id: 'angled_chevron', name: 'Angled Chevron Piping', costCr: 1.4 },
  { id: 'contrast_raglan', name: 'Contrast Raglan Seam', costCr: 1.8 },
  { id: 'elemental_piping', name: 'Elemental Accent Piping', costCr: 2.4 },
];

export const CUSTOM_SWATCH_OVERRIDE_COST_CR = 3.5;
export const PRESTIGE_GOLD_FOIL_COST_CR = 6.0;
export const CUSTOM_JERSEY_NUMBER_COST_CR = 0.75;

export function createDefaultJerseyKit(
  primaryHex = '#0B0B0D',
  secondaryHex = '#047857',
  accentHex = '#D4AF37',
): JerseyKitConfig {
  const matched =
    JERSEY_COLOR_PALETTES.find(
      (p) =>
        p.primary.toLowerCase() === primaryHex.toLowerCase() &&
        p.secondary.toLowerCase() === secondaryHex.toLowerCase(),
    ) ?? JERSEY_COLOR_PALETTES[0];

  return {
    styleId: 'apex_chevron',
    paletteId: matched.id,
    primaryHex: primaryHex || matched.primary,
    secondaryHex: secondaryHex || matched.secondary,
    accentHex: accentHex || matched.accent,
    customSwatchesUnlocked: false,
    materialId: 'micro_perforated',
    fontId: 'athletic_block',
    collarId: 'crew_neck',
    trimId: 'angled_chevron',
    prestigeGoldFoil: false,
    unlockedStyleIds: ['classic_collar', 'apex_chevron'],
    unlockedMaterialIds: ['matte', 'micro_perforated'],
    unlockedFontIds: ['modern_geometric', 'athletic_block'],
    unlockedCollarIds: ['crew_neck'],
    unlockedTrimIds: ['solid_cuff', 'angled_chevron'],
    customNumberPlayerIds: [],
  };
}

export function getJerseyStyleUnlockEligibility(
  style: JerseyStyleSpec,
  seasonNumber: number,
  titlesWon: number,
  unlockedIds: JerseyStyleId[],
): { unlocked: boolean; eligible: boolean; reason?: string } {
  if (unlockedIds.includes(style.id)) {
    return { unlocked: true, eligible: true };
  }
  if (style.minTitles && titlesWon < style.minTitles) {
    return {
      unlocked: false,
      eligible: false,
      reason: `Requires ${style.minTitles} Dynasty title${style.minTitles > 1 ? 's' : ''}`,
    };
  }
  if (style.minSeason && seasonNumber < style.minSeason) {
    return {
      unlocked: false,
      eligible: false,
      reason: `Unlocks at Season ${style.minSeason}`,
    };
  }
  return { unlocked: false, eligible: true };
}

function canAfford(treasuryCr: number, costCr: number, devMode: boolean): boolean {
  return devMode || treasuryCr >= costCr;
}

function deductCost(treasuryCr: number, costCr: number, devMode: boolean): number {
  if (devMode || costCr <= 0) return treasuryCr;
  return roundCr(Math.max(0, subCr(treasuryCr, costCr)));
}

export function purchaseOrEquipJerseyStyle(
  kit: JerseyKitConfig,
  styleId: JerseyStyleId,
  treasuryCr: number,
  seasonNumber: number,
  titlesWon: number,
  devMode = false,
): { ok: boolean; error?: string; kit: JerseyKitConfig; treasuryCr: number; chargedCr: number } {
  const spec = JERSEY_STYLES.find((s) => s.id === styleId);
  if (!spec) {
    return { ok: false, error: 'Style not found.', kit, treasuryCr, chargedCr: 0 };
  }
  if (kit.unlockedStyleIds.includes(styleId)) {
    return { ok: true, kit: { ...kit, styleId }, treasuryCr, chargedCr: 0 };
  }
  const elig = getJerseyStyleUnlockEligibility(spec, seasonNumber, titlesWon, kit.unlockedStyleIds);
  if (!elig.eligible && !devMode) {
    return { ok: false, error: elig.reason ?? 'Milestone locked.', kit, treasuryCr, chargedCr: 0 };
  }
  if (!canAfford(treasuryCr, spec.costCr, devMode)) {
    return { ok: false, error: `Need ₹${spec.costCr.toFixed(2)} Cr in Club Treasury.`, kit, treasuryCr, chargedCr: 0 };
  }
  return {
    ok: true,
    kit: {
      ...kit,
      styleId,
      unlockedStyleIds: [...kit.unlockedStyleIds, styleId],
    },
    treasuryCr: deductCost(treasuryCr, spec.costCr, devMode),
    chargedCr: devMode ? 0 : spec.costCr,
  };
}

export function applyJerseyPalette(
  kit: JerseyKitConfig,
  paletteId: string,
): JerseyKitConfig {
  const pal = JERSEY_COLOR_PALETTES.find((p) => p.id === paletteId);
  if (!pal) return kit;
  return {
    ...kit,
    paletteId: pal.id,
    primaryHex: pal.primary,
    secondaryHex: pal.secondary,
    accentHex: pal.accent,
  };
}

export function unlockOrUpdateCustomSwatches(
  kit: JerseyKitConfig,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  treasuryCr: number,
  devMode = false,
): { ok: boolean; error?: string; kit: JerseyKitConfig; treasuryCr: number; chargedCr: number } {
  if (!kit.customSwatchesUnlocked) {
    if (!canAfford(treasuryCr, CUSTOM_SWATCH_OVERRIDE_COST_CR, devMode)) {
      return {
        ok: false,
        error: `Need ₹${CUSTOM_SWATCH_OVERRIDE_COST_CR.toFixed(2)} Cr to unlock manual swatch override.`,
        kit,
        treasuryCr,
        chargedCr: 0,
      };
    }
    return {
      ok: true,
      kit: {
        ...kit,
        paletteId: 'custom_override',
        primaryHex,
        secondaryHex,
        accentHex,
        customSwatchesUnlocked: true,
      },
      treasuryCr: deductCost(treasuryCr, CUSTOM_SWATCH_OVERRIDE_COST_CR, devMode),
      chargedCr: devMode ? 0 : CUSTOM_SWATCH_OVERRIDE_COST_CR,
    };
  }
  return {
    ok: true,
    kit: { ...kit, paletteId: 'custom_override', primaryHex, secondaryHex, accentHex },
    treasuryCr,
    chargedCr: 0,
  };
}

export function purchaseOrEquipUpgrade<
  T extends 'material' | 'font' | 'collar' | 'trim',
>(
  kit: JerseyKitConfig,
  kind: T,
  itemId: string,
  treasuryCr: number,
  devMode = false,
): { ok: boolean; error?: string; kit: JerseyKitConfig; treasuryCr: number; chargedCr: number } {
  if (kind === 'material') {
    const spec = JERSEY_MATERIALS.find((m) => m.id === itemId);
    if (!spec) return { ok: false, error: 'Material not found.', kit, treasuryCr, chargedCr: 0 };
    if (kit.unlockedMaterialIds.includes(spec.id)) {
      return { ok: true, kit: { ...kit, materialId: spec.id }, treasuryCr, chargedCr: 0 };
    }
    if (!canAfford(treasuryCr, spec.costCr, devMode)) {
      return { ok: false, error: `Need ₹${spec.costCr.toFixed(2)} Cr in Club Treasury.`, kit, treasuryCr, chargedCr: 0 };
    }
    return {
      ok: true,
      kit: { ...kit, materialId: spec.id, unlockedMaterialIds: [...kit.unlockedMaterialIds, spec.id] },
      treasuryCr: deductCost(treasuryCr, spec.costCr, devMode),
      chargedCr: devMode ? 0 : spec.costCr,
    };
  }
  if (kind === 'font') {
    const spec = JERSEY_FONTS.find((f) => f.id === itemId);
    if (!spec) return { ok: false, error: 'Font not found.', kit, treasuryCr, chargedCr: 0 };
    if (kit.unlockedFontIds.includes(spec.id)) {
      return { ok: true, kit: { ...kit, fontId: spec.id }, treasuryCr, chargedCr: 0 };
    }
    if (!canAfford(treasuryCr, spec.costCr, devMode)) {
      return { ok: false, error: `Need ₹${spec.costCr.toFixed(2)} Cr in Club Treasury.`, kit, treasuryCr, chargedCr: 0 };
    }
    return {
      ok: true,
      kit: { ...kit, fontId: spec.id, unlockedFontIds: [...kit.unlockedFontIds, spec.id] },
      treasuryCr: deductCost(treasuryCr, spec.costCr, devMode),
      chargedCr: devMode ? 0 : spec.costCr,
    };
  }
  if (kind === 'collar') {
    const spec = JERSEY_COLLARS.find((c) => c.id === itemId);
    if (!spec) return { ok: false, error: 'Collar not found.', kit, treasuryCr, chargedCr: 0 };
    if (kit.unlockedCollarIds.includes(spec.id)) {
      return { ok: true, kit: { ...kit, collarId: spec.id }, treasuryCr, chargedCr: 0 };
    }
    if (!canAfford(treasuryCr, spec.costCr, devMode)) {
      return { ok: false, error: `Need ₹${spec.costCr.toFixed(2)} Cr in Club Treasury.`, kit, treasuryCr, chargedCr: 0 };
    }
    return {
      ok: true,
      kit: { ...kit, collarId: spec.id, unlockedCollarIds: [...kit.unlockedCollarIds, spec.id] },
      treasuryCr: deductCost(treasuryCr, spec.costCr, devMode),
      chargedCr: devMode ? 0 : spec.costCr,
    };
  }
  const spec = JERSEY_TRIMS.find((t) => t.id === itemId);
  if (!spec) return { ok: false, error: 'Trim not found.', kit, treasuryCr, chargedCr: 0 };
  if (kit.unlockedTrimIds.includes(spec.id)) {
    return { ok: true, kit: { ...kit, trimId: spec.id }, treasuryCr, chargedCr: 0 };
  }
  if (!canAfford(treasuryCr, spec.costCr, devMode)) {
    return { ok: false, error: `Need ₹${spec.costCr.toFixed(2)} Cr in Club Treasury.`, kit, treasuryCr, chargedCr: 0 };
  }
  return {
    ok: true,
    kit: { ...kit, trimId: spec.id, unlockedTrimIds: [...kit.unlockedTrimIds, spec.id] },
    treasuryCr: deductCost(treasuryCr, spec.costCr, devMode),
    chargedCr: devMode ? 0 : spec.costCr,
  };
}

export function togglePrestigeGoldFoil(
  kit: JerseyKitConfig,
  treasuryCr: number,
  devMode = false,
): { ok: boolean; error?: string; kit: JerseyKitConfig; treasuryCr: number; chargedCr: number } {
  if (kit.prestigeGoldFoil) {
    return { ok: true, kit: { ...kit, prestigeGoldFoil: false }, treasuryCr, chargedCr: 0 };
  }
  if (!canAfford(treasuryCr, PRESTIGE_GOLD_FOIL_COST_CR, devMode)) {
    return {
      ok: false,
      error: `Need ₹${PRESTIGE_GOLD_FOIL_COST_CR.toFixed(2)} Cr for Prestige Gold Foil Numbering.`,
      kit,
      treasuryCr,
      chargedCr: 0,
    };
  }
  return {
    ok: true,
    kit: { ...kit, prestigeGoldFoil: true },
    treasuryCr: deductCost(treasuryCr, PRESTIGE_GOLD_FOIL_COST_CR, devMode),
    chargedCr: devMode ? 0 : PRESTIGE_GOLD_FOIL_COST_CR,
  };
}

export function assignRandomJerseyNumber(
  usedNumbers: number[] = [],
  rng: () => number = Math.random,
): number {
  const taken = new Set(usedNumbers);
  for (let i = 0; i < 40; i++) {
    const candidate = Math.floor(rng() * 99) + 1;
    if (!taken.has(candidate)) return candidate;
  }
  for (let n = 1; n <= 99; n++) {
    if (!taken.has(n)) return n;
  }
  return 99;
}

export function ensureSquadJerseyNumbers(
  players: Player[],
  rng: () => number = Math.random,
): Player[] {
  const used = players
    .map((p) => p.jerseyNumber)
    .filter((n): n is number => typeof n === 'number' && n >= 0 && n <= 99);
  return players.map((p) => {
    if (
      typeof p.jerseyNumber === 'number' &&
      p.jerseyNumber >= 0 &&
      p.jerseyNumber <= 99
    ) {
      return {
        ...p,
        jerseyNumberLabel: p.jerseyNumberLabel ?? String(p.jerseyNumber),
      };
    }
    const num = assignRandomJerseyNumber(used, rng);
    used.push(num);
    return { ...p, jerseyNumber: num, jerseyNumberLabel: String(num) };
  });
}

export function normalizeJerseyNumberInput(raw: string | number): {
  ok: boolean;
  label: string;
  numericValue: number;
  error?: string;
} {
  const str = String(raw).trim();
  if (str === '00') {
    return { ok: true, label: '00', numericValue: 0 };
  }
  if (!/^\d{1,2}$/.test(str)) {
    return {
      ok: false,
      label: '',
      numericValue: 7,
      error: 'Enter a valid jersey number (0–99 or 00).',
    };
  }
  const n = Number(str);
  if (!Number.isInteger(n) || n < 0 || n > 99) {
    return {
      ok: false,
      label: '',
      numericValue: 7,
      error: 'Choose a number between 0 and 99 (or 00).',
    };
  }
  return { ok: true, label: String(n), numericValue: n };
}

export function assignCustomJerseyNumber(
  kit: JerseyKitConfig,
  playerId: string,
  desiredNumber: string | number,
  treasuryCr: number,
  devMode = false,
  conflictOpts?: {
    squadPlayers?: Array<{ id: string; name: string; jerseyNumber?: number; jerseyNumberLabel?: string }>;
    retiredNumbers?: string[];
  },
): {
  ok: boolean;
  error?: string;
  kit: JerseyKitConfig;
  jerseyNumber: number;
  jerseyNumberLabel: string;
  treasuryCr: number;
  chargedCr: number;
} {
  const parsed = normalizeJerseyNumberInput(desiredNumber);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.error,
      kit,
      jerseyNumber: 7,
      jerseyNumberLabel: '7',
      treasuryCr,
      chargedCr: 0,
    };
  }

  // Retired Hall of Fame number lock check
  const retired = new Set((conflictOpts?.retiredNumbers ?? []).map((x) => x.trim()));
  if (retired.has(parsed.label)) {
    return {
      ok: false,
      error: `Jersey #${parsed.label} is permanently retired in the Hall of Fame.`,
      kit,
      jerseyNumber: parsed.numericValue,
      jerseyNumberLabel: parsed.label,
      treasuryCr,
      chargedCr: 0,
    };
  }

  // Squad duplicate conflict check
  const dupe = (conflictOpts?.squadPlayers ?? []).find(
    (p) =>
      p.id !== playerId &&
      (p.jerseyNumberLabel ?? (p.jerseyNumber !== undefined ? String(p.jerseyNumber) : '')) ===
        parsed.label,
  );
  if (dupe) {
    return {
      ok: false,
      error: `#${parsed.label} is already worn by ${dupe.name}. Choose a unique number.`,
      kit,
      jerseyNumber: parsed.numericValue,
      jerseyNumberLabel: parsed.label,
      treasuryCr,
      chargedCr: 0,
    };
  }

  if (!canAfford(treasuryCr, CUSTOM_JERSEY_NUMBER_COST_CR, devMode)) {
    return {
      ok: false,
      error: `Need ₹${CUSTOM_JERSEY_NUMBER_COST_CR.toFixed(2)} Cr in Club Treasury to assign a custom number.`,
      kit,
      jerseyNumber: parsed.numericValue,
      jerseyNumberLabel: parsed.label,
      treasuryCr,
      chargedCr: 0,
    };
  }
  const nextIds = kit.customNumberPlayerIds.includes(playerId)
    ? kit.customNumberPlayerIds
    : [...kit.customNumberPlayerIds, playerId];
  return {
    ok: true,
    kit: { ...kit, customNumberPlayerIds: nextIds },
    jerseyNumber: parsed.numericValue,
    jerseyNumberLabel: parsed.label,
    treasuryCr: deductCost(treasuryCr, CUSTOM_JERSEY_NUMBER_COST_CR, devMode),
    chargedCr: devMode ? 0 : CUSTOM_JERSEY_NUMBER_COST_CR,
  };
}
