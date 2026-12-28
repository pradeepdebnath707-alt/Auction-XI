import { getBowlerTacticalProfile } from './ballResolutionEngine';
import {
  BowlingPlanPreset,
  BowlingPlanPresetId,
  BowlingSelectionMode,
  Franchise,
  InningsState,
  Player,
} from './types';

export function createDefaultBowlingPlans(): BowlingPlanPreset[] {
  return [
    { id: 'plan_1', name: 'Bowling Plan 1', overs: {} },
    { id: 'plan_2', name: 'Bowling Plan 2', overs: {} },
  ];
}

export function getNormalizedBowlingPlans(
  saved?: BowlingPlanPreset[] | null,
): BowlingPlanPreset[] {
  const defaults = createDefaultBowlingPlans();
  if (!saved || saved.length === 0) return defaults;

  return defaults.map((def) => {
    const existing = saved.find((p) => p.id === def.id);
    if (!existing) return def;
    return {
      id: def.id,
      name: existing.name || def.name,
      overs: { ...(existing.overs ?? {}) },
    };
  });
}

export function getActiveBowlingPlan(
  saved: BowlingPlanPreset[] | null | undefined,
  activePlanId: BowlingPlanPresetId | null | undefined,
): BowlingPlanPreset {
  const normalized = getNormalizedBowlingPlans(saved);
  return (
    normalized.find((p) => p.id === (activePlanId ?? 'plan_1')) ?? normalized[0]
  );
}

export function countBowlerPlannedOvers(
  overs: Record<number, string | null>,
  bowlerId: string,
  maxOvers?: number,
): number {
  let count = 0;
  for (const [overStr, assignedId] of Object.entries(overs)) {
    const overNum = Number(overStr);
    if (maxOvers !== undefined && (overNum < 1 || overNum > maxOvers)) continue;
    if (assignedId === bowlerId) count += 1;
  }
  return count;
}

export function getBowlerOverNumbers(
  overs: Record<number, string | null>,
  bowlerId: string,
  maxOvers: number,
): number[] {
  const list: number[] = [];
  for (let over = 1; over <= maxOvers; over++) {
    if (overs[over] === bowlerId) {
      list.push(over);
    }
  }
  return list;
}

export function validateBowlingPlanAssignment(params: {
  overs: Record<number, string | null>;
  overNumber: number;
  bowlerId: string | null;
  maxOvers: number;
  maxOversPerBowler: number;
  playingIds: string[];
  designatedWkId?: string | null;
}): { valid: boolean; reason?: string } {
  const {
    overs,
    overNumber,
    bowlerId,
    maxOvers,
    maxOversPerBowler,
    playingIds,
    designatedWkId,
  } = params;

  if (overNumber < 1 || overNumber > maxOvers) {
    return { valid: false, reason: `Over ${overNumber} is outside format limit (${maxOvers}).` };
  }
  if (!bowlerId) {
    return { valid: true };
  }
  if (!playingIds.includes(bowlerId)) {
    return { valid: false, reason: 'Player is not in the Playing XI.' };
  }
  if (designatedWkId && bowlerId === designatedWkId) {
    return { valid: false, reason: 'Designated Wicketkeeper cannot bowl.' };
  }
  if (overs[overNumber - 1] === bowlerId) {
    return {
      valid: false,
      reason: `Cannot bowl consecutive overs (already assigned Over ${overNumber - 1}).`,
    };
  }
  if (overs[overNumber + 1] === bowlerId) {
    return {
      valid: false,
      reason: `Cannot bowl consecutive overs (already assigned Over ${overNumber + 1}).`,
    };
  }

  let alreadyAssigned = 0;
  for (let ov = 1; ov <= maxOvers; ov++) {
    if (ov !== overNumber && overs[ov] === bowlerId) {
      alreadyAssigned += 1;
    }
  }
  if (alreadyAssigned >= maxOversPerBowler) {
    return {
      valid: false,
      reason: `Max quota reached (${maxOversPerBowler} overs per bowler).`,
    };
  }

  return { valid: true };
}

/**
 * Smartly auto-fills overs 1..maxOvers using eligible XI bowlers, respecting
 * maxOversPerBowler and no-consecutive-overs while preferring specialist bowlers.
 */
export function autoFillBowlingPlan(params: {
  playingPlayers: Player[];
  designatedWkId: string | null;
  maxOvers: number;
  maxOversPerBowler: number;
}): Record<number, string | null> {
  const { playingPlayers, designatedWkId, maxOvers, maxOversPerBowler } = params;

  const eligible = playingPlayers
    .filter((p) => p.id !== designatedWkId)
    .map((p) => {
      const tac = getBowlerTacticalProfile(p);
      const rolePriority =
        p.role === 'BOWL' ? 3 : p.role === 'AR' ? 2 : p.role === 'BAT' ? 1 : 0;
      return {
        player: p,
        isValidBowler: tac.isValidBowler,
        score: rolePriority * 100 + tac.accuracy + (p.ovr ?? 0),
        isPace: tac.bowlingCode === 'RF' || tac.bowlingCode === 'RMF',
      };
    })
    .filter((entry) => entry.isValidBowler)
    .sort((a, b) => b.score - a.score);

  const pool =
    eligible.length >= 2
      ? eligible
      : playingPlayers
          .filter((p) => p.id !== designatedWkId)
          .map((p) => ({
            player: p,
            isValidBowler: true,
            score: p.ovr ?? 40,
            isPace: false,
          }))
          .sort((a, b) => b.score - a.score);

  const overs: Record<number, string | null> = {};
  const counts = new Map<string, number>();

  for (let over = 1; over <= maxOvers; over++) {
    const prevId = overs[over - 1] ?? null;
    const isPowerplayOrDeath = over <= 4 || over >= maxOvers - 3;

    const candidates = pool.filter((c) => {
      if (c.player.id === prevId) return false;
      const used = counts.get(c.player.id) ?? 0;
      return used < maxOversPerBowler;
    });

    if (candidates.length === 0) {
      overs[over] = null;
      continue;
    }

    candidates.sort((a, b) => {
      const usedA = counts.get(a.player.id) ?? 0;
      const usedB = counts.get(b.player.id) ?? 0;
      // Favor pace in powerplay/death, keep workload balanced, then higher bowling score
      const phaseBoostA = isPowerplayOrDeath && a.isPace ? 18 : 0;
      const phaseBoostB = isPowerplayOrDeath && b.isPace ? 18 : 0;
      return (
        usedA - usedB ||
        (b.score + phaseBoostB) - (a.score + phaseBoostA)
      );
    });

    const chosen = candidates[0].player.id;
    overs[over] = chosen;
    counts.set(chosen, (counts.get(chosen) ?? 0) + 1);
  }

  return overs;
}

/**
 * Resolves the scheduled bowler for the upcoming over during live play.
 * Checks XI presence, subbedOut status, designated WK restriction, maxOversPerBowler,
 * and consecutive-over restriction. Returns bowlerId: null with fallbackReason when
 * manual on-ground selection should take over cleanly.
 */
export function resolveScheduledBowlerForOver(params: {
  innings: InningsState;
  mode?: BowlingSelectionMode;
  planOvers?: Record<number, string | null> | null;
  bowlingFranchise?: Franchise | null;
}): { bowlerId: string | null; overNumber: number; fallbackReason?: string } {
  const { innings, mode, planOvers } = params;
  const overNumber = Math.floor(innings.ballsBowled / 6) + 1;

  if (mode !== 'PLAN' || !planOvers) {
    return { bowlerId: null, overNumber, fallbackReason: 'Manual mode active' };
  }

  const assignedId = planOvers[overNumber];
  if (!assignedId) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `No bowler assigned for Over ${overNumber}`,
    };
  }

  const card = innings.bowlingCard.find((bw) => bw.playerId === assignedId);
  if (!card) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `Assigned bowler for Over ${overNumber} is not in Playing XI`,
    };
  }
  if (card.subbedOut) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `${card.name} was subbed out`,
    };
  }
  if (card.isDesignatedWk || card.playerId === innings.designatedWkId) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `${card.name} is the designated Wicketkeeper`,
    };
  }
  if (card.oversBalls >= innings.maxOversPerBowler * 6) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `${card.name} has reached the ${innings.maxOversPerBowler}-over cap`,
    };
  }
  if (innings.lastBowlerId && innings.lastBowlerId === assignedId) {
    return {
      bowlerId: null,
      overNumber,
      fallbackReason: `${card.name} cannot bowl consecutive overs`,
    };
  }

  return { bowlerId: assignedId, overNumber };
}
