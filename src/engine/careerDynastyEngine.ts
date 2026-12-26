import { addCr, roundCr, subCr } from './auctionEngine';
import { assignRandomJerseyNumber, createDefaultJerseyKit } from './jerseyStudioEngine';
import {
  BeardStyleId,
  BoardEvaluationReport,
  CareerDynastyState,
  ClubTreasuryLedgerEntry,
  CoachingStaffState,
  Franchise,
  HairStyleId,
  HallOfFameEntry,
  MatchFixture,
  MedicalFacilityState,
  MentorshipPairing,
  ModularPitchVariant,
  Player,
  PlayerAppearanceCustomization,
  PlayerRole,
  RetirementForecast,
  ScoutingFocus,
  ScoutingNetworkState,
  SpecsStyleId,
  SponsorshipDeal,
  StadiumExpansionState,
} from './types';

export const DYNASTY_MAX_SEASONS = 16;
export const STYLING_SALON_COST_CR = 0.8;
export const DEV_MODE_PASSCODE = '0000';
export const DEV_UNLIMITED_TREASURY_CR = 9999;
export const DEV_UNLIMITED_PURSE_CR = 999;

export const MEDICAL_TIERS: Record<1 | 2 | 3 | 4 | 5, MedicalFacilityState & { upgradeCostCr: number }> = {
  1: { tier: 1, injuryReductionPct: 10, fatigueRecoveryPct: 18, seasonalUpkeepCr: 1.5, upgradeCostCr: 0 },
  2: { tier: 2, injuryReductionPct: 22, fatigueRecoveryPct: 30, seasonalUpkeepCr: 2.8, upgradeCostCr: 6 },
  3: { tier: 3, injuryReductionPct: 36, fatigueRecoveryPct: 44, seasonalUpkeepCr: 4.5, upgradeCostCr: 12 },
  4: { tier: 4, injuryReductionPct: 50, fatigueRecoveryPct: 58, seasonalUpkeepCr: 6.5, upgradeCostCr: 20 },
  5: { tier: 5, injuryReductionPct: 68, fatigueRecoveryPct: 75, seasonalUpkeepCr: 9.0, upgradeCostCr: 32 },
};

export const SCOUTING_TIERS: Record<1 | 2 | 3 | 4 | 5, Omit<ScoutingNetworkState, 'focus'> & { upgradeCostCr: number }> = {
  1: { tier: 1, accuracyBandPct: 12, seasonalUpkeepCr: 1.2, upgradeCostCr: 0 },
  2: { tier: 2, accuracyBandPct: 9, seasonalUpkeepCr: 2.2, upgradeCostCr: 5 },
  3: { tier: 3, accuracyBandPct: 6, seasonalUpkeepCr: 3.6, upgradeCostCr: 10 },
  4: { tier: 4, accuracyBandPct: 3, seasonalUpkeepCr: 5.5, upgradeCostCr: 18 },
  5: { tier: 5, accuracyBandPct: 1, seasonalUpkeepCr: 7.5, upgradeCostCr: 28 },
};

export const COACHING_TIER_COST_CR: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 0,
  2: 4.5,
  3: 9.5,
  4: 16,
  5: 25,
};

export const STADIUM_TIERS: Record<1 | 2 | 3 | 4 | 5, Omit<StadiumExpansionState, 'activePitch' | 'unlockedPitches' | 'name'> & { upgradeCostCr: number }> = {
  1: { tier: 1, seatCapacity: 24000, hospitalitySuites: 12, fanLoyaltyPct: 58, gateReceiptCeilingCr: 9, seasonalUpkeepCr: 2.0, upgradeCostCr: 0 },
  2: { tier: 2, seatCapacity: 34000, hospitalitySuites: 24, fanLoyaltyPct: 68, gateReceiptCeilingCr: 15, seasonalUpkeepCr: 3.8, upgradeCostCr: 14 },
  3: { tier: 3, seatCapacity: 46000, hospitalitySuites: 40, fanLoyaltyPct: 78, gateReceiptCeilingCr: 23, seasonalUpkeepCr: 6.2, upgradeCostCr: 24 },
  4: { tier: 4, seatCapacity: 58000, hospitalitySuites: 62, fanLoyaltyPct: 86, gateReceiptCeilingCr: 33, seasonalUpkeepCr: 9.0, upgradeCostCr: 38 },
  5: { tier: 5, seatCapacity: 72000, hospitalitySuites: 90, fanLoyaltyPct: 94, gateReceiptCeilingCr: 46, seasonalUpkeepCr: 12.5, upgradeCostCr: 56 },
};

export const MODULAR_PITCH_SPECS: Record<
  ModularPitchVariant,
  {
    id: ModularPitchVariant;
    label: string;
    element: 'EARTH' | 'WATER' | 'FIRE';
    unlockCostCr: number;
    installCostCr: number;
    spinBoost: number;
    paceBoost: number;
    batBoost: number;
    summary: string;
  }
> = {
  BALANCED: {
    id: 'BALANCED',
    label: 'Balanced Surface',
    element: 'EARTH',
    unlockCostCr: 0,
    installCostCr: 0,
    spinBoost: 0,
    paceBoost: 0,
    batBoost: 0,
    summary: 'Even contest between bat, seam, and spin through 20 overs.',
  },
  SPIN_FRIENDLY: {
    id: 'SPIN_FRIENDLY',
    label: 'Spin-Friendly Turner',
    element: 'EARTH',
    unlockCostCr: 5.0,
    installCostCr: 1.0,
    spinBoost: 14,
    paceBoost: -5,
    batBoost: -6,
    summary: 'Dry rank-turner rewarding mystery spinners & wrist-spin traps.',
  },
  PACE_BOUNCE: {
    id: 'PACE_BOUNCE',
    label: 'Pace / Bounce Deck',
    element: 'WATER',
    unlockCostCr: 5.5,
    installCostCr: 1.0,
    spinBoost: -6,
    paceBoost: 15,
    batBoost: -3,
    summary: 'Live grass seam carry ideal for express quicks & steep bounce.',
  },
  BATTING_PARADISE: {
    id: 'BATTING_PARADISE',
    label: 'Batting Paradise',
    element: 'FIRE',
    unlockCostCr: 6.0,
    installCostCr: 1.0,
    spinBoost: -7,
    paceBoost: -7,
    batBoost: 16,
    summary: 'True hard road built for 210+ powerplay onslaughts & finishers.',
  },
};

function makeLedgerEntry(
  season: number,
  category: ClubTreasuryLedgerEntry['category'],
  label: string,
  amountCr: number,
): ClubTreasuryLedgerEntry {
  return {
    id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    season,
    category,
    label,
    amountCr: roundCr(amountCr),
    createdAtIso: new Date().toISOString(),
  };
}

export function appendLedger(
  state: CareerDynastyState,
  category: ClubTreasuryLedgerEntry['category'],
  label: string,
  amountCr: number,
): ClubTreasuryLedgerEntry[] {
  return [makeLedgerEntry(state.seasonNumber, category, label, amountCr), ...state.ledger].slice(0, 60);
}

export function computeCoachingUpkeep(c: Omit<CoachingStaffState, 'seasonalUpkeepCr'>): number {
  const sum = c.headCoachTier + c.battingCoachTier + c.bowlingCoachTier + c.fieldingCoachTier;
  return roundCr(sum * 0.65);
}

export function computeCoachingBoosts(c: CoachingStaffState): {
  battingBoostPct: number;
  bowlingBoostPct: number;
  fieldingBoostPct: number;
  progressionMultiplier: number;
} {
  return {
    battingBoostPct: (c.battingCoachTier - 1) * 3 + (c.headCoachTier - 1) * 1.5,
    bowlingBoostPct: (c.bowlingCoachTier - 1) * 3 + (c.headCoachTier - 1) * 1.5,
    fieldingBoostPct: (c.fieldingCoachTier - 1) * 3 + (c.headCoachTier - 1) * 1.0,
    progressionMultiplier: roundCr(1 + (c.headCoachTier - 1) * 0.14),
  };
}

export function computeValuationMilestoneCr(seasonNumber: number): number {
  return roundCr(320 + (seasonNumber - 1) * 48);
}

export function calculateClubValuationCr(state: CareerDynastyState): number {
  const stadiumEquity = state.stadium.tier * 48 + state.stadium.seatCapacity * 0.0012;
  const facilityEquity =
    (state.medical.tier + state.scouting.tier) * 18 +
    (state.coaching.headCoachTier +
      state.coaching.battingCoachTier +
      state.coaching.bowlingCoachTier +
      state.coaching.fieldingCoachTier) *
      9;
  const loyaltyValue = state.stadium.fanLoyaltyPct * 1.3;
  const prestigeValue = state.titlesWon * 45 + state.hallOfFame.length * 10;
  const merchValue = state.merchLicensingRateCr * 6;
  const treasuryFactor = Math.max(-40, Math.min(250, state.clubTreasuryCr * 0.7));
  return roundCr(180 + stadiumEquity + facilityEquity + loyaltyValue + prestigeValue + merchValue + treasuryFactor);
}

function buildSeasonSponsorships(seasonNumber: number): SponsorshipDeal[] {
  const tier1Rev = roundCr(10 + (seasonNumber - 1) * 1.8);
  const tier2Rev = roundCr(6 + (seasonNumber - 1) * 1.2);
  return [
    {
      id: `sp_t1_s${seasonNumber}`,
      tier: 'TIER_1',
      brandName: seasonNumber % 2 === 1 ? 'Sunrise Mobility India' : 'Bharat Grid Energy',
      seasonalRevenueCr: tier1Rev,
      targetDescription: 'Win ≥ 50% of league matches or reach Playoffs',
      targetMetric: 'PLAYOFFS',
      targetValue: 1,
      active: true,
    },
    {
      id: `sp_t2_s${seasonNumber}`,
      tier: 'TIER_2',
      brandName: seasonNumber % 2 === 1 ? 'Horizon FinTech' : 'Deccan Aero Works',
      seasonalRevenueCr: tier2Rev,
      targetDescription: `Reach ${Math.min(92, 60 + seasonNumber * 2)}% Fan Loyalty`,
      targetMetric: 'FAN_LOYALTY',
      targetValue: Math.min(92, 60 + seasonNumber * 2),
      active: true,
    },
  ];
}

export function createInitialCareerDynastyState(params: {
  chairpersonName?: string;
  franchiseName: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex?: string;
  homeStadiumName?: string;
}): CareerDynastyState {
  const coachingBase = {
    headCoachTier: 1 as const,
    battingCoachTier: 1 as const,
    bowlingCoachTier: 1 as const,
    fieldingCoachTier: 1 as const,
  };
  const coaching: CoachingStaffState = {
    ...coachingBase,
    seasonalUpkeepCr: computeCoachingUpkeep(coachingBase),
  };
  const medical: MedicalFacilityState = {
    tier: MEDICAL_TIERS[1].tier,
    injuryReductionPct: MEDICAL_TIERS[1].injuryReductionPct,
    fatigueRecoveryPct: MEDICAL_TIERS[1].fatigueRecoveryPct,
    seasonalUpkeepCr: MEDICAL_TIERS[1].seasonalUpkeepCr,
  };
  const scouting: ScoutingNetworkState = {
    tier: SCOUTING_TIERS[1].tier,
    focus: 'DOMESTIC_GEMS',
    accuracyBandPct: SCOUTING_TIERS[1].accuracyBandPct,
    seasonalUpkeepCr: SCOUTING_TIERS[1].seasonalUpkeepCr,
  };
  const stadium: StadiumExpansionState = {
    tier: STADIUM_TIERS[1].tier,
    name: params.homeStadiumName ?? `${params.franchiseName} Arena`,
    seatCapacity: STADIUM_TIERS[1].seatCapacity,
    hospitalitySuites: STADIUM_TIERS[1].hospitalitySuites,
    fanLoyaltyPct: STADIUM_TIERS[1].fanLoyaltyPct,
    gateReceiptCeilingCr: STADIUM_TIERS[1].gateReceiptCeilingCr,
    activePitch: 'BALANCED',
    unlockedPitches: ['BALANCED'],
    seasonalUpkeepCr: STADIUM_TIERS[1].seasonalUpkeepCr,
  };

  const state: CareerDynastyState = {
    chairpersonName: (params.chairpersonName?.trim() || 'Chairperson'),
    seasonNumber: 1,
    maxDynastySeasons: DYNASTY_MAX_SEASONS,
    clubTreasuryCr: 45,
    clubValuationCr: 310,
    boardConfidence: 76,
    titlesWon: 0,
    merchLicensingRateCr: 5.5,
    sponsorships: buildSeasonSponsorships(1),
    medical,
    scouting,
    coaching,
    stadium,
    jerseyKit: createDefaultJerseyKit(
      params.primaryHex,
      params.secondaryHex,
      params.accentHex ?? '#F5B041',
    ),
    mentorships: [],
    hallOfFame: [],
    ledger: [
      makeLedgerEntry(1, 'SPONSORSHIP', 'Initial Franchise Treasury Grant (INR ₹)', 45),
    ],
    boardReports: [],
    preSeasonStageCompleted: false,
    seasonArchivedForCurrentYear: false,
    offBooksTradesThisSeason: 0,
  };

  state.clubValuationCr = calculateClubValuationCr(state);
  return state;
}

export function upgradeMedicalFacility(
  state: CareerDynastyState,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  if (state.medical.tier >= 5) {
    return { ok: false, error: 'Medical Facility is already at Max Tier 5.', state };
  }
  const nextTier = (state.medical.tier + 1) as 2 | 3 | 4 | 5;
  const spec = MEDICAL_TIERS[nextTier];
  if (!devMode && state.clubTreasuryCr < spec.upgradeCostCr) {
    return { ok: false, error: `Need ₹${spec.upgradeCostCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, spec.upgradeCostCr)),
    medical: {
      tier: spec.tier,
      injuryReductionPct: spec.injuryReductionPct,
      fatigueRecoveryPct: spec.fatigueRecoveryPct,
      seasonalUpkeepCr: spec.seasonalUpkeepCr,
    },
    ledger: appendLedger(
      state,
      'UPGRADE',
      `Medical & Recovery Facility → Tier ${nextTier}`,
      devMode ? 0 : -spec.upgradeCostCr,
    ),
  };
  next.clubValuationCr = calculateClubValuationCr(next);
  return { ok: true, state: next };
}

export function upgradeScoutingNetwork(
  state: CareerDynastyState,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  if (state.scouting.tier >= 5) {
    return { ok: false, error: 'Scouting Network is already at Max Tier 5.', state };
  }
  const nextTier = (state.scouting.tier + 1) as 2 | 3 | 4 | 5;
  const spec = SCOUTING_TIERS[nextTier];
  if (!devMode && state.clubTreasuryCr < spec.upgradeCostCr) {
    return { ok: false, error: `Need ₹${spec.upgradeCostCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, spec.upgradeCostCr)),
    scouting: {
      ...state.scouting,
      tier: spec.tier,
      accuracyBandPct: spec.accuracyBandPct,
      seasonalUpkeepCr: spec.seasonalUpkeepCr,
    },
    ledger: appendLedger(
      state,
      'UPGRADE',
      `Scouting Network → Tier ${nextTier} (±${spec.accuracyBandPct}% band)`,
      devMode ? 0 : -spec.upgradeCostCr,
    ),
  };
  next.clubValuationCr = calculateClubValuationCr(next);
  return { ok: true, state: next };
}

export function setScoutingFocus(
  state: CareerDynastyState,
  focus: ScoutingFocus,
): CareerDynastyState {
  return {
    ...state,
    scouting: { ...state.scouting, focus },
  };
}

export function upgradeCoachSlot(
  state: CareerDynastyState,
  slot: 'headCoachTier' | 'battingCoachTier' | 'bowlingCoachTier' | 'fieldingCoachTier',
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  const current = state.coaching[slot];
  if (current >= 5) {
    return { ok: false, error: 'Coach slot is already at Max Tier 5.', state };
  }
  const nextTier = (current + 1) as 2 | 3 | 4 | 5;
  const costCr = COACHING_TIER_COST_CR[nextTier];
  if (!devMode && state.clubTreasuryCr < costCr) {
    return { ok: false, error: `Need ₹${costCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const updatedCoachingBase = {
    ...state.coaching,
    [slot]: nextTier,
  };
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, costCr)),
    coaching: {
      ...updatedCoachingBase,
      seasonalUpkeepCr: computeCoachingUpkeep(updatedCoachingBase),
    },
    ledger: appendLedger(
      state,
      'UPGRADE',
      `${slot.replace('CoachTier', '').toUpperCase()} Coach → Tier ${nextTier}`,
      devMode ? 0 : -costCr,
    ),
  };
  next.clubValuationCr = calculateClubValuationCr(next);
  return { ok: true, state: next };
}

export function upgradeStadiumTier(
  state: CareerDynastyState,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  if (state.stadium.tier >= 5) {
    return { ok: false, error: 'Stadium is already at Max Tier 5.', state };
  }
  const nextTier = (state.stadium.tier + 1) as 2 | 3 | 4 | 5;
  const spec = STADIUM_TIERS[nextTier];
  if (!devMode && state.clubTreasuryCr < spec.upgradeCostCr) {
    return { ok: false, error: `Need ₹${spec.upgradeCostCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, spec.upgradeCostCr)),
    stadium: {
      ...state.stadium,
      tier: spec.tier,
      seatCapacity: spec.seatCapacity,
      hospitalitySuites: spec.hospitalitySuites,
      fanLoyaltyPct: Math.min(99, Math.max(state.stadium.fanLoyaltyPct, spec.fanLoyaltyPct)),
      gateReceiptCeilingCr: spec.gateReceiptCeilingCr,
      seasonalUpkeepCr: spec.seasonalUpkeepCr,
    },
    ledger: appendLedger(
      state,
      'UPGRADE',
      `Stadium Expansion → Tier ${nextTier} (${spec.seatCapacity.toLocaleString()} seats)`,
      devMode ? 0 : -spec.upgradeCostCr,
    ),
  };
  next.clubValuationCr = calculateClubValuationCr(next);
  return { ok: true, state: next };
}

export function unlockOrInstallModularPitch(
  state: CareerDynastyState,
  variant: ModularPitchVariant,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  const spec = MODULAR_PITCH_SPECS[variant];
  const alreadyUnlocked = state.stadium.unlockedPitches.includes(variant);
  const cost = alreadyUnlocked ? spec.installCostCr : spec.unlockCostCr;
  if (!devMode && cost > 0 && state.clubTreasuryCr < cost) {
    return { ok: false, error: `Need ₹${cost.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode || cost <= 0 ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, cost)),
    stadium: {
      ...state.stadium,
      activePitch: variant,
      unlockedPitches: alreadyUnlocked
        ? state.stadium.unlockedPitches
        : [...state.stadium.unlockedPitches, variant],
    },
    ledger:
      cost > 0
        ? appendLedger(
            state,
            'UPGRADE',
            `${alreadyUnlocked ? 'Rotated' : 'Unlocked'} Pitch: ${spec.label}`,
            devMode ? 0 : -cost,
          )
        : state.ledger,
  };
  return { ok: true, state: next };
}

export function computePitchTacticalPreview(
  squadPlayers: Player[],
  variant: ModularPitchVariant,
): {
  fitScore: number; // 0..100
  paceCount: number;
  spinCount: number;
  batCount: number;
  verdict: string;
} {
  const paceCount = squadPlayers.filter((p) => p.bowlingStyle === 'PACE').length;
  const spinCount = squadPlayers.filter((p) => p.bowlingStyle === 'SPIN').length;
  const batCount = squadPlayers.filter((p) => p.role === 'BAT' || p.role === 'WK').length;

  let fit = 68;
  let verdict = 'Balanced surface complements your overall roster depth.';
  if (variant === 'SPIN_FRIENDLY') {
    fit = Math.min(98, 52 + spinCount * 11 + (batCount >= 4 ? 6 : 0));
    verdict =
      spinCount >= 3
        ? 'Strong advantage: your spin attack will dominate middle overs.'
        : 'Caution: add more specialist spinners to maximize turner value.';
  } else if (variant === 'PACE_BOUNCE') {
    fit = Math.min(98, 52 + paceCount * 10 + (batCount >= 4 ? 6 : 0));
    verdict =
      paceCount >= 3
        ? 'Strong advantage: extra bounce amplifies your seam unit.'
        : 'Caution: thin seam depth may struggle to exploit bounce.';
  } else if (variant === 'BATTING_PARADISE') {
    fit = Math.min(98, 50 + batCount * 9);
    verdict =
      batCount >= 4
        ? 'Strong advantage: aggressive batting line-up thrives on flat track.'
        : 'Caution: light batting depth risks falling behind 200+ par scores.';
  }
  return { fitScore: Math.round(fit), paceCount, spinCount, batCount, verdict };
}

export function createRookieSchoolPlayer(params: {
  name: string;
  role: PlayerRole;
  isOverseas?: boolean;
  battingBase: number;
  bowlingBase: number;
  potential: number;
  existingJerseyNumbers?: number[];
}): Player {
  const cleanName = params.name.trim() || 'Academy Prospect';
  const bat = Math.max(45, Math.min(88, Math.round(params.battingBase)));
  const bowl = Math.max(40, Math.min(88, Math.round(params.bowlingBase)));
  const pot = Math.max(70, Math.min(96, Math.round(params.potential)));
  const ovr = Math.round(
    params.role === 'BAT' || params.role === 'WK'
      ? bat * 0.72 + bowl * 0.1 + pot * 0.18
      : params.role === 'BOWL'
        ? bowl * 0.72 + bat * 0.1 + pot * 0.18
        : (bat + bowl) * 0.4 + pot * 0.2,
  );
  const rank = ovr >= 84 ? 'A' : ovr >= 72 ? 'B' : 'C';
  return {
    id: `rookie_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    role: params.role,
    battingStyle: 'RHB',
    bowlingStyle: params.role === 'BAT' ? undefined : Math.random() > 0.45 ? 'PACE' : 'SPIN',
    auctionSet: params.role === 'AR' ? 'ALL' : params.role,
    nationality: params.isOverseas ? 'Australia' : 'India',
    isOverseas: Boolean(params.isOverseas),
    basePriceCr: 0.3,
    eras: ['2021-2027'],
    abilities: ['Rookie School Graduate', `Potential ${pot}`],
    abilityTag: 'ROOKIE GEM',
    attributes: {
      consistency: Math.min(95, bat + 2),
      strikeTempo: Math.min(95, Math.round((bat + pot) / 2)),
      boundaryHit: Math.min(95, bat),
    },
    publicStats: {
      matches: 0,
      runs: 0,
      average: 0,
      strikeRate: params.role === 'BOWL' ? 98 : 132,
      wickets: 0,
      economy: params.role === 'BAT' ? 9.5 : 7.6,
    },
    rank,
    rankTier: rank,
    ovr,
    currentFranchiseOVR: ovr,
    age: 19 + Math.floor(Math.random() * 3),
    retirementAge: 38 + Math.floor(Math.random() * 3),
    isRookie: true,
    isCustomUserPlayer: true,
    skinTone: 'medium_tan',
    bodyBuild: 'athletic',
    jerseyNumber: assignRandomJerseyNumber(params.existingJerseyNumbers ?? []),
    hiddenEngine: {
      hittingRate: Math.max(0.45, Math.min(0.88, bat / 100)),
      boundaryBias: Math.max(0.2, Math.min(0.6, bat / 150)),
      wicketAccuracy: Math.max(0.45, Math.min(0.88, bowl / 100)),
      economyControl: Math.max(0.45, Math.min(0.88, bowl / 102)),
      fieldingImpact: 0.68,
    },
  };
}

export function applyStylingSalonCustomization(
  player: Player,
  appearance: {
    beardStyle: BeardStyleId;
    hairStyle: HairStyleId;
    specsStyle: SpecsStyleId;
    nickname?: string;
  },
  treasuryCr: number,
  devMode = false,
): {
  ok: boolean;
  error?: string;
  player: Player;
  treasuryCr: number;
  chargedCr: number;
} {
  if (!devMode && treasuryCr < STYLING_SALON_COST_CR) {
    return {
      ok: false,
      error: `Need ₹${STYLING_SALON_COST_CR.toFixed(2)} Cr in Club Treasury.`,
      player,
      treasuryCr,
      chargedCr: 0,
    };
  }
  const cleanAppearance: PlayerAppearanceCustomization = {
    beardStyle: appearance.beardStyle,
    hairStyle: appearance.hairStyle,
    specsStyle: appearance.specsStyle,
    nickname: appearance.nickname?.trim() || undefined,
  };
  return {
    ok: true,
    player: {
      ...player,
      appearance: cleanAppearance,
      shortName: cleanAppearance.nickname ?? player.shortName,
    },
    treasuryCr: devMode ? treasuryCr : roundCr(subCr(treasuryCr, STYLING_SALON_COST_CR)),
    chargedCr: devMode ? 0 : STYLING_SALON_COST_CR,
  };
}

export function executeOffBooksSwap(params: {
  state: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  treasuryCashPaidCr: number;
  devMode?: boolean;
}): {
  ok: boolean;
  error?: string;
  state: CareerDynastyState;
  franchises: Franchise[];
} {
  const cash = roundCr(Math.max(0, params.treasuryCashPaidCr));
  if (!params.devMode && params.state.clubTreasuryCr < cash) {
    return {
      ok: false,
      error: `Insufficient Club Treasury (need ₹${cash.toFixed(2)} Cr). Official Auction Purse is unaffected.`,
      state: params.state,
      franchises: params.franchises,
    };
  }
  const targetTeam = params.franchises.find((f) => f.id === params.targetFranchiseId);
  const acquiredSlot = targetTeam?.squad.find((s) => s.player.id === params.targetPlayerId);
  if (!targetTeam || !acquiredSlot) {
    return { ok: false, error: 'Target player not found.', state: params.state, franchises: params.franchises };
  }
  const userTeam = params.franchises.find((f) => f.id === params.userFranchiseId);
  if (!userTeam) {
    return { ok: false, error: 'User franchise not found.', state: params.state, franchises: params.franchises };
  }

  const assignedNumber = assignRandomJerseyNumber(
    userTeam.squad.map((s) => s.player.jerseyNumber ?? 0),
  );
  const movedPlayer: Player = {
    ...acquiredSlot.player,
    currentTeamId: userTeam.id,
    jerseyNumber: acquiredSlot.player.jerseyNumber ?? assignedNumber,
  };

  const nextFranchises = params.franchises.map((f) => {
    if (f.id === targetTeam.id) {
      return {
        ...f,
        purseRemainingCr: addCr(f.purseRemainingCr, Math.min(cash, acquiredSlot.boughtPriceCr)),
        squad: f.squad.filter((s) => s.player.id !== params.targetPlayerId),
      };
    }
    if (f.id === userTeam.id) {
      return {
        ...f,
        squad: [...f.squad, { player: movedPlayer, boughtPriceCr: acquiredSlot.boughtPriceCr }],
      };
    }
    return f;
  });

  const nextState: CareerDynastyState = {
    ...params.state,
    clubTreasuryCr: params.devMode
      ? params.state.clubTreasuryCr
      : roundCr(subCr(params.state.clubTreasuryCr, cash)),
    offBooksTradesThisSeason: params.state.offBooksTradesThisSeason + 1,
    ledger: appendLedger(
      params.state,
      'OFF_BOOKS_TRADE',
      `Off-the-Books Cash Swap: ${movedPlayer.name} from ${targetTeam.shortCode}`,
      params.devMode ? 0 : -cash,
    ),
  };
  nextState.clubValuationCr = calculateClubValuationCr(nextState);
  return { ok: true, state: nextState, franchises: nextFranchises };
}

export function getRetirementForecasts(players: Player[]): RetirementForecast[] {
  const results: RetirementForecast[] = [];
  for (const p of players) {
    const age = p.age ?? 27;
    const retAge = p.retirementAge ?? (38 + (Math.abs(p.name.charCodeAt(0) + p.name.length) % 3));
    const remaining = retAge - age;
    if (remaining <= 2) {
      results.push({
        playerId: p.id,
        playerName: p.name,
        role: p.role,
        currentAge: age,
        predictedRetirementAge: retAge,
        seasonsRemaining: Math.max(0, remaining),
        ovr: p.currentFranchiseOVR ?? p.ovr ?? 72,
      });
    }
  }
  return results.sort((a, b) => a.seasonsRemaining - b.seasonsRemaining || b.ovr - a.ovr);
}

export function createMentorshipPairing(
  state: CareerDynastyState,
  mentor: Player,
  rookie: Player,
): { ok: boolean; error?: string; state: CareerDynastyState; updatedRookie: Player } {
  if (mentor.id === rookie.id) {
    return { ok: false, error: 'Choose two distinct players.', state, updatedRookie: rookie };
  }
  if (state.mentorships.some((m) => m.rookiePlayerId === rookie.id)) {
    return { ok: false, error: `${rookie.name} already has a veteran mentor.`, state, updatedRookie: rookie };
  }
  const boostType: MentorshipPairing['boostType'] =
    mentor.role === 'BOWL'
      ? 'DEATH_BOWLING'
      : mentor.role === 'AR'
        ? 'ALL_ROUND_IQ'
        : mentor.role === 'WK'
          ? 'GLOVEWORK'
          : 'BATTING_COMPOSURE';
  const traitMap: Record<MentorshipPairing['boostType'], string> = {
    BATTING_COMPOSURE: 'Ice-Cool Finisher',
    DEATH_BOWLING: 'Yorker Nerve',
    ALL_ROUND_IQ: 'Tactical All-Rounder',
    GLOVEWORK: 'Sharp Keeper Reflex',
  };
  const ovrBoost = Math.min(5, Math.max(2, state.coaching.headCoachTier + 1));
  const pairing: MentorshipPairing = {
    id: `mnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    mentorPlayerId: mentor.id,
    mentorName: mentor.name,
    rookiePlayerId: rookie.id,
    rookieName: rookie.name,
    boostType,
    ovrBoost,
    traitGranted: traitMap[boostType],
    seasonStarted: state.seasonNumber,
  };

  const baseOvr = rookie.currentFranchiseOVR ?? rookie.ovr ?? 70;
  const updatedRookie: Player = {
    ...rookie,
    ovr: Math.min(99, baseOvr + ovrBoost),
    currentFranchiseOVR: Math.min(99, baseOvr + ovrBoost),
    mentoredByPlayerId: mentor.id,
    mentorBoostApplied: true,
    mentorTraitGranted: pairing.traitGranted,
    abilities: rookie.abilities.includes(pairing.traitGranted)
      ? rookie.abilities
      : [...rookie.abilities, pairing.traitGranted],
  };

  return {
    ok: true,
    state: {
      ...state,
      mentorships: [...state.mentorships, pairing],
    },
    updatedRookie,
  };
}

export function processEndOfSeasonBoardAndLifecycle(params: {
  state: CareerDynastyState;
  userFranchise: Franchise;
  fixtures: MatchFixture[];
  wonTitle: boolean;
  madePlayoffs: boolean;
  devModeUsed?: boolean;
}): {
  state: CareerDynastyState;
  report: BoardEvaluationReport;
  retiredPlayers: Player[];
  inductedHallOfFame: HallOfFameEntry[];
  survivingSquad: Franchise['squad'];
} {
  const { state, userFranchise, fixtures, wonTitle, madePlayoffs, devModeUsed } = params;
  const userMatches = fixtures.filter(
    (f) =>
      f.completed &&
      (f.homeFranchiseId === userFranchise.id || f.awayFranchiseId === userFranchise.id),
  );
  const wins = userMatches.filter((f) => f.winnerId === userFranchise.id).length;
  const winRate = userMatches.length > 0 ? wins / userMatches.length : 0;

  // Revenue Streams (INR ₹ Cr)
  const ticketingCr = roundCr(
    Math.min(
      state.stadium.gateReceiptCeilingCr,
      state.stadium.gateReceiptCeilingCr * (0.55 + state.stadium.fanLoyaltyPct / 220 + winRate * 0.18),
    ),
  );
  const prizeMoneyCr = roundCr(wonTitle ? 20 : madePlayoffs ? 10 : wins * 1.1);
  const merchLicensingCr = roundCr(
    state.merchLicensingRateCr * (1 + (state.jerseyKit.prestigeGoldFoil ? 0.28 : 0) + (wonTitle ? 0.35 : 0)),
  );

  const tier1 = state.sponsorships.find((s) => s.tier === 'TIER_1');
  const tier2 = state.sponsorships.find((s) => s.tier === 'TIER_2');
  const tier1Met = Boolean(madePlayoffs || winRate >= 0.5);
  const tier2Met = Boolean(
    state.stadium.fanLoyaltyPct >= (tier2?.targetValue ?? 62),
  );
  const sponsorshipCr = roundCr(
    (tier1 ? tier1.seasonalRevenueCr * (tier1Met ? 1 : 0.45) : 0) +
      (tier2 ? tier2.seasonalRevenueCr * (tier2Met ? 1 : 0.45) : 0),
  );

  const upkeepCr = roundCr(
    state.medical.seasonalUpkeepCr +
      state.scouting.seasonalUpkeepCr +
      state.coaching.seasonalUpkeepCr +
      state.stadium.seasonalUpkeepCr,
  );
  const netCashflowCr = roundCr(ticketingCr + prizeMoneyCr + merchLicensingCr + sponsorshipCr - upkeepCr);
  const nextTreasuryCr = roundCr(state.clubTreasuryCr + netCashflowCr);

  // Automated Retirements (Ages 38–40) + Hall of Fame Archival
  const retiredPlayers: Player[] = [];
  const inductedHallOfFame: HallOfFameEntry[] = [];
  const survivingSquad: Franchise['squad'] = [];

  for (const slot of userFranchise.squad) {
    const p = slot.player;
    const age = p.age ?? 27;
    const retAge = p.retirementAge ?? (38 + (Math.abs(p.name.charCodeAt(0) + p.name.length) % 3));
    if (age >= retAge) {
      retiredPlayers.push(p);
      const cStats = p.careerSaveStats;
      inductedHallOfFame.push({
        playerId: p.id,
        playerName: p.name,
        role: p.role,
        jerseyNumber: p.jerseyNumber ?? 7,
        retiredSeason: state.seasonNumber,
        ageAtRetirement: age,
        matches: cStats?.matches ?? p.publicStats.matches ?? 0,
        runs: cStats?.runs ?? p.publicStats.runs ?? 0,
        wickets: cStats?.wickets ?? p.publicStats.wickets ?? 0,
        mvpAwards: cStats?.mvpAwards ?? 0,
        keyFeat:
          wonTitle
            ? `Retired as Season ${state.seasonNumber} Dynasty Champion`
            : (cStats?.runs ?? 0) >= 500 || (cStats?.wickets ?? 0) >= 25
              ? `Franchise Icon (${p.role})`
              : `Veteran Servant (${age} yrs)`,
        franchiseName: userFranchise.name,
        franchiseShortCode: userFranchise.shortCode,
        isDevFlagged: Boolean(devModeUsed),
      });
    } else {
      survivingSquad.push({
        ...slot,
        player: { ...p, age: age + 1 },
      });
    }
  }

  const nextLoyalty = Math.max(
    35,
    Math.min(99, Math.round(state.stadium.fanLoyaltyPct + (wonTitle ? 8 : madePlayoffs ? 4 : winRate >= 0.45 ? 1 : -3))),
  );

  const tentativeState: CareerDynastyState = {
    ...state,
    clubTreasuryCr: nextTreasuryCr,
    titlesWon: state.titlesWon + (wonTitle ? 1 : 0),
    hallOfFame: [...inductedHallOfFame, ...state.hallOfFame],
    stadium: { ...state.stadium, fanLoyaltyPct: nextLoyalty },
  };
  const actualValuationCr = calculateClubValuationCr(tentativeState);
  const valuationMilestoneCr = computeValuationMilestoneCr(state.seasonNumber);
  const commercialSolvencyPassed = nextTreasuryCr >= 0;
  const sponsorshipTargetsPassed = tier1Met && tier2Met;
  const valuationPassed = actualValuationCr >= valuationMilestoneCr;

  const passedCount = [commercialSolvencyPassed, sponsorshipTargetsPassed, valuationPassed].filter(Boolean).length;
  const overallGrade: BoardEvaluationReport['overallGrade'] =
    passedCount === 3 && wonTitle
      ? 'A+'
      : passedCount === 3
        ? 'A'
        : passedCount === 2
          ? 'B'
          : passedCount === 1
            ? 'C'
            : 'D';

  const confidenceDelta = overallGrade === 'A+' ? 12 : overallGrade === 'A' ? 8 : overallGrade === 'B' ? 3 : overallGrade === 'C' ? -8 : -16;
  const boardConfidenceAfter = Math.max(15, Math.min(100, state.boardConfidence + confidenceDelta));

  const report: BoardEvaluationReport = {
    season: state.seasonNumber,
    commercialSolvencyPassed,
    treasuryBalanceCr: nextTreasuryCr,
    sponsorshipTargetsPassed,
    tier1Met,
    tier2Met,
    valuationMilestoneCr,
    actualValuationCr,
    valuationPassed,
    overallGrade,
    boardConfidenceAfter,
    verdictText:
      overallGrade === 'A+' || overallGrade === 'A'
        ? 'Board thrilled: solvency, sponsors, and dynasty valuation targets smashed.'
        : overallGrade === 'B'
          ? 'Solid Chairperson stewardship. Keep growing stadium and sponsor revenue.'
          : overallGrade === 'C'
            ? 'Mixed review: tighten facility upkeep and hit next season’s targets.'
            : 'Board warning: restore positive Club Treasury cashflow immediately.',
    revenueBreakdown: {
      ticketingCr,
      sponsorshipCr,
      prizeMoneyCr,
      merchLicensingCr,
      upkeepCr,
      netCashflowCr,
    },
  };

  let ledger = appendLedger(tentativeState, 'TICKETING', `S${state.seasonNumber} Gate Receipts`, ticketingCr);
  ledger = [makeLedgerEntry(state.seasonNumber, 'SPONSORSHIP', `S${state.seasonNumber} Tier 1 & 2 Sponsors`, sponsorshipCr), ...ledger];
  ledger = [makeLedgerEntry(state.seasonNumber, 'PRIZE_MONEY', `S${state.seasonNumber} Prize Money`, prizeMoneyCr), ...ledger];
  ledger = [makeLedgerEntry(state.seasonNumber, 'MERCH_LICENSING', `S${state.seasonNumber} Merch & Kit Licensing`, merchLicensingCr), ...ledger];
  ledger = [makeLedgerEntry(state.seasonNumber, 'FACILITY_UPKEEP', `S${state.seasonNumber} Facilities & Staff Upkeep`, -upkeepCr), ...ledger].slice(0, 60);

  const nextState: CareerDynastyState = {
    ...tentativeState,
    clubValuationCr: actualValuationCr,
    boardConfidence: boardConfidenceAfter,
    boardReports: [report, ...state.boardReports],
    sponsorships: buildSeasonSponsorships(Math.min(DYNASTY_MAX_SEASONS, state.seasonNumber + 1)),
    seasonArchivedForCurrentYear: true,
    offBooksTradesThisSeason: 0,
    ledger,
  };

  return { state: nextState, report, retiredPlayers, inductedHallOfFame, survivingSquad };
}
