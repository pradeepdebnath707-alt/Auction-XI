import { getRequiredBowlersCount } from './auctionEngine';
import {
  BallOutcomeEvent,
  BattingLine,
  BowlingLine,
  Franchise,
  GameModeSpec,
  InningsState,
  MatchLineup,
  OverSummary,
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
  // Strictly preserve user-arranged batting order in `battingLineup.playingIds`
  const batPlayers = battingLineup.playingIds
    .map((id) => battingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  const bowlPlayersAll = bowlingLineup.playingIds
    .map((id) => bowlingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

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
    runsConceded: 0,
    wickets: 0,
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
    currentOverBalls: [],
    currentOverRuns: 0,
    currentOverWickets: 0,
    currentOverFours: 0,
    currentOverSixes: 0,
    currentOverWicketTexts: [],
    overSummaries: [],
    events: [],
  };
}

export interface BowlerEligibility {
  bowler: BowlingLine;
  eligible: boolean;
  lockReason: 'WK - Cannot Bowl' | 'Consecutive Over' | 'Max 3 Ov' | 'Subbed Out' | null;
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
      return { bowler: bw, eligible: false, lockReason: 'Max 3 Ov' };
    }
    if (innings.lastBowlerId && bw.playerId === innings.lastBowlerId) {
      return { bowler: bw, eligible: false, lockReason: 'Consecutive Over' };
    }
    return { bowler: bw, eligible: true, lockReason: null };
  });
}

export function pickAutoEligibleBowlerIndex(innings: InningsState): number {
  const list = getBowlerEligibility(innings);
  const eligible = list.filter((x) => x.eligible);
  if (eligible.length > 0) {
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
): ImpactSwapValidation {
  if (innings.impactSubUsed && teamSide === 'BATTING') {
    return { allowed: false, reason: 'Batting Impact Sub already used this innings.' };
  }

  if (teamFranchise.captainId && replacePlayerId === teamFranchise.captainId) {
    return {
      allowed: false,
      reason: 'Season Captain is permanently locked and cannot be substituted out.',
    };
  }

  const activePlayers = teamLineup.playingIds
    .map((id) => getPlayerById(teamFranchise, id))
    .filter((p): p is Player => Boolean(p));

  const outgoing = activePlayers.find((p) => p.id === replacePlayerId);
  if (!outgoing) {
    return { allowed: false, reason: 'Selected player is not in active lineup.' };
  }

  const currentOvs = activePlayers.filter((p) => p.isOverseas).length;
  const nextOvs =
    currentOvs - (outgoing.isOverseas ? 1 : 0) + (subPlayer.isOverseas ? 1 : 0);
  if (nextOvs > mode.maxOverseasPlaying) {
    return {
      allowed: false,
      reason: `Swap violates active overseas cap (${mode.maxOverseasPlaying} max).`,
    };
  }

  if (teamSide === 'BOWLING') {
    const bowlLine = innings.bowlingCard.find((b) => b.playerId === replacePlayerId);
    if (
      bowlLine &&
      bowlLine.oversBalls >= mode.maxOversPerBowler * 6 &&
      subPlayer.role === 'BOWL'
    ) {
      return {
        allowed: false,
        reason: `${outgoing.name} already bowled full ${mode.maxOversPerBowler}-over quota.`,
      };
    }
  } else {
    const batIdx = innings.battingCard.findIndex((b) => b.playerId === replacePlayerId);
    if (batIdx === innings.strikerIndex || batIdx === innings.nonStrikerIndex) {
      return {
        allowed: false,
        reason: `Cannot replace ${outgoing.name} while batting at the crease.`,
      };
    }
    if (batIdx >= 0 && innings.battingCard[batIdx].out) {
      return {
        allowed: false,
        reason: `Cannot replace ${outgoing.name} after they have been dismissed.`,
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
  const outIdx = nextCard.findIndex((b) => b.playerId === replacePlayerId);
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
    nextCard[outIdx] = newLine;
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
  const nextBowl = innings.bowlingCard.map((b) => ({ ...b }));
  const outIdx = nextBowl.findIndex((b) => b.playerId === replacePlayerId);
  const subOutName = outIdx >= 0 ? nextBowl[outIdx].name : 'Fielder';

  const newBowler: BowlingLine = {
    playerId: subPlayer.id,
    name: subPlayer.name,
    role: subPlayer.role,
    isOverseas: subPlayer.isOverseas,
    isDesignatedWk: false,
    oversBalls: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
  };

  if (outIdx >= 0 && nextBowl[outIdx].oversBalls === 0) {
    nextBowl[outIdx] = newBowler;
  } else {
    if (outIdx >= 0) {
      nextBowl[outIdx].subbedOut = true;
    }
    nextBowl.push(newBowler);
  }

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

  return {
    ...innings,
    bowlingCard: nextBowl,
    events: [noticeEvent, ...innings.events].slice(0, 120),
  };
}

export function simulateNextBall(
  innings: InningsState,
  inningsNumber: 1 | 2,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  targetRuns: number | null,
  rng: () => number = Math.random,
  allowAutoImpact = true,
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
    if (impactPlayer) {
      let outIdx = -1;
      for (let i = next.battingCard.length - 1; i >= 0; i--) {
        const candidateId = next.battingCard[i].playerId;
        if (
          i !== next.strikerIndex &&
          i !== next.nonStrikerIndex &&
          !next.battingCard[i].out &&
          next.battingCard[i].balls === 0 &&
          candidateId !== battingFranchise.captainId
        ) {
          outIdx = i;
          break;
        }
      }
      const subOutId = outIdx >= 0 ? next.battingCard[outIdx].playerId : null;
      const subOutName =
        outIdx >= 0 ? next.battingCard[outIdx].name : 'Tactical Bench Slot';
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
      if (outIdx >= 0) {
        next.battingCard[outIdx] = newLine;
      } else {
        next.battingCard.push(newLine);
        next.maxWickets = Math.max(next.maxWickets, next.battingCard.length - 1);
      }
      next.impactSubUsed = true;
      next.impactSubInId = impactPlayer.id;
      next.impactSubInName = impactPlayer.name;
      next.impactSubOutId = subOutId;
      next.impactSubOutName = subOutName;
      impactTriggeredText = `IMPACT SUB: ${impactPlayer.name} replaces ${subOutName}`;
    }
  }

  const strikerLine = next.battingCard[next.strikerIndex];
  const bowlerLine = next.bowlingCard[next.currentBowlerIndex];
  const batter = getPlayerById(battingFranchise, strikerLine.playerId);
  const bowler = getPlayerById(bowlingFranchise, bowlerLine.playerId);

  const bHit = batter?.hiddenEngine.hittingRate ?? 0.65;
  const bBound = batter?.hiddenEngine.boundaryBias ?? 0.6;
  const wAcc = bowler?.hiddenEngine.wicketAccuracy ?? 0.65;
  const eCtrl = bowler?.hiddenEngine.economyControl ?? 0.65;

  const fieldAvg =
    bowlingFranchise.squad.reduce(
      (acc, s) => acc + s.player.hiddenEngine.fieldingImpact,
      0,
    ) / Math.max(1, bowlingFranchise.squad.length);

  const overIndex = Math.floor(next.ballsBowled / 6);
  const powerplayEnd = Math.max(2, Math.floor(next.maxOvers * 0.3));
  const deathStart = Math.max(powerplayEnd + 1, Math.floor(next.maxOvers * 0.75));
  const isPowerplay = overIndex < powerplayEnd;
  const isDeath = overIndex >= deathStart;
  const phaseAggression = isDeath ? 1.24 : isPowerplay ? 1.12 : 0.96;

  // Occasional Wide delivery (does not count as a legal ball)
  const wideProb = Math.max(0.012, 0.036 - eCtrl * 0.02);
  const roll = rng();

  if (roll < wideProb) {
    next.runs += 1;
    bowlerLine.runsConceded += 1;
    next.currentOverRuns += 1;
    next.currentOverBalls.push('WD');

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

  const wicketProb = Math.min(
    0.095,
    Math.max(
      0.018,
      (0.032 + wAcc * 0.028 + fieldAvg * 0.008 - bHit * 0.024) *
        (isDeath ? 1.25 : 1.0),
    ),
  );

  const boundaryProb = Math.min(
    0.34,
    Math.max(
      0.1,
      (0.12 + bHit * 0.13 + bBound * 0.09 - eCtrl * 0.09) * phaseAggression,
    ),
  );

  const sixShare = Math.min(0.55, Math.max(0.22, bBound * 0.55));
  const dotProb = Math.min(
    0.42,
    Math.max(0.15, 0.32 + eCtrl * 0.11 - bHit * 0.11),
  );

  const adjRoll = Math.max(0, (roll - wideProb) / (1 - wideProb));
  let runs = 0;
  let isWicket = false;
  let isFour = false;
  let isSix = false;
  let ballSymbol = '0';
  let commentary = '';

  if (adjRoll < wicketProb) {
    isWicket = true;
    ballSymbol = 'W';
    const dismissals = ['c sub b', 'b', 'lbw b', 'c & b'];
    const kind = dismissals[Math.floor(rng() * dismissals.length)];
    strikerLine.out = true;
    strikerLine.balls += 1;
    strikerLine.dismissalText = `${kind} ${bowlerLine.name}`;
    bowlerLine.wickets += 1;
    next.wickets += 1;
    commentary = `OUT! ${bowlerLine.name} strikes! ${strikerLine.name} departs for ${strikerLine.runs} (${strikerLine.balls}).`;
  } else if (adjRoll < wicketProb + boundaryProb) {
    if (rng() < sixShare) {
      runs = 6;
      isSix = true;
      ballSymbol = '6';
      strikerLine.sixes += 1;
      commentary = `MAXIMUM! ${strikerLine.name} launches ${bowlerLine.name} deep into the stands for 6!`;
    } else {
      runs = 4;
      isFour = true;
      ballSymbol = '4';
      strikerLine.fours += 1;
      commentary = `FOUR! Crisp timing from ${strikerLine.name}, pierces the gap off ${bowlerLine.name}.`;
    }
    strikerLine.runs += runs;
    strikerLine.balls += 1;
  } else if (adjRoll < wicketProb + boundaryProb + dotProb) {
    runs = 0;
    ballSymbol = '0';
    strikerLine.balls += 1;
    commentary = `Dot ball. Tight line from ${bowlerLine.name}, ${strikerLine.name} defends.`;
  } else {
    const rRoll = rng();
    runs = rRoll < 0.72 ? 1 : rRoll < 0.93 ? 2 : 3;
    ballSymbol = String(runs);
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
  }
  if (isFour) next.currentOverFours += 1;
  if (isSix) next.currentOverSixes += 1;

  next.currentOverBalls.push(ballSymbol);

  if (isWicket && next.wickets < next.maxWickets) {
    const nextBatterIdx = next.battingCard.findIndex(
      (b, idx) => !b.out && idx !== next.strikerIndex && idx !== next.nonStrikerIndex,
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
    next.currentBowlerIndex = pickAutoEligibleBowlerIndex(next);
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
  inningsNumber: 1 | 2,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  targetRuns: number | null,
  rng: () => number = Math.random,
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
