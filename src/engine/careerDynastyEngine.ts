import { addCr, roundCr, subCr } from './auctionEngine';
import {
  generateFictionalLeagueFranchises,
  generateProceduralCareerPool,
} from './fictionalCareerGenerator';
import { assignRandomJerseyNumber, createDefaultJerseyKit } from './jerseyStudioEngine';
import {
  AnchorStarTrait,
  BeardStyleId,
  BoardEvaluationReport,
  CareerDynastyState,
  ClubTreasuryLedgerEntry,
  CoachingStaffState,
  CycleRetentionPlayerEntry,
  CycleRetentionSummary,
  DynastyCareerPlayerTotals,
  Franchise,
  HairStyleId,
  HallOfFameEntry,
  MatchFixture,
  MedicalFacilityState,
  MentorshipPairing,
  ModularPitchVariant,
  OffBooksSwapPreview,
  Player,
  PlayerAppearanceCustomization,
  PlayerRole,
  RetirementForecast,
  ScoutingFocus,
  ScoutingNetworkState,
  Season16ClosingSummary,
  SpecsStyleId,
  SponsorshipDeal,
  StadiumExpansionState,
} from './types';

export const DYNASTY_MAX_SEASONS = 16;
export const DYNASTY_MEGA_PURSE_CAP_CR = 100;
export const DYNASTY_RETENTION_TIER1_CR = 21;
export const DYNASTY_RETENTION_EXTRA_CR = 18;
export const DYNASTY_MIN_RETENTIONS = 4;
export const DYNASTY_MAX_RETENTIONS = 6;
export const DYNASTY_TARGET_SQUAD_MIN = 16;
export const DYNASTY_TARGET_SQUAD_MAX = 17;
export const STYLING_SALON_COST_CR = 1.25;
export const DEV_MODE_PASSCODE = '0000';
export const DEV_UNLIMITED_TREASURY_CR = 9999;
export const DEV_UNLIMITED_PURSE_CR = 999;

export const TRAINING_FACILITY_TIERS: Record<
  1 | 2 | 3 | 4 | 5,
  { tier: 1 | 2 | 3 | 4 | 5; growthBonusPerSeason: number; label: string; seasonalUpkeepCr: number; upgradeCostCr: number }
> = {
  1: { tier: 1, growthBonusPerSeason: 1, label: 'Base Nets & Gym', seasonalUpkeepCr: 2.0, upgradeCostCr: 0 },
  2: { tier: 2, growthBonusPerSeason: 1.5, label: 'Biomechanics Lab', seasonalUpkeepCr: 3.5, upgradeCostCr: 7.5 },
  3: { tier: 3, growthBonusPerSeason: 2, label: 'High-Performance Hub', seasonalUpkeepCr: 5.5, upgradeCostCr: 14 },
  4: { tier: 4, growthBonusPerSeason: 2.5, label: 'Elite Conditioning Suite', seasonalUpkeepCr: 7.8, upgradeCostCr: 22 },
  5: { tier: 5, growthBonusPerSeason: 3, label: 'World-Class Academy', seasonalUpkeepCr: 10.5, upgradeCostCr: 34 },
};

/** Fixed Mega Auction retention payment slabs: Slot 1 = ₹21 Cr, Slots 2–6 = ₹18 Cr each. */
export function calculateDynastyRetentionSlabCr(slotIndexZeroBased: number): number {
  return slotIndexZeroBased === 0 ? DYNASTY_RETENTION_TIER1_CR : DYNASTY_RETENTION_EXTRA_CR;
}

export function computeDynastyRetentionTotalCr(count: number): number {
  if (count <= 0) return 0;
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    total += calculateDynastyRetentionSlabCr(i);
  }
  return roundCr(total);
}

export function validateDynastyMegaRetentions(
  selectedPlayerIds: string[],
  squad: Franchise['squad'],
): {
  valid: boolean;
  error?: string;
  totalCostCr: number;
  remainingPurseCr: number;
  slots: { playerId: string; playerName: string; slotNumber: number; tierLabel: string; costCr: number }[];
} {
  const uniqueIds = Array.from(new Set(selectedPlayerIds));
  const slots = uniqueIds.map((id, idx) => {
    const p = squad.find((s) => s.player.id === id)?.player;
    return {
      playerId: id,
      playerName: p?.name ?? 'Player',
      slotNumber: idx + 1,
      tierLabel: idx === 0 ? 'Tier 1' : 'Tier 2',
      costCr: calculateDynastyRetentionSlabCr(idx),
    };
  });
  const totalCostCr = computeDynastyRetentionTotalCr(uniqueIds.length);
  const remainingPurseCr = roundCr(DYNASTY_MEGA_PURSE_CAP_CR - totalCostCr);

  if (uniqueIds.length > DYNASTY_MAX_RETENTIONS) {
    return {
      valid: false,
      error: `Select at most ${DYNASTY_MAX_RETENTIONS} players for Mega Auction retention.`,
      totalCostCr,
      remainingPurseCr,
      slots,
    };
  }
  if (totalCostCr > DYNASTY_MEGA_PURSE_CAP_CR) {
    return {
      valid: false,
      error: `Retention total (₹${totalCostCr.toFixed(0)} Cr) exceeds the strict ₹${DYNASTY_MEGA_PURSE_CAP_CR} Cr Mega Auction cap (Tier 1 ₹21 Cr + ₹18 Cr each). Remove a slot to stay under cap.`,
      totalCostCr,
      remainingPurseCr,
      slots,
    };
  }
  const minSlotsRemaining = Math.max(0, DYNASTY_TARGET_SQUAD_MIN - uniqueIds.length);
  const minFloorReserve = roundCr(minSlotsRemaining * 0.25);
  if (remainingPurseCr < minFloorReserve) {
    return {
      valid: false,
      error: `Need at least ₹${minFloorReserve.toFixed(2)} Cr remaining to complete a ${DYNASTY_TARGET_SQUAD_MIN}–${DYNASTY_TARGET_SQUAD_MAX} player squad.`,
      totalCostCr,
      remainingPurseCr,
      slots,
    };
  }
  return { valid: true, totalCostCr, remainingPurseCr, slots };
}

/**
 * Mandatory Expansion Waves for 16-Season Career Dynasty:
 * After Season 3 Mega Auction → Wave 1 (+2 brand-new procedural clubs: 4 → 6 teams)
 * After Season 6 Mega Auction → Wave 2 (+2 brand-new procedural clubs: 6 → 8 teams)
 */
export function getDynastyExpansionWaveForSeason(completedSeasonNumber: number): {
  addTeams: number;
  targetTotal: 6 | 8;
  waveLabel: string;
} | null {
  if (completedSeasonNumber === 3) {
    return { addTeams: 2, targetTotal: 6, waveLabel: 'Expansion Wave 1 (4 → 6 Franchises)' };
  }
  if (completedSeasonNumber === 6) {
    return { addTeams: 2, targetTotal: 8, waveLabel: 'Expansion Wave 2 (6 → 8 Franchises)' };
  }
  return null;
}

export function createProceduralExpansionFranchises(
  existingFranchises: Franchise[],
  countToAdd: number,
  seasonNumber: number,
  rng: () => number = Math.random,
): Franchise[] {
  const existingNames = new Set(existingFranchises.map((f) => f.name.toLowerCase()));
  const existingCodes = new Set(existingFranchises.map((f) => f.shortCode.toLowerCase()));
  const generatedPool = generateFictionalLeagueFranchises(existingFranchises.length + countToAdd + 4, undefined, rng);
  const additions: Franchise[] = [];
  for (const club of generatedPool) {
    if (additions.length >= countToAdd) break;
    if (existingNames.has(club.name.toLowerCase()) || existingCodes.has(club.shortCode.toLowerCase())) continue;
    existingNames.add(club.name.toLowerCase());
    existingCodes.add(club.shortCode.toLowerCase());
    additions.push({
      id: `dyn_exp_s${seasonNumber}_${additions.length + 1}_${club.shortCode.toLowerCase()}`,
      name: club.name,
      shortCode: club.shortCode,
      accentHex: club.primaryHex,
      secondaryHex: club.secondaryHex,
      isBot: true,
      isHost: false,
      purseRemainingCr: DYNASTY_MEGA_PURSE_CAP_CR,
      captainId: null,
      seasonalFormFactor: 1.0,
      squad: [],
    });
  }
  return additions;
}

/** Annual Youth Regen Injection (ages 18–20) scaled by Scouting Network tier (1–5). */
export function generateAnnualYouthRegenBatch(params: {
  seasonNumber: number;
  scoutingTier: 1 | 2 | 3 | 4 | 5;
  count?: number;
  excludeIds?: Set<string>;
  rng?: () => number;
}): Player[] {
  const { seasonNumber, scoutingTier, count = 18, excludeIds, rng = Math.random } = params;
  const raw = generateProceduralCareerPool(count + 8, rng);
  const tierOvrFloor = 56 + (scoutingTier - 1) * 3; // T1: 56 .. T5: 68
  const tierOvrCap = 68 + (scoutingTier - 1) * 4;   // T1: 68 .. T5: 84
  const tierPotFloor = 74 + (scoutingTier - 1) * 3; // T1: 74 .. T5: 86
  const tierPotCap = 86 + (scoutingTier - 1) * 3;   // T1: 86 .. T5: 98

  const result: Player[] = [];
  for (let i = 0; i < raw.length && result.length < count; i += 1) {
    const base = raw[i];
    const id = `regen_s${seasonNumber}_${i + 1}_${base.id.slice(7, 22)}`;
    if (excludeIds?.has(id) || excludeIds?.has(base.id)) continue;
    const age = 18 + Math.floor(rng() * 3); // strictly 18..20
    const ovr = Math.round(tierOvrFloor + rng() * (tierOvrCap - tierOvrFloor));
    const potentialCeiling = Math.min(99, Math.max(ovr + 6, Math.round(tierPotFloor + rng() * (tierPotCap - tierPotFloor))));
    const rank = ovr >= 87 ? 'S' : ovr >= 79 ? 'A' : ovr >= 68 ? 'B' : 'C';
    result.push({
      ...base,
      id,
      age,
      ovr,
      currentFranchiseOVR: ovr,
      potentialCeiling,
      rank,
      rankTier: rank,
      isRookie: true,
      rookieOriginYear: seasonNumber,
      basePriceCr: rank === 'A' ? 1.0 : rank === 'B' ? 0.5 : 0.3,
      abilities: [...(base.abilities ?? []), `Regen · Pot ${potentialCeiling}`],
      seasonsWithUserClub: 0,
      cycleRetentionCount: 0,
      mandatoryReleaseDue: false,
      retirementAge: 38 + (i % 3),
    });
  }
  return result;
}

export const ROOKIE_ACADEMY_LEVELS: Record<
  1 | 2 | 3 | 4 | 5,
  { level: 1 | 2 | 3 | 4 | 5; maxPotential: number; maxSlots: number; upgradeCostCr: number }
> = {
  1: { level: 1, maxPotential: 50, maxSlots: 1, upgradeCostCr: 0 },
  2: { level: 2, maxPotential: 52, maxSlots: 2, upgradeCostCr: 7.5 },
  3: { level: 3, maxPotential: 54, maxSlots: 3, upgradeCostCr: 13 },
  4: { level: 4, maxPotential: 56, maxSlots: 4, upgradeCostCr: 20 },
  5: { level: 5, maxPotential: 58, maxSlots: 5, upgradeCostCr: 30 },
};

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
    academyLevel: 1,
    rookiesCreatedCount: 0,
    retiredNumbers: [],
    preSeasonStageCompleted: false,
    seasonArchivedForCurrentYear: false,
    offBooksTradesThisSeason: 0,
    trainingFacilityTier: 1,
    expansionWavesCompleted: [],
    pendingExpansionAnnouncement: [],
    tradeWindowSurgeActive: false,
    careerPlayerTotals: {},
    closingCeremonySummary: null,
  };

  state.clubValuationCr = calculateClubValuationCr(state);
  return state;
}

export function upgradeTrainingFacility(
  state: CareerDynastyState,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  const currentTier = (state.trainingFacilityTier ?? state.coaching.headCoachTier ?? 1) as 1 | 2 | 3 | 4 | 5;
  if (currentTier >= 5) {
    return { ok: false, error: 'Training Facility is already at Max Tier 5.', state };
  }
  const nextTier = (currentTier + 1) as 2 | 3 | 4 | 5;
  const spec = TRAINING_FACILITY_TIERS[nextTier];
  if (!devMode && state.clubTreasuryCr < spec.upgradeCostCr) {
    return { ok: false, error: `Need ₹${spec.upgradeCostCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const nextCoachingBase = {
    headCoachTier: nextTier,
    battingCoachTier: nextTier,
    bowlingCoachTier: nextTier,
    fieldingCoachTier: nextTier,
  };
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, spec.upgradeCostCr)),
    trainingFacilityTier: nextTier,
    coaching: {
      ...nextCoachingBase,
      seasonalUpkeepCr: spec.seasonalUpkeepCr,
    },
    ledger: appendLedger(
      state,
      'UPGRADE',
      `Training Facility → Tier ${nextTier} (${spec.label})`,
      devMode ? 0 : -spec.upgradeCostCr,
    ),
  };
  next.clubValuationCr = calculateClubValuationCr(next);
  return { ok: true, state: next };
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

export function upgradeRookieAcademy(
  state: CareerDynastyState,
  devMode = false,
): { ok: boolean; error?: string; state: CareerDynastyState } {
  const current = state.academyLevel ?? 1;
  if (current >= 5) {
    return { ok: false, error: 'Rookie School Academy is already at Max Level 5.', state };
  }
  const nextLevel = (current + 1) as 2 | 3 | 4 | 5;
  const spec = ROOKIE_ACADEMY_LEVELS[nextLevel];
  if (!devMode && state.clubTreasuryCr < spec.upgradeCostCr) {
    return { ok: false, error: `Need ₹${spec.upgradeCostCr.toFixed(2)} Cr in Club Treasury.`, state };
  }
  const next: CareerDynastyState = {
    ...state,
    clubTreasuryCr: devMode ? state.clubTreasuryCr : roundCr(subCr(state.clubTreasuryCr, spec.upgradeCostCr)),
    academyLevel: nextLevel,
    ledger: appendLedger(
      state,
      'UPGRADE',
      `Rookie School Academy → Lv ${nextLevel} (Max Pot ${spec.maxPotential}, ${spec.maxSlots} slots)`,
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

export function validateRookieSchoolEntry(params: {
  name: string;
  academyLevel: 1 | 2 | 3 | 4 | 5;
  rookiesCreatedCount: number;
  requestedPotential: number;
}): { ok: boolean; error?: string; maxPotential: number; remainingSlots: number } {
  const spec = ROOKIE_ACADEMY_LEVELS[params.academyLevel] ?? ROOKIE_ACADEMY_LEVELS[1];
  const remainingSlots = Math.max(0, spec.maxSlots - params.rookiesCreatedCount);
  if (!params.name.trim()) {
    return {
      ok: false,
      error: 'Please enter a rookie player name before adding to the squad.',
      maxPotential: spec.maxPotential,
      remainingSlots,
    };
  }
  if (remainingSlots <= 0) {
    return {
      ok: false,
      error: `Academy Level ${spec.level} allows ${spec.maxSlots} rookie slot${spec.maxSlots > 1 ? 's' : ''}. Upgrade the Academy to unlock more slots.`,
      maxPotential: spec.maxPotential,
      remainingSlots: 0,
    };
  }
  if (params.requestedPotential > spec.maxPotential) {
    return {
      ok: false,
      error: `Potential capped at ${spec.maxPotential} at Academy Level ${spec.level}. Upgrade to raise the cap.`,
      maxPotential: spec.maxPotential,
      remainingSlots,
    };
  }
  return { ok: true, maxPotential: spec.maxPotential, remainingSlots };
}

export function createRookieSchoolPlayer(params: {
  name: string;
  role: PlayerRole;
  isOverseas?: boolean;
  battingBase: number;
  bowlingBase: number;
  potential: number;
  academyLevel?: 1 | 2 | 3 | 4 | 5;
  existingJerseyNumbers?: number[];
}): Player {
  const cleanName = params.name.trim() || 'Academy Prospect';
  const levelSpec = params.academyLevel
    ? ROOKIE_ACADEMY_LEVELS[params.academyLevel]
    : null;
  const maxPot = levelSpec ? levelSpec.maxPotential : 96;
  const pot = Math.max(35, Math.min(maxPot, Math.round(params.potential)));
  const bat = Math.max(35, Math.min(levelSpec ? maxPot : 88, Math.round(params.battingBase)));
  const bowl = Math.max(35, Math.min(levelSpec ? maxPot : 88, Math.round(params.bowlingBase)));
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
    capeStyle?: PlayerAppearanceCustomization['capeStyle'];
    accessoryGoldChain?: boolean;
    wristbandColor?: string;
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
    ...(appearance.capeStyle !== undefined ? { capeStyle: appearance.capeStyle } : {}),
    ...(appearance.accessoryGoldChain !== undefined
      ? { accessoryGoldChain: appearance.accessoryGoldChain }
      : {}),
    ...(appearance.wristbandColor !== undefined
      ? { wristbandColor: appearance.wristbandColor }
      : {}),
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

export function seedBalancedSeason1Squad(
  pool: Player[],
  franchiseId: string,
  rng: () => number = Math.random,
): Franchise['squad'] {
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const usedIds = new Set<string>();
  const usedJerseys: number[] = [];
  const squad: Franchise['squad'] = [];
  let overseasCount = 0;

  // 1. Seed EXACTLY 2 procedurally generated Anchor Stars (high OVR + leadership/tactical traits)
  const anchorTraitSets: AnchorStarTrait[][] = [
    ['Captain Material', 'Clutch'],
    ['Clutch', 'Tactician'],
  ];
  const anchorCandidates = shuffle(pool).sort(
    (a, b) => (b.currentFranchiseOVR ?? b.ovr ?? 70) - (a.currentFranchiseOVR ?? a.ovr ?? 70),
  );
  const pickedAnchors: Player[] = [];
  const desiredAnchorRoles: PlayerRole[] = ['BAT', 'BOWL'];
  for (let i = 0; i < desiredAnchorRoles.length; i += 1) {
    const roleMatch =
      anchorCandidates.find(
        (p) => !usedIds.has(p.id) && p.role === desiredAnchorRoles[i] && !(p.isOverseas && overseasCount >= 1),
      ) ?? anchorCandidates.find((p) => !usedIds.has(p.id));
    if (roleMatch) {
      usedIds.add(roleMatch.id);
      if (roleMatch.isOverseas) overseasCount += 1;
      pickedAnchors.push(roleMatch);
    }
  }
  pickedAnchors.forEach((p, idx) => {
    const jNum = p.jerseyNumber ?? assignRandomJerseyNumber(usedJerseys, rng);
    usedJerseys.push(jNum);
    const boostedOvr = Math.min(92, Math.max(86, p.currentFranchiseOVR ?? p.ovr ?? 86));
    const traits = anchorTraitSets[idx] ?? ['Captain Material', 'Tactician'];
    const baseAbilities = (p.abilities ?? []).filter((a) => !traits.includes(a as AnchorStarTrait));
    squad.push({
      player: {
        ...p,
        currentTeamId: franchiseId,
        jerseyNumber: jNum,
        jerseyNumberLabel: String(jNum),
        ovr: boostedOvr,
        currentFranchiseOVR: boostedOvr,
        rank: 'S',
        rankTier: 'S',
        age: Math.min(31, Math.max(24, p.age ?? 27)),
        isAnchorStar: true,
        anchorTraits: traits,
        abilityTag: 'ANCHOR STAR',
        abilities: [...traits, ...baseAbilities],
        seasonsWithUserClub: 1,
        cycleRetentionCount: 0,
        mandatoryReleaseDue: false,
      },
      boughtPriceCr: roundCr(idx === 0 ? 21 : 18),
    });
  });

  // 2. Fill remaining 10 slots with default-tier procedural depth players (12 total)
  const depthQuotas: { role: PlayerRole; count: number }[] = [
    { role: 'BAT', count: 3 },
    { role: 'BOWL', count: 3 },
    { role: 'AR', count: 2 },
    { role: 'WK', count: 2 },
  ];

  const makeDepthSlot = (p: Player): Franchise['squad'][number] => {
    const jNum = p.jerseyNumber ?? assignRandomJerseyNumber(usedJerseys, rng);
    usedJerseys.push(jNum);
    const depthOvr = Math.min(72, Math.max(60, p.currentFranchiseOVR ?? p.ovr ?? 66));
    const rank = depthOvr >= 68 ? 'B' : 'C';
    return {
      player: {
        ...p,
        currentTeamId: franchiseId,
        jerseyNumber: jNum,
        jerseyNumberLabel: String(jNum),
        ovr: depthOvr,
        currentFranchiseOVR: depthOvr,
        rank,
        rankTier: rank,
        isAnchorStar: false,
        anchorTraits: undefined,
        seasonsWithUserClub: 1,
        cycleRetentionCount: 0,
        mandatoryReleaseDue: false,
      },
      boughtPriceCr: roundCr(Math.min(2.5, Math.max(0.5, p.basePriceCr ?? 0.75))),
    };
  };

  for (const { role, count } of depthQuotas) {
    const candidates = shuffle(pool.filter((p) => p.role === role && !usedIds.has(p.id)));
    let picked = 0;
    for (const p of candidates) {
      if (picked >= count) break;
      if (p.isOverseas && overseasCount >= 4) continue;
      usedIds.add(p.id);
      if (p.isOverseas) overseasCount += 1;
      squad.push(makeDepthSlot(p));
      picked += 1;
    }
  }

  // Top up strictly to 12 total players if any role ran short
  if (squad.length < 12) {
    for (const p of shuffle(pool.filter((pl) => !usedIds.has(pl.id)))) {
      if (squad.length >= 12) break;
      if (p.isOverseas && overseasCount >= 4) continue;
      usedIds.add(p.id);
      if (p.isOverseas) overseasCount += 1;
      squad.push(makeDepthSlot(p));
    }
  }
  return squad;
}

export function computeOffBooksSwapPreview(params: {
  state: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  outgoingPlayerId?: string;
  treasuryCashPaidCr: number;
  devMode?: boolean;
}): OffBooksSwapPreview {
  const cash = roundCr(Math.max(0, params.treasuryCashPaidCr));
  const userTeam = params.franchises.find((f) => f.id === params.userFranchiseId);
  const targetTeam = params.franchises.find((f) => f.id === params.targetFranchiseId);
  const acquiredSlot = targetTeam?.squad.find((s) => s.player.id === params.targetPlayerId);
  const outgoingSlot = params.outgoingPlayerId
    ? userTeam?.squad.find((s) => s.player.id === params.outgoingPlayerId)
    : undefined;

  const incomingValueCr = roundCr(acquiredSlot?.boughtPriceCr ?? 0);
  const outgoingValueCr = roundCr(outgoingSlot?.boughtPriceCr ?? 0);
  const netTreasuryAfterCr = params.devMode
    ? params.state.clubTreasuryCr
    : roundCr(subCr(params.state.clubTreasuryCr, cash));
  const treasurySolvent = Boolean(params.devMode || netTreasuryAfterCr >= 0);

  if (!userTeam || !targetTeam || !acquiredSlot) {
    return {
      valid: false,
      error: 'Select a valid rival player.',
      cashPaidCr: cash,
      outgoingPlayerValueCr: outgoingValueCr,
      incomingPlayerValueCr: incomingValueCr,
      netTreasuryAfterCr,
      treasurySolvent,
      auctionCapDeltaCr: 0,
      userOverseasAfter: 0,
      userKeepersAfter: 0,
      isCombinedSwap: Boolean(outgoingSlot),
    };
  }
  if (params.outgoingPlayerId && !outgoingSlot) {
    return {
      valid: false,
      error: 'Selected outgoing player is not in your squad.',
      cashPaidCr: cash,
      outgoingPlayerValueCr: 0,
      incomingPlayerValueCr: incomingValueCr,
      netTreasuryAfterCr,
      treasurySolvent,
      auctionCapDeltaCr: 0,
      userOverseasAfter: userTeam.squad.filter((s) => s.player.isOverseas).length,
      userKeepersAfter: userTeam.squad.filter((s) => s.player.role === 'WK').length,
      isCombinedSwap: false,
    };
  }

  const nextUserSquad = [
    ...userTeam.squad.filter((s) => s.player.id !== outgoingSlot?.player.id),
    acquiredSlot,
  ];
  const userOverseasAfter = nextUserSquad.filter((s) => s.player.isOverseas).length;
  const userKeepersAfter = nextUserSquad.filter((s) => s.player.role === 'WK').length;
  const auctionCapDeltaCr = roundCr(incomingValueCr - outgoingValueCr);

  let error: string | undefined;
  if (!treasurySolvent) {
    error = `Insufficient Club Treasury (need ₹${cash.toFixed(2)} Cr). Balance cannot go negative.`;
  } else if (userKeepersAfter < 1 && userTeam.squad.some((s) => s.player.role === 'WK')) {
    error = 'Trade would leave your franchise with zero wicketkeepers.';
  } else if (userOverseasAfter > 8) {
    error = 'Trade exceeds the maximum overseas squad limit (8).';
  }

  return {
    valid: !error,
    error,
    cashPaidCr: cash,
    outgoingPlayerValueCr: outgoingValueCr,
    incomingPlayerValueCr: incomingValueCr,
    netTreasuryAfterCr,
    treasurySolvent,
    auctionCapDeltaCr,
    userOverseasAfter,
    userKeepersAfter,
    isCombinedSwap: Boolean(outgoingSlot),
  };
}

export function executeOffBooksSwap(params: {
  state: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  outgoingPlayerId?: string;
  treasuryCashPaidCr: number;
  devMode?: boolean;
}): {
  ok: boolean;
  error?: string;
  state: CareerDynastyState;
  franchises: Franchise[];
} {
  const preview = computeOffBooksSwapPreview(params);
  if (!preview.valid) {
    return {
      ok: false,
      error: preview.error ?? 'Invalid trade proposal.',
      state: params.state,
      franchises: params.franchises,
    };
  }
  const cash = preview.cashPaidCr;
  const targetTeam = params.franchises.find((f) => f.id === params.targetFranchiseId)!;
  const acquiredSlot = targetTeam.squad.find((s) => s.player.id === params.targetPlayerId)!;
  const userTeam = params.franchises.find((f) => f.id === params.userFranchiseId)!;
  const outgoingSlot = params.outgoingPlayerId
    ? userTeam.squad.find((s) => s.player.id === params.outgoingPlayerId)
    : undefined;

  const assignedNumber = assignRandomJerseyNumber(
    userTeam.squad.map((s) => s.player.jerseyNumber ?? 0),
  );
  const movedInPlayer: Player = {
    ...acquiredSlot.player,
    currentTeamId: userTeam.id,
    jerseyNumber: acquiredSlot.player.jerseyNumber ?? assignedNumber,
  };
  const movedOutPlayer: Player | null = outgoingSlot
    ? {
        ...outgoingSlot.player,
        currentTeamId: targetTeam.id,
      }
    : null;

  const nextFranchises = params.franchises.map((f) => {
    if (f.id === targetTeam.id) {
      const baseSquad = f.squad.filter((s) => s.player.id !== params.targetPlayerId);
      return {
        ...f,
        purseRemainingCr: addCr(f.purseRemainingCr, Math.min(cash, acquiredSlot.boughtPriceCr)),
        squad: movedOutPlayer && outgoingSlot
          ? [...baseSquad, { player: movedOutPlayer, boughtPriceCr: outgoingSlot.boughtPriceCr }]
          : baseSquad,
      };
    }
    if (f.id === userTeam.id) {
      const baseSquad = outgoingSlot
        ? f.squad.filter((s) => s.player.id !== outgoingSlot.player.id)
        : f.squad;
      return {
        ...f,
        squad: [...baseSquad, { player: movedInPlayer, boughtPriceCr: acquiredSlot.boughtPriceCr }],
      };
    }
    return f;
  });

  const ledgerDesc = movedOutPlayer
    ? `Swap + Cash: ${movedInPlayer.name} ⇄ ${movedOutPlayer.name} (${targetTeam.shortCode})${cash > 0 ? ` + ₹${cash.toFixed(2)} Cr` : ''}`
    : `Cash Transfer: ${movedInPlayer.name} from ${targetTeam.shortCode}`;

  const nextState: CareerDynastyState = {
    ...params.state,
    clubTreasuryCr: params.devMode
      ? params.state.clubTreasuryCr
      : preview.netTreasuryAfterCr,
    offBooksTradesThisSeason: params.state.offBooksTradesThisSeason + 1,
    ledger: appendLedger(
      params.state,
      'OFF_BOOKS_TRADE',
      ledgerDesc,
      params.devMode ? 0 : -cash,
    ),
  };
  nextState.clubValuationCr = calculateClubValuationCr(nextState);
  return { ok: true, state: nextState, franchises: nextFranchises };
}

export function evaluateCycleRetentionStatus(
  seasonNumber: number,
  squad: Franchise['squad'],
): CycleRetentionSummary {
  const safeSeason = Math.max(1, seasonNumber);
  const cycleNumber = Math.ceil(safeSeason / 3);
  const seasonInCycle = ((((safeSeason - 1) % 3) + 1) as 1 | 2 | 3);
  const isMegaAuctionSeason = safeSeason % 3 === 0;
  const seasonsUntilMegaAuction = isMegaAuctionSeason ? 0 : 3 - seasonInCycle;

  const entries: CycleRetentionPlayerEntry[] = squad.map((slot) => {
    const p = slot.player;
    const count = p.cycleRetentionCount ?? Math.min(3, Math.max(0, seasonInCycle - 1));
    const mandatoryReleaseDue = Boolean(p.mandatoryReleaseDue || (isMegaAuctionSeason && count >= 3));
    return {
      playerId: p.id,
      playerName: p.name,
      role: p.role,
      ovr: p.currentFranchiseOVR ?? p.ovr ?? 72,
      cycleRetentionCount: count,
      maxCyclesAllowed: 3,
      mandatoryReleaseDue,
      releaseClauseCr: roundCr(Math.max(1, slot.boughtPriceCr * (0.85 + count * 0.1))),
    };
  });

  return {
    seasonNumber: safeSeason,
    cycleNumber,
    seasonInCycle,
    isMegaAuctionSeason,
    seasonsUntilMegaAuction,
    maxRetentionsPerCycle: 3,
    mandatoryReleaseCount: entries.filter((e) => e.mandatoryReleaseDue).length,
    entries: entries.sort((a, b) => Number(b.mandatoryReleaseDue) - Number(a.mandatoryReleaseDue) || b.ovr - a.ovr),
  };
}

export function computeAnnualAgingDecline(age: number, role: PlayerRole): number {
  if (age >= 38) return role === 'BOWL' ? 4 : 3;
  if (age >= 36) return role === 'BOWL' ? 3 : 2;
  if (age >= 34) return role === 'AR' ? 2 : 1;
  return 0;
}

export function getRetirementForecasts(players: Player[]): RetirementForecast[] {
  const results: RetirementForecast[] = [];
  for (const p of players) {
    const age = p.age ?? 27;
    const retAge = p.retirementAge ?? (38 + (Math.abs(p.name.charCodeAt(0) + p.name.length) % 3));
    const remaining = retAge - age;
    const ovr = p.currentFranchiseOVR ?? p.ovr ?? 72;
    const declineYr1 = computeAnnualAgingDecline(age, p.role);
    const declineYr2 = computeAnnualAgingDecline(age + 1, p.role);
    if (remaining <= 2 || age >= 34) {
      const declineRiskLabel: RetirementForecast['declineRiskLabel'] =
        remaining <= 1
          ? 'RETIREMENT_IMMINENT'
          : declineYr1 >= 3
            ? 'STEEP_DECLINE'
            : declineYr1 >= 1
              ? 'TAPERING'
              : 'STABLE';
      results.push({
        playerId: p.id,
        playerName: p.name,
        role: p.role,
        currentAge: age,
        predictedRetirementAge: retAge,
        seasonsRemaining: Math.max(0, remaining),
        ovr,
        projectedOvrNextSeason: Math.max(45, ovr - declineYr1),
        projectedOvrTwoSeasons: Math.max(45, ovr - declineYr1 - declineYr2),
        declinePerSeason: declineYr1,
        declineRiskLabel,
      });
    }
  }
  return results.sort((a, b) => a.seasonsRemaining - b.seasonsRemaining || b.declinePerSeason - a.declinePerSeason || b.ovr - a.ovr);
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
      const decline = computeAnnualAgingDecline(age, p.role);
      const nextOvr = decline > 0 ? Math.max(45, (p.currentFranchiseOVR ?? p.ovr ?? 72) - decline) : (p.currentFranchiseOVR ?? p.ovr);
      const nextCycleCount = (p.cycleRetentionCount ?? 0) + 1;
      const mandatoryReleaseDue = state.seasonNumber % 3 === 0 && nextCycleCount >= 3;
      survivingSquad.push({
        ...slot,
        player: {
          ...p,
          age: age + 1,
          ...(nextOvr !== undefined ? { ovr: nextOvr, currentFranchiseOVR: nextOvr } : {}),
          cycleRetentionCount: nextCycleCount,
          mandatoryReleaseDue,
        },
      });
    }
  }

  const nextLoyalty = Math.max(
    35,
    Math.min(99, Math.round(state.stadium.fanLoyaltyPct + (wonTitle ? 8 : madePlayoffs ? 4 : winRate >= 0.45 ? 1 : -3))),
  );

  const nextRetiredNumbers = Array.from(
    new Set([
      ...(state.retiredNumbers ?? []),
      ...inductedHallOfFame.map((e) => String(e.jerseyNumber)),
    ]),
  );

  const tentativeState: CareerDynastyState = {
    ...state,
    clubTreasuryCr: nextTreasuryCr,
    titlesWon: state.titlesWon + (wonTitle ? 1 : 0),
    hallOfFame: [...inductedHallOfFame, ...state.hallOfFame],
    retiredNumbers: nextRetiredNumbers,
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

  // Aggregate career player totals for Season 16 Closing Ceremony & Player Loyalty Index
  const nextCareerTotals: Record<string, DynastyCareerPlayerTotals> = {
    ...(state.careerPlayerTotals ?? {}),
  };
  const seasonStatsByPlayer = new Map<string, { matches: Set<string>; runs: number; wickets: number }>();
  for (const fx of userMatches) {
    for (const inn of [fx.innings1, fx.innings2, fx.innings3, fx.innings4]) {
      if (!inn) continue;
      for (const b of inn.battingCard) {
        const rec = seasonStatsByPlayer.get(b.playerId) ?? { matches: new Set(), runs: 0, wickets: 0 };
        rec.matches.add(fx.id);
        rec.runs += b.runs;
        seasonStatsByPlayer.set(b.playerId, rec);
      }
      for (const bw of inn.bowlingCard) {
        const rec = seasonStatsByPlayer.get(bw.playerId) ?? { matches: new Set(), runs: 0, wickets: 0 };
        rec.matches.add(fx.id);
        rec.wickets += bw.wickets;
        seasonStatsByPlayer.set(bw.playerId, rec);
      }
    }
  }
  const retiredIdSet = new Set(retiredPlayers.map((p) => p.id));
  for (const slot of userFranchise.squad) {
    const p = slot.player;
    const prev = nextCareerTotals[p.id];
    const sRec = seasonStatsByPlayer.get(p.id);
    const seasonsNow = Math.max(prev?.seasonsWithUserClub ?? 0, p.seasonsWithUserClub ?? 1);
    nextCareerTotals[p.id] = {
      playerId: p.id,
      playerName: p.name,
      role: p.role,
      jerseyNumber: p.jerseyNumber ?? 7,
      matches: (prev?.matches ?? 0) + (sRec?.matches.size ?? 0),
      runs: (prev?.runs ?? 0) + (sRec?.runs ?? 0),
      wickets: (prev?.wickets ?? 0) + (sRec?.wickets ?? 0),
      seasonsWithUserClub: retiredIdSet.has(p.id) ? seasonsNow : seasonsNow + 1,
      isRetired: retiredIdSet.has(p.id) || Boolean(prev?.isRetired),
    };
  }

  // Training Facility boosts growth for players age <= 25
  const trainingTier = (state.trainingFacilityTier ?? state.coaching.headCoachTier ?? 1) as 1 | 2 | 3 | 4 | 5;
  const trainingGrowthBonus = Math.round(TRAINING_FACILITY_TIERS[trainingTier].growthBonusPerSeason);
  const grownSurvivingSquad = survivingSquad.map((slot) => {
    const p = slot.player;
    const baseLoyalty = (p.seasonsWithUserClub ?? 1) + 1;
    const prevOvr = p.currentFranchiseOVR ?? p.ovr ?? 70;
    const ceiling = p.potentialCeiling ?? 92;
    const shouldGrow = (p.age ?? 26) <= 25 && prevOvr < ceiling;
    const grownOvr = shouldGrow ? Math.min(ceiling, prevOvr + trainingGrowthBonus) : prevOvr;
    return {
      ...slot,
      player: {
        ...p,
        ovr: grownOvr,
        currentFranchiseOVR: grownOvr,
        seasonsWithUserClub: baseLoyalty,
      },
    };
  });

  const closingCeremonySummary: Season16ClosingSummary | null =
    state.seasonNumber >= DYNASTY_MAX_SEASONS
      ? buildSeason16ClosingSummary({
          state: {
            ...tentativeState,
            clubValuationCr: actualValuationCr,
            careerPlayerTotals: nextCareerTotals,
          },
          userFranchise,
          finalBoardGrade: overallGrade,
        })
      : state.closingCeremonySummary ?? null;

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
    tradeWindowSurgeActive: true,
    offBooksTradesThisSeason: 0,
    careerPlayerTotals: nextCareerTotals,
    closingCeremonySummary,
    ledger,
  };

  return { state: nextState, report, retiredPlayers, inductedHallOfFame, survivingSquad: grownSurvivingSquad };
}

export function buildSeason16ClosingSummary(params: {
  state: CareerDynastyState;
  userFranchise: Franchise;
  finalBoardGrade: BoardEvaluationReport['overallGrade'];
}): Season16ClosingSummary {
  const { state, userFranchise, finalBoardGrade } = params;
  const allTotals = Object.values(state.careerPlayerTotals ?? {});

  // Ensure current squad members show up even if totals are light
  for (const slot of userFranchise.squad) {
    if (!allTotals.some((t) => t.playerId === slot.player.id)) {
      allTotals.push({
        playerId: slot.player.id,
        playerName: slot.player.name,
        role: slot.player.role,
        jerseyNumber: slot.player.jerseyNumber ?? 7,
        matches: slot.player.careerSaveStats?.matches ?? slot.player.publicStats.matches ?? 0,
        runs: slot.player.careerSaveStats?.runs ?? slot.player.publicStats.runs ?? 0,
        wickets: slot.player.careerSaveStats?.wickets ?? slot.player.publicStats.wickets ?? 0,
        seasonsWithUserClub: slot.player.seasonsWithUserClub ?? 1,
        isRetired: false,
      });
    }
  }

  const topRunScorers = [...allTotals].sort((a, b) => b.runs - a.runs).slice(0, 5);
  const topWicketTakers = [...allTotals].sort((a, b) => b.wickets - a.wickets).slice(0, 5);
  const loyaltyLeaderboard = [...allTotals]
    .sort((a, b) => b.seasonsWithUserClub - a.seasonsWithUserClub || b.matches - a.matches)
    .slice(0, 5);

  const waves = state.expansionWavesCompleted ?? [];
  const leagueGrowthLabel =
    waves.includes(6)
      ? '4 → 6 → 8 Franchises'
      : waves.includes(3)
        ? '4 → 6 Franchises'
        : '4 Franchises';

  return {
    completedSeason: state.seasonNumber,
    franchiseName: userFranchise.name,
    franchiseShortCode: userFranchise.shortCode,
    chairpersonName: state.chairpersonName,
    titlesWon: state.titlesWon,
    finalValuationCr: state.clubValuationCr,
    finalTreasuryCr: state.clubTreasuryCr,
    finalBoardGrade,
    leagueGrowthLabel,
    hallOfFameCount: state.hallOfFame.length,
    topRunScorers,
    topWicketTakers,
    loyaltyLeaderboard,
  };
}

