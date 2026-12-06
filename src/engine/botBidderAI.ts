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
}

/**
 * Calculates fair value strictly from `publicStats` (never reading `hiddenEngine`),
 * applying ±15% personality variance and +30% role scarcity boost when lacking a WK or < 3 bowlers.
 */
export function evaluatePlayerForBot(
  bot: Franchise,
  player: Player,
  mode: GameModeSpec,
  varianceFactor?: number,
): BotEvaluation {
  const stats = player.publicStats;
  let score = 0;

  if (player.role === 'BAT') {
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 120;
    score = (runs / 1200) * 1.1 + Math.max(0, (sr - 115) / 14);
  } else if (player.role === 'BOWL') {
    const wickets = stats.wickets ?? 0;
    const econ = stats.economy ?? 8.5;
    score = (wickets / 32) * 1.15 + Math.max(0, (9.2 - econ) * 1.3);
  } else if (player.role === 'AR') {
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 125;
    const wickets = stats.wickets ?? 0;
    const econ = stats.economy ?? 8.5;
    score =
      (runs / 1400) * 0.8 +
      Math.max(0, (sr - 120) / 18) +
      (wickets / 40) * 0.9 +
      Math.max(0, (9.0 - econ) * 0.85);
  } else {
    // WK
    const runs = stats.runs ?? 0;
    const sr = stats.strikeRate ?? 125;
    const catches = stats.catches ?? 0;
    score =
      (runs / 1200) * 0.95 +
      Math.max(0, (sr - 118) / 16) +
      catches / 65;
  }

  // Scale valuation proportionally to mode starting purse (80 Cr baseline)
  const purseScale = mode.startingPurseCr / 80;
  let fairValue = Math.max(player.basePriceCr, score * 1.45 * purseScale);

  // ±15% personality variance
  const variance = varianceFactor ?? 0.85 + Math.random() * 0.3;
  fairValue *= variance;

  // +30% valuation boost when Bot lacks a Wicketkeeper or has fewer than 3 bowlers
  const wkCount = bot.squad.filter((s) => s.player.role === 'WK').length;
  const bowlCount = bot.squad.filter(
    (s) => s.player.role === 'BOWL' || s.player.role === 'AR',
  ).length;

  let roleBoostApplied = false;
  if (
    (player.role === 'WK' && wkCount === 0) ||
    ((player.role === 'BOWL' || player.role === 'AR') && bowlCount < 3)
  ) {
    fairValue *= 1.3;
    roleBoostApplied = true;
  }

  // Clamp to sensible cap relative to remaining purse
  const maxAllowed = Math.min(bot.purseRemainingCr * 0.48, fairValue * 1.12);
  return {
    fairValueCr: roundCr(fairValue),
    maxWillingCr: roundCr(Math.max(player.basePriceCr, maxAllowed)),
    roleBoostApplied,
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

  // Check if leading bidder is human for 25% price-pusher trap behavior up to bot's internal cap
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
