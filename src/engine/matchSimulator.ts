import {
  BallOutcomeEvent,
  BattingLine,
  BowlingLine,
  Franchise,
  GameModeSpec,
  InningsState,
  MatchLineup,
  Player,
} from './types';

export function autoSelectLineup(
  franchise: Franchise,
  mode: GameModeSpec,
): MatchLineup {
  const squad = franchise.squad.map((s) => s.player);
  const maxOvs = mode.maxOverseasPlaying;
  const targetSize = mode.playingCount;

  // Prioritize balanced roles while enforcing overseas cap
  const sorted = [...squad].sort((a, b) => {
    const roleWeight = (r: Player['role']) =>
      r === 'WK' ? 4 : r === 'AR' ? 3 : r === 'BOWL' ? 2 : 1;
    return roleWeight(b.role) - roleWeight(a.role) || b.basePriceCr - a.basePriceCr;
  });

  const playing: Player[] = [];
  let ovsCount = 0;

  // First pass: ensure at least 1 WK and 2 bowlers if possible
  const firstWk = sorted.find(
    (p) => p.role === 'WK' && (!p.isOverseas || ovsCount < maxOvs),
  );
  if (firstWk) {
    playing.push(firstWk);
    if (firstWk.isOverseas) ovsCount++;
  }

  for (const p of sorted) {
    if (playing.length >= targetSize) break;
    if (playing.some((x) => x.id === p.id)) continue;
    if (p.isOverseas && ovsCount >= maxOvs) continue;
    playing.push(p);
    if (p.isOverseas) ovsCount++;
  }

  // Fallback if domestic players were scarce (shouldn't happen due to auction locks)
  for (const p of squad) {
    if (playing.length >= targetSize) break;
    if (!playing.some((x) => x.id === p.id)) {
      playing.push(p);
    }
  }

  const bench = squad.filter((p) => !playing.some((x) => x.id === p.id));
  const impact = bench[0] ?? null;

  return {
    franchiseId: franchise.id,
    playingIds: playing.map((p) => p.id),
    impactPlayerId: impact?.id ?? null,
  };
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
  maxOvers = 20,
): InningsState {
  const batPlayers = battingLineup.playingIds
    .map((id) => battingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  const bowlPlayersAll = bowlingLineup.playingIds
    .map((id) => bowlingFranchise.squad.find((s) => s.player.id === id)?.player)
    .filter((p): p is Player => Boolean(p));

  // Order bowlers: BOWL and AR first
  const bowlers = [...bowlPlayersAll].sort((a, b) => {
    const score = (p: Player) =>
      p.role === 'BOWL' ? 3 : p.role === 'AR' ? 2 : 1;
    return score(b) - score(a);
  });

  // Order batters: BAT & WK first, then AR, then BOWL
  const orderedBatters = [...batPlayers].sort((a, b) => {
    const score = (p: Player) =>
      p.role === 'BAT' ? 4 : p.role === 'WK' ? 3 : p.role === 'AR' ? 2 : 1;
    return score(b) - score(a);
  });

  const battingCard: BattingLine[] = orderedBatters.map((p) => ({
    playerId: p.id,
    name: p.name,
    role: p.role,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissalText: 'not out',
  }));

  const maxBowlers = Math.min(5, bowlers.length);
  const bowlingCard: BowlingLine[] = bowlers.slice(0, maxBowlers).map((p) => ({
    playerId: p.id,
    name: p.name,
    oversBalls: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
  }));

  return {
    battingFranchiseId: battingFranchise.id,
    bowlingFranchiseId: bowlingFranchise.id,
    runs: 0,
    wickets: 0,
    ballsBowled: 0,
    maxOvers,
    maxWickets: Math.max(1, battingCard.length - 1),
    battingCard,
    bowlingCard,
    strikerIndex: 0,
    nonStrikerIndex: battingCard.length > 1 ? 1 : 0,
    currentBowlerIndex: 0,
    impactSubUsed: false,
    impactSubInName: null,
    impactSubOutName: null,
    currentOverBalls: [],
    events: [],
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

/**
 * Simulates a single legal delivery strictly from `hiddenEngine` metrics:
 * hittingRate, boundaryBias, wicketAccuracy, economyControl, fieldingImpact.
 * Automatically triggers the Impact Sub at the 14th over (ballsBowled === 78)
 * or if 5 wickets fall early (or 3 in Blitz 5-a-side).
 */
export function simulateNextBall(
  innings: InningsState,
  inningsNumber: 1 | 2,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  battingLineup: MatchLineup,
  targetRuns: number | null,
  rng: () => number = Math.random,
): InningsState {
  if (isInningsComplete(innings, targetRuns)) {
    return innings;
  }

  let next: InningsState = {
    ...innings,
    battingCard: innings.battingCard.map((b) => ({ ...b })),
    bowlingCard: innings.bowlingCard.map((b) => ({ ...b })),
    currentOverBalls: [...innings.currentOverBalls],
    events: [...innings.events],
  };

  let impactTriggeredText: string | undefined;

  // Impact Sub automatic trigger: 14th over (78 balls) OR early collapse (5 wickets in XI, 3 in Blitz 5-a-side)
  const collapseThreshold = next.battingCard.length <= 6 ? 3 : 5;
  const shouldTriggerImpact =
    !next.impactSubUsed &&
    battingLineup.impactPlayerId !== null &&
    (next.ballsBowled >= 78 || next.wickets >= collapseThreshold);

  if (shouldTriggerImpact && battingLineup.impactPlayerId) {
    const impactPlayer = getPlayerById(battingFranchise, battingLineup.impactPlayerId);
    if (impactPlayer) {
      // Find lowest-scoring unused tailender who hasn't batted yet to swap out (or append if all batted)
      let outIdx = -1;
      for (let i = next.battingCard.length - 1; i >= 0; i--) {
        if (
          i !== next.strikerIndex &&
          i !== next.nonStrikerIndex &&
          !next.battingCard[i].out &&
          next.battingCard[i].balls === 0
        ) {
          outIdx = i;
          break;
        }
      }

      const subOutName =
        outIdx >= 0 ? next.battingCard[outIdx].name : 'Tactical Bench Slot';
      const newLine: BattingLine = {
        playerId: impactPlayer.id,
        name: impactPlayer.name,
        role: impactPlayer.role,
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
      next.impactSubInName = impactPlayer.name;
      next.impactSubOutName = subOutName;
      impactTriggeredText = `IMPACT SUB: ${impactPlayer.name} replaces ${subOutName}`;
    }
  }

  const strikerLine = next.battingCard[next.strikerIndex];
  const bowlerLine = next.bowlingCard[next.currentBowlerIndex];
  const batter = getPlayerById(battingFranchise, strikerLine.playerId);
  const bowler = getPlayerById(bowlingFranchise, bowlerLine.playerId);

  const bHit = batter?.hiddenEngine.hittingRate ?? 0.65;
  const bBound = batter?.hiddenEngine.boundaryBias ?? 0.60;
  const wAcc = bowler?.hiddenEngine.wicketAccuracy ?? 0.65;
  const eCtrl = bowler?.hiddenEngine.economyControl ?? 0.65;

  // Average fielding impact of bowling XI
  const fieldAvg =
    bowlingFranchise.squad.reduce(
      (acc, s) => acc + s.player.hiddenEngine.fieldingImpact,
      0,
    ) / Math.max(1, bowlingFranchise.squad.length);

  const overIndex = Math.floor(next.ballsBowled / 6);
  const isPowerplay = overIndex < 6;
  const isDeath = overIndex >= 15;
  const phaseAggression = isDeath ? 1.24 : isPowerplay ? 1.12 : 0.96;

  // Probability model driven strictly by hiddenEngine metrics (calibrated for realistic T20 scoring)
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
      0.10,
      (0.12 + bHit * 0.13 + bBound * 0.09 - eCtrl * 0.09) * phaseAggression,
    ),
  );

  const sixShare = Math.min(0.55, Math.max(0.22, bBound * 0.55));
  const dotProb = Math.min(
    0.42,
    Math.max(0.15, 0.32 + eCtrl * 0.11 - bHit * 0.11),
  );

  const roll = rng();
  let runs = 0;
  let isWicket = false;
  let isFour = false;
  let isSix = false;
  let ballSymbol = '•';
  let commentary = '';

  if (roll < wicketProb) {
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
  } else if (roll < wicketProb + boundaryProb) {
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
  } else if (roll < wicketProb + boundaryProb + dotProb) {
    runs = 0;
    ballSymbol = '•';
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

  if (next.currentOverBalls.length >= 6) {
    next.currentOverBalls = [ballSymbol];
  } else {
    next.currentOverBalls.push(ballSymbol);
  }

  // Handle wicket next batter
  if (isWicket && next.wickets < next.maxWickets) {
    const nextBatterIdx = next.battingCard.findIndex(
      (b, idx) => !b.out && idx !== next.strikerIndex && idx !== next.nonStrikerIndex,
    );
    if (nextBatterIdx >= 0) {
      next.strikerIndex = nextBatterIdx;
    }
  } else if (runs % 2 === 1) {
    // Rotate strike on odd runs
    [next.strikerIndex, next.nonStrikerIndex] = [
      next.nonStrikerIndex,
      next.strikerIndex,
    ];
  }

  const completedOverNow = next.ballsBowled % 6 === 0;
  if (completedOverNow) {
    [next.strikerIndex, next.nonStrikerIndex] = [
      next.nonStrikerIndex,
      next.strikerIndex,
    ];
    // Pick next bowler different from current bowler, respecting 4-over max in 20 overs
    const nextBowlerIdx = next.bowlingCard.findIndex(
      (b, idx) => idx !== next.currentBowlerIndex && b.oversBalls < 24,
    );
    if (nextBowlerIdx >= 0) {
      next.currentBowlerIndex = nextBowlerIdx;
    } else {
      next.currentBowlerIndex =
        (next.currentBowlerIndex + 1) % next.bowlingCard.length;
    }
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
  const firstTeam =
    innings1.battingFranchiseId === home.id ? home : away;
  const secondTeam =
    innings2.battingFranchiseId === home.id ? home : away;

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
