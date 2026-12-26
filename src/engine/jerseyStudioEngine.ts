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

export const JERSEY_STYLES: JerseyStyleSpec[] = [
  // Starter (5)
  {
    id: 'classic_solid',
    name: 'Classic Solid',
    tier: 'STARTER',
    costCr: 0,
    description: 'Clean heritage base with balanced tonal shading.',
  },
  {
    id: 'dual_tone_split',
    name: 'Dual-Tone Split',
    tier: 'STARTER',
    costCr: 1.5,
    description: 'Sharp vertical two-tone franchise split.',
  },
  {
    id: 'heritage_pinstripe',
    name: 'Heritage Pinstripe',
    tier: 'STARTER',
    costCr: 2.0,
    description: 'Tailored vertical pinstripes honoring classic T20 kits.',
  },
  {
    id: 'diagonal_sash',
    name: 'Diagonal Sash',
    tier: 'STARTER',
    costCr: 2.2,
    description: 'Bold shoulder-to-hip diagonal accent ribbon.',
  },
  {
    id: 'gradient_fade',
    name: 'Gradient Fade',
    tier: 'STARTER',
    costCr: 2.5,
    description: 'Smooth vertical transition across torso.',
  },
  // Pro (5)
  {
    id: 'chevron_wave',
    name: 'Chevron Wave',
    tier: 'PRO',
    costCr: 4.0,
    minSeason: 2,
    description: 'Repeating angular wave chevrons across chest.',
  },
  {
    id: 'camo_pulse',
    name: 'Camo Pulse',
    tier: 'PRO',
    costCr: 4.5,
    minSeason: 2,
    description: 'Tactical geometric camo micro-blocks.',
  },
  {
    id: 'lightning_bolt',
    name: 'Lightning Bolt',
    tier: 'PRO',
    costCr: 5.0,
    minSeason: 3,
    description: 'Electric diagonal strike motif down center torso.',
  },
  {
    id: 'royal_crown',
    name: 'Royal Crown',
    tier: 'PRO',
    costCr: 5.5,
    minSeason: 3,
    description: 'Majestic crest arches framing the team wordmark.',
  },
  {
    id: 'neon_circuit',
    name: 'Neon Circuit',
    tier: 'PRO',
    costCr: 6.0,
    minSeason: 4,
    description: 'High-tech angled circuit linework for night games.',
  },
  // Signature / Unlockable (5)
  {
    id: 'tribal_armor',
    name: 'Tribal Armor',
    tier: 'SIGNATURE',
    costCr: 8.5,
    minSeason: 4,
    description: 'Layered sculpted chest armor chevrons.',
  },
  {
    id: 'horizon_sunrise',
    name: 'Horizon Sunrise',
    tier: 'SIGNATURE',
    costCr: 9.0,
    minSeason: 2,
    description: 'Signature v1.3 Black & Sunrise Golden horizon bands.',
  },
  {
    id: 'elemental_ember',
    name: 'Elemental Ember',
    tier: 'SIGNATURE',
    costCr: 10.0,
    minTitles: 1,
    description: 'Solar flare energy arcs surging from the hem.',
  },
  {
    id: 'storm_vortex',
    name: 'Storm Vortex',
    tier: 'SIGNATURE',
    costCr: 11.0,
    minTitles: 1,
    description: 'Swirling storm-violet geometric vortex panel.',
  },
  {
    id: 'dynasty_legend',
    name: 'Dynasty Legend',
    tier: 'SIGNATURE',
    costCr: 14.0,
    minTitles: 2,
    description: 'Championship gold-trimmed legacy crown kit.',
  },
];

export const JERSEY_COLOR_PALETTES: JerseyColorPalette[] = [
  // Signature & Elemental (5)
  { id: 'obsidian_sunrise', group: 'Signature & Elemental', name: 'Obsidian & Sunrise Gold', primary: '#0B0B0D', secondary: '#F5B041', accent: '#D9822B' },
  { id: 'solar_ember', group: 'Signature & Elemental', name: 'Solar Ember', primary: '#1C1917', secondary: '#E85D3F', accent: '#F5B041' },
  { id: 'frost_wave', group: 'Signature & Elemental', name: 'Frost Wave', primary: '#0F172A', secondary: '#38BDF8', accent: '#F0F9FF' },
  { id: 'verdant_earth', group: 'Signature & Elemental', name: 'Verdant Earth', primary: '#064E3B', secondary: '#22C55E', accent: '#F8F6F0' },
  { id: 'storm_vortex', group: 'Signature & Elemental', name: 'Storm Vortex', primary: '#1E1B4B', secondary: '#8B5CF6', accent: '#CBD5E1' },
  // Classic Franchise (5)
  { id: 'royal_blue_gold', group: 'Classic Franchise', name: 'Royal Blue & Gold', primary: '#1D4ED8', secondary: '#FBBF24', accent: '#FFFFFF' },
  { id: 'crimson_charcoal', group: 'Classic Franchise', name: 'Crimson & Charcoal', primary: '#B91C1C', secondary: '#1F2937', accent: '#E5E7EB' },
  { id: 'emerald_cream', group: 'Classic Franchise', name: 'Emerald & Cream', primary: '#047857', secondary: '#FEF3C7', accent: '#D97706' },
  { id: 'saffron_navy', group: 'Classic Franchise', name: 'Saffron & Navy', primary: '#F97316', secondary: '#1E3A8A', accent: '#FFFFFF' },
  { id: 'sky_blue_silver', group: 'Classic Franchise', name: 'Sky Blue & Silver', primary: '#0284C7', secondary: '#94A3B8', accent: '#0F172A' },
  // Bold & Modern (5)
  { id: 'magenta_obsidian', group: 'Bold & Modern', name: 'Magenta & Obsidian', primary: '#DB2777', secondary: '#0B0B0D', accent: '#F9A8D4' },
  { id: 'teal_coral', group: 'Bold & Modern', name: 'Teal & Coral', primary: '#0F766E', secondary: '#FB7185', accent: '#FDE68A' },
  { id: 'electric_lime_slate', group: 'Bold & Modern', name: 'Electric Lime & Slate', primary: '#1E293B', secondary: '#84CC16', accent: '#09090B' },
  { id: 'burnt_orange_black', group: 'Bold & Modern', name: 'Burnt Orange & Jet Black', primary: '#111827', secondary: '#EA580C', accent: '#D6D3D1' },
  { id: 'ruby_pearl', group: 'Bold & Modern', name: 'Ruby & Pearl', primary: '#9F1239', secondary: '#F8FAFC', accent: '#FB7185' },
  // Heritage & Royal (5)
  { id: 'maroon_champagne', group: 'Heritage & Royal', name: 'Maroon & Champagne', primary: '#581C87', secondary: '#FCD34D', accent: '#FFFBEB' },
  { id: 'purple_antique_gold', group: 'Heritage & Royal', name: 'Purple & Antique Gold', primary: '#4C1D95', secondary: '#D97706', accent: '#DDD6FE' },
  { id: 'ivory_forest', group: 'Heritage & Royal', name: 'Ivory & Forest Green', primary: '#FAF9F6', secondary: '#14532D', accent: '#CA8A04' },
  { id: 'bronze_onyx', group: 'Heritage & Royal', name: 'Bronze & Onyx', primary: '#18181B', secondary: '#B45309', accent: '#F59E0B' },
  { id: 'platinum_sapphire', group: 'Heritage & Royal', name: 'Platinum & Sapphire', primary: '#1E40AF', secondary: '#E2E8F0', accent: '#0F172A' },
  // Neon & Night-Match (5)
  { id: 'cyber_cyan_pitch', group: 'Neon & Night-Match', name: 'Cyber Cyan & Pitch Black', primary: '#020617', secondary: '#06B6D4', accent: '#ECFEFF' },
  { id: 'ultraviolet_chrome', group: 'Neon & Night-Match', name: 'Ultraviolet & Chrome', primary: '#2E1065', secondary: '#A855F7', accent: '#F1F5F9' },
  { id: 'midnight_teal_volt', group: 'Neon & Night-Match', name: 'Midnight Teal & Volt', primary: '#042F2E', secondary: '#EAB308', accent: '#5EEAD4' },
  { id: 'carbon_crimson', group: 'Neon & Night-Match', name: 'Carbon & Crimson Glow', primary: '#27272A', secondary: '#EF4444', accent: '#F97316' },
  { id: 'arctic_cobalt', group: 'Neon & Night-Match', name: 'Arctic White & Cobalt', primary: '#FFFFFF', secondary: '#2563EB', accent: '#64748B' },
];

export const JERSEY_MATERIALS: Array<{
  id: JerseyMaterialId;
  name: string;
  tier: JerseyTier;
  costCr: number;
  sheenNote: string;
}> = [
  { id: 'matte', name: 'Matte Performance', tier: 'STARTER', costCr: 0, sheenNote: 'Low-glare breathable weave.' },
  { id: 'glossy', name: 'Glossy Broadcast', tier: 'PRO', costCr: 2.5, sheenNote: 'High-contrast floodlight sheen.' },
  { id: 'knit', name: 'Heritage Knit', tier: 'PRO', costCr: 3.0, sheenNote: 'Micro-ribbed woven texture.' },
  { id: 'metallic', name: 'Metallic Foil Weave', tier: 'SIGNATURE', costCr: 5.5, sheenNote: 'Reflective metallic thread shimmer.' },
];

export const JERSEY_FONTS: Array<{
  id: JerseyFontId;
  name: string;
  costCr: number;
  cssFamily: string;
  letterSpacing: string;
}> = [
  { id: 'modern_sans_bold', name: 'Modern Sans Bold', costCr: 0, cssFamily: '"Space Grotesk", sans-serif', letterSpacing: '0.06em' },
  { id: 'classic_block_athletic', name: 'Classic Block Athletic', costCr: 1.2, cssFamily: 'Impact, "Arial Black", sans-serif', letterSpacing: '0.04em' },
  { id: 'condensed_varsity', name: 'Condensed Varsity', costCr: 1.5, cssFamily: '"Barlow Condensed", "Space Grotesk", sans-serif', letterSpacing: '0.09em' },
  { id: 'brush_script_accent', name: 'Brush / Script Accent', costCr: 2.0, cssFamily: 'Georgia, "Times New Roman", serif', letterSpacing: '0.02em' },
  { id: 'scifi_geometric', name: 'Sci-Fi Geometric', costCr: 2.4, cssFamily: '"JetBrains Mono", monospace', letterSpacing: '0.1em' },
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
  secondaryHex = '#F5B041',
  accentHex = '#D9822B',
): JerseyKitConfig {
  const matched =
    JERSEY_COLOR_PALETTES.find(
      (p) =>
        p.primary.toLowerCase() === primaryHex.toLowerCase() &&
        p.secondary.toLowerCase() === secondaryHex.toLowerCase(),
    ) ?? JERSEY_COLOR_PALETTES[0];

  return {
    styleId: 'classic_solid',
    paletteId: matched.id,
    primaryHex: primaryHex || matched.primary,
    secondaryHex: secondaryHex || matched.secondary,
    accentHex: accentHex || matched.accent,
    customSwatchesUnlocked: false,
    materialId: 'matte',
    fontId: 'modern_sans_bold',
    collarId: 'crew_neck',
    trimId: 'solid_cuff',
    prestigeGoldFoil: false,
    unlockedStyleIds: ['classic_solid'],
    unlockedMaterialIds: ['matte'],
    unlockedFontIds: ['modern_sans_bold'],
    unlockedCollarIds: ['crew_neck'],
    unlockedTrimIds: ['solid_cuff'],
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

export function ensureSquadJerseyNumbers(players: Player[], rng: () => number = Math.random): Player[] {
  const used = players
    .map((p) => p.jerseyNumber)
    .filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 99);
  return players.map((p) => {
    if (typeof p.jerseyNumber === 'number' && p.jerseyNumber >= 1 && p.jerseyNumber <= 99) {
      return p;
    }
    const num = assignRandomJerseyNumber(used, rng);
    used.push(num);
    return { ...p, jerseyNumber: num };
  });
}

export function assignCustomJerseyNumber(
  kit: JerseyKitConfig,
  playerId: string,
  desiredNumber: number,
  treasuryCr: number,
  devMode = false,
): {
  ok: boolean;
  error?: string;
  kit: JerseyKitConfig;
  jerseyNumber: number;
  treasuryCr: number;
  chargedCr: number;
} {
  const num = Math.max(0, Math.min(99, Math.round(desiredNumber)));
  if (!Number.isFinite(num) || num < 0 || num > 99) {
    return {
      ok: false,
      error: 'Choose a valid number between 0 and 99.',
      kit,
      jerseyNumber: 7,
      treasuryCr,
      chargedCr: 0,
    };
  }
  if (!canAfford(treasuryCr, CUSTOM_JERSEY_NUMBER_COST_CR, devMode)) {
    return {
      ok: false,
      error: `Need ₹${CUSTOM_JERSEY_NUMBER_COST_CR.toFixed(2)} Cr in Club Treasury to assign a custom number.`,
      kit,
      jerseyNumber: num,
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
    jerseyNumber: num,
    treasuryCr: deductCost(treasuryCr, CUSTOM_JERSEY_NUMBER_COST_CR, devMode),
    chargedCr: devMode ? 0 : CUSTOM_JERSEY_NUMBER_COST_CR,
  };
}
