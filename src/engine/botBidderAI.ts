import {
  getNextBidAmount,
  roundCr,
  validateBid,
} from './auctionEngine';
import {
  Franchise,
  GameModeSpec,
  Player,
} from './types';

export interface BotEvaluation {
  fairValueCr: number;
  maxWillingCr: number;
  roleBoostApplied: boolean;
  starRating?: number;
}

/**
 * Computes a 1..10 star rating strictly from public player attributes (`publicStats`,
 * `auctionSet`, `basePriceCr`, and `abilities`) so marquee icons spark aggressive bot bidding wars.
 */
export function computePlayerStarRating(player: Player): number {
  const stats = player.publicStats;
  const matches = stats.matches ?? 0;
  const runs = stats.runs ?? 0;
  const sr = stats.strikeRate ?? 120;
  const wickets = stats.wickets ?? 0;
  const econ = stats.economy ?? 8.5;

  let rating = 2.0;
  if (player.auctionSet === 'MARQUEE') rating += 2.2;
  rating += Math.min(2.0, player.basePriceCr * 0.9);
  rating += Math.min(1.5, matches / 120);
  rating += Math.min(1.5, (player.abilities?.length ?? 0) * 0.55);

  if (player.role === 'BAT' || player.role === 'WK') {
    rating += Math.min(1.8, runs / 3000) + Math.max(0, (sr - 130) / 45);
  } else if (player.role === 'BOWL') {
    rating += Math.min(1.8, wickets / 110) + Math.max(0, (8.2 - econ) * 0.55);
  } else {
    rating +=
      Math.min(1.1, runs / 2200) +
      Math.min(1.1, wickets / 85) +
      Math.max(0, (sr - 128) / 60);
  }

  return Math.max(1, Math.min(10, Math.round(rating * 10) / 10));
}

/**
 * Calculates strategic fair value from `publicStats` + `starRating` (never reading `hiddenEngine`),
 * applying ±15% personality variance, smart positional role-need boosts (WK, PACE, SPIN, ALL, BAT),
 * and strict minimum-slot purse reservation (0.20 Cr per remaining mandatory slot).
 */
export function evaluatePlayerForBot(
  bot: Franchise,
  player: Player,
  mode: GameModeSpec,
  varianceFactor?: number,
): BotEvaluation {
  const stats = player.publicStats;
  const starRating = computePlayerStarRating(player);
  let score = 0;

  if (player.role === 'BAT') {
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 120;
    score = (runs / 1100) * 1.15 + Math.max(0, (sr - 115) / 13);
  } else if (player.role === 'BOWL') {
    const wickets = stats.wickets ?? 0;
    const econ = stats.economy ?? 8.5;
    score = (wickets / 30) * 1.2 + Math.max(0, (9.2 - econ) * 1.35);
  } else if (player.role === 'AR') {
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 125;
    const wickets = stats.wickets ?? 0;
    const econ = stats.economy ?? 8.5;
    score =
      (runs / 1300) * 0.85 +
      Math.max(0, (sr - 120) / 17) +
      (wickets / 38) * 0.95 +
      Math.max(0, (9.0 - econ) * 0.9);
  } else {
    // WK
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 125;
    const catches = stats.catches ?? 0;
    score =
      (runs / 1100) * 1.0 +
      Math.max(0, (sr - 118) / 15) +
      catches / 60;
  }

  // Scale valuation proportionally to mode starting purse (80 Cr baseline)
  const purseScale = mode.startingPurseCr / 80;
  const marqueePremium =
    starRating >= 8.2
      ? 1.55
      : starRating >= 6.8
        ? 1.28
        : starRating >= 5.2
          ? 1.08
          : 0.95;

  let fairValue = Math.max(
    player.basePriceCr,
    (score * 1.45 + Math.max(0, starRating - 4.5) * 0.95) *
      marqueePremium *
      purseScale,
  );

  // ±15% personality variance
  const variance = varianceFactor ?? 0.85 + Math.random() * 0.3;
  fairValue *= variance;

  // Smart positional & bowling-mix need awareness
  const wkCount = bot.squad.filter((s) => s.player.role === 'WK').length;
  const bowlPlayers = bot.squad.filter(
    (s) => s.player.role === 'BOWL' || s.player.role === 'AR',
  );
  const paceCount = bot.squad.filter(
    (s) => s.player.role === 'BOWL' && s.player.bowlingStyle === 'PACE',
  ).length;
  const spinCount = bot.squad.filter(
    (s) => s.player.role === 'BOWL' && s.player.bowlingStyle === 'SPIN',
  ).length;
  const allCount = bot.squad.filter((s) => s.player.role === 'AR').length;
  const batCount = bot.squad.filter((s) => s.player.role === 'BAT').length;

  let roleBoostApplied = false;
  if (player.role === 'WK' && wkCount === 0) {
    fairValue *= 1.38;
    roleBoostApplied = true;
  } else if (
    (player.role === 'BOWL' || player.role === 'AR') &&
    bowlPlayers.length < 3
  ) {
    fairValue *= 1.3;
    roleBoostApplied = true;
  } else if (
    player.role === 'BOWL' &&
    player.bowlingStyle === 'PACE' &&
    paceCount < 2
  ) {
    fairValue *= 1.2;
    roleBoostApplied = true;
  } else if (
    player.role === 'BOWL' &&
    player.bowlingStyle === 'SPIN' &&
    spinCount < 1
  ) {
    fairValue *= 1.22;
    roleBoostApplied = true;
  } else if (player.role === 'AR' && allCount < 2) {
    fairValue *= 1.18;
    roleBoostApplied = true;
  } else if (player.role === 'BAT' && batCount < 3) {
    fairValue *= 1.15;
    roleBoostApplied = true;
  }

  // Strictly reserve ₹0.20 Cr per remaining mandatory slot after buying this player
  const remainingSlotsAfterThis = Math.max(0, mode.minSquadSize - bot.squad.length - 1);
  const reserveNeededCr = remainingSlotsAfterThis * 0.2;
  const spendableCap = Math.max(0, bot.purseRemainingCr - reserveNeededCr);
  const perPlayerShareCap =
    starRating >= 8.0
      ? spendableCap * 0.62
      : spendableCap * 0.48;

  const maxAllowed = Math.min(
    spendableCap,
    Math.max(perPlayerShareCap, fairValue * 1.12),
    fairValue * 1.18,
  );

  return {
    fairValueCr: roundCr(fairValue),
    maxWillingCr: roundCr(Math.min(spendableCap, Math.max(player.basePriceCr, maxAllowed))),
    roleBoostApplied,
    starRating,
  };
}

export interface BotBidDecision {
  botId: string;
  bidAmountCr: number;
  isPricePusherTrap: boolean;
}

export function pickBotBidder(
  franchises: Franchise[],
  player: Player,
  currentBidCr: number,
  highestBidderId: string | null,
  mode: GameModeSpec,
  botCapLookup: Record<string, number>,
  rng: () => number = Math.random,
): BotBidDecision | null {
  const nextBid = getNextBidAmount(currentBidCr, highestBidderId);
  const currentLeader = franchises.find((f) => f.id === highestBidderId);
  const leadingHuman = Boolean(currentLeader && !currentLeader.isBot);

  const eligibleBots = franchises.filter((f) => {
    if (!f.isBot) return false;
    const validation = validateBid(f, player, nextBid, highestBidderId, mode);
    if (!validation.allowed) return false;

    const cap = botCapLookup[f.id] ?? evaluatePlayerForBot(f, player, mode).maxWillingCr;
    if (nextBid <= cap) return true;

    return false;
  });

  if (eligibleBots.length === 0) return null;

  // Star-chasing bots compete aggressively up to their computed caps
  const sorted = [...eligibleBots].sort((a, b) => {
    const capA = botCapLookup[a.id] ?? 0;
    const capB = botCapLookup[b.id] ?? 0;
    return capB - capA;
  });

  const chosen = sorted[Math.floor(rng() * Math.min(2, sorted.length))];
  const chosenCap = botCapLookup[chosen.id] ?? player.basePriceCr;
  const isTrap =
    leadingHuman &&
    nextBid >= chosenCap * 0.85 &&
    nextBid <= chosenCap &&
    rng() < 0.25;

  return {
    botId: chosen.id,
    bidAmountCr: nextBid,
    isPricePusherTrap: isTrap,
  };
}
