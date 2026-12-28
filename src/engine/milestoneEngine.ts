import { formatOvers } from './matchSimulator';
import { InningsState } from './types';

export type DetectedMilestoneKind =
  | 'FIFTY'
  | 'CENTURY'
  | 'THREE_WICKETS'
  | 'FIVE_WICKETS'
  | 'HAT_TRICK'
  | 'TRIPLE_WICKET_BURST'
  | 'MAIDEN_WICKET_OVER';

export interface DetectedMilestone {
  dedupeKey: string;
  kind: DetectedMilestoneKind;
  playerId: string;
  playerName: string;
  headline: string;
  subline: string;
  statLabel: string;
  isWicketMilestone: boolean;
}

/**
 * Pure, testable milestone detector called after each live delivery.
 * Uses `seenKeys` to guarantee every milestone fires at most once per innings
 * while returning ALL newly triggered milestones in priority order so they
 * queue sequentially instead of overwriting one another.
 */
export function detectNewlyTriggeredMilestones(
  next: InningsState,
  inningsNum: number,
  seenKeys: Set<string>,
): DetectedMilestone[] {
  const latest = next.events[0];
  if (!latest) return [];

  const detected: DetectedMilestone[] = [];
  const batterLine = next.battingCard.find((b) => b.name === latest.batterName);
  const bowlerLine = next.bowlingCard.find((bw) => bw.name === latest.bowlerName);

  // 1. Hat-Trick (3 consecutive wicket deliveries by the same bowler)
  const recent3 = next.events.slice(0, 3);
  if (
    recent3.length === 3 &&
    recent3.every((e) => e.isWicket) &&
    recent3[0].bowlerName === recent3[1].bowlerName &&
    recent3[1].bowlerName === recent3[2].bowlerName &&
    bowlerLine
  ) {
    const key = `ht_${inningsNum}_${bowlerLine.playerId}_${next.wickets}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      detected.push({
        dedupeKey: key,
        kind: 'HAT_TRICK',
        playerId: bowlerLine.playerId,
        playerName: bowlerLine.name,
        headline: '3 Wickets in 3 Consecutive Balls!',
        subline: `Electric bowling spell · Over ${latest.overNumber}`,
        statLabel: `${bowlerLine.wickets}/${bowlerLine.runsConceded} (${formatOvers(bowlerLine.oversBalls)})`,
        isWicketMilestone: true,
      });
    }
  }

  // 2. Maiden Wicket Over (0 runs conceded, >= 6 balls, >= 1 wicket)
  const lastOver = next.overSummaries[0];
  if (
    lastOver &&
    lastOver.runs === 0 &&
    lastOver.wickets >= 1 &&
    lastOver.balls.length >= 6
  ) {
    const key = `mwo_${inningsNum}_${lastOver.overNumber}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      const ovBowler = next.bowlingCard.find(
        (bw) => bw.playerId === lastOver.bowlerId || bw.name === lastOver.bowlerName,
      );
      detected.push({
        dedupeKey: key,
        kind: 'MAIDEN_WICKET_OVER',
        playerId: ovBowler?.playerId ?? lastOver.bowlerId,
        playerName: lastOver.bowlerName,
        headline: `Over ${lastOver.overNumber} · 0 Runs, ${lastOver.wickets} Wicket${lastOver.wickets > 1 ? 's' : ''}!`,
        subline: 'Surgical maiden wicket over under pressure',
        statLabel: ovBowler
          ? `${ovBowler.wickets}/${ovBowler.runsConceded} (${formatOvers(ovBowler.oversBalls)})`
          : `${lastOver.wickets}/0 (1.0)`,
        isWicketMilestone: true,
      });
    }
  }

  // 3. Triple Wicket Burst (3+ wickets in a single over)
  const burstWickets =
    lastOver && lastOver.overNumber === latest.overNumber && next.ballsBowled % 6 === 0
      ? lastOver.wickets
      : next.currentOverWickets;
  if (burstWickets >= 3 && bowlerLine) {
    const burstKey = `twb_${inningsNum}_${latest.overNumber}_${bowlerLine.playerId}`;
    if (!seenKeys.has(burstKey)) {
      seenKeys.add(burstKey);
      detected.push({
        dedupeKey: burstKey,
        kind: 'TRIPLE_WICKET_BURST',
        playerId: bowlerLine.playerId,
        playerName: bowlerLine.name,
        headline: `${burstWickets} Wickets in Over ${latest.overNumber}!`,
        subline: 'Devastating triple wicket burst!',
        statLabel: `${bowlerLine.wickets}/${bowlerLine.runsConceded} (${formatOvers(bowlerLine.oversBalls)})`,
        isWicketMilestone: true,
      });
    }
  }

  // 4. 5-Wicket Haul / 3-Wicket Haul
  if (bowlerLine) {
    if (bowlerLine.wickets >= 5) {
      const key = `5w_${inningsNum}_${bowlerLine.playerId}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        detected.push({
          dedupeKey: key,
          kind: 'FIVE_WICKETS',
          playerId: bowlerLine.playerId,
          playerName: bowlerLine.name,
          headline: 'Match-Defining 5-Wicket Haul!',
          subline: `Sensational spell in Over ${latest.overNumber}`,
          statLabel: `${bowlerLine.wickets}/${bowlerLine.runsConceded} (${formatOvers(bowlerLine.oversBalls)})`,
          isWicketMilestone: true,
        });
      }
    } else if (bowlerLine.wickets >= 3) {
      const key = `3w_${inningsNum}_${bowlerLine.playerId}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        detected.push({
          dedupeKey: key,
          kind: 'THREE_WICKETS',
          playerId: bowlerLine.playerId,
          playerName: bowlerLine.name,
          headline: '3-Wicket Haul Unlocked!',
          subline: `Breaking the game wide open · Over ${latest.overNumber}`,
          statLabel: `${bowlerLine.wickets}/${bowlerLine.runsConceded} (${formatOvers(bowlerLine.oversBalls)})`,
          isWicketMilestone: true,
        });
      }
    }
  }

  // 5. Century (100+) / Half-Century (50+)
  if (batterLine) {
    const sr =
      batterLine.balls > 0
        ? Math.round((batterLine.runs / batterLine.balls) * 1000) / 10
        : 0;
    if (batterLine.runs >= 100) {
      const key = `100_${inningsNum}_${batterLine.playerId}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        detected.push({
          dedupeKey: key,
          kind: 'CENTURY',
          playerId: batterLine.playerId,
          playerName: batterLine.name,
          headline: 'Iconic Century!',
          subline: `${batterLine.fours} Fours · ${batterLine.sixes} Sixes · SR ${sr.toFixed(1)}`,
          statLabel: `${batterLine.runs}* (${batterLine.balls})`,
          isWicketMilestone: false,
        });
      }
    } else if (batterLine.runs >= 50) {
      const key = `50_${inningsNum}_${batterLine.playerId}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        detected.push({
          dedupeKey: key,
          kind: 'FIFTY',
          playerId: batterLine.playerId,
          playerName: batterLine.name,
          headline: 'Commanding Half-Century!',
          subline: `${batterLine.fours} Fours · ${batterLine.sixes} Sixes · SR ${sr.toFixed(1)}`,
          statLabel: `${batterLine.runs}* (${batterLine.balls})`,
          isWicketMilestone: false,
        });
      }
    }
  }

  return detected;
}
