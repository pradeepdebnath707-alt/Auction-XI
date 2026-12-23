import {
  getNextBidAmount,
  roundCr,
  validateBid,
} from './auctionEngine';
import {
  getPlayerRankProfile,
  normalizeDifficulty,
} from './ballResolutionEngine';
import {
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  Player,
} from './types';

export interface BotEvaluation {
  fairValueCr: number;
  maxWillingCr: number;
  roleBoostApplied: boolean;
  starRating?: number;
  reservedForStarsCr?: number;
}

export interface BotBidContext {
  difficulty?: DifficultyLevel;
  remainingQueue?: Player[];
}

export function isRankSLegend(player: Player | null | undefined): boolean {
  if (!player || player.isRookie) return false;
  const tier = player.rank ?? player.rankTier ?? getPlayerRankProfile(player).rankTier;
  return tier === 'S' || (player.ovr ?? 0) >= 92;
}

/**
 * Computes a 1..10 star rating strictly from public player attributes (`publicStats`,
 * `auctionSet`, `basePriceCr`, and `abilities`) so marquee icons spark aggressive bot bidding wars.
 */
export function computePlayerStarRating(player: Player): number {
  const stats = player.publicStats ?? player.base2026Stats ?? {};
  const matches = stats.matches ?? 0;
  const runs = stats.runs ?? 0;
  const sr = stats.strikeRate ?? 120;
  const wickets = stats.wickets ?? 0;
  const econ = stats.economy ?? 8.5;

  let rating = 2.0;
  if (player.auctionSet === 'MARQUEE') rating += 2.2;
  if (isRankSLegend(player)) rating += 0.8;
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
 * applying ±15% personality variance, difficulty-scaled Purse Pacing (35-45% early reserve when
 * Marquee/S-Rank stars remain in queue), Early Sniper opener/death targeting, and strict
 * minimum-slot purse reservation (0.20 Cr per remaining mandatory slot).
 */
export function evaluatePlayerForBot(
  bot: Franchise,
  player: Player,
  mode: GameModeSpec,
  varianceFactor?: number,
  context?: BotBidContext,
): BotEvaluation {
  const stats = player.publicStats ?? player.base2026Stats ?? {};
  const starRating = computePlayerStarRating(player);
  const rankMeta = getPlayerRankProfile(player);
  const rankS = isRankSLegend(player);
  const diff = normalizeDifficulty(context?.difficulty);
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
    rankS
      ? 1.72
      : starRating >= 8.2 || rankMeta.rankTier === 'S'
        ? 1.55
        : starRating >= 6.8 || rankMeta.rankTier === 'A'
          ? 1.28
          : starRating >= 5.2
            ? 1.08
            : 0.92;

  let fairValue = Math.max(
    player.basePriceCr,
    (score * 1.45 + Math.max(0, starRating - 4.5) * 0.95) *
      marqueePremium *
      purseScale,
  );

  // Rank C Rookie discipline: smarter bots refuse to overpay for Rank C prospects
  if (rankMeta.rankTier === 'C' && diff !== 'CASUAL') {
    fairValue *= diff === 'HARDCORE' ? 0.68 : diff === 'HARD' ? 0.76 : 0.85;
  }

  // Early Sniper Logic: target high-impact openers & death bowlers aggressively
  const isSniperTarget =
    rankS ||
    rankMeta.rankTier === 'S' ||
    rankMeta.rankTier === 'A' ||
    /Early Sun|Blaze Opener|Yorker King|Death X|Swing Phantom/i.test(
      rankMeta.rankTitle,
    );
  if (isSniperTarget && diff !== 'CASUAL') {
    const sniperMult = diff === 'HARDCORE' ? 1.24 : diff === 'HARD' ? 1.18 : 1.1;
    fairValue *= sniperMult;
  }

  // ±15% personality variance (tighter on HARD/HARDCORE)
  const defaultVariance =
    diff === 'HARDCORE'
      ? 0.94 + Math.random() * 0.14
      : diff === 'HARD'
        ? 0.9 + Math.random() * 0.2
        : 0.85 + Math.random() * 0.3;
  const variance = varianceFactor ?? defaultVariance;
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

  // Difficulty-Scaled Purse Pacing: reserve 35-45% purse early when S-Rank/Marquee stars remain ahead
  let reservedForStarsCr = 0;
  const queue = context?.remainingQueue ?? [];
  const remainingStarsInQueue = queue.filter(
    (q) =>
      q.id !== player.id &&
      (q.auctionSet === 'MARQUEE' || isRankSLegend(q)),
  ).length;
  const isEarlyAuction = bot.squad.length < Math.ceil(mode.minSquadSize * 0.55);
  const currentIsStar =
    rankS || rankMeta.rankTier === 'S' || rankMeta.rankTier === 'A' || starRating >= 7.8;

  if (remainingStarsInQueue > 0 && isEarlyAuction && !currentIsStar && diff !== 'CASUAL') {
    const reserveFraction =
      diff === 'HARDCORE' ? 0.44 : diff === 'HARD' ? 0.39 : 0.35;
    reservedForStarsCr = roundCr(spendableCap * reserveFraction);
  }

  const effectiveSpendableCap = Math.max(0, spendableCap - reservedForStarsCr);
  const perPlayerShareCap =
    rankS
      ? effectiveSpendableCap * 0.68
      : starRating >= 8.0 || rankMeta.rankTier === 'S'
        ? effectiveSpendableCap * 0.62
        : effectiveSpendableCap * 0.48;

  const capFlexMult = rankS ? 1.26 : 1.18;
  const maxAllowed = Math.min(
    effectiveSpendableCap,
    Math.max(perPlayerShareCap, fairValue * 1.12),
    fairValue * capFlexMult,
  );

  return {
    fairValueCr: roundCr(fairValue),
    maxWillingCr: roundCr(
      Math.min(effectiveSpendableCap, Math.max(player.basePriceCr, maxAllowed)),
    ),
    roleBoostApplied,
    starRating,
    reservedForStarsCr,
  };
}

export interface BotBidDecision {
  botId: string;
  bidAmountCr: number;
  isPricePusherTrap: boolean;
  isFrenzyJump?: boolean;
}

export function pickBotBidder(
  franchises: Franchise[],
  player: Player,
  currentBidCr: number,
  highestBidderId: string | null,
  mode: GameModeSpec,
  botCapLookup: Record<string, number>,
  rng: () => number = Math.random,
  context?: BotBidContext,
): BotBidDecision | null {
  const nextBid = getNextBidAmount(currentBidCr, highestBidderId);
  const currentLeader = franchises.find((f) => f.id === highestBidderId);
  const leadingHuman = Boolean(currentLeader && !currentLeader.isBot);
  const rankS = isRankSLegend(player);

  const eligibleBots = franchises.filter((f) => {
    if (!f.isBot || f.id === highestBidderId) return false;
    const validation = validateBid(
      f,
      player,
      nextBid,
      highestBidderId,
      mode,
      context?.difficulty,
    );
    if (!validation.allowed) return false;

    const cap =
      botCapLookup[f.id] ??
      evaluatePlayerForBot(f, player, mode, undefined, context).maxWillingCr;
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

  const contentionPool = rankS ? Math.min(3, sorted.length) : Math.min(2, sorted.length);
  const chosen = sorted[Math.floor(rng() * contentionPool)];
  const chosenCap = botCapLookup[chosen.id] ?? player.basePriceCr;

  let finalBidCr = nextBid;
  let isFrenzyJump = false;
  if (rankS && highestBidderId && chosenCap - nextBid >= 1.5 && rng() < 0.34) {
    const jumpIncrement = chosenCap - currentBidCr >= 3.0 ? 1.0 : 0.5;
    const jumpCandidate = roundCr(currentBidCr + jumpIncrement);
    if (jumpCandidate > nextBid && jumpCandidate <= chosenCap) {
      const jumpValid = validateBid(
        chosen,
        player,
        jumpCandidate,
        highestBidderId,
        mode,
        context?.difficulty,
      );
      if (jumpValid.allowed) {
        finalBidCr = jumpCandidate;
        isFrenzyJump = true;
      }
    }
  }

  const isTrap =
    leadingHuman &&
    finalBidCr >= chosenCap * 0.85 &&
    finalBidCr <= chosenCap &&
    rng() < 0.25;

  return {
    botId: chosen.id,
    bidAmountCr: finalBidCr,
    isPricePusherTrap: isTrap,
    isFrenzyJump,
  };
}
