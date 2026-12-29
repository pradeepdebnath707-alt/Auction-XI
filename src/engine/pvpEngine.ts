import { loadCuratedPlayers } from './playerLoader';
import {
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
  Player,
} from './types';

export const PVP_STORAGE_KEY = 'auction_xi_pvp_dynasty_v1';
export const PVP_MAX_YEARS = 6;
export const PVP_MEGA_AUCTION_AFTER_YEAR = 3;
export const PVP_MEGA_MAX_RETENTIONS = 4;
export const PVP_MEGA_MIN_RETENTIONS = 0;
export const PVP_RETENTION_SLABS_CR = [14, 10, 7, 5] as const;

export type PvpCornerId = 'TL' | 'TR' | 'BL' | 'BR';
export type PvpSimSpeed = '0.50X' | '1X' | 'INSTANT';
export type PvpPhase =
  | 'LOBBY'
  | 'AUCTION'
  | 'LINEUP_SETUP'
  | 'HUB'
  | 'TOSS'
  | 'MATCHES'
  | 'TRADE_WINDOW'
  | 'MEGA_RETENTION'
  | 'SEASON_SUMMARY'
  | 'COMPLETE';

export interface PvpPlayerStatLine {
  playerId: string;
  playerName: string;
  teamId: string;
  teamShortCode: string;
  teamName: string;
  role: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  runsConceded: number;
  ballsBowled: number;
  mvpPoints: number;
}

export interface PvpAwardsSummary {
  orangeCap: PvpPlayerStatLine[];
  purpleCap: PvpPlayerStatLine[];
  mvp: PvpPlayerStatLine[];
  squadLeaders: Array<{
    teamId: string;
    teamName: string;
    shortCode: string;
    topScorer: PvpPlayerStatLine | null;
    topWicketTaker: PvpPlayerStatLine | null;
  }>;
}

export interface PvpHostConfig {
  playerCount: 2 | 3 | 4;
  groupMatchesPerTeam: number;
  purseCapCr: number;
  squadSize: number;
  bidTimerSec: number;
  oversPerInnings: 5 | 10 | 20;
}

export interface PvpTeamDraft {
  franchiseId: string;
  customName: string;
  tagline: string;
}

export interface PvpTeam {
  id: string;
  slotIndex: number;
  corner: PvpCornerId;
  franchiseId: string;
  franchiseName: string;
  shortCode: string;
  primaryHex: string;
  secondaryHex: string;
  customName: string;
  tagline: string;
  purseRemainingCr: number;
  squad: Player[];
  playingXIIds: string[];
  bowlingOrderIds: string[];
  lineupLocked: boolean;
  stats: {
    titles: number;
    yearsPlayed: number;
    totalWins: number;
  };
}

export interface PvpAuctionState {
  deck: Player[];
  deckIndex: number;
  activePlayer: Player | null;
  currentBidCr: number;
  highestBidderTeamId: string | null;
  passedTeamIds: string[];
  soldCount: number;
  unsoldCount: number;
  unsoldPool: Player[];
  isRecallRound: boolean;
  recallPassCount: number;
  status: 'ACTIVE' | 'SOLD' | 'UNSOLD' | 'COMPLETE';
  lastEvent: string;
  wkCountInDeck: number;
  wkRatio: number;
  indianCountInDeck: number;
  overseasCountInDeck: number;
  isMegaAuction: boolean;
}

export interface PvpBallLog {
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  batterName: string;
  bowlerName: string;
  runs: number;
  isWicket: boolean;
  isExtra: boolean;
  outcomeLabel: string;
  text: string;
  simulationModeAtEvent: 'unreal';
}

export interface PvpFixture {
  id: string;
  year: number;
  stage: 'GROUP' | 'SEMI_1' | 'SEMI_2' | 'FINAL';
  homeTeamId: string;
  awayTeamId: string;
  tossWinnerId?: string;
  tossDecision?: 'BAT' | 'BOWL';
  status: 'PENDING' | 'LIVE' | 'COMPLETED';
  innings1TeamId?: string;
  innings2TeamId?: string;
  innings1Score: number;
  innings1Wickets: number;
  innings1Balls: number;
  innings2Score: number;
  innings2Wickets: number;
  innings2Balls: number;
  winnerTeamId?: string;
  resultSummary?: string;
  ballLog: PvpBallLog[];
}

export interface PvpStandingRow {
  teamId: string;
  shortCode: string;
  customName: string;
  primaryHex: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  runsFor: number;
  ballsFor: number;
  runsAgainst: number;
  ballsAgainst: number;
  nrr: number;
}

export interface PvpTradeRecord {
  id: string;
  year: number;
  fromTeamId: string;
  toTeamId: string;
  givenPlayerId: string;
  givenPlayerName: string;
  receivedPlayerId: string;
  receivedPlayerName: string;
  cashDiffCr: number;
}

export interface PvpSeasonChampion {
  year: number;
  championTeamId: string;
  championName: string;
  runnerUpTeamId: string;
  runnerUpName: string;
  finalSummary: string;
}

export interface PvpSeasonState {
  version: 1;
  hostConfig: PvpHostConfig;
  phase: PvpPhase;
  year: number;
  teams: PvpTeam[];
  auction: PvpAuctionState;
  setupTeamIndex: number;
  activeFixtureId: string | null;
  fixtures: PvpFixture[];
  trades: PvpTradeRecord[];
  megaRetentions: Record<string, string[]>;
  championHistory: PvpSeasonChampion[];
  playerStats: Record<string, PvpPlayerStatLine>;
  year3MegaCompleted: boolean;
  simSpeed: PvpSimSpeed;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PVP_HOST_CONFIG: PvpHostConfig = {
  playerCount: 4,
  groupMatchesPerTeam: 2,
  purseCapCr: 70,
  squadSize: 12,
  bidTimerSec: 15,
  oversPerInnings: 10,
};

/**
 * Locked dynamic starting purse strictly auto-scaled by player count:
 * - 2 Players: ₹25 Cr
 * - 3 Players: ₹50 Cr
 * - 4 Players: ₹70 Cr
 */
export function getLockedPvpPurseCr(playerCount: 2 | 3 | 4): number {
  if (playerCount === 2) return 25;
  if (playerCount === 3) return 50;
  return 70;
}

export function isIndianPlayer(player: Player): boolean {
  const nat = (player.nationality ?? '').trim().toLowerCase();
  return nat === 'india' || nat === 'ind' || nat.startsWith('india');
}

export function getRecallBasePriceCr(player: Player): number {
  const orig = Math.max(0.5, round2(player.basePriceCr || 0.5));
  return Math.max(0.2, round2(orig * 0.5));
}

export function generatePvpRoomCode(rng: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(rng() * chars.length) % chars.length];
  }
  return out;
}

export function getCornersForPlayerCount(count: 2 | 3 | 4): PvpCornerId[] {
  if (count === 2) return ['BL', 'TR'];
  if (count === 3) return ['BL', 'TR', 'TL'];
  return ['TL', 'TR', 'BL', 'BR'];
}

export function getPvpBidIncrementCr(currentBidCr: number): number {
  if (currentBidCr < 2) return 0.25;
  if (currentBidCr < 5) return 0.5;
  if (currentBidCr < 10) return 0.75;
  return 1.0;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getAvailablePvpFranchises(): OfficialFranchise[] {
  return OFFICIAL_IPL_FRANCHISES.filter((f) =>
    ['MI', 'CSK', 'RCB', 'KKR', 'SRH', 'RR', 'DC', 'PBKS', 'GT', 'LSG'].includes(
      f.shortCode,
    ),
  );
}

/**
 * Balanced Shuffle Deck with:
 * - Scaled pool size: (totalTeams × squadSize) + 6 buffer players
 * - Strict 75% Indian / 25% Overseas priority
 * - High wicket-keeper ratio enforcement across role buckets
 */
function pickRoleBalancedPlayers(
  candidates: Player[],
  targetCount: number,
  rng: () => number,
): Player[] {
  if (targetCount <= 0 || candidates.length === 0) return [];
  const wks = shuffleWithRng(
    candidates.filter((p) => p.role === 'WK'),
    rng,
  );
  const bats = shuffleWithRng(
    candidates.filter((p) => p.role === 'BAT'),
    rng,
  );
  const ars = shuffleWithRng(
    candidates.filter((p) => p.role === 'AR'),
    rng,
  );
  const bowls = shuffleWithRng(
    candidates.filter((p) => p.role === 'BOWL'),
    rng,
  );

  const desiredWkCount = Math.min(wks.length, Math.max(1, Math.ceil(targetCount * 0.2)));
  const pickedWks = wks.slice(0, desiredWkCount);
  const remainingTarget = Math.max(0, targetCount - pickedWks.length);

  const batShare = Math.round(remainingTarget * 0.34);
  const arShare = Math.round(remainingTarget * 0.28);
  const bowlShare = Math.max(0, remainingTarget - batShare - arShare);

  const picked: Player[] = [
    ...pickedWks,
    ...bats.slice(0, batShare),
    ...ars.slice(0, arShare),
    ...bowls.slice(0, bowlShare),
  ];

  const usedIds = new Set(picked.map((p) => p.id));
  if (picked.length < targetCount) {
    const extras = shuffleWithRng(
      candidates.filter((p) => !usedIds.has(p.id)),
      rng,
    );
    for (const extra of extras) {
      if (picked.length >= targetCount) break;
      picked.push(extra);
      usedIds.add(extra.id);
    }
  }

  return shuffleWithRng(picked.slice(0, targetCount), rng);
}

export function buildPvpBalancedDeck(
  totalTeams: number,
  squadSize: number,
  excludePlayerIds: Set<string> = new Set(),
  rng: () => number = Math.random,
): {
  deck: Player[];
  wkCount: number;
  wkRatio: number;
  indianCount: number;
  overseasCount: number;
  indianRatio: number;
} {
  const pool = loadCuratedPlayers().filter((p) => !excludePlayerIds.has(p.id));
  const targetDeckSize = Math.min(pool.length, totalTeams * squadSize + 6);

  const indianPool = pool.filter((p) => isIndianPlayer(p));
  const overseasPool = pool.filter((p) => !isIndianPlayer(p));

  const desiredIndian = Math.min(indianPool.length, Math.round(targetDeckSize * 0.75));
  const desiredOverseas = Math.min(
    overseasPool.length,
    Math.max(0, targetDeckSize - desiredIndian),
  );
  // If overseas pool is smaller than needed, top up from Indian pool (and vice versa)
  const extraIndianNeeded = Math.max(0, targetDeckSize - desiredIndian - desiredOverseas);

  const pickedIndian = pickRoleBalancedPlayers(
    indianPool,
    Math.min(indianPool.length, desiredIndian + extraIndianNeeded),
    rng,
  );
  const pickedOverseas = pickRoleBalancedPlayers(
    overseasPool,
    desiredOverseas,
    rng,
  );

  // Interleave 3 Indian players per 1 Overseas player for a steady 75/25 rhythm
  const deck: Player[] = [];
  let indIdx = 0;
  let ovsIdx = 0;
  while (deck.length < targetDeckSize && (indIdx < pickedIndian.length || ovsIdx < pickedOverseas.length)) {
    for (let k = 0; k < 3 && indIdx < pickedIndian.length && deck.length < targetDeckSize; k++) {
      deck.push(pickedIndian[indIdx++]);
    }
    if (ovsIdx < pickedOverseas.length && deck.length < targetDeckSize) {
      deck.push(pickedOverseas[ovsIdx++]);
    }
  }

  const finalWkCount = deck.filter((p) => p.role === 'WK').length;
  const finalIndianCount = deck.filter((p) => isIndianPlayer(p)).length;
  const finalOverseasCount = deck.length - finalIndianCount;
  return {
    deck,
    wkCount: finalWkCount,
    wkRatio: deck.length > 0 ? round2(finalWkCount / deck.length) : 0,
    indianCount: finalIndianCount,
    overseasCount: finalOverseasCount,
    indianRatio: deck.length > 0 ? round2(finalIndianCount / deck.length) : 0,
  };
}

export function createDefaultTeamDrafts(count: 2 | 3 | 4): PvpTeamDraft[] {
  const franchises = getAvailablePvpFranchises();
  return Array.from({ length: count }, (_, idx) => {
    const club = franchises[idx % franchises.length];
    return {
      franchiseId: club.id,
      customName: `Player ${idx + 1} XI`,
      tagline: '',
    };
  });
}

export function sanitizePvpHostConfig(
  input: Partial<PvpHostConfig>,
): PvpHostConfig {
  const count = ([2, 3, 4].includes(Number(input.playerCount))
    ? Number(input.playerCount)
    : DEFAULT_PVP_HOST_CONFIG.playerCount) as 2 | 3 | 4;
  const overs = ([5, 10, 20].includes(Number(input.oversPerInnings))
    ? Number(input.oversPerInnings)
    : DEFAULT_PVP_HOST_CONFIG.oversPerInnings) as 5 | 10 | 20;
  return {
    playerCount: count,
    groupMatchesPerTeam: Math.max(
      1,
      Math.min(6, Math.round(Number(input.groupMatchesPerTeam ?? 2))),
    ),
    purseCapCr: getLockedPvpPurseCr(count),
    squadSize: Math.max(
      11,
      Math.min(18, Math.round(Number(input.squadSize ?? 12))),
    ),
    bidTimerSec: Math.max(
      8,
      Math.min(30, Math.round(Number(input.bidTimerSec ?? 15))),
    ),
    oversPerInnings: overs,
  };
}

export function createInitialPvpState(
  configInput: Partial<PvpHostConfig> = {},
  teamDraftsInput?: PvpTeamDraft[],
  rng: () => number = Math.random,
): PvpSeasonState {
  const hostConfig = sanitizePvpHostConfig(configInput);
  const corners = getCornersForPlayerCount(hostConfig.playerCount);
  const franchises = getAvailablePvpFranchises();
  const drafts =
    teamDraftsInput && teamDraftsInput.length === hostConfig.playerCount
      ? teamDraftsInput
      : createDefaultTeamDrafts(hostConfig.playerCount);

  const usedFranchiseIds = new Set<string>();
  const teams: PvpTeam[] = drafts.map((draft, idx) => {
    let club = franchises.find((f) => f.id === draft.franchiseId);
    if (!club || usedFranchiseIds.has(club.id)) {
      club =
        franchises.find((f) => !usedFranchiseIds.has(f.id)) ??
        franchises[idx % franchises.length];
    }
    usedFranchiseIds.add(club.id);
    const customName = draft.customName.trim() || club.name;
    const tagline = draft.tagline.trim() || 'Ready to Bid';
    return {
      id: `pvp_t${idx + 1}`,
      slotIndex: idx,
      corner: corners[idx],
      franchiseId: club.id,
      franchiseName: club.name,
      shortCode: club.shortCode,
      primaryHex: club.primaryHex,
      secondaryHex: club.secondaryHex,
      customName,
      tagline,
      purseRemainingCr: hostConfig.purseCapCr,
      squad: [],
      playingXIIds: [],
      bowlingOrderIds: [],
      lineupLocked: false,
      stats: { titles: 0, yearsPlayed: 0, totalWins: 0 },
    };
  });

  const { deck, wkCount, wkRatio, indianCount, overseasCount } = buildPvpBalancedDeck(
    hostConfig.playerCount,
    hostConfig.squadSize,
    new Set(),
    rng,
  );
  const firstPlayer = deck[0] ?? null;
  const nowIso = new Date().toISOString();

  return {
    version: 1,
    hostConfig,
    phase: 'LOBBY',
    year: 1,
    teams,
    auction: {
      deck,
      deckIndex: 0,
      activePlayer: firstPlayer,
      currentBidCr: firstPlayer ? Math.max(0.5, round2(firstPlayer.basePriceCr || 0.5)) : 0,
      highestBidderTeamId: null,
      passedTeamIds: [],
      soldCount: 0,
      unsoldCount: 0,
      unsoldPool: [],
      isRecallRound: false,
      recallPassCount: 0,
      status: firstPlayer ? 'ACTIVE' : 'COMPLETE',
      lastEvent: firstPlayer
        ? `Opening lot: ${firstPlayer.name} (${firstPlayer.role})`
        : 'Auction pool empty.',
      wkCountInDeck: wkCount,
      wkRatio,
      indianCountInDeck: indianCount,
      overseasCountInDeck: overseasCount,
      isMegaAuction: false,
    },
    setupTeamIndex: 0,
    activeFixtureId: null,
    fixtures: [],
    trades: [],
    megaRetentions: {},
    championHistory: [],
    playerStats: {},
    year3MegaCompleted: false,
    simSpeed: '0.50X',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function startPvpAuctionFromLobby(
  state: PvpSeasonState,
  drafts: PvpTeamDraft[],
  configPatch?: Partial<PvpHostConfig>,
  rng: () => number = Math.random,
): PvpSeasonState {
  const next = createInitialPvpState(
    { ...state.hostConfig, ...configPatch },
    drafts,
    rng,
  );
  return { ...next, phase: 'AUCTION' };
}

export function canTeamBidOnActiveLot(
  state: PvpSeasonState,
  teamId: string,
): { allowed: boolean; nextBidCr: number; reason?: string } {
  const { auction, hostConfig } = state;
  if (state.phase !== 'AUCTION' || auction.status !== 'ACTIVE' || !auction.activePlayer) {
    return { allowed: false, nextBidCr: 0, reason: 'Lot not active' };
  }
  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return { allowed: false, nextBidCr: 0, reason: 'Unknown team' };
  if (team.squad.length >= hostConfig.squadSize) {
    return { allowed: false, nextBidCr: 0, reason: 'SQUAD FULL' };
  }
  if (auction.highestBidderTeamId === teamId) {
    return {
      allowed: false,
      nextBidCr: auction.currentBidCr,
      reason: 'Top bidder',
    };
  }
  if (auction.passedTeamIds.includes(teamId)) {
    return { allowed: false, nextBidCr: 0, reason: 'Passed' };
  }
  const nextBidCr =
    auction.highestBidderTeamId === null
      ? auction.currentBidCr
      : round2(auction.currentBidCr + getPvpBidIncrementCr(auction.currentBidCr));
  const remainingSlotsAfterThis = Math.max(0, hostConfig.squadSize - team.squad.length - 1);
  const perSlotReserve = auction.isRecallRound ? 0.2 : 0.25;
  const reserveNeededCr = round2(remainingSlotsAfterThis * perSlotReserve);
  if (team.purseRemainingCr - nextBidCr < reserveNeededCr) {
    return { allowed: false, nextBidCr, reason: 'Purse reserve' };
  }
  return { allowed: true, nextBidCr };
}

export function placePvpBid(state: PvpSeasonState, teamId: string): PvpSeasonState {
  const check = canTeamBidOnActiveLot(state, teamId);
  if (!check.allowed) return state;
  const team = state.teams.find((t) => t.id === teamId)!;
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    auction: {
      ...state.auction,
      currentBidCr: check.nextBidCr,
      highestBidderTeamId: teamId,
      lastEvent: `${team.customName} bid ₹${check.nextBidCr.toFixed(2)} Cr on ${state.auction.activePlayer?.name}`,
    },
  };
}

export function passPvpLot(state: PvpSeasonState, teamId: string): PvpSeasonState {
  if (state.phase !== 'AUCTION' || state.auction.status !== 'ACTIVE') return state;
  if (state.auction.passedTeamIds.includes(teamId)) return state;
  const nextPassed = [...state.auction.passedTeamIds, teamId];
  const eligibleRemaining = state.teams.filter(
    (t) =>
      t.squad.length < state.hostConfig.squadSize &&
      !nextPassed.includes(t.id),
  );
  const nextState: PvpSeasonState = {
    ...state,
    updatedAt: new Date().toISOString(),
    auction: {
      ...state.auction,
      passedTeamIds: nextPassed,
      lastEvent: `${state.teams.find((t) => t.id === teamId)?.shortCode ?? 'Team'} passed on ${state.auction.activePlayer?.name}`,
    },
  };
  if (
    eligibleRemaining.length === 0 ||
    (eligibleRemaining.length === 1 &&
      state.auction.highestBidderTeamId === eligibleRemaining[0].id)
  ) {
    return settlePvpLot(nextState);
  }
  return nextState;
}

export function settlePvpLot(state: PvpSeasonState): PvpSeasonState {
  if (state.phase !== 'AUCTION' || !state.auction.activePlayer) return state;
  const activePlayer = state.auction.activePlayer;
  const winnerId = state.auction.highestBidderTeamId;

  let nextTeams = state.teams;
  let nextSold = state.auction.soldCount;
  let nextUnsold = state.auction.unsoldCount;
  const prevUnsoldPool = state.auction.unsoldPool ?? [];
  let nextUnsoldPool = [...prevUnsoldPool];
  let summary = '';

  if (winnerId) {
    const soldPrice = state.auction.currentBidCr;
    nextTeams = state.teams.map((t) =>
      t.id === winnerId
        ? {
            ...t,
            purseRemainingCr: round2(Math.max(0, t.purseRemainingCr - soldPrice)),
            squad: [...t.squad, activePlayer],
          }
        : t,
    );
    const winner = nextTeams.find((t) => t.id === winnerId)!;
    nextSold += 1;
    summary = `SOLD: ${activePlayer.name} to ${winner.customName} for ₹${soldPrice.toFixed(2)} Cr`;
  } else {
    nextUnsold += 1;
    nextUnsoldPool.push(activePlayer);
    summary = `UNSOLD: ${activePlayer.name} added to Unsold List`;
  }

  // Mandatory completion check: auction ONLY completes when ALL teams reach hostConfig.squadSize
  const allFull = nextTeams.every((t) => t.squad.length >= state.hostConfig.squadSize);
  const nextIdx = state.auction.deckIndex + 1;
  const hasMorePlayers = nextIdx < state.auction.deck.length;

  if (allFull) {
    return {
      ...state,
      phase: 'LINEUP_SETUP',
      setupTeamIndex: 0,
      teams: nextTeams.map((t) => ({ ...t, lineupLocked: false })),
      updatedAt: new Date().toISOString(),
      auction: {
        ...state.auction,
        deckIndex: nextIdx,
        activePlayer: null,
        highestBidderTeamId: null,
        passedTeamIds: [],
        soldCount: nextSold,
        unsoldCount: nextUnsold,
        unsoldPool: nextUnsoldPool,
        status: 'COMPLETE',
        lastEvent: `${summary} · All squads complete!`,
      },
    };
  }

  // Automatic Unsold Recall Loop when main deck ends with incomplete rosters
  if (!hasMorePlayers) {
    if (nextUnsoldPool.length > 0) {
      const recallDeck = nextUnsoldPool.map((p) => ({
        ...p,
        basePriceCr: getRecallBasePriceCr(p),
      }));
      const firstRecall = recallDeck[0];
      return {
        ...state,
        teams: nextTeams,
        updatedAt: new Date().toISOString(),
        auction: {
          ...state.auction,
          deck: recallDeck,
          deckIndex: 0,
          activePlayer: firstRecall,
          currentBidCr: firstRecall.basePriceCr,
          highestBidderTeamId: null,
          passedTeamIds: [],
          soldCount: nextSold,
          unsoldCount: nextUnsold,
          unsoldPool: [],
          isRecallRound: true,
          recallPassCount: (state.auction.recallPassCount ?? 0) + 1,
          status: 'ACTIVE',
          lastEvent: `UNSOLD RECALL (50% Off): ${firstRecall.name} returns at ₹${firstRecall.basePriceCr.toFixed(2)} Cr`,
        },
      };
    }

    // Emergency refill fallback (75% Indian prioritized at ₹0.20 Cr) so incomplete squads can never deadlock
    const usedIds = new Set(nextTeams.flatMap((t) => t.squad.map((p) => p.id)));
    const unusedPool = loadCuratedPlayers().filter((p) => !usedIds.has(p.id));
    const totalNeeded = nextTeams.reduce(
      (sum, t) => sum + Math.max(0, state.hostConfig.squadSize - t.squad.length),
      0,
    );
    const emergencyDeck = [
      ...unusedPool.filter((p) => isIndianPlayer(p)),
      ...unusedPool.filter((p) => !isIndianPlayer(p)),
    ]
      .slice(0, Math.max(totalNeeded + 4, 6))
      .map((p) => ({ ...p, basePriceCr: 0.2 }));
    const firstEmergency = emergencyDeck[0];

    if (firstEmergency) {
      return {
        ...state,
        teams: nextTeams,
        updatedAt: new Date().toISOString(),
        auction: {
          ...state.auction,
          deck: emergencyDeck,
          deckIndex: 0,
          activePlayer: firstEmergency,
          currentBidCr: 0.2,
          highestBidderTeamId: null,
          passedTeamIds: [],
          soldCount: nextSold,
          unsoldCount: nextUnsold,
          unsoldPool: [],
          isRecallRound: true,
          recallPassCount: (state.auction.recallPassCount ?? 0) + 1,
          status: 'ACTIVE',
          lastEvent: `REFILL ROUND (₹0.20 Cr): ${firstEmergency.name} to finish squads`,
        },
      };
    }
  }

  const nextPlayer = state.auction.deck[nextIdx];
  const nextOpeningBid = state.auction.isRecallRound
    ? Math.max(0.2, round2(nextPlayer.basePriceCr || 0.2))
    : Math.max(0.5, round2(nextPlayer.basePriceCr || 0.5));
  return {
    ...state,
    teams: nextTeams,
    updatedAt: new Date().toISOString(),
    auction: {
      ...state.auction,
      deckIndex: nextIdx,
      activePlayer: nextPlayer,
      currentBidCr: nextOpeningBid,
      highestBidderTeamId: null,
      passedTeamIds: [],
      soldCount: nextSold,
      unsoldCount: nextUnsold,
      unsoldPool: nextUnsoldPool,
      status: 'ACTIVE',
      lastEvent: `${summary} · Next: ${nextPlayer.name}`,
    },
  };
}

export function autoFillTeamLineup(
  team: PvpTeam,
  oversPerInnings: 5 | 10 | 20,
): { playingXIIds: string[]; bowlingOrderIds: string[] } {
  const sorted = [...team.squad].sort((a, b) => (b.ovr ?? 70) - (a.ovr ?? 70));
  const wk = sorted.find((p) => p.role === 'WK');
  const chosen: Player[] = wk ? [wk] : [];
  for (const p of sorted) {
    if (chosen.length >= Math.min(11, sorted.length)) break;
    if (!chosen.some((c) => c.id === p.id)) chosen.push(p);
  }
  const bowlers = chosen
    .filter((p) => p.role === 'BOWL' || p.role === 'AR')
    .sort((a, b) => (b.ovr ?? 70) - (a.ovr ?? 70));
  const backupBowlers = chosen.filter((p) => p.role !== 'WK');
  const pool = bowlers.length >= 4 ? bowlers : backupBowlers;
  const order: string[] = [];
  for (let ov = 0; ov < oversPerInnings; ov++) {
    const candidate = pool[ov % Math.max(1, pool.length)];
    if (candidate) order.push(candidate.id);
  }
  return {
    playingXIIds: chosen.map((p) => p.id),
    bowlingOrderIds: order,
  };
}

export function lockTeamLineup(
  state: PvpSeasonState,
  teamId: string,
  playingXIIds: string[],
  bowlingOrderIds: string[],
): PvpSeasonState {
  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return state;
  const validXI = playingXIIds.filter((id) => team.squad.some((p) => p.id === id));
  const requiredCount = Math.min(11, team.squad.length);
  if (validXI.length < requiredCount) return state;

  const nextTeams = state.teams.map((t) =>
    t.id === teamId
      ? {
          ...t,
          playingXIIds: validXI.slice(0, requiredCount),
          bowlingOrderIds:
            bowlingOrderIds.length >= state.hostConfig.oversPerInnings
              ? bowlingOrderIds.slice(0, state.hostConfig.oversPerInnings)
              : autoFillTeamLineup(
                  { ...t, squad: t.squad.filter((p) => validXI.includes(p.id)) },
                  state.hostConfig.oversPerInnings,
                ).bowlingOrderIds,
          lineupLocked: true,
        }
      : t,
  );

  const nextIndex = nextTeams.findIndex((t) => !t.lineupLocked);
  if (nextIndex === -1) {
    const existingThisYear = state.fixtures.some((f) => f.year === state.year);
    const fixtures = existingThisYear
      ? []
      : generateGroupFixtures(nextTeams, state.hostConfig.groupMatchesPerTeam, state.year);
    const mergedFixtures = [...state.fixtures, ...fixtures];
    const firstPending = mergedFixtures.find(
      (f) => f.year === state.year && f.status !== 'COMPLETED',
    );
    return {
      ...state,
      teams: nextTeams,
      fixtures: mergedFixtures,
      activeFixtureId: firstPending?.id ?? null,
      phase: 'HUB',
      setupTeamIndex: 0,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    ...state,
    teams: nextTeams,
    setupTeamIndex: nextIndex,
    updatedAt: new Date().toISOString(),
  };
}

export function startPvpFixture(
  state: PvpSeasonState,
  fixtureId: string,
): PvpSeasonState {
  const target = state.fixtures.find((f) => f.id === fixtureId);
  if (!target || target.status === 'COMPLETED') return state;
  return {
    ...state,
    activeFixtureId: target.id,
    phase: 'TOSS',
    updatedAt: new Date().toISOString(),
  };
}

export function generateGroupFixtures(
  teams: PvpTeam[],
  matchesPerTeam: number,
  year: number,
): PvpFixture[] {
  const pairs: Array<[string, string]> = [];
  const rounds = Math.max(
    1,
    Math.ceil(matchesPerTeam / Math.max(1, teams.length - 1)),
  );
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        pairs.push(
          r % 2 === 0 ? [teams[i].id, teams[j].id] : [teams[j].id, teams[i].id],
        );
      }
    }
  }
  const desiredTotal = Math.max(
    1,
    Math.ceil((teams.length * matchesPerTeam) / 2),
  );
  return pairs.slice(0, Math.min(pairs.length, desiredTotal)).map(([home, away], idx) => ({
    id: `pvp_y${year}_g${idx + 1}`,
    year,
    stage: 'GROUP',
    homeTeamId: home,
    awayTeamId: away,
    status: 'PENDING',
    innings1Score: 0,
    innings1Wickets: 0,
    innings1Balls: 0,
    innings2Score: 0,
    innings2Wickets: 0,
    innings2Balls: 0,
    ballLog: [],
  }));
}

export function resolvePvpToss(
  state: PvpSeasonState,
  winnerTeamId: string,
  decision: 'BAT' | 'BOWL',
): PvpSeasonState {
  const fixtureId = state.activeFixtureId;
  if (!fixtureId) return { ...state, phase: 'MATCHES' };
  const fixtures = state.fixtures.map((f) => {
    if (f.id !== fixtureId) return f;
    const otherId = f.homeTeamId === winnerTeamId ? f.awayTeamId : f.homeTeamId;
    const batFirst = decision === 'BAT' ? winnerTeamId : otherId;
    const bowlFirst = batFirst === winnerTeamId ? otherId : winnerTeamId;
    return {
      ...f,
      tossWinnerId: winnerTeamId,
      tossDecision: decision,
      innings1TeamId: batFirst,
      innings2TeamId: bowlFirst,
      status: 'LIVE' as const,
    };
  });
  return {
    ...state,
    fixtures,
    phase: 'MATCHES',
    updatedAt: new Date().toISOString(),
  };
}

export function formatBallsToOvers(balls: number): string {
  const ov = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${ov}.${rem}`;
}

export function simulatePvpBall(
  battingTeam: PvpTeam,
  bowlingTeam: PvpTeam,
  innings: 1 | 2,
  legalBallIndex: number,
  wicketsDown: number,
  rng: () => number = Math.random,
): PvpBallLog {
  const xiBat = battingTeam.squad.filter((p) =>
    battingTeam.playingXIIds.includes(p.id),
  );
  const batters = xiBat.length > 0 ? xiBat : battingTeam.squad;
  const batter = batters[Math.min(batters.length - 1, wicketsDown % Math.max(1, batters.length))];
  const over = Math.floor(legalBallIndex / 6);
  const ballInOver = (legalBallIndex % 6) + 1;
  const bowlerId = bowlingTeam.bowlingOrderIds[over % Math.max(1, bowlingTeam.bowlingOrderIds.length)];
  const bowler =
    bowlingTeam.squad.find((p) => p.id === bowlerId) ??
    bowlingTeam.squad[over % Math.max(1, bowlingTeam.squad.length)];

  const batOvr = batter?.ovr ?? 72;
  const bowlOvr = bowler?.ovr ?? 72;
  const edge = (batOvr - bowlOvr) * 0.004;
  const r = rng();

  const wktProb = Math.max(0.035, Math.min(0.11, 0.058 - edge));
  const sixProb = Math.max(0.04, Math.min(0.15, 0.085 + edge));
  const fourProb = Math.max(0.08, Math.min(0.22, 0.145 + edge));
  const dotProb = Math.max(0.18, Math.min(0.38, 0.27 - edge * 0.6));

  let runs = 1;
  let isWicket = false;
  let outcomeLabel = '1';
  let text = '';

  if (r < wktProb) {
    runs = 0;
    isWicket = true;
    outcomeLabel = 'W';
    text = `${over}.${ballInOver} WICKET! ${bowler?.name ?? 'Bowler'} removes ${batter?.name ?? 'Batter'}.`;
  } else if (r < wktProb + sixProb) {
    runs = 6;
    outcomeLabel = '6';
    text = `${over}.${ballInOver} SIX! ${batter?.name ?? 'Batter'} launches ${bowler?.name ?? 'Bowler'} into the stands.`;
  } else if (r < wktProb + sixProb + fourProb) {
    runs = 4;
    outcomeLabel = '4';
    text = `${over}.${ballInOver} FOUR! Crisp boundary by ${batter?.name ?? 'Batter'}.`;
  } else if (r < wktProb + sixProb + fourProb + dotProb) {
    runs = 0;
    outcomeLabel = '•';
    text = `${over}.${ballInOver} Dot ball — tidy line from ${bowler?.name ?? 'Bowler'}.`;
  } else {
    runs = r > 0.88 ? 2 : r > 0.96 ? 3 : 1;
    outcomeLabel = String(runs);
    text = `${over}.${ballInOver} ${runs} run${runs > 1 ? 's' : ''} worked into the gap.`;
  }

  return {
    innings,
    over,
    ballInOver,
    batterName: batter?.name ?? 'Batter',
    bowlerName: bowler?.name ?? 'Bowler',
    runs,
    isWicket,
    isExtra: false,
    outcomeLabel,
    text,
    simulationModeAtEvent: 'unreal',
  };
}

export function simulateFullPvpFixture(
  state: PvpSeasonState,
  fixtureId: string,
  rng: () => number = Math.random,
): PvpSeasonState {
  const fixture = state.fixtures.find((f) => f.id === fixtureId);
  if (!fixture || fixture.status === 'COMPLETED') return state;
  const maxBalls = state.hostConfig.oversPerInnings * 6;
  const home = state.teams.find((t) => t.id === fixture.homeTeamId);
  const away = state.teams.find((t) => t.id === fixture.awayTeamId);
  if (!home || !away) return state;

  const inn1BatId = fixture.innings1TeamId ?? home.id;
  const inn2BatId = fixture.innings2TeamId ?? (inn1BatId === home.id ? away.id : home.id);
  const inn1Bat = state.teams.find((t) => t.id === inn1BatId)!;
  const inn2Bat = state.teams.find((t) => t.id === inn2BatId)!;

  const logs: PvpBallLog[] = [];
  let s1 = 0, w1 = 0, b1 = 0;
  while (b1 < maxBalls && w1 < 10) {
    const ball = simulatePvpBall(inn1Bat, inn2Bat, 1, b1, w1, rng);
    logs.push(ball);
    s1 += ball.runs;
    if (ball.isWicket) w1++;
    b1++;
  }

  let s2 = 0, w2 = 0, b2 = 0;
  while (b2 < maxBalls && w2 < 10 && s2 <= s1) {
    const ball = simulatePvpBall(inn2Bat, inn1Bat, 2, b2, w2, rng);
    logs.push(ball);
    s2 += ball.runs;
    if (ball.isWicket) w2++;
    b2++;
  }

  let winnerId = inn1Bat.id;
  let resultSummary = '';
  if (s2 > s1) {
    winnerId = inn2Bat.id;
    resultSummary = `${inn2Bat.customName} won by ${Math.max(1, 10 - w2)} wkts`;
  } else if (s1 > s2) {
    winnerId = inn1Bat.id;
    resultSummary = `${inn1Bat.customName} won by ${s1 - s2} runs`;
  } else {
    winnerId = rng() >= 0.5 ? inn1Bat.id : inn2Bat.id;
    const winTeam = winnerId === inn1Bat.id ? inn1Bat : inn2Bat;
    resultSummary = `Tie! ${winTeam.customName} won Super Over`;
  }

  return completePvpFixture(state, {
    ...fixture,
    innings1TeamId: inn1Bat.id,
    innings2TeamId: inn2Bat.id,
    innings1Score: s1,
    innings1Wickets: w1,
    innings1Balls: b1,
    innings2Score: s2,
    innings2Wickets: w2,
    innings2Balls: b2,
    winnerTeamId: winnerId,
    resultSummary,
    status: 'COMPLETED',
    ballLog: logs,
  });
}

export function accumulatePvpPlayerStats(
  existing: Record<string, PvpPlayerStatLine> | undefined,
  teams: PvpTeam[],
  completed: PvpFixture,
): Record<string, PvpPlayerStatLine> {
  const next: Record<string, PvpPlayerStatLine> = { ...(existing ?? {}) };
  const findPlayerTeam = (name: string) => {
    for (const t of teams) {
      const p = t.squad.find((pl) => pl.name === name);
      if (p) return { player: p, team: t };
    }
    return null;
  };
  const ensureLine = (name: string): PvpPlayerStatLine => {
    const found = findPlayerTeam(name);
    const id = found?.player.id ?? `nm_${name}`;
    if (!next[id]) {
      next[id] = {
        playerId: id,
        playerName: found?.player.name ?? name,
        teamId: found?.team.id ?? '',
        teamShortCode: found?.team.shortCode ?? 'PVP',
        teamName: found?.team.customName ?? 'PVP Team',
        role: found?.player.role ?? 'BAT',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        runsConceded: 0,
        ballsBowled: 0,
        mvpPoints: 0,
      };
    }
    return next[id];
  };

  for (const ball of completed.ballLog) {
    const bat = ensureLine(ball.batterName);
    bat.runs += ball.runs;
    bat.balls += ball.isExtra ? 0 : 1;
    if (ball.runs === 4) bat.fours += 1;
    if (ball.runs === 6) bat.sixes += 1;
    bat.mvpPoints += ball.runs * 1 + (ball.runs === 4 ? 1 : ball.runs === 6 ? 2 : 0);

    const bowl = ensureLine(ball.bowlerName);
    bowl.runsConceded += ball.runs;
    bowl.ballsBowled += ball.isExtra ? 0 : 1;
    if (ball.isWicket) {
      bowl.wickets += 1;
      bowl.mvpPoints += 25;
    }
  }
  return next;
}

export function computePvpAwards(state: PvpSeasonState): PvpAwardsSummary {
  const all = Object.values(state.playerStats ?? {});
  const orangeCap = [...all].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const purpleCap = [...all].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded,
  );
  const mvp = [...all].sort((a, b) => b.mvpPoints - a.mvpPoints || b.runs - a.runs);
  const squadLeaders = state.teams.map((t) => {
    const teamPlayers = all.filter((p) => p.teamId === t.id);
    const topScorer = [...teamPlayers].sort((a, b) => b.runs - a.runs)[0] ?? null;
    const topWicketTaker =
      [...teamPlayers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0] ??
      null;
    return {
      teamId: t.id,
      teamName: t.customName,
      shortCode: t.shortCode,
      topScorer,
      topWicketTaker,
    };
  });
  return { orangeCap, purpleCap, mvp, squadLeaders };
}

export function completePvpFixture(
  state: PvpSeasonState,
  completed: PvpFixture,
): PvpSeasonState {
  const nextFixtures = state.fixtures.map((f) =>
    f.id === completed.id ? { ...completed, status: 'COMPLETED' as const } : f,
  );
  const nextTeams = state.teams.map((t) =>
    t.id === completed.winnerTeamId
      ? { ...t, stats: { ...t.stats, totalWins: t.stats.totalWins + 1 } }
      : t,
  );
  const nextPlayerStats = accumulatePvpPlayerStats(
    state.playerStats,
    nextTeams,
    completed,
  );

  const yearFixtures = nextFixtures.filter((f) => f.year === state.year);
  const nextPending = yearFixtures.find((f) => f.status !== 'COMPLETED');
  if (nextPending) {
    // Always return to the full PVP Tournament Hub — NEVER auto-launch the next match!
    return {
      ...state,
      teams: nextTeams,
      fixtures: nextFixtures,
      playerStats: nextPlayerStats,
      activeFixtureId: nextPending.id,
      phase: 'HUB',
      updatedAt: new Date().toISOString(),
    };
  }

  const groupFixtures = yearFixtures.filter((f) => f.stage === 'GROUP');
  const playoffsExist = yearFixtures.some((f) => f.stage !== 'GROUP');

  if (!playoffsExist && groupFixtures.length > 0) {
    const standings = computePvpStandings(nextTeams, nextFixtures, state.year);
    const createdPlayoffs = buildPvpPlayoffs(state.year, standings);
    return {
      ...state,
      teams: nextTeams,
      fixtures: [...nextFixtures, ...createdPlayoffs],
      playerStats: nextPlayerStats,
      activeFixtureId: createdPlayoffs[0]?.id ?? null,
      phase: 'TRADE_WINDOW',
      updatedAt: new Date().toISOString(),
    };
  }

  const finalFix = yearFixtures.find((f) => f.stage === 'FINAL');
  const semis = yearFixtures.filter((f) => f.stage === 'SEMI_1' || f.stage === 'SEMI_2');
  if (!finalFix && semis.length > 0 && semis.every((s) => s.status === 'COMPLETED')) {
    const finalist1 = semis[0].winnerTeamId!;
    const finalist2 = semis[1]?.winnerTeamId ?? semis[0].awayTeamId;
    const grandFinal: PvpFixture = {
      id: `pvp_y${state.year}_final`,
      year: state.year,
      stage: 'FINAL',
      homeTeamId: finalist1,
      awayTeamId: finalist2,
      status: 'PENDING',
      innings1Score: 0,
      innings1Wickets: 0,
      innings1Balls: 0,
      innings2Score: 0,
      innings2Wickets: 0,
      innings2Balls: 0,
      ballLog: [],
    };
    return {
      ...state,
      teams: nextTeams,
      fixtures: [...nextFixtures, grandFinal],
      playerStats: nextPlayerStats,
      activeFixtureId: grandFinal.id,
      phase: 'HUB',
      updatedAt: new Date().toISOString(),
    };
  }

  // Final completed — crown champion!
  const championId = finalFix?.winnerTeamId ?? nextTeams[0].id;
  const runnerUpId =
    finalFix
      ? finalFix.homeTeamId === championId
        ? finalFix.awayTeamId
        : finalFix.homeTeamId
      : nextTeams[1]?.id ?? championId;
  const champion = nextTeams.find((t) => t.id === championId) ?? nextTeams[0];
  const runnerUp = nextTeams.find((t) => t.id === runnerUpId) ?? nextTeams[0];

  const crownedTeams = nextTeams.map((t) => ({
    ...t,
    stats: {
      ...t.stats,
      yearsPlayed: t.stats.yearsPlayed + 1,
      titles: t.id === championId ? t.stats.titles + 1 : t.stats.titles,
    },
  }));

  const champRecord: PvpSeasonChampion = {
    year: state.year,
    championTeamId: champion.id,
    championName: champion.customName,
    runnerUpTeamId: runnerUp.id,
    runnerUpName: runnerUp.customName,
    finalSummary: finalFix?.resultSummary ?? `${champion.customName} won Year ${state.year}`,
  };

  return {
    ...state,
    teams: crownedTeams,
    fixtures: nextFixtures,
    playerStats: nextPlayerStats,
    activeFixtureId: null,
    championHistory: [...state.championHistory, champRecord],
    phase: state.year >= PVP_MAX_YEARS ? 'COMPLETE' : 'SEASON_SUMMARY',
    updatedAt: new Date().toISOString(),
  };
}

function buildPvpPlayoffs(
  year: number,
  standings: PvpStandingRow[],
): PvpFixture[] {
  if (standings.length <= 2) {
    return [
      {
        id: `pvp_y${year}_final`,
        year,
        stage: 'FINAL',
        homeTeamId: standings[0].teamId,
        awayTeamId: standings[1]?.teamId ?? standings[0].teamId,
        status: 'PENDING',
        innings1Score: 0,
        innings1Wickets: 0,
        innings1Balls: 0,
        innings2Score: 0,
        innings2Wickets: 0,
        innings2Balls: 0,
        ballLog: [],
      },
    ];
  }
  const s1: PvpFixture = {
    id: `pvp_y${year}_sf1`,
    year,
    stage: 'SEMI_1',
    homeTeamId: standings[0].teamId,
    awayTeamId: standings[standings.length - 1].teamId,
    status: 'PENDING',
    innings1Score: 0,
    innings1Wickets: 0,
    innings1Balls: 0,
    innings2Score: 0,
    innings2Wickets: 0,
    innings2Balls: 0,
    ballLog: [],
  };
  if (standings.length === 3) {
    // Top seed bye to final; #2 vs #3 plays Semi
    return [
      {
        ...s1,
        homeTeamId: standings[1].teamId,
        awayTeamId: standings[2].teamId,
      },
    ];
  }
  const s2: PvpFixture = {
    id: `pvp_y${year}_sf2`,
    year,
    stage: 'SEMI_2',
    homeTeamId: standings[1].teamId,
    awayTeamId: standings[2].teamId,
    status: 'PENDING',
    innings1Score: 0,
    innings1Wickets: 0,
    innings1Balls: 0,
    innings2Score: 0,
    innings2Wickets: 0,
    innings2Balls: 0,
    ballLog: [],
  };
  return [s1, s2];
}

export function computePvpStandings(
  teams: PvpTeam[],
  fixtures: PvpFixture[],
  year: number,
): PvpStandingRow[] {
  const map = new Map<string, PvpStandingRow>();
  for (const t of teams) {
    map.set(t.id, {
      teamId: t.id,
      shortCode: t.shortCode,
      customName: t.customName,
      primaryHex: t.primaryHex,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      runsFor: 0,
      ballsFor: 0,
      runsAgainst: 0,
      ballsAgainst: 0,
      nrr: 0,
    });
  }

  for (const f of fixtures) {
    if (f.year !== year || f.stage !== 'GROUP' || f.status !== 'COMPLETED') continue;
    const t1 = f.innings1TeamId ? map.get(f.innings1TeamId) : map.get(f.homeTeamId);
    const t2 = f.innings2TeamId ? map.get(f.innings2TeamId) : map.get(f.awayTeamId);
    if (!t1 || !t2) continue;
    t1.played += 1;
    t2.played += 1;
    t1.runsFor += f.innings1Score;
    t1.ballsFor += Math.max(1, f.innings1Balls);
    t1.runsAgainst += f.innings2Score;
    t1.ballsAgainst += Math.max(1, f.innings2Balls);
    t2.runsFor += f.innings2Score;
    t2.ballsFor += Math.max(1, f.innings2Balls);
    t2.runsAgainst += f.innings1Score;
    t2.ballsAgainst += Math.max(1, f.innings1Balls);
    if (f.winnerTeamId === t1.teamId) {
      t1.won += 1;
      t1.points += 2;
      t2.lost += 1;
    } else if (f.winnerTeamId === t2.teamId) {
      t2.won += 1;
      t2.points += 2;
      t1.lost += 1;
    }
  }

  return Array.from(map.values())
    .map((r) => {
      const rrFor = r.ballsFor > 0 ? (r.runsFor * 6) / r.ballsFor : 0;
      const rrAgainst = r.ballsAgainst > 0 ? (r.runsAgainst * 6) / r.ballsAgainst : 0;
      return { ...r, nrr: round2(rrFor - rrAgainst) };
    })
    .sort((a, b) => b.points - a.points || b.nrr - a.nrr);
}

export function executePvpTrade(
  state: PvpSeasonState,
  fromTeamId: string,
  toTeamId: string,
  givenPlayerId: string,
  receivedPlayerId: string,
  cashDiffCr = 0, // Positive means fromTeam pays toTeam
): PvpSeasonState {
  if (fromTeamId === toTeamId) return state;
  const fromTeam = state.teams.find((t) => t.id === fromTeamId);
  const toTeam = state.teams.find((t) => t.id === toTeamId);
  if (!fromTeam || !toTeam) return state;
  const givenPlayer = fromTeam.squad.find((p) => p.id === givenPlayerId);
  const receivedPlayer = toTeam.squad.find((p) => p.id === receivedPlayerId);
  if (!givenPlayer || !receivedPlayer) return state;
  if (fromTeam.purseRemainingCr - cashDiffCr < 0 || toTeam.purseRemainingCr + cashDiffCr < 0) {
    return state;
  }

  const nextTeams = state.teams.map((t) => {
    if (t.id === fromTeamId) {
      return {
        ...t,
        purseRemainingCr: round2(t.purseRemainingCr - cashDiffCr),
        squad: t.squad.map((p) => (p.id === givenPlayerId ? receivedPlayer : p)),
        playingXIIds: t.playingXIIds.map((id) =>
          id === givenPlayerId ? receivedPlayer.id : id,
        ),
      };
    }
    if (t.id === toTeamId) {
      return {
        ...t,
        purseRemainingCr: round2(t.purseRemainingCr + cashDiffCr),
        squad: t.squad.map((p) => (p.id === receivedPlayerId ? givenPlayer : p)),
        playingXIIds: t.playingXIIds.map((id) =>
          id === receivedPlayerId ? givenPlayer.id : id,
        ),
      };
    }
    return t;
  });

  const record: PvpTradeRecord = {
    id: `tr_${Date.now()}_${state.trades.length + 1}`,
    year: state.year,
    fromTeamId,
    toTeamId,
    givenPlayerId,
    givenPlayerName: givenPlayer.name,
    receivedPlayerId,
    receivedPlayerName: receivedPlayer.name,
    cashDiffCr: round2(cashDiffCr),
  };

  return {
    ...state,
    teams: nextTeams,
    trades: [...state.trades, record],
    updatedAt: new Date().toISOString(),
  };
}

export function advanceFromPvpSeasonSummary(state: PvpSeasonState): PvpSeasonState {
  if (state.year >= PVP_MAX_YEARS) {
    return { ...state, phase: 'COMPLETE', updatedAt: new Date().toISOString() };
  }
  // Trigger Year 3 Mega Auction retention gate before Year 4
  if (state.year === PVP_MEGA_AUCTION_AFTER_YEAR && !state.year3MegaCompleted) {
    const initialRetentions: Record<string, string[]> = {};
    for (const t of state.teams) {
      const top = [...t.squad]
        .sort((a, b) => (b.ovr ?? 70) - (a.ovr ?? 70))
        .slice(0, 2)
        .map((p) => p.id);
      initialRetentions[t.id] = top;
    }
    return {
      ...state,
      phase: 'MEGA_RETENTION',
      megaRetentions: initialRetentions,
      updatedAt: new Date().toISOString(),
    };
  }

  const nextYear = state.year + 1;
  const resetTeams = state.teams.map((t) => ({ ...t, lineupLocked: false }));
  return {
    ...state,
    year: nextYear,
    teams: resetTeams,
    phase: 'LINEUP_SETUP',
    setupTeamIndex: 0,
    activeFixtureId: null,
    updatedAt: new Date().toISOString(),
  };
}

export function confirmMegaRetentions(
  state: PvpSeasonState,
  retentionsByTeamId: Record<string, string[]>,
  rng: () => number = Math.random,
): PvpSeasonState {
  const retainedIdSet = new Set<string>();
  const lockedPurse = getLockedPvpPurseCr(state.hostConfig.playerCount);
  const nextTeams: PvpTeam[] = state.teams.map((t) => {
    const requested = (retentionsByTeamId[t.id] ?? []).slice(0, PVP_MEGA_MAX_RETENTIONS);
    const retainedPlayers = t.squad.filter((p) => requested.includes(p.id));
    retainedPlayers.forEach((p) => retainedIdSet.add(p.id));
    const cost = retainedPlayers.reduce(
      (sum, _, idx) => sum + (PVP_RETENTION_SLABS_CR[idx] ?? 5),
      0,
    );
    return {
      ...t,
      squad: retainedPlayers,
      playingXIIds: [],
      bowlingOrderIds: [],
      lineupLocked: false,
      purseRemainingCr: round2(Math.max(4, lockedPurse - cost)),
    };
  });

  const { deck, wkCount, wkRatio, indianCount, overseasCount } = buildPvpBalancedDeck(
    state.hostConfig.playerCount,
    state.hostConfig.squadSize,
    retainedIdSet,
    rng,
  );
  const firstPlayer = deck[0] ?? null;

  return {
    ...state,
    year: state.year + 1,
    year3MegaCompleted: true,
    megaRetentions: retentionsByTeamId,
    teams: nextTeams,
    phase: 'AUCTION',
    setupTeamIndex: 0,
    activeFixtureId: null,
    auction: {
      deck,
      deckIndex: 0,
      activePlayer: firstPlayer,
      currentBidCr: firstPlayer ? Math.max(0.5, round2(firstPlayer.basePriceCr || 0.5)) : 0,
      highestBidderTeamId: null,
      passedTeamIds: [],
      soldCount: 0,
      unsoldCount: 0,
      unsoldPool: [],
      isRecallRound: false,
      recallPassCount: 0,
      status: firstPlayer ? 'ACTIVE' : 'COMPLETE',
      lastEvent: firstPlayer
        ? `YEAR 4 MEGA AUCTION! Opening lot: ${firstPlayer.name}`
        : 'Mega Auction deck empty.',
      wkCountInDeck: wkCount,
      wkRatio,
      indianCountInDeck: indianCount,
      overseasCountInDeck: overseasCount,
      isMegaAuction: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPvpState(storage?: StorageLike): PvpSeasonState | null {
  const s = getSafeStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(PVP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PvpSeasonState;
    if (parsed?.version === 1 && Array.isArray(parsed.teams)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Strictly writes ONLY PVP_STORAGE_KEY — zero writes to Career, Save Slots, or Legacy Vault. */
export function savePvpState(state: PvpSeasonState, storage?: StorageLike): void {
  const s = getSafeStorage(storage);
  if (!s) return;
  try {
    s.setItem(PVP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function clearPvpState(storage?: StorageLike): void {
  const s = getSafeStorage(storage);
  if (!s) return;
  try {
    s.removeItem?.(PVP_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
