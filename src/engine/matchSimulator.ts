import { getRequiredBowlersCount } from './auctionEngine';
import {
  calculateBatterBaseScore,
  calculateBowlerBaseScore,
  countAbilityTaggedPlayers,
  DeliveryOutcome,
  EnginePlayerInput,
  getPlayerRankProfile,
  MatchDeliveryContext,
  normalizeDifficulty,
  resolveDelivery,
  resolveMatchPhase,
} from './ballResolutionEngine';
import {
  BallOutcomeEvent,
  BattingLine,
  BowlingLine,
  DeliveryType,
  DifficultyLevel,
  FixtureStage,
  Franchise,
  GameModeSpec,
  InningsState,
  ManOfTheMatchAward,
  MatchFixture,
  MatchLineup,
  OverSummary,
  PitchProfile,
  Player,
  ShotIntent,
  SuperOverState,
} from './types';

function scorePlayerForPitchLineup(
  player: Player,
  pitch?: PitchProfile,
): number {
  const rankMeta = getPlayerRankProfile(player);
  const roleWeight =
    player.role === 'BOWL'
      ? 40
      : player.role === 'AR'
        ? 34
        : player.role === 'WK'
          ? 24
          : 22;
  let score = roleWeight + rankMeta.ovr * 0.75 + player.basePriceCr * 1.4;

  if (pitch) {
    const title = rankMeta.rankTitle.toLowerCase();
    const isSpin = player.bowlingStyle === 'SPIN';
    const isPace = !isSpin && (player.role === 'BOWL' || player.role === 'AR');

    if (pitch.spinTurn >= 68) {
      if (isSpin) score += 16;
      if (
        title.includes('spin assassin') ||
        title.includes('strike rotator') ||
        title.includes('mr. 360') ||
        title.includes('mystic')
      ) {
        score += 10;
      }
      if (isPace && !title.includes('yorker') && !title.includes('death')) {
        score -= 4;
      }
    }
    if (pitch.paceBounce >= 72) {
      if (isPace) score += 16;
      if (
        title.includes('pace punisher') ||
        title.includes('swing phantom') ||
        title.includes('speed demon') ||
        title.includes('the anchor')
      ) {
        score += 10;
      }
      if (isSpin) score -= 4;
    }
    if (pitch.battingFlatness >= 78) {
      const batBase = calculateBatterBaseScore(player).BatBase;
      score += (batBase - 55) * 0.25;
      if (
        title.includes('big hitter') ||
        title.includes('early sun') ||
        title.includes('blaze opener') ||
        title.includes('hitman') ||
        title.includes('universe boss')
      ) {
        score += 9;
      }
    }
  }
  return score;
}

export function autoSelectLineup(
  franchise: Franchise,
  mode: GameModeSpec,
  pitch?: PitchProfile,
  difficulty?: DifficultyLevel,
): MatchLineup {
  const squad = franchise.squad.map((s) => s.player);
  const maxOvs = mode.maxOverseasPlaying;
  const targetSize = mode.playingCount;
  const requiredBowlers = getRequiredBowlersCount(mode);

  const sorted = [...squad].sort((a, b) => {
    const ovrDiff = (b.ovr ?? 70) - (a.ovr ?? 70);
    return (
      ovrDiff ||
      scorePlayerForPitchLineup(b, pitch) - scorePlayerForPitchLineup(a, pitch) ||
      b.basePriceCr - a.basePriceCr
    );
  });

  const playing: Player[] = [];
  let ovsCount = 0;

  const pushPlayer = (p: Player) => {
    playing.push(p);
    if (p.isOverseas) ovsCount++;
  };

  // 0. Season Captain is permanently locked into Starting Lineup
  const captain = franchise.captainId
    ? squad.find((p) => p.id === franchise.captainId)
    : undefined;
  if (captain) {
    pushPlayer(captain);
  }

  // 1. Pick 1 Wicketkeeper if captain is not already a WK
  if (!playing.some((p) => p.role === 'WK')) {
    const firstWk =
      sorted.find(
        (p) =>
          p.role === 'WK' &&
          !playing.some((x) => x.id === p.id) &&
          (!p.isOverseas || ovsCount < maxOvs),
      ) ?? sorted.find((p) => p.role === 'WK');
    if (firstWk) {
      pushPlayer(firstWk);
    }
  }

  // 2. Prefer bowlers first tactically for pitch balance (no ability-tag restriction)
  const nonWkPool = sorted.filter((p) => p.role !== 'WK');
  const bowlerFirstPool = [...nonWkPool].sort((a, b) => {
    const bw = (r: Player['role']) => (r === 'BOWL' ? 3 : r === 'AR' ? 2 : 1);
    return (
      bw(b.role) - bw(a.role) ||
      scorePlayerForPitchLineup(b, pitch) - scorePlayerForPitchLineup(a, pitch)
    );
  });
  for (const p of bowlerFirstPool) {
    if (playing.length >= targetSize) break;
    if (playing.filter((x) => x.role !== 'WK').length >= requiredBowlers) break;
    if (playing.some((x) => x.id === p.id)) continue;
    if (p.isOverseas && ovsCount >= maxOvs) continue;
    pushPlayer(p);
  }

  // 3. Fill remaining playing slots respecting overseas cap only
  for (const p of [...nonWkPool, ...sorted]) {
    if (playing.length >= targetSize) break;
    if (playing.some((x) => x.id === p.id)) continue;
    if (p.isOverseas && ovsCount >= maxOvs) continue;
    pushPlayer(p);
  }

  // Fallback if overseas cap prevented filling
  for (const p of squad) {
    if (playing.length >= targetSize) break;
    if (!playing.some((x) => x.id === p.id)) {
      pushPlayer(p);
    }
  }

  // Order playing lineup sensibly for batting positions (#1..#N)
  const orderedPlaying = [...playing].sort((a, b) => {
    const batRank = (r: Player['role']) =>
      r === 'BAT' ? 4 : r === 'WK' ? 3 : r === 'AR' ? 2 : 1;
    return (
      batRank(b.role) - batRank(a.role) ||
      calculateBatterBaseScore(b).BatBase - calculateBatterBaseScore(a).BatBase ||
      b.basePriceCr - a.basePriceCr
    );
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

export interface ResolvedTournamentXI {
  lineup: MatchLineup;
  source: 'SAVED' | 'AUTO_FALLBACK';
}

/**
 * Resolves the permanent tournament Playing XI for a franchise.
 * Reuses `franchise.savedTournamentXI` if it remains valid against the current
 * squad (exact playing count, all IDs owned, WK >= 1, overseas cap, and locked
 * season captain). Otherwise generates a smart highest-OVR fallback XI.
 */
export function resolveTournamentXI(
  franchise: Franchise,
  mode: GameModeSpec,
  pitch?: PitchProfile,
  difficulty?: DifficultyLevel,
): ResolvedTournamentXI {
  const saved = franchise.savedTournamentXI;
  const squad = franchise.squad.map((s) => s.player);
  const squadById = new Map(squad.map((p) => [p.id, p]));

  if (saved && Array.isArray(saved.playingIds)) {
    const uniqueIds = Array.from(new Set(saved.playingIds));
    const hasExactCount = uniqueIds.length === mode.playingCount;
    const allInSquad = uniqueIds.every((id) => squadById.has(id));

    if (hasExactCount && allInSquad) {
      const playingPlayers = uniqueIds
        .map((id) => squadById.get(id)!)
        .filter(Boolean);
      const ovsCount = playingPlayers.filter((p) => p.isOverseas).length;
      const captainValid =
        !franchise.captainId ||
        !squadById.has(franchise.captainId) ||
        uniqueIds.includes(franchise.captainId);
      const hasWk = playingPlayers.some((p) => p.role === 'WK');

      if (ovsCount <= mode.maxOverseasPlaying && captainValid && hasWk) {
        const designatedWkId =
          saved.designatedWkId &&
          uniqueIds.includes(saved.designatedWkId) &&
          squadById.get(saved.designatedWkId)?.role === 'WK'
            ? saved.designatedWkId
            : (playingPlayers.find((p) => p.role === 'WK')?.id ?? null);

        const benchIds = squad
          .map((p) => p.id)
          .filter((id) => !uniqueIds.includes(id));
        const validNamedSubs = (saved.namedSubIds ?? [])
          .filter((id) => benchIds.includes(id))
          .slice(0, mode.maxNamedSubs);
        const resolvedSubs =
          validNamedSubs.length > 0
            ? validNamedSubs
            : benchIds.slice(0, mode.maxNamedSubs);
        const primaryImpactId =
          saved.primaryImpactId && resolvedSubs.includes(saved.primaryImpactId)
            ? saved.primaryImpactId
            : (resolvedSubs[0] ?? benchIds[0] ?? null);

        return {
          source: 'SAVED',
          lineup: {
            franchiseId: franchise.id,
            playingIds: uniqueIds,
            designatedWkId,
            namedSubIds: resolvedSubs,
            primaryImpactId,
          },
        };
      }
    }
  }

  return {
    source: 'AUTO_FALLBACK',
    lineup: autoSelectLineup(franchise, mode, pitch, difficulty),
  };
}

/**
 * Pure helper to move an item inside a batting order array from `fromIndex`
 * to `toIndex`, returning a new array without mutating the input.
 */
export function reorderBattingOrderByIndex(
  ids: string[],
  fromIndex: number,
  toIndex: number,
): string[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex >= ids.length ||
    fromIndex === toIndex
  ) {
    return ids;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export interface LineupValidationResult {
  valid: boolean;
  error: string | null;
  tacticalWarning: string | null;
  nonWkCount: number;
  specialistBowlersCount: number;
  requiredBowlers: number;
  abilityTagCount: number;
  maxAbilityTags: number;
}

export function validateLineupSelection(
  playingPlayers: Player[],
  mode: GameModeSpec,
  designatedWkId: string | null,
  captainId?: string | null,
  difficulty?: DifficultyLevel,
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
  const abilityTagCount = countAbilityTaggedPlayers(playingPlayers);
  const maxAbilityTags = playingPlayers.length;

  if (captainId && !playingPlayers.some((p) => p.id === captainId)) {
    return {
      valid: false,
      error: 'Permanent Season Captain is locked and must remain in Starting lineup.',
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
      abilityTagCount,
      maxAbilityTags,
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
      abilityTagCount,
      maxAbilityTags,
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
      abilityTagCount,
      maxAbilityTags,
    };
  }
  if (!designatedWk || designatedWk.role !== 'WK') {
    return {
      valid: false,
      error: 'Assign at least 1 specialist Wicketkeeper (WK) in your Starting lineup.',
      tacticalWarning: null,
      nonWkCount: nonWkPlayers.length,
      specialistBowlersCount,
      requiredBowlers,
      abilityTagCount,
      maxAbilityTags,
    };
  }

  const tacticalWarning =
    nonWkPlayers.length < requiredBowlers
      ? `Only ${nonWkPlayers.length} non-WK players selected (${requiredBowlers} recommended at ${mode.maxOversPerBowler} ov max).`
      : specialistBowlersCount < requiredBowlers
        ? `Only ${specialistBowlersCount} specialist BOWL/AR in XI (need ${requiredBowlers} bowlers at ${mode.maxOversPerBowler} ov max) — batters will have to bowl overs.`
        : null;

  return {
    valid: true,
    error: null,
    tacticalWarning,
    nonWkCount: nonWkPlayers.length,
    specialistBowlersCount,
    requiredBowlers,
    abilityTagCount,
    maxAbilityTags,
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
  const difficulty = normalizeDifficulty(options?.difficulty);
  const bowlingFranchise = options?.bowlingFranchise;
  const pitch = options?.pitch;

  if (eligible.length > 0) {
    if (difficulty !== 'CASUAL' && bowlingFranchise) {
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
          const pitchBias = isSpin
            ? (pitch.spinMultiplier - 1) * 2 + 1 + (pitch.spinTurn - 50) * 0.008
            : (pitch.paceMultiplier - 1) * 2 + 1 + (pitch.paceBounce - 50) * 0.008;
          tacticalScore *= Math.max(0.75, pitchBias);
        }
        if (phase === 'PP' && isPace) tacticalScore += 14;
        if (phase === 'PP' && (ab.includes('powerplay') || ab.includes('swing'))) {
          tacticalScore += 16;
        }
        if (phase === 'MID' && isSpin) tacticalScore += 16;
        if (
          phase === 'DEATH' &&
          (ab.includes('death') || ab.includes('yorker') || line.role === 'BOWL')
        ) {
          tacticalScore += 18;
        }

        const remainingBalls = innings.maxOversPerBowler * 6 - line.oversBalls;
        tacticalScore += remainingBalls * 0.4;

        if (line.oversBalls >= 6) {
          const todayEcon = line.runsConceded / (line.oversBalls / 6);
          if (todayEcon > 10.5 && line.wickets === 0) tacticalScore -= 12;
        }
        return difficulty === 'PRO' ? tacticalScore * 0.75 : tacticalScore;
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

/**
 * Moves an eligible unbatted batter directly to `targetEligibleIndex` within
 * the sequence of eligible unbatted slots. Currently at-crease, dismissed, and
 * subbed-out batters stay strictly locked in their exact card positions.
 */
export function reorderUnbattedBatterToSlot(
  innings: InningsState,
  playerId: string,
  targetEligibleIndex: number,
): InningsState {
  const isUnbattedEligible = (line: BattingLine, idx: number) =>
    idx !== innings.strikerIndex &&
    idx !== innings.nonStrikerIndex &&
    !line.out &&
    !line.subbedOut &&
    line.balls === 0;

  const eligibleCardIndices: number[] = [];
  innings.battingCard.forEach((b, idx) => {
    if (isUnbattedEligible(b, idx)) {
      eligibleCardIndices.push(idx);
    }
  });

  const fromEligibleIdx = eligibleCardIndices.findIndex(
    (cardIdx) => innings.battingCard[cardIdx].playerId === playerId,
  );
  if (
    fromEligibleIdx < 0 ||
    targetEligibleIndex < 0 ||
    targetEligibleIndex >= eligibleCardIndices.length ||
    fromEligibleIdx === targetEligibleIndex
  ) {
    return innings;
  }

  const eligibleBatters = eligibleCardIndices.map((cardIdx) => ({
    ...innings.battingCard[cardIdx],
  }));
  const [moved] = eligibleBatters.splice(fromEligibleIdx, 1);
  eligibleBatters.splice(targetEligibleIndex, 0, moved);

  const nextCard = innings.battingCard.map((b) => ({ ...b }));
  eligibleCardIndices.forEach((cardIdx, idx) => {
    nextCard[cardIdx] = eligibleBatters[idx];
  });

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

export interface InteractiveBallOptions {
  shotIntent?: ShotIntent;
  deliveryType?: DeliveryType;
  timingQuality?: number;
  superHitActive?: boolean;
  overrideOutcome?: DeliveryOutcome;
  dismissalTextOverride?: string;
  skipWideCheck?: boolean;
  forceNoBall?: boolean;
  speedZone?: 'SLOW' | 'OPTIMAL' | 'OVERCOOK';
  fixtureStage?: FixtureStage;
}

export function isKnockoutStage(stage?: FixtureStage): boolean {
  return (
    stage === 'QUALIFIER_1' ||
    stage === 'ELIMINATOR' ||
    stage === 'QUALIFIER_2' ||
    stage === 'FINAL'
  );
}

export function computeNoBallProbability(
  bowler: Player | undefined,
  interactive?: InteractiveBallOptions,
): number {
  if (interactive?.forceNoBall) return 1;
  if (interactive?.skipWideCheck || interactive?.overrideOutcome) return 0;
  const isSpin = bowler?.bowlingStyle === 'SPIN';
  if (isSpin) {
    // Rare spinner front-foot fault (~0.9%)
    return 0.009;
  }
  // Fast bowler overstepping / high full-toss risk
  let prob = 0.022;
  if (interactive?.speedZone === 'OVERCOOK') {
    prob += 0.098; // Pushing speedometer into red zone strongly spikes overstepping!
  }
  if (
    interactive?.deliveryType === 'YORKER' ||
    interactive?.deliveryType === 'BOUNCER'
  ) {
    prob += 0.032; // High full-toss / waist-high bouncer risk
  }
  const eCtrl = bowler?.hiddenEngine.economyControl ?? 0.65;
  return Math.max(0.008, Math.min(0.18, prob - (eCtrl - 0.65) * 0.018));
}

export function canBatterUseSuperHit(
  innings: InningsState,
  playerId: string,
): boolean {
  if ((innings.superHitUsedIds ?? []).includes(playerId)) return false;
  const line = innings.battingCard.find((b) => b.playerId === playerId);
  if (!line || line.out) return false;
  const boundaries =
    innings.batterBoundaries?.[playerId] ?? line.fours + line.sixes;
  return boundaries >= 2 || line.runs >= 15;
}

export interface InteractiveDeliveryPreview {
  isWide: boolean;
  isNoBall?: boolean;
  outcome: DeliveryOutcome;
}

export function previewInteractiveDeliveryResolution(
  innings: InningsState,
  inningsNumber: 1 | 2 | 3 | 4,
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  targetRuns: number | null,
  rng: () => number = Math.random,
  pitch?: PitchProfile,
  difficulty: DifficultyLevel = 'NORMAL',
  userFranchiseId?: string | null,
  interactive?: InteractiveBallOptions,
): InteractiveDeliveryPreview {
  const strikerLine = innings.battingCard[innings.strikerIndex];
  const bowlerLine = innings.bowlingCard[innings.currentBowlerIndex];
  const batter = getPlayerById(battingFranchise, strikerLine.playerId);
  const bowler = getPlayerById(bowlingFranchise, bowlerLine.playerId);

  const eCtrl = bowler?.hiddenEngine.economyControl ?? 0.65;
  const wideProb = interactive?.skipWideCheck || interactive?.forceNoBall
    ? 0
    : Math.max(0.012, 0.036 - eCtrl * 0.02);
  const noBallProb = computeNoBallProbability(bowler, interactive);
  const roll = rng();

  if (interactive?.forceNoBall || (roll >= wideProb && roll < wideProb + noBallProb)) {
    return { isWide: false, isNoBall: true, outcome: '1' };
  }
  if (roll < wideProb) {
    return { isWide: true, isNoBall: false, outcome: '1' };
  }

  let partnershipRuns = 0;
  for (const ev of innings.events) {
    if (ev.isWicket) break;
    partnershipRuns += ev.runs;
  }

  let consecutiveWickets = 0;
  for (const ev of innings.events) {
    if (ev.isExtra) continue;
    if (ev.isWicket) consecutiveWickets++;
    else break;
  }

  let consecutiveSixes = 0;
  for (const ev of innings.events) {
    if (ev.isExtra || ev.batterName !== strikerLine.name) continue;
    if (ev.isBoundarySix) consecutiveSixes++;
    else break;
  }

  const ballsRemaining = Math.max(1, innings.maxOvers * 6 - innings.ballsBowled);
  const requiredRunRate =
    targetRuns !== null
      ? Math.max(0, targetRuns - innings.runs) / (ballsRemaining / 6)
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

  const strikerSetMeter = innings.batterSetMeters?.[strikerLine.playerId] ?? 20;
  const requestedSuperHit =
    Boolean(interactive?.superHitActive) ||
    interactive?.shotIntent === 'SUPER_HIT';
  const superHitEligible = canBatterUseSuperHit(innings, strikerLine.playerId);
  const superHitActive = requestedSuperHit && superHitEligible;
  const resolvedShotIntent: ShotIntent | undefined =
    interactive?.shotIntent === 'SUPER_HIT' && !superHitActive
      ? 'SIX'
      : interactive?.shotIntent;

  const matchContext: MatchDeliveryContext = {
    overNumber: Math.floor(innings.ballsBowled / 6) + 1,
    ballInOver: (innings.ballsBowled % 6) + 1,
    maxOvers: innings.maxOvers,
    inningsNumber,
    slot: innings.strikerIndex + 1,
    ballsFaced: strikerLine.balls,
    teamWickets: innings.wickets,
    requiredRunRate,
    partnershipRuns,
    dotsInCurrentOver: innings.currentOverBalls.filter((b) => b === '0').length,
    consecutiveWickets,
    consecutiveSixes,
    pitchType: pitch?.pitchType ?? 'BALANCED',
    pitch,
    difficulty,
    aiAdvantageSide,
    shotIntent: resolvedShotIntent,
    deliveryType: interactive?.deliveryType,
    batterSetMeter: strikerSetMeter,
    timingQuality: interactive?.timingQuality,
    superHitActive,
    batFormFactor: battingFranchise.seasonalFormFactor ?? 1.0,
    bowlFormFactor: bowlingFranchise.seasonalFormFactor ?? 1.0,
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

  const nonExtraBase = Math.min(0.95, wideProb + noBallProb);
  const adjRoll =
    nonExtraBase > 0 ? Math.max(0, (roll - nonExtraBase) / (1 - nonExtraBase)) : roll;
  const resolution = resolveDelivery(
    resolvedStriker,
    resolvedBowler,
    matchContext,
    () => adjRoll,
  );

  let finalOutcome = resolution.outcome;
  // Lock out bowler dismissals on Free Hit deliveries (only run-out allowed later)
  if (innings.freeHitActive && finalOutcome === 'W') {
    finalOutcome = adjRoll > 0.55 ? '1' : '0';
  }

  return {
    isWide: false,
    isNoBall: false,
    outcome: finalOutcome,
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
  interactive?: InteractiveBallOptions,
): InningsState {
  if (isInningsComplete(innings, targetRuns)) {
    return innings;
  }

  const startingFreshOver =
    innings.ballsBowled % 6 === 0 &&
    !innings.currentOverBalls.some((b) => b === 'WD' || b === 'NB');

  let next: InningsState = {
    ...innings,
    battingCard: innings.battingCard.map((b) => ({ ...b })),
    bowlingCard: innings.bowlingCard.map((b) => ({ ...b })),
    currentOverBalls: startingFreshOver ? [] : [...innings.currentOverBalls],
    currentOverWicketTexts: [...innings.currentOverWicketTexts],
    overSummaries: [...innings.overSummaries],
    events: [...innings.events],
    batterSetMeters: { ...(innings.batterSetMeters ?? {}) },
    batterBoundaries: { ...(innings.batterBoundaries ?? {}) },
    superHitUsedIds: [...(innings.superHitUsedIds ?? [])],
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

  const wideProb = interactive?.skipWideCheck || interactive?.overrideOutcome || interactive?.forceNoBall
    ? 0
    : Math.max(0.012, 0.036 - eCtrl * 0.02);
  const noBallProb = computeNoBallProbability(bowler, interactive);
  const roll = rng();

  if (interactive?.forceNoBall || (roll >= wideProb && roll < wideProb + noBallProb)) {
    const isPace = bowler?.bowlingStyle !== 'SPIN';
    const nbReason =
      interactive?.speedZone === 'OVERCOOK'
        ? 'overstepped pushing max pace'
        : isPace && interactive?.deliveryType === 'BOUNCER'
          ? 'high full-toss / waist-height fault'
          : isPace
            ? 'front-foot overstep'
            : 'rare spinner front-foot fault';
    next.runs += 1;
    bowlerLine.runsConceded += 1;
    next.currentOverRuns += 1;
    next.currentOverBalls.push('NB');
    next.partnershipRuns = prevPartnershipRuns + 1;
    next.partnershipBalls = prevPartnershipBalls;
    next.freeHitActive = true;

    const overDisplay = Math.floor(next.ballsBowled / 6);
    const ballInOver = (next.ballsBowled % 6) + 1;
    const commentary = `NO BALL! ${bowlerLine.name} (${nbReason}) — +1 extra run & FREE HIT next ball!`;

    const event: BallOutcomeEvent = {
      innings: inningsNumber,
      overNumber: overDisplay,
      ballInOver,
      runs: 1,
      isWicket: false,
      isBoundaryFour: false,
      isBoundarySix: false,
      isExtra: true,
      isNoBall: true,
      isFreeHit: true,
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

  if (roll < wideProb) {
    next.runs += 1;
    bowlerLine.runsConceded += 1;
    next.currentOverRuns += 1;
    next.currentOverBalls.push('WD');
    next.partnershipRuns = prevPartnershipRuns + 1;
    next.partnershipBalls = prevPartnershipBalls;
    // Note: freeHitActive stays true if the Free Hit ball itself was a Wide!

    const overDisplay = Math.floor(next.ballsBowled / 6);
    const ballInOver = (next.ballsBowled % 6) + 1;
    const commentary = `WIDE! ${bowlerLine.name} strays down the leg side, 1 extra run.${next.freeHitActive ? ' FREE HIT remains!' : ''}`;

    const event: BallOutcomeEvent = {
      innings: inningsNumber,
      overNumber: overDisplay,
      ballInOver,
      runs: 1,
      isWicket: false,
      isBoundaryFour: false,
      isBoundarySix: false,
      isExtra: true,
      isFreeHit: Boolean(next.freeHitActive),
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

  const strikerSetMeter = next.batterSetMeters?.[strikerLine.playerId] ?? 20;
  const requestedSuperHit =
    Boolean(interactive?.superHitActive) ||
    interactive?.shotIntent === 'SUPER_HIT';
  const superHitEligible = canBatterUseSuperHit(next, strikerLine.playerId);
  const superHitActive = requestedSuperHit && superHitEligible;
  const resolvedShotIntent: ShotIntent | undefined =
    interactive?.shotIntent === 'SUPER_HIT' && !superHitActive
      ? 'SIX'
      : interactive?.shotIntent;

  if (superHitActive && !next.superHitUsedIds!.includes(strikerLine.playerId)) {
    next.superHitUsedIds!.push(strikerLine.playerId);
  }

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
    shotIntent: resolvedShotIntent,
    deliveryType: interactive?.deliveryType,
    batterSetMeter: strikerSetMeter,
    timingQuality: interactive?.timingQuality,
    superHitActive,
    batFormFactor: battingFranchise.seasonalFormFactor ?? 1.0,
    bowlFormFactor: bowlingFranchise.seasonalFormFactor ?? 1.0,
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

  const wasFreeHit = Boolean(next.freeHitActive);
  const nonExtraBase = Math.min(0.95, wideProb + noBallProb);
  const adjRoll =
    nonExtraBase > 0 ? Math.max(0, (roll - nonExtraBase) / (1 - nonExtraBase)) : roll;
  const resolution = resolveDelivery(
    resolvedStriker,
    resolvedBowler,
    matchContext,
    () => adjRoll,
  );

  let effectiveOutcome: DeliveryOutcome =
    interactive?.overrideOutcome ?? resolution.outcome;

  // High-thrill Knockout & Final close-finish clutch tie tension:
  // When within 2-4 runs entering the final 2 balls, clutch yorker/fielding variance
  // increases dramatic Super Over ties relative to league matches.
  if (
    !interactive?.overrideOutcome &&
    inningsNumber === 2 &&
    targetRuns !== null &&
    isKnockoutStage(interactive?.fixtureStage) &&
    ballsRemaining <= 2
  ) {
    const runsNeededNow = targetRuns - next.runs; // runs needed to WIN (runsNeededNow - 1 to TIE)
    const runsToTie = runsNeededNow - 1;
    if (runsToTie >= 0 && runsToTie <= 4) {
      const clutchRoll = rng();
      if (ballsRemaining === 1 && runsToTie <= 4 && clutchRoll < 0.36) {
        effectiveOutcome = String(runsToTie) as DeliveryOutcome;
      } else if (ballsRemaining === 2 && runsToTie >= 1 && runsToTie <= 4 && clutchRoll < 0.24) {
        const half = Math.max(0, Math.min(2, Math.floor(runsToTie / 2)));
        effectiveOutcome = String(half) as DeliveryOutcome;
      }
    }
  }

  // Free Hit rule: lock out all bowler dismissals (only Run-Out remains valid!)
  const customDismissalPre = interactive?.dismissalTextOverride;
  const isCustomRunOut = Boolean(customDismissalPre?.toLowerCase().includes('run out'));
  let savedByFreeHit = false;
  if (wasFreeHit && effectiveOutcome === 'W' && !isCustomRunOut) {
    savedByFreeHit = true;
    effectiveOutcome = adjRoll > 0.45 ? '1' : '0';
  }
  // Free Hit loft/confidence bonus on non-override legal hits
  if (wasFreeHit && !interactive?.overrideOutcome && effectiveOutcome === '0' && resolvedShotIntent === 'SIX' && adjRoll > 0.52) {
    effectiveOutcome = '4';
  }

  let runs = 0;
  let isWicket = false;
  let isFour = false;
  let isSix = false;
  let ballSymbol = '0';
  let commentary = '';

  if (effectiveOutcome === 'W') {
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
    const customDismissal = interactive?.dismissalTextOverride;
    const isRunOut = Boolean(customDismissal?.toLowerCase().includes('run out'));
    let dismissalText = customDismissal ?? `b ${bowlerLine.name}`;
    if (!customDismissal) {
      const dRoll = rng();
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
    }
    strikerLine.out = true;
    strikerLine.balls += 1;
    strikerLine.dismissalText = dismissalText;
    if (!isRunOut) {
      bowlerLine.wickets += 1;
    }
    next.wickets += 1;
    commentary = isRunOut
      ? `RUN OUT! Direct hit catches ${strikerLine.name} short for ${strikerLine.runs} (${strikerLine.balls})!`
      : `OUT! ${bowlerLine.name} strikes! ${strikerLine.name} departs for ${strikerLine.runs} (${strikerLine.balls}).`;
  } else if (effectiveOutcome === '6') {
    runs = 6;
    isSix = true;
    ballSymbol = '6';
    strikerLine.sixes += 1;
    strikerLine.runs += 6;
    strikerLine.balls += 1;
    bowlerLine.sixesConceded = (bowlerLine.sixesConceded ?? 0) + 1;
    commentary = superHitActive
      ? `SUPER HIT MAXIMUM! ${strikerLine.name} unleashes a golden rocket off ${bowlerLine.name} for 6!`
      : `MAXIMUM! ${strikerLine.name} launches ${bowlerLine.name} deep into the stands for 6!`;
  } else if (effectiveOutcome === '4') {
    runs = 4;
    isFour = true;
    ballSymbol = '4';
    strikerLine.fours += 1;
    strikerLine.runs += 4;
    strikerLine.balls += 1;
    bowlerLine.foursConceded = (bowlerLine.foursConceded ?? 0) + 1;
    commentary = superHitActive
      ? `SUPER HIT FOUR! ${strikerLine.name} blisters ${bowlerLine.name} to the fence!`
      : `FOUR! Crisp timing from ${strikerLine.name}, pierces the gap off ${bowlerLine.name}.`;
  } else if (effectiveOutcome === '0') {
    runs = 0;
    ballSymbol = '0';
    strikerLine.balls += 1;
    bowlerLine.dotsBowled = (bowlerLine.dotsBowled ?? 0) + 1;
    commentary =
      resolvedShotIntent === 'DEFEND'
        ? `Solid defensive block by ${strikerLine.name} (+Confidence).`
        : `Dot ball. Tight line from ${bowlerLine.name}, ${strikerLine.name} defends.`;
  } else {
    runs = Number(effectiveOutcome);
    ballSymbol = effectiveOutcome;
    strikerLine.runs += runs;
    strikerLine.balls += 1;
    commentary = `${runs} run${runs > 1 ? 's' : ''}. ${strikerLine.name} rotates strike against ${bowlerLine.name}.`;
  }
  if (savedByFreeHit) {
    commentary = `SAVED BY FREE HIT! ${bowlerLine.name} cannot dismiss ${strikerLine.name} (only run-out valid). ${runs > 0 ? `+${runs} run.` : 'Dot ball.'}`;
  }
  // Consume Free Hit cleanly after a legal ball is bowled
  next.freeHitActive = false;

  // Track striker Set / Confidence Meter & boundaries for Super Hit unlock
  if (!isWicket) {
    const meterGain =
      resolvedShotIntent === 'DEFEND'
        ? 18
        : isFour || isSix
          ? 14
          : runs > 0
            ? 8
            : 4;
    next.batterSetMeters![strikerLine.playerId] = Math.min(
      100,
      strikerSetMeter + meterGain,
    );
    if (isFour || isSix) {
      next.batterBoundaries![strikerLine.playerId] =
        (next.batterBoundaries![strikerLine.playerId] ?? 0) + 1;
    }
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
    isFreeHit: wasFreeHit,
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
  fixtureStage?: FixtureStage,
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
      fixtureStage ? { fixtureStage } : undefined,
    );
  }
  return curr;
}

export function computeMatchResult(
  home: Franchise,
  away: Franchise,
  innings1: InningsState,
  innings2: InningsState,
  superOver?: SuperOverState | null,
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
  if (superOver?.winnerId) {
    const soWinner = superOver.winnerId === firstTeam.id ? firstTeam : secondTeam;
    return {
      winnerId: soWinner.id,
      resultSummary:
        superOver.summaryText ||
        `Match Tied (${soWinner.shortCode} won Super Over${superOver.tieCount > 1 ? ` #${superOver.tieCount}` : ''})`,
    };
  }
  return {
    winnerId: firstTeam.id,
    resultSummary: `Match Tied (${firstTeam.shortCode} wins Super Over tiebreak)`,
  };
}

export function isTiedWhiteBallMatch(
  innings1: InningsState,
  innings2: InningsState,
  isTestMatch = false,
): boolean {
  if (isTestMatch) return false;
  return (
    isInningsComplete(innings1, null) &&
    isInningsComplete(innings2, innings1.runs + 1) &&
    innings1.runs === innings2.runs
  );
}

export function pickDefaultSuperOverParticipants(
  franchise: Franchise,
  lineup: MatchLineup,
): { batIds: string[]; bowlerId: string } {
  const xi = lineup.playingIds
    .map((id) => getPlayerById(franchise, id))
    .filter((p): p is Player => Boolean(p));
  const pool = xi.length > 0 ? xi : franchise.squad.map((s) => s.player);

  const batSorted = [...pool].sort((a, b) => {
    const roleBonus = (p: Player) =>
      p.role === 'BAT' ? 12 : p.role === 'AR' ? 9 : p.role === 'WK' ? 8 : -20;
    return (
      roleBonus(b) +
      calculateBatterBaseScore(b).BatBase -
      (roleBonus(a) + calculateBatterBaseScore(a).BatBase)
    );
  });
  const batIds = batSorted.slice(0, 3).map((p) => p.id);

  const nonWkBowlers = pool.filter(
    (p) => p.id !== lineup.designatedWkId && p.role !== 'WK',
  );
  const bowlSorted = [...(nonWkBowlers.length > 0 ? nonWkBowlers : pool)].sort(
    (a, b) => {
      const rw = (r: Player['role']) => (r === 'BOWL' ? 20 : r === 'AR' ? 12 : 0);
      return (
        rw(b.role) +
        calculateBowlerBaseScore(b).BowlBase -
        (rw(a.role) + calculateBowlerBaseScore(a).BowlBase)
      );
    },
  );
  const bowlerId = bowlSorted[0]?.id ?? pool[0]?.id ?? '';

  return { batIds, bowlerId };
}

export function createSuperOverInnings(
  battingFranchise: Franchise,
  bowlingFranchise: Franchise,
  batterIds: string[],
  bowlerId: string,
): InningsState {
  const batPlayers = batterIds
    .slice(0, 3)
    .map((id) => getPlayerById(battingFranchise, id))
    .filter((p): p is Player => Boolean(p));
  const fallbackBatters = battingFranchise.squad
    .map((s) => s.player)
    .filter((p) => !batPlayers.some((x) => x.id === p.id));
  while (batPlayers.length < 2 && fallbackBatters.length > 0) {
    batPlayers.push(fallbackBatters.shift()!);
  }

  const bowlerPlayer =
    getPlayerById(bowlingFranchise, bowlerId) ??
    bowlingFranchise.squad.find((s) => s.player.role !== 'WK')?.player ??
    bowlingFranchise.squad[0]?.player;

  const wkPlayer = bowlingFranchise.squad.find(
    (s) => s.player.role === 'WK' && s.player.id !== bowlerPlayer?.id,
  )?.player;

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

  const bowlingCard: BowlingLine[] = [];
  if (bowlerPlayer) {
    bowlingCard.push({
      playerId: bowlerPlayer.id,
      name: bowlerPlayer.name,
      role: bowlerPlayer.role,
      isOverseas: bowlerPlayer.isOverseas,
      isDesignatedWk: false,
      oversBalls: 0,
      maidens: 0,
      dotsBowled: 0,
      runsConceded: 0,
      wickets: 0,
      foursConceded: 0,
      sixesConceded: 0,
      catches: 0,
      stumpings: 0,
    });
  }
  if (wkPlayer) {
    bowlingCard.push({
      playerId: wkPlayer.id,
      name: wkPlayer.name,
      role: wkPlayer.role,
      isOverseas: wkPlayer.isOverseas,
      isDesignatedWk: true,
      oversBalls: 0,
      maidens: 0,
      dotsBowled: 0,
      runsConceded: 0,
      wickets: 0,
      foursConceded: 0,
      sixesConceded: 0,
      catches: 0,
      stumpings: 0,
    });
  }

  return {
    battingFranchiseId: battingFranchise.id,
    bowlingFranchiseId: bowlingFranchise.id,
    designatedWkId: wkPlayer?.id ?? null,
    lastBowlerId: null,
    runs: 0,
    wickets: 0,
    ballsBowled: 0,
    maxOvers: 1,
    maxOversPerBowler: 1,
    maxWickets: Math.min(2, Math.max(1, battingCard.length - 1)),
    battingCard,
    bowlingCard,
    strikerIndex: 0,
    nonStrikerIndex: battingCard.length > 1 ? 1 : 0,
    currentBowlerIndex: 0,
    impactSubUsed: true,
    impactSubInId: null,
    impactSubInName: null,
    impactSubOutId: null,
    impactSubOutName: null,
    bowlingImpactSubUsed: true,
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
    batterSetMeters: {},
    batterBoundaries: {},
    superHitUsedIds: [],
  };
}

export function createSuperOverSetup(
  firstInningsBatTeam: Franchise,
  secondInningsBatTeam: Franchise,
  firstInningsLineup: MatchLineup,
  secondInningsLineup: MatchLineup,
  tieCount = 1,
): SuperOverState {
  // In standard Super Over rules, the team chasing in the main match bats first.
  const soTeam1 = secondInningsBatTeam;
  const soTeam2 = firstInningsBatTeam;
  const soLineup1 = secondInningsLineup;
  const soLineup2 = firstInningsLineup;

  const p1 = pickDefaultSuperOverParticipants(soTeam1, soLineup1);
  const p2 = pickDefaultSuperOverParticipants(soTeam2, soLineup2);

  return {
    phase: 'SETUP',
    firstBattingTeamId: soTeam1.id,
    secondBattingTeamId: soTeam2.id,
    team1BatIds: p1.batIds,
    team1BowlerId: p1.bowlerId,
    team2BatIds: p2.batIds,
    team2BowlerId: p2.bowlerId,
    innings1: null,
    innings2: null,
    winnerId: null,
    tieCount,
    summaryText: `Super Over${tieCount > 1 ? ` #${tieCount}` : ''} ready! Select 3 batters and 1 bowler.`,
  };
}

export function startSuperOverPlay(
  superOver: SuperOverState,
  franchises: Franchise[],
  overrides?: Partial<
    Pick<
      SuperOverState,
      'team1BatIds' | 'team1BowlerId' | 'team2BatIds' | 'team2BowlerId'
    >
  >,
): SuperOverState {
  const soTeam1 = franchises.find((f) => f.id === superOver.firstBattingTeamId);
  const soTeam2 = franchises.find((f) => f.id === superOver.secondBattingTeamId);
  if (!soTeam1 || !soTeam2) return superOver;

  const team1BatIds = overrides?.team1BatIds ?? superOver.team1BatIds;
  const team1BowlerId = overrides?.team1BowlerId ?? superOver.team1BowlerId;
  const team2BatIds = overrides?.team2BatIds ?? superOver.team2BatIds;
  const team2BowlerId = overrides?.team2BowlerId ?? superOver.team2BowlerId;

  const inn1 = createSuperOverInnings(
    soTeam1,
    soTeam2,
    team1BatIds,
    team2BowlerId,
  );

  return {
    ...superOver,
    team1BatIds,
    team1BowlerId,
    team2BatIds,
    team2BowlerId,
    phase: 'INNINGS_1',
    innings1: inn1,
    innings2: null,
    winnerId: null,
    summaryText: `Super Over${superOver.tieCount > 1 ? ` #${superOver.tieCount}` : ''}: ${soTeam1.shortCode} batting first.`,
  };
}

export function simulateSuperOverBall(
  superOver: SuperOverState,
  franchises: Franchise[],
  pitch?: PitchProfile,
  difficulty: DifficultyLevel = 'PRO',
  userFranchiseId?: string | null,
  interactive?: InteractiveBallOptions,
  rng: () => number = Math.random,
): SuperOverState {
  const soTeam1 = franchises.find((f) => f.id === superOver.firstBattingTeamId);
  const soTeam2 = franchises.find((f) => f.id === superOver.secondBattingTeamId);
  if (!soTeam1 || !soTeam2) return superOver;

  if (superOver.phase === 'SETUP') {
    return startSuperOverPlay(superOver, franchises);
  }

  if (superOver.phase === 'INNINGS_1') {
    const inn1 =
      superOver.innings1 ??
      createSuperOverInnings(
        soTeam1,
        soTeam2,
        superOver.team1BatIds,
        superOver.team2BowlerId,
      );
    const dummyLineup: MatchLineup = {
      franchiseId: soTeam1.id,
      playingIds: superOver.team1BatIds,
      designatedWkId: null,
      namedSubIds: [],
      primaryImpactId: null,
    };
    const nextInn1 = simulateNextBall(
      inn1,
      1,
      soTeam1,
      soTeam2,
      dummyLineup,
      null,
      rng,
      false,
      pitch,
      difficulty,
      userFranchiseId,
      interactive,
    );
    if (isInningsComplete(nextInn1, null)) {
      const inn2 = createSuperOverInnings(
        soTeam2,
        soTeam1,
        superOver.team2BatIds,
        superOver.team1BowlerId,
      );
      return {
        ...superOver,
        phase: 'INNINGS_2',
        innings1: nextInn1,
        innings2: inn2,
        summaryText: `${soTeam2.shortCode} need ${nextInn1.runs + 1} runs in 6 balls!`,
      };
    }
    return {
      ...superOver,
      innings1: nextInn1,
    };
  }

  if (superOver.phase === 'INNINGS_2' && superOver.innings1) {
    const inn1 = superOver.innings1;
    const inn2 =
      superOver.innings2 ??
      createSuperOverInnings(
        soTeam2,
        soTeam1,
        superOver.team2BatIds,
        superOver.team1BowlerId,
      );
    const target = inn1.runs + 1;
    const dummyLineup: MatchLineup = {
      franchiseId: soTeam2.id,
      playingIds: superOver.team2BatIds,
      designatedWkId: null,
      namedSubIds: [],
      primaryImpactId: null,
    };
    const nextInn2 = simulateNextBall(
      inn2,
      2,
      soTeam2,
      soTeam1,
      dummyLineup,
      target,
      rng,
      false,
      pitch,
      difficulty,
      userFranchiseId,
      interactive,
    );

    if (!isInningsComplete(nextInn2, target)) {
      return {
        ...superOver,
        innings2: nextInn2,
      };
    }

    if (nextInn2.runs > inn1.runs) {
      return {
        ...superOver,
        phase: 'COMPLETE',
        innings2: nextInn2,
        winnerId: soTeam2.id,
        summaryText: `${soTeam2.shortCode} won Super Over (${nextInn2.runs}/${nextInn2.wickets} vs ${inn1.runs}/${inn1.wickets})!`,
      };
    }
    if (inn1.runs > nextInn2.runs) {
      return {
        ...superOver,
        phase: 'COMPLETE',
        innings2: nextInn2,
        winnerId: soTeam1.id,
        summaryText: `${soTeam1.shortCode} won Super Over (${inn1.runs}/${inn1.wickets} vs ${nextInn2.runs}/${nextInn2.wickets})!`,
      };
    }

    // Super Over tied too!
    if (superOver.tieCount < 2) {
      return {
        ...superOver,
        phase: 'SETUP',
        innings1: null,
        innings2: null,
        tieCount: superOver.tieCount + 1,
        summaryText: `Super Over #${superOver.tieCount} TIED (${inn1.runs}-${nextInn2.runs})! Launching Super Over #${superOver.tieCount + 1}!`,
      };
    }

    // Final tiebreak after 2nd Super Over: boundary countback then wickets lost
    const b1 = inn1.battingCard.reduce((a, b) => a + b.fours + b.sixes, 0);
    const b2 = nextInn2.battingCard.reduce((a, b) => a + b.fours + b.sixes, 0);
    const winner =
      b2 > b1 || (b2 === b1 && nextInn2.wickets < inn1.wickets)
        ? soTeam2
        : soTeam1;
    return {
      ...superOver,
      phase: 'COMPLETE',
      innings2: nextInn2,
      winnerId: winner.id,
      summaryText: `${winner.shortCode} won Super Over #${superOver.tieCount} on boundary tiebreak!`,
    };
  }

  return superOver;
}

export function resolveSuperOverInstant(
  firstInningsBatTeam: Franchise,
  secondInningsBatTeam: Franchise,
  firstInningsLineup: MatchLineup,
  secondInningsLineup: MatchLineup,
  pitch?: PitchProfile,
  difficulty: DifficultyLevel = 'PRO',
  rng: () => number = Math.random,
): SuperOverState {
  const franchises = [firstInningsBatTeam, secondInningsBatTeam];
  let so = createSuperOverSetup(
    firstInningsBatTeam,
    secondInningsBatTeam,
    firstInningsLineup,
    secondInningsLineup,
    1,
  );
  let guard = 0;
  while (so.phase !== 'COMPLETE' && guard < 120) {
    if (so.phase === 'SETUP') {
      so = startSuperOverPlay(so, franchises);
    } else {
      so = simulateSuperOverBall(
        so,
        franchises,
        pitch,
        difficulty,
        null,
        undefined,
        rng,
      );
    }
    guard += 1;
  }
  return so;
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

export interface BatterVsBowlerH2H {
  runs: number;
  balls: number;
  wickets: number;
  fours: number;
  sixes: number;
  label: string;
}

export function computeBatterVsBowlerH2H(
  inningsList: Array<InningsState | null | undefined>,
  batterId?: string | null,
  bowlerId?: string | null,
): BatterVsBowlerH2H {
  let runs = 0;
  let balls = 0;
  let wickets = 0;
  let fours = 0;
  let sixes = 0;

  if (batterId && bowlerId) {
    for (const inn of inningsList) {
      if (!inn) continue;
      const batterName = inn.battingCard.find((b) => b.playerId === batterId)?.name;
      const bowlerName = inn.bowlingCard.find((bw) => bw.playerId === bowlerId)?.name;
      if (!batterName || !bowlerName) continue;
      for (const ev of inn.events) {
        if (ev.batterName === batterName && ev.bowlerName === bowlerName) {
          if (!ev.isExtra) balls += 1;
          runs += ev.runs;
          if (ev.isBoundaryFour) fours += 1;
          if (ev.isBoundarySix) sixes += 1;
          if (ev.isWicket) wickets += 1;
        }
      }
    }
  }

  return {
    runs,
    balls,
    wickets,
    fours,
    sixes,
    label: `H2H: ${runs}(${balls}) • ${wickets} Wkt`,
  };
}

export interface FranchiseSeasonH2H {
  played: number;
  teamAWins: number;
  teamBWins: number;
  label: string;
}

export function computeFranchiseSeasonH2H(
  fixtures: MatchFixture[],
  teamAId: string,
  teamACode: string,
  teamBId: string,
  teamBCode: string,
): FranchiseSeasonH2H {
  let played = 0;
  let teamAWins = 0;
  let teamBWins = 0;

  for (const fx of fixtures) {
    if (!fx.completed) continue;
    const matchPair =
      (fx.homeFranchiseId === teamAId && fx.awayFranchiseId === teamBId) ||
      (fx.homeFranchiseId === teamBId && fx.awayFranchiseId === teamAId);
    if (!matchPair) continue;
    played += 1;
    if (fx.winnerId === teamAId) teamAWins += 1;
    else if (fx.winnerId === teamBId) teamBWins += 1;
  }

  return {
    played,
    teamAWins,
    teamBWins,
    label: `${teamACode} ${teamAWins}–${teamBWins} ${teamBCode}`,
  };
}



