import {
  addCr,
  roundCr,
  subCr,
} from './auctionEngine';
import { computePlayerStarRating } from './botBidderAI';
import {
  filterAndDeduplicatePlayers,
  loadCuratedPlayers,
} from './playerLoader';
import { generateLeagueSchedule } from './tournamentScheduler';
import {
  AcquiredPlayer,
  AuctionState,
  CareerState,
  CareerYearArchive,
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  MatchFixture,
  MatchLineup,
  Player,
  RoomConfig,
  TradeOffer,
  resolveModeSpec,
} from './types';

export const CAREER_MAX_YEARS = 16;
export const CAREER_STORAGE_KEY = 'auction_xi_career_v1';

export function isMegaAuctionTriggerYear(completedYear: number): boolean {
  return (
    completedYear > 0 &&
    completedYear < CAREER_MAX_YEARS &&
    completedYear % 3 === 0
  );
}

export function getMaxRetentionSlots(mode: GameModeSpec): number {
  return Math.min(4, Math.max(2, Math.floor(mode.minSquadSize * 0.3)));
}

export function calculateRetentionCostCr(boughtPriceCr: number): number {
  return roundCr(Math.max(0.4, boughtPriceCr * 1.2));
}

function shuffleArr<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialCareerState(): CareerState {
  return {
    careerId: `career_${Date.now().toString(36)}`,
    currentYear: 1,
    maxYears: CAREER_MAX_YEARS,
    phase: 'SEASON',
    completedCycles: [],
  };
}

/**
 * Releases a single player from a franchise during Off-Season, refunding 100% of their
 * contract price back into the franchise's remaining purse for Mini-Auction & Trades.
 */
export function releasePlayerFromSquad(
  franchises: Franchise[],
  franchiseId: string,
  playerId: string,
): { franchises: Franchise[]; releasedPlayer: Player | null; error: string | null } {
  const target = franchises.find((f) => f.id === franchiseId);
  if (!target) {
    return { franchises, releasedPlayer: null, error: 'Franchise not found.' };
  }
  const slot = target.squad.find((s) => s.player.id === playerId);
  if (!slot) {
    return {
      franchises,
      releasedPlayer: null,
      error: 'Player is not in this squad.',
    };
  }
  if (target.squad.length <= 2) {
    return {
      franchises,
      releasedPlayer: null,
      error: 'Keep at least 2 core players on roster before entering Mini-Auction.',
    };
  }

  const nextFranchises = franchises.map((f) => {
    if (f.id !== franchiseId) return f;
    const nextSquad = f.squad.filter((s) => s.player.id !== playerId);
    const nextCaptainId =
      f.captainId === playerId ? nextSquad[0]?.player.id ?? null : f.captainId;
    return {
      ...f,
      purseRemainingCr: addCr(f.purseRemainingCr, slot.boughtPriceCr),
      captainId: nextCaptainId,
      squad: nextSquad,
    };
  });

  return {
    franchises: nextFranchises,
    releasedPlayer: slot.player,
    error: null,
  };
}

/**
 * AI franchises release 1-2 lower-impact or surplus players in regular off-season
 * so the Mini-Auction pool stays active and competitive.
 */
export function autoReleaseBotPlayersForOffseason(
  franchises: Franchise[],
  userFranchiseId: string,
  mode: GameModeSpec,
  rng: () => number = Math.random,
): { franchises: Franchise[]; releasedPlayers: Player[] } {
  const releasedPlayers: Player[] = [];
  const minKeep = Math.max(3, mode.minSquadSize - 2);

  const nextFranchises = franchises.map((f) => {
    if (f.id === userFranchiseId || !f.isBot) return f;
    if (f.squad.length <= minKeep) return f;

    const wkCount = f.squad.filter((s) => s.player.role === 'WK').length;
    const maxReleases = Math.min(2, f.squad.length - minKeep);
    const sortedCandidates = [...f.squad].sort(
      (a, b) =>
        computePlayerStarRating(a.player) - computePlayerStarRating(b.player) ||
        a.boughtPriceCr - b.boughtPriceCr,
    );

    const toDropIds = new Set<string>();
    let wkDropped = 0;
    for (const s of sortedCandidates) {
      if (toDropIds.size >= maxReleases) break;
      if (s.player.id === f.captainId) continue;
      if (s.player.role === 'WK' && wkCount - wkDropped <= 1) continue;
      if (rng() < 0.72) {
        toDropIds.add(s.player.id);
        releasedPlayers.push(s.player);
        if (s.player.role === 'WK') wkDropped++;
      }
    }

    if (toDropIds.size === 0) return f;
    const refund = f.squad
      .filter((s) => toDropIds.has(s.player.id))
      .reduce((acc, s) => addCr(acc, s.boughtPriceCr), 0);

    return {
      ...f,
      purseRemainingCr: addCr(f.purseRemainingCr, refund),
      squad: f.squad.filter((s) => !toDropIds.has(s.player.id)),
    };
  });

  return { franchises: nextFranchises, releasedPlayers };
}

function getDesiredRoleForBot(bot: Franchise): Player['role'] {
  const wk = bot.squad.filter((s) => s.player.role === 'WK').length;
  const bowl = bot.squad.filter((s) => s.player.role === 'BOWL').length;
  const ar = bot.squad.filter((s) => s.player.role === 'AR').length;
  if (wk === 0) return 'WK';
  if (bowl < 3) return 'BOWL';
  if (ar < 2) return 'AR';
  return 'BAT';
}

/**
 * Generates 2-4 incoming Trade Offers (Cash & Player Swap deals) from rival AI franchises
 * to the User franchise during Off-Season.
 */
export function generateIncomingTradeOffers(
  franchises: Franchise[],
  userFranchiseId: string,
  mode: GameModeSpec,
  rng: () => number = Math.random,
): TradeOffer[] {
  const user = franchises.find((f) => f.id === userFranchiseId);
  if (!user || user.squad.length <= 3) return [];

  const bots = shuffleArr(
    franchises.filter((f) => f.id !== userFranchiseId && f.isBot && f.squad.length > 0),
    rng,
  );
  if (bots.length === 0) return [];

  const userWkCount = user.squad.filter((s) => s.player.role === 'WK').length;
  const userOvsCount = user.squad.filter((s) => s.player.isOverseas).length;

  const targetableUserPlayers = user.squad.filter((s) => {
    if (s.player.id === user.captainId) return false;
    if (s.player.role === 'WK' && userWkCount <= 1) return false;
    return true;
  });
  if (targetableUserPlayers.length === 0) return [];

  const offers: TradeOffer[] = [];
  const usedUserPlayerIds = new Set<string>();
  const desiredOfferCount = Math.min(bots.length, Math.max(2, Math.min(4, targetableUserPlayers.length)));

  for (const bot of bots) {
    if (offers.length >= desiredOfferCount) break;
    const botAtMaxSquad = bot.squad.length >= mode.maxSquadSize;

    const botOvs = bot.squad.filter((s) => s.player.isOverseas).length;
    const desiredRole = getDesiredRoleForBot(bot);

    const eligibleTargets = targetableUserPlayers.filter((s) => {
      if (usedUserPlayerIds.has(s.player.id)) return false;
      if (s.player.isOverseas && botOvs >= mode.maxOverseasSquad && !botAtMaxSquad) {
        return false;
      }
      return true;
    });
    if (eligibleTargets.length === 0) continue;

    // Prefer target matching bot's needed role, otherwise pick a solid player
    const roleMatches = eligibleTargets.filter((s) => s.player.role === desiredRole);
    const pool = roleMatches.length > 0 ? roleMatches : eligibleTargets;
    const requested = pool[Math.floor(rng() * pool.length)];

    const reqRating = computePlayerStarRating(requested.player);
    const fairCash = roundCr(
      Math.max(0.4, requested.boughtPriceCr * (1.08 + rng() * 0.22) + (reqRating >= 7 ? 0.5 : 0)),
    );

    // Decide swap vs all-cash (full squads can only propose 1-for-1 PLAYER_SWAP)
    const swapCandidates = bot.squad.filter((bs) => {
      if (bs.player.id === bot.captainId) return false;
      if (bs.player.role === 'WK' && bot.squad.filter((x) => x.player.role === 'WK').length <= 1) {
        return false;
      }
      const nextBotOvs =
        botOvs -
        (bs.player.isOverseas ? 1 : 0) +
        (requested.player.isOverseas ? 1 : 0);
      if (nextBotOvs > mode.maxOverseasSquad) return false;

      const nextUserOvs =
        userOvsCount -
        (requested.player.isOverseas ? 1 : 0) +
        (bs.player.isOverseas ? 1 : 0);
      return nextUserOvs <= mode.maxOverseasSquad;
    });

    const wantSwap =
      swapCandidates.length > 0 &&
      (botAtMaxSquad || offers.length % 2 === 1 || bot.purseRemainingCr < fairCash);

    if (wantSwap) {
      const offered = swapCandidates[Math.floor(rng() * swapCandidates.length)];
      const rawDiff = roundCr(requested.boughtPriceCr - offered.boughtPriceCr);
      const cashTopUp =
        rawDiff > 0
          ? Math.min(bot.purseRemainingCr, Math.max(0.25, rawDiff))
          : Math.max(-user.purseRemainingCr * 0.5, rawDiff);

      // Ensure bot doesn't exceed purse
      if (cashTopUp > bot.purseRemainingCr) continue;

      usedUserPlayerIds.add(requested.player.id);
      offers.push({
        id: `offer_${bot.id}_${requested.player.id}`,
        fromFranchiseId: bot.id,
        fromFranchiseName: bot.name,
        fromShortCode: bot.shortCode,
        fromAccentHex: bot.accentHex,
        toFranchiseId: user.id,
        offerType: 'PLAYER_SWAP',
        requestedPlayerId: requested.player.id,
        requestedPlayerName: requested.player.name,
        requestedPlayerRole: requested.player.role,
        requestedPlayerPriceCr: requested.boughtPriceCr,
        offeredPlayerId: offered.player.id,
        offeredPlayerName: offered.player.name,
        offeredPlayerRole: offered.player.role,
        offeredPlayerPriceCr: offered.boughtPriceCr,
        cashAmountCr: roundCr(cashTopUp),
        status: 'PENDING',
        rationale: `${bot.shortCode} seeks ${requested.player.name} (${requested.player.role}) via trade swap.`,
      });
    } else if (!botAtMaxSquad && bot.purseRemainingCr >= fairCash) {
      usedUserPlayerIds.add(requested.player.id);
      offers.push({
        id: `offer_${bot.id}_${requested.player.id}`,
        fromFranchiseId: bot.id,
        fromFranchiseName: bot.name,
        fromShortCode: bot.shortCode,
        fromAccentHex: bot.accentHex,
        toFranchiseId: user.id,
        offerType: 'ALL_CASH',
        requestedPlayerId: requested.player.id,
        requestedPlayerName: requested.player.name,
        requestedPlayerRole: requested.player.role,
        requestedPlayerPriceCr: requested.boughtPriceCr,
        cashAmountCr: fairCash,
        status: 'PENDING',
        rationale: `${bot.shortCode} needs ${requested.player.role} depth and offers ₹${fairCash.toFixed(2)} Cr cash.`,
      });
    }
  }

  return offers;
}

export function respondToTradeOffer(
  offer: TradeOffer,
  accept: boolean,
  franchises: Franchise[],
  offers: TradeOffer[],
  mode: GameModeSpec,
): {
  franchises: Franchise[];
  offers: TradeOffer[];
  accepted: boolean;
  error: string | null;
} {
  if (!accept) {
    return {
      franchises,
      offers: offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'REJECTED' } : o,
      ),
      accepted: false,
      error: null,
    };
  }

  const fromTeam = franchises.find((f) => f.id === offer.fromFranchiseId);
  const toTeam = franchises.find((f) => f.id === offer.toFranchiseId);
  if (!fromTeam || !toTeam) {
    return {
      franchises,
      offers,
      accepted: false,
      error: 'Trade teams no longer valid.',
    };
  }

  const reqSlot = toTeam.squad.find(
    (s) => s.player.id === offer.requestedPlayerId,
  );
  if (!reqSlot) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${offer.requestedPlayerName} is no longer on your squad.`,
    };
  }

  if (offer.offerType === 'ALL_CASH') {
    if (fromTeam.squad.length >= mode.maxSquadSize) {
      return {
        franchises,
        offers,
        accepted: false,
        error: `${fromTeam.shortCode} already has max squad size.`,
      };
    }
    if (fromTeam.purseRemainingCr < offer.cashAmountCr) {
      return {
        franchises,
        offers,
        accepted: false,
        error: `${fromTeam.shortCode} lacks ₹${offer.cashAmountCr.toFixed(2)} Cr purse.`,
      };
    }
    if (
      reqSlot.player.isOverseas &&
      fromTeam.squad.filter((s) => s.player.isOverseas).length >= mode.maxOverseasSquad
    ) {
      return {
        franchises,
        offers,
        accepted: false,
        error: `${fromTeam.shortCode} reached max overseas limit.`,
      };
    }

    const updated = franchises.map((f) => {
      if (f.id === fromTeam.id) {
        return {
          ...f,
          purseRemainingCr: subCr(f.purseRemainingCr, offer.cashAmountCr),
          squad: [
            ...f.squad,
            { player: reqSlot.player, boughtPriceCr: roundCr(offer.cashAmountCr) },
          ],
        };
      }
      if (f.id === toTeam.id) {
        const nextSquad = f.squad.filter((s) => s.player.id !== reqSlot.player.id);
        return {
          ...f,
          purseRemainingCr: addCr(f.purseRemainingCr, offer.cashAmountCr),
          captainId:
            f.captainId === reqSlot.player.id
              ? nextSquad[0]?.player.id ?? null
              : f.captainId,
          squad: nextSquad,
        };
      }
      return f;
    });

    return {
      franchises: updated,
      offers: offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'ACCEPTED' } : o,
      ),
      accepted: true,
      error: null,
    };
  }

  // PLAYER_SWAP
  const offSlot = fromTeam.squad.find(
    (s) => s.player.id === offer.offeredPlayerId,
  );
  if (!offSlot) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${offer.offeredPlayerName ?? 'Offered player'} is no longer available.`,
    };
  }
  if (offer.cashAmountCr > 0 && fromTeam.purseRemainingCr < offer.cashAmountCr) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `${fromTeam.shortCode} lacks cash adjustment.`,
    };
  }
  if (offer.cashAmountCr < 0 && toTeam.purseRemainingCr < Math.abs(offer.cashAmountCr)) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `You lack ₹${Math.abs(offer.cashAmountCr).toFixed(2)} Cr cash adjustment.`,
    };
  }

  const toNextOvs =
    toTeam.squad.filter((s) => s.player.isOverseas).length -
    (reqSlot.player.isOverseas ? 1 : 0) +
    (offSlot.player.isOverseas ? 1 : 0);
  if (toNextOvs > mode.maxOverseasSquad) {
    return {
      franchises,
      offers,
      accepted: false,
      error: `Swap violates your overseas limit (${mode.maxOverseasSquad} max).`,
    };
  }

  const updated = franchises.map((f) => {
    if (f.id === fromTeam.id) {
      const baseSquad = f.squad.filter((s) => s.player.id !== offSlot.player.id);
      const nextSquad = [...baseSquad, reqSlot];
      return {
        ...f,
        purseRemainingCr:
          offer.cashAmountCr >= 0
            ? subCr(f.purseRemainingCr, offer.cashAmountCr)
            : addCr(f.purseRemainingCr, Math.abs(offer.cashAmountCr)),
        captainId:
          f.captainId === offSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    if (f.id === toTeam.id) {
      const baseSquad = f.squad.filter((s) => s.player.id !== reqSlot.player.id);
      const nextSquad = [...baseSquad, offSlot];
      return {
        ...f,
        purseRemainingCr:
          offer.cashAmountCr >= 0
            ? addCr(f.purseRemainingCr, offer.cashAmountCr)
            : subCr(f.purseRemainingCr, Math.abs(offer.cashAmountCr)),
        captainId:
          f.captainId === reqSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    return f;
  });

  return {
    franchises: updated,
    offers: offers.map((o) =>
      o.id === offer.id ? { ...o, status: 'ACCEPTED' } : o,
    ),
    accepted: true,
    error: null,
  };
}

/**
 * Evaluates & executes a User-initiated Trade Proposal (All-Cash or Player Swap)
 * against a target AI franchise based on fair value, star rating, and squad rules.
 */
export function proposeUserTrade(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  targetFranchiseId: string;
  targetPlayerId: string;
  offerType: 'ALL_CASH' | 'PLAYER_SWAP';
  offeredUserPlayerId?: string;
  cashOfferCr: number; // +ve = user pays AI; negative = AI pays user (in swap)
  mode: GameModeSpec;
}): {
  accepted: boolean;
  message: string;
  franchises: Franchise[];
} {
  const {
    franchises,
    userFranchiseId,
    targetFranchiseId,
    targetPlayerId,
    offerType,
    offeredUserPlayerId,
    cashOfferCr,
    mode,
  } = params;

  const user = franchises.find((f) => f.id === userFranchiseId);
  const ai = franchises.find((f) => f.id === targetFranchiseId);
  if (!user || !ai) {
    return { accepted: false, message: 'Franchise not found.', franchises };
  }
  const targetSlot = ai.squad.find((s) => s.player.id === targetPlayerId);
  if (!targetSlot) {
    return { accepted: false, message: 'Target player not found.', franchises };
  }

  const targetRating = computePlayerStarRating(targetSlot.player);
  const aiWkCount = ai.squad.filter((s) => s.player.role === 'WK').length;

  if (offerType === 'ALL_CASH') {
    if (user.squad.length >= mode.maxSquadSize) {
      return {
        accepted: false,
        message: 'Your squad is already at maximum capacity.',
        franchises,
      };
    }
    if (cashOfferCr <= 0 || user.purseRemainingCr < cashOfferCr) {
      return {
        accepted: false,
        message: 'Insufficient purse for this cash offer.',
        franchises,
      };
    }
    if (
      targetSlot.player.isOverseas &&
      user.squad.filter((s) => s.player.isOverseas).length >= mode.maxOverseasSquad
    ) {
      return {
        accepted: false,
        message: `Overseas limit (${mode.maxOverseasSquad}) reached in your squad.`,
        franchises,
      };
    }
    if (ai.squad.length <= 3) {
      return {
        accepted: false,
        message: `${ai.shortCode} declined: cannot thin squad below 3 players.`,
        franchises,
      };
    }
    if (targetSlot.player.role === 'WK' && aiWkCount <= 1) {
      return {
        accepted: false,
        message: `${ai.shortCode} refused to sell their only Wicketkeeper.`,
        franchises,
      };
    }

    const requiredAskCr = roundCr(
      Math.max(
        targetSlot.boughtPriceCr * 1.15,
        targetSlot.player.basePriceCr * (targetRating >= 7.5 ? 1.5 : 1.1),
      ),
    );
    if (cashOfferCr < requiredAskCr) {
      return {
        accepted: false,
        message: `${ai.shortCode} rejected your ₹${cashOfferCr.toFixed(2)} Cr bid. Wants at least ₹${requiredAskCr.toFixed(2)} Cr for ${targetSlot.player.name}.`,
        franchises,
      };
    }

    const updated = franchises.map((f) => {
      if (f.id === user.id) {
        return {
          ...f,
          purseRemainingCr: subCr(f.purseRemainingCr, cashOfferCr),
          squad: [
            ...f.squad,
            { player: targetSlot.player, boughtPriceCr: roundCr(cashOfferCr) },
          ],
        };
      }
      if (f.id === ai.id) {
        const nextSquad = f.squad.filter((s) => s.player.id !== targetSlot.player.id);
        return {
          ...f,
          purseRemainingCr: addCr(f.purseRemainingCr, cashOfferCr),
          captainId:
            f.captainId === targetSlot.player.id
              ? nextSquad[0]?.player.id ?? null
              : f.captainId,
          squad: nextSquad,
        };
      }
      return f;
    });

    return {
      accepted: true,
      message: `Trade Completed! ${targetSlot.player.name} joins ${user.shortCode} for ₹${cashOfferCr.toFixed(2)} Cr.`,
      franchises: updated,
    };
  }

  // PLAYER_SWAP
  const userSlot = user.squad.find((s) => s.player.id === offeredUserPlayerId);
  if (!userSlot) {
    return {
      accepted: false,
      message: 'Select one of your players to swap.',
      franchises,
    };
  }
  if (cashOfferCr > 0 && user.purseRemainingCr < cashOfferCr) {
    return {
      accepted: false,
      message: 'Insufficient purse for cash component.',
      franchises,
    };
  }
  if (cashOfferCr < 0 && ai.purseRemainingCr < Math.abs(cashOfferCr)) {
    return {
      accepted: false,
      message: `${ai.shortCode} lacks cash to match that adjustment.`,
      franchises,
    };
  }

  const userNextOvs =
    user.squad.filter((s) => s.player.isOverseas).length -
    (userSlot.player.isOverseas ? 1 : 0) +
    (targetSlot.player.isOverseas ? 1 : 0);
  if (userNextOvs > mode.maxOverseasSquad) {
    return {
      accepted: false,
      message: `Swap exceeds your overseas limit (${mode.maxOverseasSquad} max).`,
      franchises,
    };
  }

  const aiNextOvs =
    ai.squad.filter((s) => s.player.isOverseas).length -
    (targetSlot.player.isOverseas ? 1 : 0) +
    (userSlot.player.isOverseas ? 1 : 0);
  if (aiNextOvs > mode.maxOverseasSquad) {
    return {
      accepted: false,
      message: `${ai.shortCode} declined: swap exceeds their overseas cap.`,
      franchises,
    };
  }

  if (
    targetSlot.player.role === 'WK' &&
    aiWkCount <= 1 &&
    userSlot.player.role !== 'WK'
  ) {
    return {
      accepted: false,
      message: `${ai.shortCode} refused to swap their only WK for a non-WK.`,
      franchises,
    };
  }

  const offeredRating = computePlayerStarRating(userSlot.player);
  const aiGetsValue =
    userSlot.boughtPriceCr + offeredRating * 0.45 + cashOfferCr;
  const aiGivesValue = targetSlot.boughtPriceCr + targetRating * 0.45;

  if (aiGetsValue < aiGivesValue * 0.92) {
    return {
      accepted: false,
      message: `${ai.shortCode} declined the swap — values ${targetSlot.player.name} higher. Add cash or offer a stronger player.`,
      franchises,
    };
  }

  const updated = franchises.map((f) => {
    if (f.id === user.id) {
      const base = f.squad.filter((s) => s.player.id !== userSlot.player.id);
      const nextSquad = [...base, targetSlot];
      return {
        ...f,
        purseRemainingCr:
          cashOfferCr >= 0
            ? subCr(f.purseRemainingCr, cashOfferCr)
            : addCr(f.purseRemainingCr, Math.abs(cashOfferCr)),
        captainId:
          f.captainId === userSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    if (f.id === ai.id) {
      const base = f.squad.filter((s) => s.player.id !== targetSlot.player.id);
      const nextSquad = [...base, userSlot];
      return {
        ...f,
        purseRemainingCr:
          cashOfferCr >= 0
            ? addCr(f.purseRemainingCr, cashOfferCr)
            : subCr(f.purseRemainingCr, Math.abs(cashOfferCr)),
        captainId:
          f.captainId === targetSlot.player.id
            ? nextSquad[0]?.player.id ?? null
            : f.captainId,
        squad: nextSquad,
      };
    }
    return f;
  });

  return {
    accepted: true,
    message: `Swap Deal Done! ${targetSlot.player.name} joins ${user.shortCode} for ${userSlot.player.name}.`,
    franchises: updated,
  };
}

/**
 * Builds the Mini-Auction pool from unowned free agents + released players
 * so teams can refill gaps while keeping their retained squads and purses.
 */
export function buildMiniAuctionState(
  franchises: Franchise[],
  releasedPlayers: Player[],
  config: RoomConfig,
  rng: () => number = Math.random,
): AuctionState {
  const mode = resolveModeSpec(config);
  const ownedIds = new Set<string>();
  for (const f of franchises) {
    for (const s of f.squad) ownedIds.add(s.player.id);
  }

  const allCurated = loadCuratedPlayers();
  const eraCurated = filterAndDeduplicatePlayers(config.selectedEras, allCurated);

  const freeReleased = releasedPlayers.filter((p) => !ownedIds.has(p.id));
  const freeEra = eraCurated.filter(
    (p) => !ownedIds.has(p.id) && !freeReleased.some((r) => r.id === p.id),
  );
  const freeOther = allCurated.filter(
    (p) =>
      !ownedIds.has(p.id) &&
      !freeReleased.some((r) => r.id === p.id) &&
      !freeEra.some((e) => e.id === p.id),
  );

  const slotsNeeded = franchises.reduce(
    (acc, f) => acc + Math.max(0, mode.minSquadSize - f.squad.length),
    0,
  );
  const targetPoolSize = Math.max(14, slotsNeeded + franchises.length * 3);

  // Guarantee WKs available if any franchise needs a WK
  const teamsLackingWk = franchises.filter(
    (f) => !f.squad.some((s) => s.player.role === 'WK'),
  ).length;

  const combinedCandidates = [
    ...shuffleArr(freeReleased, rng),
    ...shuffleArr(freeEra, rng),
    ...shuffleArr(freeOther, rng),
  ];

  const picked: Player[] = [];
  const used = new Set<string>();

  if (teamsLackingWk > 0) {
    for (const p of combinedCandidates) {
      if (picked.filter((x) => x.role === 'WK').length >= teamsLackingWk + 2) break;
      if (p.role === 'WK' && !used.has(p.id)) {
        used.add(p.id);
        picked.push(p);
      }
    }
  }

  for (const p of combinedCandidates) {
    if (picked.length >= targetPoolSize) break;
    if (!used.has(p.id)) {
      used.add(p.id);
      picked.push(p);
    }
  }

  const finalPool = shuffleArr(picked, rng);

  return {
    deckMode: 'BALANCED_SHUFFLE',
    pool: finalPool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: 'BALANCED_SHUFFLE',
    currentIndex: 0,
    currentBidCr: roundCr(finalPool[0]?.basePriceCr ?? 0.2),
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: finalPool.length > 0 ? 'SET_PREVIEW' : 'COMPLETE',
  };
}

/**
 * Every 3rd year (Years 3, 6, 9, 12, 15): executes Mega Auction retentions (+20% price),
 * resets purses to startingPurse - retainedCost, releases non-retained players,
 * and generates a brand-new full Mega Auction pool.
 */
export function buildMegaAuctionRetentionState(params: {
  franchises: Franchise[];
  userFranchiseId: string;
  retainedUserPlayerIds: string[];
  config: RoomConfig;
  rng?: () => number;
}): {
  franchises: Franchise[];
  auctionState: AuctionState;
  error: string | null;
} {
  const {
    franchises,
    userFranchiseId,
    retainedUserPlayerIds,
    config,
    rng = Math.random,
  } = params;
  const mode = resolveModeSpec(config);
  const maxRetentions = getMaxRetentionSlots(mode);

  const user = franchises.find((f) => f.id === userFranchiseId);
  if (!user) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng),
      error: 'User franchise not found.',
    };
  }

  const uniqueUserIds = Array.from(new Set(retainedUserPlayerIds));
  if (uniqueUserIds.length > maxRetentions) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng),
      error: `Select up to ${maxRetentions} retentions max.`,
    };
  }

  const retainedUserSlots: AcquiredPlayer[] = [];
  let userRetentionCost = 0;
  for (const pid of uniqueUserIds) {
    const found = user.squad.find((s) => s.player.id === pid);
    if (found) {
      const nextPrice = calculateRetentionCostCr(found.boughtPriceCr);
      retainedUserSlots.push({ player: found.player, boughtPriceCr: nextPrice });
      userRetentionCost = addCr(userRetentionCost, nextPrice);
    }
  }

  const userRemainingMandatory = Math.max(
    0,
    mode.minSquadSize - retainedUserSlots.length,
  );
  const minReserve = userRemainingMandatory * 0.2;
  if (subCr(mode.startingPurseCr, userRetentionCost) < minReserve) {
    return {
      franchises,
      auctionState: buildMiniAuctionState(franchises, [], config, rng),
      error: `Retention cost (₹${userRetentionCost.toFixed(2)} Cr) leaves insufficient purse for remaining ${userRemainingMandatory} squad slots.`,
    };
  }

  const allRetainedIds = new Set<string>(uniqueUserIds);
  const nextFranchises: Franchise[] = franchises.map((f) => {
    if (f.id === userFranchiseId) {
      return {
        ...f,
        purseRemainingCr: subCr(mode.startingPurseCr, userRetentionCost),
        captainId:
          f.captainId && uniqueUserIds.includes(f.captainId)
            ? f.captainId
            : retainedUserSlots[0]?.player.id ?? null,
        squad: retainedUserSlots,
      };
    }

    // Bots retain 1-2 highest-star core players within purse reserve
    const botMaxKeep = Math.min(2, maxRetentions);
    const candidates = [...f.squad].sort(
      (a, b) => computePlayerStarRating(b.player) - computePlayerStarRating(a.player),
    );
    const botRetained: AcquiredPlayer[] = [];
    let botCost = 0;
    let botOvs = 0;

    for (const s of candidates) {
      if (botRetained.length >= botMaxKeep) break;
      if (s.player.isOverseas && botOvs >= mode.maxOverseasSquad) continue;
      const cost = calculateRetentionCostCr(s.boughtPriceCr);
      const nextCost = addCr(botCost, cost);
      const remSlots = Math.max(0, mode.minSquadSize - (botRetained.length + 1));
      if (subCr(mode.startingPurseCr, nextCost) < remSlots * 0.2 + 2) continue;
      botRetained.push({ player: s.player, boughtPriceCr: cost });
      botCost = nextCost;
      if (s.player.isOverseas) botOvs++;
      allRetainedIds.add(s.player.id);
    }

    return {
      ...f,
      purseRemainingCr: subCr(mode.startingPurseCr, botCost),
      captainId: botRetained[0]?.player.id ?? null,
      squad: botRetained,
    };
  });

  // Build fresh full pool excluding retained players
  const allCurated = loadCuratedPlayers().filter((p) => !allRetainedIds.has(p.id));
  const eraFiltered = filterAndDeduplicatePlayers(config.selectedEras, allCurated);
  const basePool = eraFiltered.length >= mode.minSquadSize * franchises.length
    ? eraFiltered
    : allCurated;

  const finalPool = shuffleArr(basePool, rng);

  const auctionState: AuctionState = {
    deckMode: 'BALANCED_SHUFFLE',
    pool: finalPool,
    deferredSetPlayers: [],
    unsoldPool: [],
    isAcceleratedRound: false,
    activeSet: 'BALANCED_SHUFFLE',
    currentIndex: 0,
    currentBidCr: roundCr(finalPool[0]?.basePriceCr ?? 0.2),
    highestBidderId: null,
    skippedByFranchiseIds: [],
    skippedSetByFranchiseIds: [],
    secondsRemaining: mode.bidTimerSeconds,
    soldLog: [],
    status: 'SET_PREVIEW',
  };

  return { franchises: nextFranchises, auctionState, error: null };
}

export function startNextCareerSeasonSchedule(
  franchises: Franchise[],
  config: RoomConfig,
): { fixtures: MatchFixture[]; teamLineups: Record<string, MatchLineup> } {
  const mode = resolveModeSpec(config);
  const fixtures = generateLeagueSchedule(
    franchises,
    mode.id === 'FREESTYLE' ? mode.minMatchesPerTeam : config.matchesPerTeam,
    Boolean(mode.isTestFormat),
  );
  return { fixtures, teamLineups: {} };
}

export interface CareerSnapshot {
  career: CareerState;
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  fixtures: MatchFixture[];
  teamLineups: Record<string, MatchLineup>;
  difficulty: DifficultyLevel;
  savedAtIso: string;
}

export function saveCareerSnapshot(
  snapshot: CareerSnapshot,
  storage: Pick<Storage, 'setItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(CAREER_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCareerSnapshot(
  storage: Pick<Storage, 'getItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): CareerSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerSnapshot;
    if (!parsed?.career || !parsed?.franchises || !parsed?.config) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearCareerSnapshot(
  storage: Pick<Storage, 'removeItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.removeItem(CAREER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function appendCareerYearArchive(
  career: CareerState,
  archive: CareerYearArchive,
): CareerState {
  const withoutYear = career.completedCycles.filter((c) => c.year !== archive.year);
  return {
    ...career,
    completedCycles: [...withoutYear, archive].sort((a, b) => a.year - b.year),
  };
}
