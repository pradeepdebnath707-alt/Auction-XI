import { addCr, assignAllBotCaptains, roundCr, subCr } from './auctionEngine';
import { generateLeagueSchedule } from './tournamentScheduler';
import {
  ALL_ERAS,
  BatchAuctionLot,
  BatchAuctionState,
  DifficultyLevel,
  Franchise,
  MatchFixture,
  Player,
  PlayerRole,
  QuickModeDifficulty,
  QuickModeRulePreset,
  RoomConfig,
} from './types';

export const DEFAULT_BATCH_SIZE = 18;
export const DEFAULT_BATCH_COUNTDOWN_SEC = 45;

const DIFFICULTY_TUNING: Record<
  QuickModeDifficulty,
  { botBidChancePerTick: number; maxValuationMultiplier: number; aggression: number; userSeedPurseCr: number }
> = {
  CASUAL: { botBidChancePerTick: 0.14, maxValuationMultiplier: 1.45, aggression: 0.72, userSeedPurseCr: 110 },
  STANDARD: { botBidChancePerTick: 0.24, maxValuationMultiplier: 1.85, aggression: 0.92, userSeedPurseCr: 100 },
  PRO: { botBidChancePerTick: 0.36, maxValuationMultiplier: 2.35, aggression: 1.12, userSeedPurseCr: 92 },
};

const RULES_TUNING: Record<
  QuickModeRulePreset,
  { countdownSec: number; purseFactor: number; squadCap: number; minIncrementCr: number }
> = {
  STANDARD: { countdownSec: 45, purseFactor: 1.0, squadCap: 22, minIncrementCr: 0.5 },
  BLITZ: { countdownSec: 28, purseFactor: 1.12, squadCap: 18, minIncrementCr: 1.0 },
  SUPER_REALISTIC: { countdownSec: 60, purseFactor: 0.92, squadCap: 25, minIncrementCr: 0.25 },
};

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function estimateBotValuationCr(player: Player, difficulty: QuickModeDifficulty): number {
  const ovr = player.currentFranchiseOVR ?? player.ovr ?? 74;
  const base = Math.max(0.5, player.basePriceCr ?? 1);
  const ovrFactor = Math.max(1, (ovr - 58) / 14);
  const tuning = DIFFICULTY_TUNING[difficulty];
  return roundCr(Math.max(base + 0.5, base * ovrFactor * tuning.maxValuationMultiplier));
}

function getNextBidIncrementCr(currentBidCr: number, preset: QuickModeRulePreset): number {
  const baseInc = RULES_TUNING[preset].minIncrementCr;
  if (currentBidCr >= 15) return Math.max(baseInc, 1.0);
  if (currentBidCr >= 5) return Math.max(baseInc, 0.5);
  return baseInc;
}

function pickBalancedBatchPlayers(
  pool: Player[],
  batchSize: number,
  rng: () => number,
): { batch: Player[]; remainder: Player[] } {
  const clampedSize = Math.max(15, Math.min(20, batchSize));
  const byRole: Record<PlayerRole, Player[]> = { BAT: [], BOWL: [], AR: [], WK: [] };
  for (const p of shuffleWithRng(pool, rng)) {
    byRole[p.role].push(p);
  }

  // Balanced mix across roles (~6 BAT, ~6 BOWL, ~4 AR, ~2 WK for size 18)
  const targets: Record<PlayerRole, number> = {
    BAT: Math.max(4, Math.round(clampedSize * 0.33)),
    BOWL: Math.max(4, Math.round(clampedSize * 0.33)),
    AR: Math.max(3, Math.round(clampedSize * 0.22)),
    WK: Math.max(2, Math.round(clampedSize * 0.12)),
  };

  const selected: Player[] = [];
  const selectedIds = new Set<string>();
  const roles: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'WK'];
  for (const role of roles) {
    const take = byRole[role].slice(0, targets[role]);
    for (const p of take) {
      if (selected.length < clampedSize && !selectedIds.has(p.id)) {
        selected.push(p);
        selectedIds.add(p.id);
      }
    }
  }

  // Top up to clampedSize if any role ran short
  if (selected.length < clampedSize) {
    for (const p of shuffleWithRng(pool, rng)) {
      if (selected.length >= clampedSize) break;
      if (!selectedIds.has(p.id)) {
        selected.push(p);
        selectedIds.add(p.id);
      }
    }
  }

  const remainder = pool.filter((p) => !selectedIds.has(p.id));
  return { batch: shuffleWithRng(selected, rng), remainder };
}

function createBatchLots(
  players: Player[],
  rulesPreset: QuickModeRulePreset,
): BatchAuctionLot[] {
  return players.map((player, idx) => {
    const basePriceCr = roundCr(Math.max(0.5, player.basePriceCr ?? 1.0));
    return {
      lotId: `blot_${idx}_${player.id}`,
      player,
      basePriceCr,
      currentBidCr: basePriceCr,
      minIncrementCr: getNextBidIncrementCr(basePriceCr, rulesPreset),
      leadingFranchiseId: null,
      leadingShortCode: null,
      bidCount: 0,
      lastBidByUser: false,
      lastBidTick: 0,
      status: 'LIVE',
      winningFranchiseId: null,
    };
  });
}

/**
 * Total purse currently reserved across active leading bids for a franchise
 * inside the simultaneous batch pool (prevents overcommitting across lots).
 */
export function computeCommittedPurseCr(
  state: BatchAuctionState,
  franchiseId: string,
): number {
  let sum = 0;
  for (const lot of state.lots) {
    if (lot.status === 'LIVE' && lot.leadingFranchiseId === franchiseId) {
      sum += lot.currentBidCr;
    }
  }
  return roundCr(sum);
}

export function getAvailablePurseCr(
  state: BatchAuctionState,
  franchiseId: string,
): number {
  const team = state.franchises.find((f) => f.id === franchiseId);
  if (!team) return 0;
  const committed = computeCommittedPurseCr(state, franchiseId);
  return roundCr(Math.max(0, subCr(team.purseRemainingCr, committed)));
}

export function createQuickModeSession(params: {
  pool: Player[];
  allFranchises: Franchise[];
  difficulty: QuickModeDifficulty;
  rulesPreset: QuickModeRulePreset;
  batchSize?: number;
  rng?: () => number;
}): BatchAuctionState {
  const rng = params.rng ?? Math.random;
  const diffCfg = DIFFICULTY_TUNING[params.difficulty];
  const ruleCfg = RULES_TUNING[params.rulesPreset];
  const targetBatchSize = Math.max(15, Math.min(20, params.batchSize ?? DEFAULT_BATCH_SIZE));

  // Randomize which franchise the player controls for Quick Mode freshness
  const shuffledTeams = shuffleWithRng(params.allFranchises, rng);
  const pickedUserTeam = shuffledTeams[0];
  const userFranchiseId = pickedUserTeam?.id ?? params.allFranchises[0]?.id ?? 'team_host';

  // Ensure no duplicate players already on seeded starting squads
  const usedPlayerIds = new Set<string>();
  const freshPool = shuffleWithRng(params.pool, rng);

  // Give each team a compact randomized starting core (4 players: 1 BAT, 1 BOWL, 1 AR, 1 WK)
  const seededFranchises: Franchise[] = params.allFranchises.map((f) => {
    const isUser = f.id === userFranchiseId;
    const basePurse = isUser ? diffCfg.userSeedPurseCr : 100;
    const squad: Franchise['squad'] = [];
    const seedRoles: PlayerRole[] = ['BAT', 'BOWL', 'AR', 'WK'];
    for (const r of seedRoles) {
      const candidate = freshPool.find((p) => p.role === r && !usedPlayerIds.has(p.id));
      if (candidate) {
        usedPlayerIds.add(candidate.id);
        squad.push({
          player: { ...candidate, currentTeamId: f.id },
          boughtPriceCr: roundCr(Math.max(0.5, candidate.basePriceCr ?? 1)),
        });
      }
    }
    return {
      ...f,
      purseRemainingCr: roundCr(basePurse * ruleCfg.purseFactor),
      squad,
    };
  });

  const availablePool = freshPool.filter((p) => !usedPlayerIds.has(p.id));
  const { batch, remainder } = pickBalancedBatchPlayers(
    availablePool.length >= 15 ? availablePool : freshPool,
    targetBatchSize,
    rng,
  );

  return {
    batchNumber: 1,
    difficulty: params.difficulty,
    rulesPreset: params.rulesPreset,
    userFranchiseId,
    franchises: seededFranchises,
    lots: createBatchLots(batch, params.rulesPreset),
    remainingPool: remainder,
    countdownSec: ruleCfg.countdownSec,
    totalCountdownSec: ruleCfg.countdownSec,
    tickCount: 0,
    paused: false,
    finalized: false,
    lastEventMessage: `Batch 1 Live — ${batch.length} players open for simultaneous bidding.`,
    wonInLastBatch: [],
  };
}

export function placeBatchBid(
  state: BatchAuctionState,
  lotId: string,
  franchiseId: string,
  customIncrementCr?: number,
): { ok: boolean; error?: string; state: BatchAuctionState } {
  if (state.finalized) {
    return { ok: false, error: 'This batch has already been finalized.', state };
  }
  const lot = state.lots.find((l) => l.lotId === lotId);
  if (!lot || lot.status !== 'LIVE') {
    return { ok: false, error: 'Lot is not open for bidding.', state };
  }
  const team = state.franchises.find((f) => f.id === franchiseId);
  if (!team) {
    return { ok: false, error: 'Franchise not found.', state };
  }

  const nextBidCr =
    lot.bidCount === 0
      ? customIncrementCr !== undefined
        ? roundCr(addCr(lot.basePriceCr, customIncrementCr))
        : lot.basePriceCr
      : roundCr(addCr(lot.currentBidCr, customIncrementCr ?? lot.minIncrementCr));

  // If this franchise already holds the leading bid on this lot, credit that lock back before checking
  const currentHoldOnThisLot = lot.leadingFranchiseId === franchiseId ? lot.currentBidCr : 0;
  const effectiveAvailable = roundCr(addCr(getAvailablePurseCr(state, franchiseId), currentHoldOnThisLot));

  if (nextBidCr > effectiveAvailable) {
    return {
      ok: false,
      error: `Insufficient uncommitted purse (₹${effectiveAvailable.toFixed(2)} Cr free, need ₹${nextBidCr.toFixed(2)} Cr).`,
      state,
    };
  }

  const nextLots = state.lots.map((l) =>
    l.lotId === lotId
      ? {
          ...l,
          currentBidCr: nextBidCr,
          minIncrementCr: getNextBidIncrementCr(nextBidCr, state.rulesPreset),
          leadingFranchiseId: team.id,
          leadingShortCode: team.shortCode,
          bidCount: l.bidCount + 1,
          lastBidByUser: team.id === state.userFranchiseId,
          lastBidTick: state.tickCount + 1,
        }
      : l,
  );

  // Small anti-snipe bump when a bid arrives in the final 4 seconds
  const bumpedCountdown = state.countdownSec <= 4 ? Math.min(state.totalCountdownSec, state.countdownSec + 3) : state.countdownSec;

  return {
    ok: true,
    state: {
      ...state,
      lots: nextLots,
      tickCount: state.tickCount + 1,
      countdownSec: bumpedCountdown,
      lastEventMessage: `${team.shortCode} bid ₹${nextBidCr.toFixed(2)} Cr for ${lot.player.name}.`,
    },
  };
}

export function tickBatchAuction(
  state: BatchAuctionState,
  elapsedSec: number,
  rng: () => number = Math.random,
): BatchAuctionState {
  if (state.paused || state.finalized) return state;

  const nextCountdown = Math.max(0, roundCr(state.countdownSec - Math.max(0, elapsedSec)));
  const tuning = DIFFICULTY_TUNING[state.difficulty];
  const bots = state.franchises.filter((f) => f.id !== state.userFranchiseId);

  let workingState: BatchAuctionState = {
    ...state,
    countdownSec: nextCountdown,
    tickCount: state.tickCount + 1,
  };

  // Trigger 1–2 realistic bot counter-bids per tick depending on difficulty
  const liveLots = shuffleWithRng(
    workingState.lots.filter((l) => l.status === 'LIVE'),
    rng,
  );
  let bidsPlaced = 0;
  const maxBidsPerTick = workingState.difficulty === 'PRO' ? 3 : workingState.difficulty === 'STANDARD' ? 2 : 1;

  for (const lot of liveLots) {
    if (bidsPlaced >= maxBidsPerTick) break;
    if (rng() > tuning.botBidChancePerTick) continue;

    const maxVal = estimateBotValuationCr(lot.player, workingState.difficulty);
    const nextPrice = lot.bidCount === 0 ? lot.basePriceCr : roundCr(addCr(lot.currentBidCr, lot.minIncrementCr));
    if (nextPrice > maxVal * tuning.aggression) continue;

    // Bots prefer contesting unbid lots or outbidding user / rivals
    const eligibleBots = shuffleWithRng(bots, rng).filter((b) => {
      if (lot.leadingFranchiseId === b.id) return false;
      return getAvailablePurseCr(workingState, b.id) >= nextPrice;
    });

    if (eligibleBots.length > 0) {
      const bidder = eligibleBots[0];
      const bidRes = placeBatchBid(workingState, lot.lotId, bidder.id);
      if (bidRes.ok) {
        workingState = bidRes.state;
        bidsPlaced += 1;
      }
    }
  }

  if (nextCountdown <= 0) {
    return finalizeBatchAuction(workingState);
  }
  return workingState;
}

export function finalizeBatchAuction(state: BatchAuctionState): BatchAuctionState {
  if (state.finalized) return state;

  const wonInLastBatch: BatchAuctionState['wonInLastBatch'] = [];
  const nextFranchises = state.franchises.map((f) => ({
    ...f,
    squad: [...f.squad],
  }));

  const nextLots: BatchAuctionLot[] = state.lots.map((lot) => {
    if (lot.status !== 'LIVE') return lot;
    if (lot.leadingFranchiseId) {
      const winner = nextFranchises.find((f) => f.id === lot.leadingFranchiseId);
      if (winner && winner.purseRemainingCr >= lot.currentBidCr) {
        winner.purseRemainingCr = roundCr(subCr(winner.purseRemainingCr, lot.currentBidCr));
        winner.squad.push({
          player: { ...lot.player, currentTeamId: winner.id },
          boughtPriceCr: lot.currentBidCr,
        });
        wonInLastBatch.push({
          playerId: lot.player.id,
          playerName: lot.player.name,
          franchiseId: winner.id,
          priceCr: lot.currentBidCr,
        });
        return {
          ...lot,
          status: 'WON',
          winningFranchiseId: winner.id,
        };
      }
    }
    return {
      ...lot,
      status: 'UNSOLD',
      winningFranchiseId: null,
    };
  });

  const userWins = wonInLastBatch.filter((w) => w.franchiseId === state.userFranchiseId).length;
  return {
    ...state,
    franchises: nextFranchises,
    lots: nextLots,
    countdownSec: 0,
    paused: true,
    finalized: true,
    wonInLastBatch,
    lastEventMessage: `Batch ${state.batchNumber} finalized! You signed ${userWins} player${userWins === 1 ? '' : 's'}.`,
  };
}

export function launchNextBatchPool(
  state: BatchAuctionState,
  batchSize = DEFAULT_BATCH_SIZE,
  rng: () => number = Math.random,
): { ok: boolean; error?: string; state: BatchAuctionState } {
  if (!state.finalized) {
    return { ok: false, error: 'Finalize the current batch before opening the next pool.', state };
  }
  const unsoldPlayers = state.lots.filter((l) => l.status === 'UNSOLD').map((l) => l.player);
  const candidatePool =
    state.remainingPool.length >= 15
      ? state.remainingPool
      : [...state.remainingPool, ...unsoldPlayers];

  if (candidatePool.length === 0) {
    return { ok: false, error: 'All players in the Quick Mode pool have been auctioned.', state };
  }

  const targetSize = Math.min(candidatePool.length, Math.max(15, Math.min(20, batchSize)));
  const { batch, remainder } = pickBalancedBatchPlayers(candidatePool, targetSize, rng);
  const ruleCfg = RULES_TUNING[state.rulesPreset];

  return {
    ok: true,
    state: {
      ...state,
      batchNumber: state.batchNumber + 1,
      lots: createBatchLots(batch, state.rulesPreset),
      remainingPool: remainder,
      countdownSec: ruleCfg.countdownSec,
      totalCountdownSec: ruleCfg.countdownSec,
      paused: false,
      finalized: false,
      wonInLastBatch: [],
      lastEventMessage: `Batch ${state.batchNumber + 1} Live — ${batch.length} new players on the board.`,
    },
  };
}

export function switchBatchDifficultyOrRules(
  state: BatchAuctionState,
  difficulty: QuickModeDifficulty,
  rulesPreset: QuickModeRulePreset,
): BatchAuctionState {
  const ruleCfg = RULES_TUNING[rulesPreset];
  return {
    ...state,
    difficulty,
    rulesPreset,
    totalCountdownSec: ruleCfg.countdownSec,
    countdownSec: state.finalized ? 0 : Math.min(state.countdownSec, ruleCfg.countdownSec),
    lastEventMessage: `Preset updated: ${difficulty} · ${rulesPreset.replace('_', ' ')}.`,
  };
}

export interface InstantQuickModeTournament {
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  fixtures: MatchFixture[];
  assignedDifficulty: QuickModeDifficulty;
  assignedRulesPreset: QuickModeRulePreset;
  summaryLabel: string;
}

const QUICK_DIFFICULTIES: QuickModeDifficulty[] = ['CASUAL', 'STANDARD', 'PRO'];
const QUICK_RULES: QuickModeRulePreset[] = ['STANDARD', 'BLITZ', 'SUPER_REALISTIC'];

function mapQuickDifficultyToRoomDifficulty(diff: QuickModeDifficulty): DifficultyLevel {
  if (diff === 'CASUAL') return 'CASUAL';
  if (diff === 'STANDARD') return 'NORMAL';
  return 'PRO';
}

/**
 * Zero-setup Quick Mode generator:
 * Randomly picks a 4-team league, user franchise, difficulty tier
 * (CASUAL / STANDARD / PRO), and ruleset (STANDARD / BLITZ / SUPER_REALISTIC),
 * assigns balanced non-overlapping squads and captains, and builds ready fixtures.
 */
export function createInstantQuickModeTournament(params: {
  pool: Player[];
  allFranchises: Franchise[];
  rng?: () => number;
  activeRules?: RoomConfig['activeRules'];
}): InstantQuickModeTournament {
  const rng = params.rng ?? Math.random;
  const assignedDifficulty =
    QUICK_DIFFICULTIES[Math.floor(rng() * QUICK_DIFFICULTIES.length) % QUICK_DIFFICULTIES.length];
  const assignedRulesPreset =
    QUICK_RULES[Math.floor(rng() * QUICK_RULES.length) % QUICK_RULES.length];

  const pickedTeams = shuffleWithRng(params.allFranchises, rng).slice(0, 4);
  const userIndex = Math.floor(rng() * pickedTeams.length) % Math.max(1, pickedTeams.length);
  const userFranchiseId = pickedTeams[userIndex]?.id ?? pickedTeams[0]?.id ?? 'team_host';

  const usedIds = new Set<string>();
  const freshPool = shuffleWithRng(params.pool, rng);
  const roleQuotas: { role: PlayerRole; count: number }[] = [
    { role: 'BAT', count: 4 },
    { role: 'BOWL', count: 4 },
    { role: 'AR', count: 2 },
    { role: 'WK', count: 2 },
  ];

  const populatedRaw: Franchise[] = pickedTeams.map((team, idx) => {
    const isUser = idx === userIndex;
    const squad: Franchise['squad'] = [];
    let overseasCount = 0;

    for (const { role, count } of roleQuotas) {
      let picked = 0;
      for (const candidate of freshPool) {
        if (picked >= count) break;
        if (candidate.role !== role || usedIds.has(candidate.id)) continue;
        if (candidate.isOverseas && overseasCount >= 4) continue;
        usedIds.add(candidate.id);
        if (candidate.isOverseas) overseasCount += 1;
        squad.push({
          player: { ...candidate, currentTeamId: team.id },
          boughtPriceCr: roundCr(Math.max(0.75, candidate.basePriceCr ?? 1.5)),
        });
        picked += 1;
      }
    }

    if (squad.length < 11) {
      for (const candidate of freshPool) {
        if (squad.length >= 12) break;
        if (usedIds.has(candidate.id)) continue;
        if (candidate.isOverseas && overseasCount >= 4) continue;
        usedIds.add(candidate.id);
        if (candidate.isOverseas) overseasCount += 1;
        squad.push({
          player: { ...candidate, currentTeamId: team.id },
          boughtPriceCr: roundCr(Math.max(0.75, candidate.basePriceCr ?? 1.5)),
        });
      }
    }

    return {
      ...team,
      isHost: isUser,
      isBot: !isUser,
      purseRemainingCr: roundCr(
        Math.max(0, 100 * RULES_TUNING[assignedRulesPreset].purseFactor - squad.reduce((s, p) => s + p.boughtPriceCr, 0)),
      ),
      squad,
      captainId: squad[0]?.player.id ?? null,
    };
  });

  const franchises = assignAllBotCaptains(populatedRaw);
  const matchesPerTeam = assignedRulesPreset === 'BLITZ' ? 2 : 3;
  const userTeam = franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const config: RoomConfig = {
    roomId: 'QUICK_INSTANT',
    roomPin: '0000',
    hostFranchiseName: userTeam?.name ?? 'Mumbai Indians',
    totalTeams: 4,
    botAllowance: 3,
    mode: assignedRulesPreset,
    selectedEras: ALL_ERAS,
    matchesPerTeam,
    leagueRounds: 1,
    rtmEnabled: false,
    difficulty: mapQuickDifficultyToRoomDifficulty(assignedDifficulty),
    activeRules: params.activeRules,
  };

  const fixtures = generateLeagueSchedule(franchises, matchesPerTeam, false);
  const rulesLabel =
    assignedRulesPreset === 'SUPER_REALISTIC'
      ? 'Super Realistic'
      : assignedRulesPreset === 'BLITZ'
        ? 'Blitz'
        : 'Standard';
  const diffLabel =
    assignedDifficulty === 'CASUAL'
      ? 'Casual'
      : assignedDifficulty === 'STANDARD'
        ? 'Standard'
        : 'Pro';

  return {
    config,
    franchises,
    userFranchiseId,
    fixtures,
    assignedDifficulty,
    assignedRulesPreset,
    summaryLabel: `${userTeam?.shortCode ?? 'CLUB'} · ${diffLabel} · ${rulesLabel} (4 Teams)`,
  };
}

