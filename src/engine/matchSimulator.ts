import { getRequiredBowlersCount } from './auctionEngine';
import {
  calculateBowlerBaseScore,
  EnginePlayerInput,
  MatchDeliveryContext,
  resolveDelivery,
  resolveMatchPhase,
} from './ballResolutionEngine';
import {
  BallOutcomeEvent,
  BattingLine,
  BowlingLine,
  DifficultyLevel,
  Franchise,
  GameModeSpec,
  InningsState,
  ManOfTheMatchAward,
  MatchLineup,
  OverSummary,
  PitchProfile,
  Player,
} from './types';

export function autoSelectLineup(
  franchise: Franchise,
  mode: GameModeSpec,
): MatchLineup {
  const squad = franchise.squad.map((s) => s.player);
  const maxOvs = mode.maxOverseasPlaying;
  const targetSize = mode.playingCount;
  const requiredBowlers = getRequiredBowlersCount(mode);

  const sorted = [...squad].sort((a, b) => {
    const roleWeight = (r: Player['role']) =>
      r === 'BOWL' ? 4 : r === 'AR' ? 3 : r === 'WK' ? 2 : 1;
    return roleWeight(b.role) - roleWeight(a.role) || b.basePriceCr - a.basePriceCr;
  });

  const playing: Player[] = [];
  let ovsCount = 0;

  // 0. Season Captain is permanently locked into Starting Lineup
  const captain = franchise.captainId
    ? squad.find((p) => p.id === franchise.captainId)
    : undefined;
  if (captain) {
    playing.push(captain);
    if (captain.isOverseas) ovsCount++;
  }

  // 1. Pick exactly 1 Wicketkeeper if captain is not already a WK
  if (!playing.some((p) => p.role === 'WK')) {
    const firstWk =
      sorted.find(
        (p) =>
          p.role === 'WK' &&
          !playing.some((x) => x.id === p.id) &&
          (!p.isOverseas || ovsCount < maxOvs),
      ) ?? sorted.find((p) => p.role === 'WK');
    if (firstWk) {
      playing.push(firstWk);
      if (firstWk.isOverseas) ovsCount++;
    }
  }

  // 2. Ensure at least `requiredBowlers` non-WK players to cover overs at max 3 overs each
  const nonWkPool = sorted.filter((p) => p.role !== 'WK');
  for (const p of nonWkPool) {
    if (playing.length >= targetSize) break;
    if (playing.filter((x) => x.role !== 'WK').length >= requiredBowlers) break;
    if (playing.some((x) => x.id === p.id)) continue;
    if (p.isOverseas && ovsCount >= maxOvs) continue;
    playing.push(p);
    if (p.isOverseas) ovsCount++;
  }

  // 3. Fill remaining playing slots respecting overseas cap (preferring non-WK first)
  for (const p of [...nonWkPool, ...sorted]) {
    if (playing.length >= targetSize) break;
    if (playing.some((x) => x.id === p.id)) continue;
    if (p.isOverseas && ovsCount >= maxOvs) continue;
    playing.push(p);
    if (p.isOverseas) ovsCount++;
  }

  // Fallback if overseas cap prevented filling
  for (const p of squad) {
    if (playing.length >= targetSize) break;
    if (!playing.some((x) => x.id === p.id)) {
      playing.push(p);
    }
  }

  // Order playing lineup sensibly for batting positions (#1..#N)
  const orderedPlaying = [...playing].sort((a, b) => {
    const batRank = (r: Player['role']) =>
      r === 'BAT' ? 4 : r === 'WK' ? 3 : r === 'AR' ? 2 : 1;
    return batRank(b.role) - batRank(a.role) || b.basePriceCr - a.basePriceCr;
  });

  const bench = squad.filter((p) => !orderedPlaying.some((x) => x.id === p.id));
  const namedSubs = bench.slice(0, mode.maxNamedSubs);
  const designatedWkId =
    orderedPlaying.find((p) => p.role === 'WK')?.id ??
    orderedPlaying[0]?.id ??
    null;

  return {
    franchiseId: franchise.id,
    playingIds: orderedPlaying.map((p) => p.id),
    designatedWkId,
    namedSubIds: namedSubs.map((p) => p.id),
    primaryImpactId: namedSubs[0]?.id ?? null,
  };
}

export interface LineupValidationResult {
  valid: boolean;
  error: string | null;
  tacticalWarning: string | null;
  nonWkCount: number;
  specialistBowlersCount: number;
  requiredBowlers: number;
}

export function validateLineupSelection(
  playingPlayers: Player[],
  mode: GameModeSpec,
  designatedWkId: string | null,
  captainId?: string | null,
): LineupValidationResult {
  const requiredBowlers = getRequiredBowlersCount(mode);
  const ovsCount = playingPlayers.filter((p) => p.isOverseas).length;
  const nonWkPlayers = playingPlayers.filter(
    (p) => p.id !== designatedWkId && p.role !== 'WK',
  );
  const specialistBowlersCount = nonWkPlayers.filter(
    (p) => p.role === 'BOWL' || p.role === 'AR',
  ).length;
  const designatedWk = playingPlayers.find((p) => p.id === designatedWkId);

  if (captainId && !playingPlayers.some((p) => p.id === captainId)) {
    return {
      valid: false,
      error: 'Permanent Season Captain is locked and must remain in Starting lineup.',
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
    };
  }

  if (playingPlayers.length !== mode.playingCount) {
    return {
      valid: false,
      error: `Select exactly ${mode.playingCount} players for your Starting lineup.`,
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
    };
  }
  if (ovsCount > mode.maxOverseasPlaying) {
    return {
      valid: false,
      error: `Maximum ${mode.maxOverseasPlaying} overseas players allowed in Starting lineup.`,
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
    };
  }
  if (!designatedWk || designatedWk.role !== 'WK') {
    return {
      valid: false,
      error: 'Assign exactly 1 Wicketkeeper (WK) in your Starting lineup.',
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
    };
  }
  if (nonWkPlayers.length < requiredBowlers) {
    return {
      valid: false,
      error: `Need at least ${requiredBowlers} non-WK players to bowl ${mode.oversPerInnings} overs at max ${mode.maxOversPerBowler} overs each.`,
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
    };
  }

  const tacticalWarning =
    specialistBowlersCount < requiredBowlers
      ? `Only ${specialistBowlersCount} specialist BOWL/AR in XI (need ${requiredBowlers} bowlers at ${mode.maxOversPerBowler} ov max) — batters will have to bowl overs.`
      : null;

  return {
    valid: true,
    error: null,
    tacticalWarning,
    nonWkCount: nonWkPlayers.length,
    specialistBowlersCount,
    requiredBowlers,
  };
}

export function decideBotToss(
  botFranchise: Franchise,
  opponentFranchise: Franchise,
  botLineup: MatchLineup,
): 'BAT' | 'BOWL' {
  const xi = botLineup.playingIds
    .map((id) => botFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  const batStrength =
    xi.reduce(
      (acc, p) =>
        acc +
        p.hiddenEngine.hittingRate * 0.6 +
        p.hiddenEngine.boundaryBias * 0.4,
      0,
    ) / Math.max(1, xi.length);

  const bowlPlayers = xi.filter(
    (p) => p.id !== botLineup.designatedWkId && p.role !== 'WK',
  );
  const bowlStrength =
    bowlPlayers.reduce(
      (acc, p) =>
        acc +
        p.hiddenEngine.wicketAccuracy * 0.5 +
        p.hiddenEngine.economyControl * 0.5,
      0,
    ) / Math.max(1, bowlPlayers.length);

  const oppBatStrength =
    opponentFranchise.squad.reduce(
      (acc, s) => acc + s.player.hiddenEngine.hittingRate,
      0,
    ) / Math.max(1, opponentFranchise.squad.length);

  if (batStrength >= bowlStrength || batStrength >= oppBatStrength) {
    return 'BOWL';
  }
  return 'BAT';
}

export function formatOvers(ballsBowled: number): string {
  const overs = Math.floor(ballsBowled / 6);
  const rem = ballsBowled % 6;
  return `${overs}.${rem}`;
}

export function createInitialInnings(
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  bowlingLineup: MatchLineup,
  mode: GameModeSpec,
): InningsState {
  const seenBat = new Set<string>();
  const batPlayers = battingLineup.playingIds
    .map((id) => battingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => {
      if (!p || seenBat.has(p.id)) return false;
      seenBat.add(p.id);
      return true;
    });

  const seenBowl = new Set<string>();
  const bowlPlayersAll = bowlingLineup.playingIds
    .map((id) => bowlingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => {
      if (!p || seenBowl.has(p.id)) return false;
      seenBowl.add(p.id);
      return true;
    });

  const resolvedDesignatedWkId =
    bowlingLineup.designatedWkId ??
    bowlPlayersAll.find((p) => p.role === 'WK')?.id ??
    null;

  const bowlersOrdered = [...bowlPlayersAll].sort((a, b) => {
    const score = (p: Player) =>
      p.id === resolvedDesignatedWkId || p.role === 'WK'
        ? 0
        : p.role === 'BOWL'
          ? 3
          : p.role === 'AR'
            ? 2
            : 1;
    return score(b) - score(a);
  });

  const battingCard: BattingLine[] = batPlayers.map((p) => ({
    playerId: p.id,
    name: p.name,
    role: p.role,
    isOverseas: p.isOverseas,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissalText: 'not out',
  }));

  const bowlingCard: BowlingLine[] = bowlersOrdered.map((p) => ({
    playerId: p.id,
    name: p.name,
    role: p.role,
    isOverseas: p.isOverseas,
    isDesignatedWk: p.id === resolvedDesignatedWkId || p.role === 'WK',
    oversBalls: 0,
    maidens: 0,
    dotsBowled: 0,
    runsConceded: 0,
    wickets: 0,
    foursConceded: 0,
    sixesConceded: 0,
    catches: 0,
    stumpings: 0,
  }));

  const initialBowlerIdx = Math.max(
    0,
    bowlingCard.findIndex((b) => !b.isDesignatedWk && b.role !== 'WK'),
  );

  return {
    battingFranchiseId: battingFranchise.id,
    bowlingFranchiseId: bowlingFranchise.id,
    designatedWkId: resolvedDesignatedWkId,
    lastBowlerId: null,
    runs: 0,
    wickets: 0,
    ballsBowled: 0,
    maxOvers: mode.oversPerInnings,
    maxOversPerBowler: mode.maxOversPerBowler,
    maxWickets: Math.max(1, battingCard.length - 1),
    battingCard,
    bowlingCard,
    strikerIndex: 0,
    nonStrikerIndex: battingCard.length > 1 ? 1 : 0,
    currentBowlerIndex: initialBowlerIdx,
    impactSubUsed: false,
    impactSubInId: null,
    impactSubInName: null,
    impactSubOutId: null,
    impactSubOutName: null,
    bowlingImpactSubUsed: false,
    bowlingImpactSubInId: null,
    bowlingImpactSubInName: null,
    bowlingImpactSubOutId: null,
    bowlingImpactSubOutName: null,
    currentOverBalls: [],
    currentOverRuns: 0,
    currentOverWickets: 0,
    currentOverFours: 0,
    currentOverSixes: 0,
    currentOverWicketTexts: [],
    overSummaries: [],
    events: [],
    partnershipRuns: 0,
    partnershipBalls: 0,
  };
}

export interface BowlerEligibility {
  bowler: BowlingLine;
  eligible: boolean;
  lockReason: string | null;
}

export function getBowlerEligibility(
  innings: InningsState,
): BowlerEligibility[] {
  const maxBalls = innings.maxOversPerBowler * 6;
  return innings.bowlingCard.map((bw) => {
    if (bw.isDesignatedWk || bw.playerId === innings.designatedWkId || bw.role === 'WK') {
      return { bowler: bw, eligible: false, lockReason: 'WK - Cannot Bowl' };
    }
    if (bw.subbedOut) {
      return { bowler: bw, eligible: false, lockReason: 'Subbed Out' };
    }
    if (bw.oversBalls >= maxBalls) {
      return {
        bowler: bw,
        eligible: false,
        lockReason: `Max ${innings.maxOversPerBowler} Ov`,
      };
    }
    if (innings.lastBowlerId && bw.playerId === innings.lastBowlerId) {
      return { bowler: bw, eligible: false, lockReason: 'Consecutive Over' };
    }
    return { bowler: bw, eligible: true, lockReason: null };
  });
}

export function pickAutoEligibleBowlerIndex(
  innings: InningsState,
  options?: {
    bowlingFranchise?: Franchise;
    difficulty?: DifficultyLevel;
    pitch?: PitchProfile;
  },
): number {
  const list = getBowlerEligibility(innings);
  const eligible = list.filter((x) => x.eligible);
  const difficulty = options?.difficulty ?? 'NORMAL';
  const bowlingFranchise = options?.bowlingFranchise;
  const pitch = options?.pitch;

  if (eligible.length > 0) {
    if (
      (difficulty === 'HARD' || difficulty === 'INDIAN_LEVEL') &&
      bowlingFranchise
    ) {
      const nextOver = Math.floor(innings.ballsBowled / 6) + 1;
      const { phase } = resolveMatchPhase(nextOver, innings.maxOvers);

      const scoreBowler = (line: BowlingLine): number => {
        const player = getPlayerById(bowlingFranchise, line.playerId);
        const roleScore =
          line.role === 'BOWL' ? 40 : line.role === 'AR' ? 24 : -25;
        if (!player) {
          return roleScore - line.oversBalls * 0.5;
        }
        const bowlBase = calculateBowlerBaseScore(player).BowlBase;
        const ab = (player.abilities ?? []).join(' ').toLowerCase();
        const isSpin = player.bowlingStyle === 'SPIN';
        const isPace = !isSpin;

        let tacticalScore = roleScore + bowlBase * 0.65;
        if (pitch) {
          tacticalScore *= isSpin ? pitch.spinMultiplier : pitch.paceMultiplier;
        }
        if (phase === 'PP' && isPace) tacticalScore += 14;
        if (phase === 'PP' && (ab.includes('powerplay') || ab.includes('swing'))) {
          tacticalScore += 16;
        }
        if (phase === 'MID' && isSpin) tacticalScore += 15;
        if (
          phase === 'DEATH' &&
          (ab.includes('death') || ab.includes('yorker') || line.role === 'BOWL')
        ) {
          tacticalScore += 18;
        }

        // Prefer freshest quota in key overs
        const remainingBalls = innings.maxOversPerBowler * 6 - line.oversBalls;
        tacticalScore += remainingBalls * 0.4;

        // Slight penalty if already leaking lots of runs today
        if (line.oversBalls >= 6) {
          const todayEcon = line.runsConceded / (line.oversBalls / 6);
          if (todayEcon > 10.5 && line.wickets === 0) tacticalScore -= 12;
        }
        return tacticalScore;
      };

      const smartSorted = [...eligible].sort(
        (a, b) => scoreBowler(b.bowler) - scoreBowler(a.bowler),
      );
      return innings.bowlingCard.findIndex(
        (b) => b.playerId === smartSorted[0].bowler.playerId,
      );
    }

    const sorted = [...eligible].sort((a, b) => {
      const roleRank = (r: Player['role']) =>
        r === 'BOWL' ? 3 : r === 'AR' ? 2 : 1;
      return (
        roleRank(b.bowler.role) - roleRank(a.bowler.role) ||
        a.bowler.oversBalls - b.bowler.oversBalls
      );
    });
    return innings.bowlingCard.findIndex(
      (b) => b.playerId === sorted[0].bowler.playerId,
    );
  }
  const fallbackIdx = innings.bowlingCard.findIndex(
    (b) =>
      !b.isDesignatedWk &&
      b.role !== 'WK' &&
      !b.subbedOut &&
      b.oversBalls < innings.maxOversPerBowler * 6,
  );
  return fallbackIdx >= 0 ? fallbackIdx : innings.currentBowlerIndex;
}

export function selectNextBowler(
  innings: InningsState,
  bowlerPlayerId: string,
): InningsState {
  const eligibility = getBowlerEligibility(innings).find(
    (x) => x.bowler.playerId === bowlerPlayerId,
  );
  if (!eligibility || !eligibility.eligible) {
    return innings;
  }
  const idx = innings.bowlingCard.findIndex(
    (b) => b.playerId === bowlerPlayerId,
  );
  if (idx < 0) return innings;
  return {
    ...innings,
    currentBowlerIndex: idx,
  };
}

/**
 * Reorders batters who have NOT yet batted (`balls === 0 && !out && !subbedOut`)
 * and are NOT currently at the crease (`strikerIndex` / `nonStrikerIndex`).
 * Swaps cleanly with the nearest eligible unbatted batter in `direction`, keeping
 * crease indices (`strikerIndex`, `nonStrikerIndex`) completely invariant.
 */
export function reorderUnbattedBatter(
  innings: InningsState,
  playerId: string,
  direction: 'UP' | 'DOWN',
): InningsState {
  const isUnbattedEligible = (line: BattingLine, idx: number) =>
    idx !== innings.strikerIndex &&
    idx !== innings.nonStrikerIndex &&
    !line.out &&
    !line.subbedOut &&
    line.balls === 0;

  const currentIdx = innings.battingCard.findIndex(
    (b, idx) => b.playerId === playerId && isUnbattedEligible(b, idx),
  );
  if (currentIdx < 0) return innings;

  let targetIdx = -1;
  if (direction === 'UP') {
    for (let i = currentIdx - 1; i >= 0; i--) {
      if (isUnbattedEligible(innings.battingCard[i], i)) {
        targetIdx = i;
        break;
      }
    }
  } else {
    for (let i = currentIdx + 1; i < innings.battingCard.length; i++) {
      if (isUnbattedEligible(innings.battingCard[i], i)) {
        targetIdx = i;
        break;
      }
    }
  }

  if (targetIdx < 0) return innings;

  const nextCard = innings.battingCard.map((b) => ({ ...b }));
  [nextCard[currentIdx], nextCard[targetIdx]] = [
    nextCard[targetIdx],
    nextCard[currentIdx],
  ];

  return {
    ...innings,
    battingCard: nextCard,
  };
}

function getPlayerById(franchise: Franchise, id: string): Player | undefined {
  return franchise.squad.find((s) => s.player.id === id)?.player;
}

export function isInningsComplete(
  innings: InningsState,
  targetRuns: number | null,
): boolean {
  if (targetRuns !== null && innings.runs >= targetRuns) return true;
  if (innings.wickets >= innings.maxWickets) return true;
  if (innings.ballsBowled >= innings.maxOvers * 6) return true;
  return false;
}

export interface ImpactSwapValidation {
  allowed: boolean;
  reason: string | null;
}

export function validateImpactSubSwap(
  innings: InningsState,
  teamSide: 'BATTING' | 'BOWLING',
  subPlayer: Player,
  replacePlayerId: string,
  teamLineup: MatchLineup,
  teamFranchise: Franchise,
  mode: GameModeSpec,
  matchImpactUsedFranchiseIds: string[] = [],
): ImpactSwapValidation {
  if (
    matchImpactUsedFranchiseIds.includes(teamFranchise.id) ||
    (teamSide === 'BATTING' && innings.impactSubUsed) ||
    (teamSide === 'BOWLING' && innings.bowlingImpactSubUsed)
  ) {
    return {
      allowed: false,
      reason: 'Impact Sub already used by this team in this match.',
    };
  }

  // Exclusion Lock 1: Permanent Season Captain
  if (teamFranchise.captainId && replacePlayerId === teamFranchise.captainId) {
    return {
      allowed: false,
      reason: 'Season Captain is permanently locked and cannot be substituted out.',
    };
  }

  const activeIds =
    teamSide === 'BATTING'
      ? innings.battingCard.filter((b) => !b.subbedOut).map((b) => b.playerId)
      : innings.bowlingCard.filter((b) => !b.subbedOut).map((b) => b.playerId);

  if (activeIds.includes(subPlayer.id)) {
    return {
      allowed: false,
      reason: `${subPlayer.name} is already active in the playing lineup.`,
    };
  }

  const activePlayers = activeIds
    .map((id) => getPlayerById(teamFranchise, id))
    .filter((p): p is Player => Boolean(p));

  const outgoing = activePlayers.find((p) => p.id === replacePlayerId);
  if (!outgoing) {
    return { allowed: false, reason: 'Selected player is not in active lineup.' };
  }

  // Exclusion Lock 2: Designated Wicketkeeper (can only be replaced by another WK)
  const effectiveDesignatedWkId =
    (teamSide === 'BOWLING' ? innings.designatedWkId : null) ??
    teamLineup.designatedWkId;
  if (
    effectiveDesignatedWkId &&
    replacePlayerId === effectiveDesignatedWkId &&
    subPlayer.role !== 'WK'
  ) {
    return {
      allowed: false,
      reason:
        'Designated Wicketkeeper can only be substituted by another Wicketkeeper (WK).',
    };
  }

  // Dual Overseas Match-Day Cap check across currently active players
  const currentOvs = activePlayers.filter((p) => p.isOverseas).length;
  const nextOvs =
    currentOvs - (outgoing.isOverseas ? 1 : 0) + (subPlayer.isOverseas ? 1 : 0);
  if (nextOvs > mode.maxOverseasPlaying) {
    return {
      allowed: false,
      reason: `Swap violates active overseas cap (${mode.maxOverseasPlaying} max).`,
    };
  }

  // Note: Bowlers who have completed their 3-over quota and dismissed/batted batters
  // are explicitly eligible to be subbed out with zero warning or error.
  // Only batters actively batting at the crease (not out) are locked.
  if (teamSide === 'BATTING') {
    const batIdx = innings.battingCard.findIndex(
      (b) => b.playerId === replacePlayerId && !b.subbedOut,
    );
    if (
      batIdx >= 0 &&
      !innings.battingCard[batIdx].out &&
      (batIdx === innings.strikerIndex || batIdx === innings.nonStrikerIndex)
    ) {
      return {
        allowed: false,
        reason: `Cannot replace ${outgoing.name} while actively batting at the crease.`,
      };
    }
  }

  return { allowed: true, reason: null };
}

export function applyInteractiveBattingImpactSub(
  innings: InningsState,
  subPlayer: Player,
  replacePlayerId: string,
): InningsState {
  if (innings.impactSubUsed) return innings;
  const nextCard = innings.battingCard.map((b) => ({ ...b }));
  if (nextCard.some((b) => b.playerId === subPlayer.id && !b.subbedOut)) {
    return innings;
  }

  const outIdx = nextCard.findIndex(
    (b) => b.playerId === replacePlayerId && !b.subbedOut,
  );
  const subOutName = outIdx >= 0 ? nextCard[outIdx].name : 'Bench Slot';

  const newLine: BattingLine = {
    playerId: subPlayer.id,
    name: subPlayer.name,
    role: subPlayer.role,
    isOverseas: subPlayer.isOverseas,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissalText: 'not out',
    isImpactSubIn: true,
  };

  if (outIdx >= 0) {
    if (nextCard[outIdx].balls > 0 || nextCard[outIdx].out) {
      // Preserve dismissed/batted batter's scorecard record while removing them from remaining active roster
      nextCard[outIdx].subbedOut = true;
      nextCard.push(newLine);
    } else {
      nextCard[outIdx] = newLine;
    }
  } else {
    nextCard.push(newLine);
  }

  const overDisplay = Math.floor(innings.ballsBowled / 6);
  const ballDisplay = innings.ballsBowled % 6;
  const subMsg = `IMPACT SUB: ${subPlayer.name} replaces ${subOutName}`;

  const noticeEvent: BallOutcomeEvent = {
    innings: 1,
    overNumber: overDisplay,
    ballInOver: ballDisplay,
    runs: 0,
    isWicket: false,
    isBoundaryFour: false,
    isBoundarySix: false,
    isExtra: false,
    commentary: subMsg,
    batterName: subPlayer.name,
    bowlerName: '',
    impactTriggeredText: subMsg,
  };

  return {
    ...innings,
    battingCard: nextCard,
    impactSubUsed: true,
    impactSubInId: subPlayer.id,
    impactSubInName: subPlayer.name,
    impactSubOutId: replacePlayerId,
    impactSubOutName: subOutName,
    events: [noticeEvent, ...innings.events].slice(0, 120),
  };
}

export function applyInteractiveBowlingImpactSub(
  innings: InningsState,
  subPlayer: Player,
  replacePlayerId: string,
): InningsState {
  if (innings.bowlingImpactSubUsed) return innings;
  const nextBowl = innings.bowlingCard.map((b) => ({ ...b }));
  if (nextBowl.some((b) => b.playerId === subPlayer.id && !b.subbedOut)) {
    return innings;
  }

  const outIdx = nextBowl.findIndex(
    (b) => b.playerId === replacePlayerId && !b.subbedOut,
  );
  const subOutName = outIdx >= 0 ? nextBowl[outIdx].name : 'Fielder';
  const replacingDesignatedWk = Boolean(
    outIdx >= 0 &&
      (nextBowl[outIdx].isDesignatedWk ||
        replacePlayerId === innings.designatedWkId),
  );

  const newBowler: BowlingLine = {
    playerId: subPlayer.id,
    name: subPlayer.name,
    role: subPlayer.role,
    isOverseas: subPlayer.isOverseas,
    isDesignatedWk: replacingDesignatedWk || subPlayer.role === 'WK',
    oversBalls: 0,
    maidens: 0,
    dotsBowled: 0,
    runsConceded: 0,
    wickets: 0,
    foursConceded: 0,
    sixesConceded: 0,
    catches: 0,
    stumpings: 0,
  };

  let insertedIdx = -1;
  if (
    outIdx >= 0 &&
    nextBowl[outIdx].oversBalls === 0 &&
    !nextBowl[outIdx].isDesignatedWk
  ) {
    nextBowl[outIdx] = newBowler;
    insertedIdx = outIdx;
  } else {
    if (outIdx >= 0) {
      nextBowl[outIdx].subbedOut = true;
    }
    nextBowl.push(newBowler);
    insertedIdx = nextBowl.length - 1;
  }

  const nextDesignatedWkId = replacingDesignatedWk
    ? subPlayer.id
    : innings.designatedWkId;

  const overDisplay = Math.floor(innings.ballsBowled / 6);
  const ballDisplay = innings.ballsBowled % 6;
  const subMsg = `BOWLING IMPACT SUB: ${subPlayer.name} replaces ${subOutName}`;

  const noticeEvent: BallOutcomeEvent = {
    innings: 2,
    overNumber: overDisplay,
    ballInOver: ballDisplay,
    runs: 0,
    isWicket: false,
    isBoundaryFour: false,
    isBoundarySix: false,
    isExtra: false,
    commentary: subMsg,
    batterName: '',
    bowlerName: subPlayer.name,
    impactTriggeredText: subMsg,
  };

  const interimInnings: InningsState = {
    ...innings,
    designatedWkId: nextDesignatedWkId,
    bowlingCard: nextBowl,
    bowlingImpactSubUsed: true,
    bowlingImpactSubInId: subPlayer.id,
    bowlingImpactSubInName: subPlayer.name,
    bowlingImpactSubOutId: replacePlayerId,
    bowlingImpactSubOutName: subOutName,
    events: [noticeEvent, ...innings.events].slice(0, 120),
  };

  // If the current selected bowler was replaced, immediately switch currentBowlerIndex to incoming bowler (if eligible) or auto-pick
  if (outIdx === innings.currentBowlerIndex) {
    const canBowlNow =
      !newBowler.isDesignatedWk &&
      newBowler.role !== 'WK' &&
      subPlayer.id !== nextDesignatedWkId &&
      insertedIdx >= 0;
    interimInnings.currentBowlerIndex = canBowlNow
      ? insertedIdx
      : pickAutoEligibleBowlerIndex(interimInnings);
  }

  return interimInnings;
}

export function syncLineupAfterImpactSub(
  lineup: MatchLineup,
  inn: InningsState,
  franchise: Franchise,
): MatchLineup {
  const inId =
    inn.battingFranchiseId === franchise.id
      ? inn.impactSubInId
      : inn.bowlingImpactSubInId;
  const outId =
    inn.battingFranchiseId === franchise.id
      ? inn.impactSubOutId
      : inn.bowlingImpactSubOutId;
  if (!inId || !outId) return lineup;
  const subPlayer = getPlayerById(franchise, inId);
  const nextPlaying = lineup.playingIds.some((id) => id === outId)
    ? lineup.playingIds.map((id) => (id === outId ? inId : id))
    : lineup.playingIds.includes(inId)
      ? lineup.playingIds
      : [...lineup.playingIds, inId];
  const nextDesignatedWkId =
    lineup.designatedWkId === outId && subPlayer?.role === 'WK'
      ? inId
      : lineup.designatedWkId;
  return {
    ...lineup,
    playingIds: nextPlaying,
    designatedWkId: nextDesignatedWkId,
    namedSubIds: lineup.namedSubIds.filter((id) => id !== inId),
  };
}

export function simulateNextBall(
  innings: InningsState,
  inningsNumber: 1 | 2 | 3 | 4,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  targetRuns: number | null,
  rng: () => number = Math.random,
  allowAutoImpact = true,
  pitch?: PitchProfile,
  difficulty: DifficultyLevel = 'NORMAL',
  userFranchiseId?: string | null,
): InningsState {
  if (isInningsComplete(innings, targetRuns)) {
    return innings;
  }

  const startingFreshOver =
    innings.ballsBowled % 6 === 0 &&
    !innings.currentOverBalls.some((b) => b === 'WD');

  let next: InningsState = {
    ...innings,
    battingCard: innings.battingCard.map((b) => ({ ...b })),
    bowlingCard: innings.bowlingCard.map((b) => ({ ...b })),
    currentOverBalls: startingFreshOver ? [] : [...innings.currentOverBalls],
    currentOverWicketTexts: [...innings.currentOverWicketTexts],
    overSummaries: [...innings.overSummaries],
    events: [...innings.events],
  };

  let impactTriggeredText: string | undefined;

  const triggerOverBall = Math.floor(next.maxOvers * 0.7) * 6;
  const collapseThreshold = next.battingCard.length <= 6 ? 3 : 5;
  const subCandidateId =
    battingLineup.primaryImpactId ?? battingLineup.namedSubIds[0] ?? null;

  const shouldTriggerAutoImpact =
    allowAutoImpact &&
    battingFranchise.isBot &&
    !next.impactSubUsed &&
    subCandidateId !== null &&
    (next.ballsBowled >= triggerOverBall || next.wickets >= collapseThreshold);

  if (shouldTriggerAutoImpact && subCandidateId) {
    const impactPlayer = getPlayerById(battingFranchise, subCandidateId);
    const alreadyInCard = impactPlayer
      ? next.battingCard.some((b) => b.playerId === impactPlayer.id && !b.subbedOut)
      : true;
    if (impactPlayer && !alreadyInCard) {
      let outIdx = -1;
      for (let i = next.battingCard.length - 1; i >= 0; i--) {
        const candidateId = next.battingCard[i].playerId;
        const isWkViolation =
          candidateId === battingLineup.designatedWkId &&
          impactPlayer.role !== 'WK';
        if (
          i !== next.strikerIndex &&
          i !== next.nonStrikerIndex &&
          !next.battingCard[i].out &&
          !next.battingCard[i].subbedOut &&
          next.battingCard[i].balls === 0 &&
          candidateId !== battingFranchise.captainId &&
          !isWkViolation
        ) {
          outIdx = i;
          break;
        }
      }
      if (outIdx >= 0) {
        const subOutId = next.battingCard[outIdx].playerId;
        const subOutName = next.battingCard[outIdx].name;
        const newLine: BattingLine = {
          playerId: impactPlayer.id,
          name: impactPlayer.name,
          role: impactPlayer.role,
          isOverseas: impactPlayer.isOverseas,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          out: false,
          dismissalText: 'not out',
          isImpactSubIn: true,
        };
        next.battingCard[outIdx] = newLine;
        next.impactSubUsed = true;
        next.impactSubInId = impactPlayer.id;
        next.impactSubInName = impactPlayer.name;
        next.impactSubOutId = subOutId;
        next.impactSubOutName = subOutName;
        impactTriggeredText = `IMPACT SUB: ${impactPlayer.name} replaces ${subOutName}`;
      }
    }
  }

  const strikerLine = next.battingCard[next.strikerIndex];
  const bowlerLine = next.bowlingCard[next.currentBowlerIndex];
  const batter = getPlayerById(battingFranchise, strikerLine.playerId);
  const bowler = getPlayerById(bowlingFranchise, bowlerLine.playerId);

  const eCtrl = bowler?.hiddenEngine.economyControl ?? 0.65;

  let partnershipRuns = 0;
  let inferredPartnershipBalls = 0;
  for (const ev of next.events) {
    if (ev.isWicket) break;
    partnershipRuns += ev.runs;
    if (!ev.isExtra) inferredPartnershipBalls += 1;
  }
  const prevPartnershipRuns =
    innings.partnershipRuns !== undefined
      ? innings.partnershipRuns
      : partnershipRuns;
  const prevPartnershipBalls =
    innings.partnershipBalls !== undefined
      ? innings.partnershipBalls
      : inferredPartnershipBalls;

  const wideProb = Math.max(0.012, 0.036 - eCtrl * 0.02);
  const roll = rng();

  if (roll < wideProb) {
    next.runs += 1;
    bowlerLine.runsConceded += 1;
    next.currentOverRuns += 1;
    next.currentOverBalls.push('WD');
    next.partnershipRuns = prevPartnershipRuns + 1;
    next.partnershipBalls = prevPartnershipBalls;

    const overDisplay = Math.floor(next.ballsBowled / 6);
    const ballInOver = (next.ballsBowled % 6) + 1;
    const commentary = `WIDE! ${bowlerLine.name} strays down the leg side, 1 extra run.`;

    const event: BallOutcomeEvent = {
      innings: inningsNumber,
      overNumber: overDisplay,
      ballInOver,
      runs: 1,
      isWicket: false,
      isBoundaryFour: false,
      isBoundarySix: false,
      isExtra: true,
      commentary: impactTriggeredText
        ? `${impactTriggeredText} — ${commentary}`
        : commentary,
      batterName: strikerLine.name,
      bowlerName: bowlerLine.name,
      impactTriggeredText,
    };
    next.events = [event, ...next.events].slice(0, 120);
    return next;
  }

  let consecutiveWickets = 0;
  for (const ev of next.events) {
    if (ev.isExtra) continue;
    if (ev.isWicket) consecutiveWickets++;
    else break;
  }

  let consecutiveSixes = 0;
  for (const ev of next.events) {
    if (ev.isExtra || ev.batterName !== strikerLine.name) continue;
    if (ev.isBoundarySix) consecutiveSixes++;
    else break;
  }

  const ballsRemaining = Math.max(1, next.maxOvers * 6 - next.ballsBowled);
  const requiredRunRate =
    targetRuns !== null
      ? Math.max(0, targetRuns - next.runs) / (ballsRemaining / 6)
      : 0;

  const userIsBatting =
    userFranchiseId !== undefined && userFranchiseId !== null
      ? battingFranchise.id === userFranchiseId
      : !battingFranchise.isBot;
  const userIsBowling =
    userFranchiseId !== undefined && userFranchiseId !== null
      ? bowlingFranchise.id === userFranchiseId
      : !bowlingFranchise.isBot;

  const aiAdvantageSide: 'BAT' | 'BOWL' | null =
    battingFranchise.isBot && userIsBowling
      ? 'BAT'
      : bowlingFranchise.isBot && userIsBatting
        ? 'BOWL'
        : null;

  const matchContext: MatchDeliveryContext = {
    overNumber: Math.floor(next.ballsBowled / 6) + 1,
    ballInOver: (next.ballsBowled % 6) + 1,
    maxOvers: next.maxOvers,
    inningsNumber,
    slot: next.strikerIndex + 1,
    ballsFaced: strikerLine.balls,
    teamWickets: next.wickets,
    requiredRunRate,
    partnershipRuns,
    dotsInCurrentOver: next.currentOverBalls.filter((b) => b === '0').length,
    consecutiveWickets,
    consecutiveSixes,
    pitchType: pitch?.pitchType ?? 'BALANCED',
    pitch,
    difficulty,
    aiAdvantageSide,
  };

  const resolvedStriker: EnginePlayerInput = batter ?? {
    id: strikerLine.playerId,
    name: strikerLine.name,
    role: strikerLine.role,
    publicStats: { matches: 20, runs: 300, strikeRate: 120 },
  };
  const resolvedBowler: EnginePlayerInput = bowler ?? {
    id: bowlerLine.playerId,
    name: bowlerLine.name,
    role: bowlerLine.role,
    publicStats: { matches: 20, wickets: 15, economy: 8.5 },
  };

  const adjRoll = Math.max(0, (roll - wideProb) / (1 - wideProb));
  const resolution = resolveDelivery(
    resolvedStriker,
    resolvedBowler,
    matchContext,
    () => adjRoll,
  );

  let runs = 0;
  let isWicket = false;
  let isFour = false;
  let isSix = false;
  let ballSymbol = '0';
  let commentary = '';

  if (resolution.outcome === 'W') {
    isWicket = true;
    ballSymbol = 'W';
    const activeFielders = next.bowlingCard.filter((bw) => !bw.subbedOut);
    const wkFielder = activeFielders.find(
      (bw) => bw.isDesignatedWk || bw.playerId === next.designatedWkId || bw.role === 'WK',
    );
    const otherFielders = activeFielders.filter(
      (bw) =>
        bw.playerId !== bowlerLine.playerId &&
        bw.playerId !== wkFielder?.playerId,
    );
    const dRoll = rng();
    let dismissalText = `b ${bowlerLine.name}`;
    if (dRoll < 0.42 && otherFielders.length > 0) {
      const catcher = otherFielders[Math.floor(rng() * otherFielders.length)];
      catcher.catches = (catcher.catches ?? 0) + 1;
      dismissalText = `c ${catcher.name} b ${bowlerLine.name}`;
    } else if (dRoll < 0.56 && wkFielder && wkFielder.playerId !== bowlerLine.playerId) {
      wkFielder.catches = (wkFielder.catches ?? 0) + 1;
      dismissalText = `c †${wkFielder.name} b ${bowlerLine.name}`;
    } else if (dRoll < 0.64 && wkFielder && wkFielder.playerId !== bowlerLine.playerId) {
      wkFielder.stumpings = (wkFielder.stumpings ?? 0) + 1;
      dismissalText = `st †${wkFielder.name} b ${bowlerLine.name}`;
    } else if (dRoll < 0.74) {
      bowlerLine.catches = (bowlerLine.catches ?? 0) + 1;
      dismissalText = `c & b ${bowlerLine.name}`;
    } else if (dRoll < 0.90) {
      dismissalText = `b ${bowlerLine.name}`;
    } else {
      dismissalText = `lbw b ${bowlerLine.name}`;
    }
    strikerLine.out = true;
    strikerLine.balls += 1;
    strikerLine.dismissalText = dismissalText;
    bowlerLine.wickets += 1;
    next.wickets += 1;
    commentary = `OUT! ${bowlerLine.name} strikes! ${strikerLine.name} departs for ${strikerLine.runs} (${strikerLine.balls}).`;
  } else if (resolution.outcome === '6') {
    runs = 6;
    isSix = true;
    ballSymbol = '6';
    strikerLine.sixes += 1;
    strikerLine.runs += 6;
    strikerLine.balls += 1;
    bowlerLine.sixesConceded = (bowlerLine.sixesConceded ?? 0) + 1;
    commentary = `MAXIMUM! ${strikerLine.name} launches ${bowlerLine.name} deep into the stands for 6!`;
  } else if (resolution.outcome === '4') {
    runs = 4;
    isFour = true;
    ballSymbol = '4';
    strikerLine.fours += 1;
    strikerLine.runs += 4;
    strikerLine.balls += 1;
    bowlerLine.foursConceded = (bowlerLine.foursConceded ?? 0) + 1;
    commentary = `FOUR! Crisp timing from ${strikerLine.name}, pierces the gap off ${bowlerLine.name}.`;
  } else if (resolution.outcome === '0') {
    runs = 0;
    ballSymbol = '0';
    strikerLine.balls += 1;
    bowlerLine.dotsBowled = (bowlerLine.dotsBowled ?? 0) + 1;
    commentary = `Dot ball. Tight line from ${bowlerLine.name}, ${strikerLine.name} defends.`;
  } else {
    runs = Number(resolution.outcome);
    ballSymbol = resolution.outcome;
    strikerLine.runs += runs;
    strikerLine.balls += 1;
    commentary = `${runs} run${runs > 1 ? 's' : ''}. ${strikerLine.name} rotates strike against ${bowlerLine.name}.`;
  }

  next.runs += runs;
  next.ballsBowled += 1;
  bowlerLine.oversBalls += 1;
  bowlerLine.runsConceded += runs;

  next.currentOverRuns += runs;
  if (isWicket) {
    next.currentOverWickets += 1;
    next.currentOverWicketTexts.push(
      `${strikerLine.name} ${strikerLine.runs} (${strikerLine.balls})`,
    );
    next.partnershipRuns = 0;
    next.partnershipBalls = 0;
  } else {
    next.partnershipRuns = prevPartnershipRuns + runs;
    next.partnershipBalls = prevPartnershipBalls + 1;
  }
  if (isFour) next.currentOverFours += 1;
  if (isSix) next.currentOverSixes += 1;

  next.currentOverBalls.push(ballSymbol);

  if (isWicket && next.wickets < next.maxWickets) {
    const nextBatterIdx = next.battingCard.findIndex(
      (b, idx) =>
        !b.out &&
        !b.subbedOut &&
        idx !== next.strikerIndex &&
        idx !== next.nonStrikerIndex,
    );
    if (nextBatterIdx >= 0) {
      next.strikerIndex = nextBatterIdx;
    }
  } else if (runs % 2 === 1) {
    [next.strikerIndex, next.nonStrikerIndex] = [
      next.nonStrikerIndex,
      next.strikerIndex,
    ];
  }

  const completedOverNow = next.ballsBowled % 6 === 0;
  if (completedOverNow) {
    if (next.currentOverRuns === 0) {
      bowlerLine.maidens += 1;
    }

    const completedOverNumber = Math.floor(next.ballsBowled / 6);
    const summary: OverSummary = {
      overNumber: completedOverNumber,
      bowlerId: bowlerLine.playerId,
      bowlerName: bowlerLine.name,
      runs: next.currentOverRuns,
      wickets: next.currentOverWickets,
      fours: next.currentOverFours,
      sixes: next.currentOverSixes,
      wicketDescriptions: [...next.currentOverWicketTexts],
      balls: [...next.currentOverBalls],
    };
    next.overSummaries = [summary, ...next.overSummaries];
    next.lastBowlerId = bowlerLine.playerId;
    next.currentOverBalls = [];
    next.currentOverRuns = 0;
    next.currentOverWickets = 0;
    next.currentOverFours = 0;
    next.currentOverSixes = 0;
    next.currentOverWicketTexts = [];

    [next.strikerIndex, next.nonStrikerIndex] = [
      next.nonStrikerIndex,
      next.strikerIndex,
    ];
    next.currentBowlerIndex = pickAutoEligibleBowlerIndex(next, {
      bowlingFranchise,
      difficulty,
      pitch,
    });
  }

  const overDisplay = Math.floor((next.ballsBowled - 1) / 6);
  const ballInOver = ((next.ballsBowled - 1) % 6) + 1;

  const event: BallOutcomeEvent = {
    innings: inningsNumber,
    overNumber: overDisplay,
    ballInOver,
    runs,
    isWicket,
    isBoundaryFour: isFour,
    isBoundarySix: isSix,
    isExtra: false,
    commentary: impactTriggeredText
      ? `${impactTriggeredText} — ${commentary}`
      : commentary,
    batterName: strikerLine.name,
    bowlerName: bowlerLine.name,
    impactTriggeredText,
  };

  next.events = [event, ...next.events].slice(0, 120);
  return next;
}

export function simulateFullInnings(
  innings: InningsState,
  inningsNumber: 1 | 2 | 3 | 4,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  targetRuns: number | null,
  rng: () => number = Math.random,
  pitch?: PitchProfile,
  difficulty: DifficultyLevel = 'NORMAL',
  userFranchiseId?: string | null,
): InningsState {
  let curr = innings;
  while (!isInningsComplete(curr, targetRuns)) {
    curr = simulateNextBall(
      curr,
      inningsNumber,
      battingFranchise,
      bowlingFranchise,
      battingLineup,
      targetRuns,
      rng,
      true,
      pitch,
      difficulty,
      userFranchiseId,
    );
  }
  return curr;
}

export function computeMatchResult(
  home: Franchise,
  away: Franchise,
  innings1: InningsState,
  innings2: InningsState,
): { winnerId: string | null; resultSummary: string } {
  const firstTeam = innings1.battingFranchiseId === home.id ? home : away;
  const secondTeam = innings2.battingFranchiseId === home.id ? home : away;

  if (innings2.runs > innings1.runs) {
    const wicketsRemaining = Math.max(
      1,
      innings2.maxWickets - innings2.wickets,
    );
    return {
      winnerId: secondTeam.id,
      resultSummary: `${secondTeam.name} won by ${wicketsRemaining} wicket${wicketsRemaining > 1 ? 's' : ''}`,
    };
  }
  if (innings1.runs > innings2.runs) {
    const margin = innings1.runs - innings2.runs;
    return {
      winnerId: firstTeam.id,
      resultSummary: `${firstTeam.name} won by ${margin} run${margin > 1 ? 's' : ''}`,
    };
  }
  return {
    winnerId: firstTeam.id,
    resultSummary: `Match Tied (${firstTeam.shortCode} wins Super Over tiebreak)`,
  };
}

export interface TestMatchLiveStatus {
  firstTeamRuns: number;
  secondTeamRuns: number;
  leadTeamId: string | null;
  leadMargin: number;
  statusText: string;
  fourthInningsTarget: number | null;
}

export function computeTestMatchLiveStatus(
  firstTeam: Franchise,
  secondTeam: Franchise,
  innings1: InningsState,
  innings2?: InningsState | null,
  innings3?: InningsState | null,
  innings4?: InningsState | null,
): TestMatchLiveStatus {
  const firstTeamRuns = innings1.runs + (innings3?.runs ?? 0);
  const secondTeamRuns = (innings2?.runs ?? 0) + (innings4?.runs ?? 0);
  const diff = firstTeamRuns - secondTeamRuns;

  let leadTeamId: string | null = null;
  let leadMargin = 0;
  let statusText = `${firstTeam.shortCode} ${innings1.runs}/${innings1.wickets}`;

  if (!innings2) {
    statusText = `${firstTeam.shortCode} 1st Inn: ${innings1.runs}/${innings1.wickets}`;
  } else if (diff > 0) {
    leadTeamId = firstTeam.id;
    leadMargin = diff;
    statusText = `${firstTeam.shortCode} lead by ${diff} run${diff === 1 ? '' : 's'}`;
  } else if (diff < 0) {
    leadTeamId = secondTeam.id;
    leadMargin = Math.abs(diff);
    statusText = `${secondTeam.shortCode} lead by ${leadMargin} run${leadMargin === 1 ? '' : 's'}`;
  } else {
    statusText = 'Scores level';
  }

  const fourthInningsTarget =
    innings2 && innings3 && firstTeamRuns >= innings2.runs
      ? firstTeamRuns - innings2.runs + 1
      : null;

  return {
    firstTeamRuns,
    secondTeamRuns,
    leadTeamId,
    leadMargin,
    statusText,
    fourthInningsTarget,
  };
}

export function isTestInnings3EndsMatch(
  innings1: InningsState,
  innings2: InningsState,
  innings3: InningsState,
): boolean {
  if (!isInningsComplete(innings3, null)) return false;
  return innings1.runs + innings3.runs < innings2.runs;
}

export function computeTestMatchResult(
  home: Franchise,
  away: Franchise,
  innings1: InningsState,
  innings2: InningsState,
  innings3: InningsState,
  innings4: InningsState | null,
  isKnockout = false,
): { winnerId: string | null; isDraw: boolean; resultSummary: string } {
  const firstTeam = innings1.battingFranchiseId === home.id ? home : away;
  const secondTeam = innings2.battingFranchiseId === home.id ? home : away;

  const firstTotal = innings1.runs + innings3.runs;
  const secondTotal = innings2.runs + (innings4?.runs ?? 0);

  // Ended after Innings 3 (Team A still behind Team B's 1st innings total)
  if (!innings4) {
    if (firstTotal < innings2.runs) {
      if (innings3.wickets >= innings3.maxWickets) {
        const margin = innings2.runs - firstTotal;
        return {
          winnerId: secondTeam.id,
          isDraw: false,
          resultSummary: `${secondTeam.name} won by an innings and ${margin} run${margin > 1 ? 's' : ''}`,
        };
      }
      if (isKnockout) {
        return {
          winnerId: secondTeam.id,
          isDraw: false,
          resultSummary: `Match Drawn (${secondTeam.shortCode} advances on 1st-innings lead)`,
        };
      }
      return {
        winnerId: null,
        isDraw: true,
        resultSummary: `Match Drawn (${secondTeam.shortCode} led by ${innings2.runs - firstTotal})`,
      };
    }
  }

  // Completed or overs exhausted in Innings 4
  if (innings4 && secondTotal > firstTotal) {
    const wicketsRemaining = Math.max(
      1,
      innings4.maxWickets - innings4.wickets,
    );
    return {
      winnerId: secondTeam.id,
      isDraw: false,
      resultSummary: `${secondTeam.name} won by ${wicketsRemaining} wicket${wicketsRemaining > 1 ? 's' : ''}`,
    };
  }

  if (innings4 && innings4.wickets >= innings4.maxWickets) {
    if (firstTotal > secondTotal) {
      const margin = firstTotal - secondTotal;
      return {
        winnerId: firstTeam.id,
        isDraw: false,
        resultSummary: `${firstTeam.name} won by ${margin} run${margin > 1 ? 's' : ''}`,
      };
    }
    if (isKnockout) {
      return {
        winnerId: firstTeam.id,
        isDraw: false,
        resultSummary: `Test Match Tied (${firstTeam.shortCode} advances on tiebreak)`,
      };
    }
    return {
      winnerId: null,
      isDraw: true,
      resultSummary: 'Test Match Tied / Drawn (1 pt each)',
    };
  }

  // Overs expired in Innings 4 without chasing target or taking all wickets
  if (isKnockout) {
    const advTeam =
      firstTotal > secondTotal
        ? firstTeam
        : secondTotal > firstTotal
          ? secondTeam
          : home;
    return {
      winnerId: advTeam.id,
      isDraw: false,
      resultSummary: `Match Drawn (${advTeam.shortCode} advances)`,
    };
  }

  const target = Math.max(1, firstTotal - innings2.runs + 1);
  const runsNeeded = Math.max(0, target - (innings4?.runs ?? 0));
  return {
    winnerId: null,
    isDraw: true,
    resultSummary:
      runsNeeded > 0
        ? `Match Drawn (${secondTeam.shortCode} needed ${runsNeeded} run${runsNeeded === 1 ? '' : 's'})`
        : 'Match Drawn (1 pt each)',
  };
}

export interface PlayerMatchImpactBreakdown {
  playerId: string;
  playerName: string;
  franchiseId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  oversBalls: number;
  runsConceded: number;
  maidens: number;
  catches: number;
  stumpings: number;
  rawImpactPoints: number;
  impactPoints: number;
  isWinningTeam: boolean;
}

export function calculateMatchImpactBreakdown(
  innings1: InningsState,
  innings2: InningsState,
  winnerId: string | null,
  innings3: InningsState | null = null,
  innings4: InningsState | null = null,
): PlayerMatchImpactBreakdown[] {
  const byPlayer = new Map<
    string,
    {
      playerId: string;
      playerName: string;
      franchiseId: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      wickets: number;
      oversBalls: number;
      runsConceded: number;
      maidens: number;
      catches: number;
      stumpings: number;
    }
  >();

  const allInnings = [innings1, innings2, innings3, innings4].filter(
    (inn): inn is InningsState => Boolean(inn),
  );
  for (const inn of allInnings) {
    for (const b of inn.battingCard) {
      const prev = byPlayer.get(b.playerId) ?? {
        playerId: b.playerId,
        playerName: b.name,
        franchiseId: inn.battingFranchiseId,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        oversBalls: 0,
        runsConceded: 0,
        maidens: 0,
        catches: 0,
        stumpings: 0,
      };
      prev.runs += b.runs;
      prev.balls += b.balls;
      prev.fours += b.fours;
      prev.sixes += b.sixes;
      byPlayer.set(b.playerId, prev);
    }

    for (const bw of inn.bowlingCard) {
      const prev = byPlayer.get(bw.playerId) ?? {
        playerId: bw.playerId,
        playerName: bw.name,
        franchiseId: inn.bowlingFranchiseId,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        oversBalls: 0,
        runsConceded: 0,
        maidens: 0,
        catches: 0,
        stumpings: 0,
      };
      prev.wickets += bw.wickets;
      prev.oversBalls += bw.oversBalls;
      prev.runsConceded += bw.runsConceded;
      prev.maidens += bw.maidens;
      prev.catches += bw.catches ?? 0;
      prev.stumpings += bw.stumpings ?? 0;
      byPlayer.set(bw.playerId, prev);
    }
  }

  return Array.from(byPlayer.values()).map((p) => {
    let raw = 0;

    // Batting points: +1/run, +1/four, +2/six, +15 for 50+, +30 for 100+, +10 if SR>=160 with 15+ balls
    raw += p.runs;
    raw += p.fours * 1;
    raw += p.sixes * 2;
    if (p.runs >= 100) {
      raw += 30;
    } else if (p.runs >= 50) {
      raw += 15;
    }
    if (p.balls >= 15 && (p.runs / p.balls) * 100 >= 160) {
      raw += 10;
    }

    // Bowling points: +25/wkt, +15 for 3W haul, +10/maiden, +12 if econ<=6.50 with >=2 overs
    raw += p.wickets * 25;
    if (p.wickets >= 3) {
      raw += 15;
    }
    raw += p.maidens * 10;
    if (p.oversBalls >= 12) {
      const econ = p.runsConceded / (p.oversBalls / 6);
      if (econ <= 6.5) {
        raw += 12;
      }
    }

    // Fielding / WK points: +8 per catch or stumping
    raw += (p.catches + p.stumpings) * 8;

    const isWinningTeam = Boolean(winnerId && p.franchiseId === winnerId);
    const impactPoints =
      Math.round((isWinningTeam ? raw * 1.15 : raw) * 10) / 10;

    return {
      ...p,
      rawImpactPoints: Math.round(raw * 10) / 10,
      impactPoints,
      isWinningTeam,
    };
  });
}

export function computeMatchManOfTheMatch(
  home: Franchise,
  away: Franchise,
  innings1: InningsState,
  innings2: InningsState,
  winnerId: string | null,
  innings3: InningsState | null = null,
  innings4: InningsState | null = null,
): ManOfTheMatchAward | null {
  const breakdown = calculateMatchImpactBreakdown(
    innings1,
    innings2,
    winnerId,
    innings3,
    innings4,
  );
  if (breakdown.length === 0) return null;

  breakdown.sort(
    (a, b) =>
      b.impactPoints - a.impactPoints ||
      (b.isWinningTeam ? 1 : 0) - (a.isWinningTeam ? 1 : 0) ||
      b.rawImpactPoints - a.rawImpactPoints ||
      b.runs + b.wickets * 25 - (a.runs + a.wickets * 25),
  );

  const top = breakdown[0];
  const franchise =
    top.franchiseId === home.id
      ? home
      : top.franchiseId === away.id
        ? away
        : home;

  const boundaryParts: string[] = [];
  if (top.fours > 0) boundaryParts.push(`${top.fours}x4`);
  if (top.sixes > 0) boundaryParts.push(`${top.sixes}x6`);
  const battingFigures =
    top.balls > 0 || top.runs > 0
      ? `${top.runs} (${top.balls})${boundaryParts.length > 0 ? ` • ${boundaryParts.join(', ')}` : ''}`
      : null;

  const bowlingFigures =
    top.oversBalls > 0
      ? `${top.wickets}/${top.runsConceded} (${formatOvers(top.oversBalls)} Ov)${top.maidens > 0 ? ` • ${top.maidens}M` : ''}`
      : null;

  const fieldParts: string[] = [];
  if (top.catches > 0) fieldParts.push(`${top.catches} Ct`);
  if (top.stumpings > 0) fieldParts.push(`${top.stumpings} St`);
  const fieldingFigures = fieldParts.length > 0 ? fieldParts.join(', ') : null;

  const primaryParts = [battingFigures, bowlingFigures, fieldingFigures].filter(
    (s): s is string => Boolean(s),
  );

  return {
    playerId: top.playerId,
    playerName: top.playerName,
    franchiseId: franchise.id,
    franchiseName: franchise.name,
    franchiseShortCode: franchise.shortCode,
    franchiseAccentHex: franchise.accentHex,
    impactPoints: top.impactPoints,
    rawImpactPoints: top.rawImpactPoints,
    isWinningTeam: top.isWinningTeam,
    primaryFigures:
      primaryParts.length > 0 ? primaryParts.join('  •  ') : 'Match Impact',
    battingFigures,
    bowlingFigures,
    fieldingFigures,
  };
}

export interface WormDataPoint {
  over: number;
  runs: number;
  wickets: number;
  wicketFall: boolean;
}

export function computeInningsWormPoints(
  innings: InningsState | null | undefined,
): WormDataPoint[] {
  if (!innings) return [];
  const points: WormDataPoint[] = [
    { over: 0, runs: 0, wickets: 0, wicketFall: false },
  ];
  const orderedOvers = [...innings.overSummaries].sort(
    (a, b) => a.overNumber - b.overNumber,
  );
  let cumRuns = 0;
  let cumWickets = 0;
  let lastOver = 0;

  for (const ov of orderedOvers) {
    cumRuns += ov.runs;
    cumWickets += ov.wickets;
    lastOver = ov.overNumber;
    points.push({
      over: ov.overNumber,
      runs: cumRuns,
      wickets: cumWickets,
      wicketFall: ov.wickets > 0,
    });
  }

  const partialBalls = innings.ballsBowled % 6;
  if (partialBalls > 0 || innings.currentOverBalls.length > 0) {
    const exactOver =
      lastOver + (partialBalls > 0 ? partialBalls / 6 : 0.15);
    points.push({
      over: Number(exactOver.toFixed(2)),
      runs: innings.runs,
      wickets: innings.wickets,
      wicketFall: innings.currentOverWickets > 0,
    });
  }

  return points;
}


