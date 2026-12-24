import { DeliveryOutcome } from './ballResolutionEngine';
import { DifficultyLevel, PitchProfile } from './types';

export type DecisionBoardCallKind =
  | 'OUT'
  | 'NOT_OUT'
  | 'FOUR'
  | 'SIX'
  | 'FREE_HIT'
  | 'NO_BALL'
  | 'REVIEW_PENDING'
  | 'MAIDEN_OVER'
  | 'UMPIRES_CALL'
  | 'MILESTONE';

export type MilestoneKind =
  | 'CENTURY'
  | 'HALF_CENTURY'
  | 'HAT_TRICK'
  | 'FIVE_WICKET_HAUL'
  | 'MAIDEN_OVER';

export interface DecisionBoardState {
  id: number;
  kind: DecisionBoardCallKind;
  headline: string;
  subline?: string;
  compliment?: string;
  milestoneKind?: MilestoneKind;
  accent: 'CRIMSON' | 'EMERALD' | 'GOLD' | 'CYAN' | 'AMBER';
  drsTracking?: DrsTrackingStepState | null;
}

export interface DrsOdds {
  outChancePct: number;
  edgeChancePct: number;
  umpiresCallPct: number;
}

export type DrsAppealType = 'LBW' | 'CAUGHT_BEHIND' | 'STUMPED';

export type DrsVerdict = 'OUT' | 'NOT_OUT' | 'UMPIRES_CALL';

export interface DrsAppealState {
  id: number;
  appealType: DrsAppealType;
  batterName: string;
  bowlerName: string;
  onFieldOut: boolean;
  odds: DrsOdds;
  secondsRemaining: number;
  reviewsRemaining: number;
  teamShortCode: string;
  side: 'BATTING' | 'BOWLING';
}

export interface DrsTrackingStepState {
  pitching: 'PENDING' | 'INLINE' | 'OUTSIDE_OFF' | 'OUTSIDE_LEG';
  impact: 'PENDING' | 'INLINE' | 'UMPIRES_CALL' | 'OUTSIDE';
  wickets: 'PENDING' | 'HITTING' | 'UMPIRES_CALL' | 'MISSING';
  ultraEdgeSpike: boolean | null;
  verdict: DrsVerdict | null;
  retainReview: boolean | null;
  stage: 'ULTRAEDGE' | 'PITCHING' | 'IMPACT' | 'WICKETS' | 'VERDICT';
}

export interface DrsResolution {
  appealType: DrsAppealType;
  onFieldOut: boolean;
  pitching: 'INLINE' | 'OUTSIDE_OFF' | 'OUTSIDE_LEG';
  impact: 'INLINE' | 'UMPIRES_CALL' | 'OUTSIDE';
  wickets: 'HITTING' | 'UMPIRES_CALL' | 'MISSING';
  ultraEdgeSpike: boolean;
  verdict: DrsVerdict;
  overturned: boolean;
  retainReview: boolean;
  summaryText: string;
}

export const MAX_DRS_REVIEWS_PER_INNINGS = 2;
export const DRS_TIMER_SECONDS = 15;

export const SIGNATURE_NICKNAMES: Array<{ match: string; nickname: string }> = [
  { match: 'rohit sharma', nickname: 'The Hitman' },
  { match: 'virat kohli', nickname: 'King' },
  { match: 'ab de villiers', nickname: 'Mr. 360' },
  { match: 'ms dhoni', nickname: 'Captain Cool' },
  { match: 'chris gayle', nickname: 'The Universe Boss' },
  { match: 'jasprit bumrah', nickname: 'Boom Boom' },
  { match: 'suryakumar yadav', nickname: 'SKY' },
  { match: 'hardik pandya', nickname: 'Kung Fu Pandya' },
  { match: 'andre russell', nickname: 'Dre Russ' },
  { match: 'sunil narine', nickname: 'The Mystery Magician' },
  { match: 'rashid khan', nickname: 'The Wizard' },
  { match: 'lasith malinga', nickname: 'Slinga' },
  { match: 'david warner', nickname: 'The Bull' },
  { match: 'suresh raina', nickname: 'Chinna Thala' },
  { match: 'ravindra jadeja', nickname: 'Sir Jadeja' },
  { match: 'rishabh pant', nickname: 'Spidey' },
];

export function getPlayerSignatureNickname(playerName?: string | null): string | null {
  if (!playerName) return null;
  const lower = playerName.trim().toLowerCase();
  const found = SIGNATURE_NICKNAMES.find((item) => lower.includes(item.match));
  return found ? found.nickname : null;
}

/**
 * 62 unique situational compliments across Century (16), Half-Century (16),
 * Hat-Trick (8), 5-Wicket Haul (10), and Maiden Over (12).
 */
export const MILESTONE_COMPLIMENTS: Record<MilestoneKind, readonly string[]> = {
  CENTURY: [
    'PURE DESTRUCTION — A Masterclass Century!',
    'King-Sized Century under the stadium lights!',
    'The Hitman Unleashes — Effortless Carnage!',
    'Absolute Cinema! A dazzling hundred under pressure!',
    'Standing Ovation! Pure tournament folklore!',
    'Three figures reached with surgical ruthlessness!',
    'An innings carved in gold — unforgettable ton!',
    'Bat raised to the roar! Total batting domination!',
    'Bowlers left searching for answers — monumental 100!',
    'Ice in the veins, thunder in the blade — century up!',
    'Textbook timing meets raw power — iconic hundred!',
    'Built like a fortress, finished like a storm — 100!',
    'Legacy-defining knock! The scoreboard bows down!',
    'Flawless pacing from ball one to three figures!',
    'Champions rise on nights like this — glorious ton!',
    'Stadium erupts! One of the great franchise centuries!',
  ],
  HALF_CENTURY: [
    'Crucial Fifty! Steady hands under pressure!',
    'Blistering 50! Shifted momentum in one over!',
    'Smart, calculated, lethal — rock-solid half-century!',
    'Clean hitting all around the arc — fifty raised!',
    'Commanding 50! Controlling the tempo effortlessly!',
    'Fearless intent! Putting the bowling attack on notice!',
    'Half-century in style — pure broadcast brilliance!',
    'Crisp drives, clever gaps — vital fifty on the board!',
    'Under tight pressure, this 50 is worth double!',
    'Pure authority at the crease — relentless strokeplay!',
    'Anchor and aggressor combined — textbook 50!',
    'Crowd on its feet! Momentum fully flipped!',
    'Every shot painted cleanly — electric half-century!',
    'Clinical chase mastery — calm and composed 50!',
    'Class shines through when the stakes climb high!',
    'A statement fifty that rewrites the match equation!',
  ],
  HAT_TRICK: [
    'UNBELIEVABLE HAT-TRICK! Three balls, three timbers!',
    'HISTORY MADE! Pure bowling chaos across three deliveries!',
    'Three in a row! The stadium is completely stunned!',
    'MAGICAL HAT-TRICK! Unplayable spell of pure fire!',
    'Three wickets, zero mercy — headline-grabbing hat-trick!',
    'Hat-trick hero! Shattered the entire batting spine!',
    'Lightning strikes thrice! An all-time franchise moment!',
    'Pure box-office bowling — iconic hat-trick complete!',
  ],
  FIVE_WICKET_HAUL: [
    'Clinical 5-Fer! Owned every inch of this pitch!',
    'Death-Over Wizard! Nailed yorkers like a machine!',
    'Five-wicket masterpiece! Dismantled the whole lineup!',
    'Relentless pressure, five scalps — pure bowling artistry!',
    'Match-turning 5-Fer! Every variation hit the mark!',
    'Dominant spell! Five huge blows for the franchise!',
    'Pace, precision, and poise — sensational 5-wicket haul!',
    'Spin web spun tight — five batters trapped in style!',
    'Bowling clinic! Put the game completely out of reach!',
    'Five wickets of pure conviction — raise the ball!',
  ],
  MAIDEN_OVER: [
    'GOLD DUST MAIDEN! 6 dot balls of suffocating pressure!',
    'Choked the Run Flow — tactical maiden over!',
    'Six blanks in a row! Pure discipline under the lights!',
    'Dot-ball stranglehold — scoreboard frozen completely!',
    'Precision bowling at its finest — spotless maiden!',
    'Built a wall of pressure — six priceless dot balls!',
    'Not a single run gifted — textbook control over!',
    'Zero leaks, maximum threat — championship maiden!',
    'Battered the nerves without conceding a single run!',
    'Masterclass in containment — maiden over banked!',
    'Silent killer over! Forcing big mistakes next over!',
    'Six beauties on a postage stamp — golden maiden!',
  ],
};

export function getTotalMilestoneComplimentCount(): number {
  return Object.values(MILESTONE_COMPLIMENTS).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );
}

export function pickMilestoneCompliment(
  kind: MilestoneKind,
  playerName?: string | null,
  rng: () => number = Math.random,
): string {
  const pool = MILESTONE_COMPLIMENTS[kind];
  const nickname = getPlayerSignatureNickname(playerName);

  // Prefer signature nickname line when applicable on big batting milestones
  if (nickname && (kind === 'CENTURY' || kind === 'HALF_CENTURY')) {
    const lowerNick = nickname.toLowerCase();
    const matched = pool.find((line) => line.toLowerCase().includes(lowerNick));
    if (matched && rng() < 0.72) {
      return matched;
    }
    if (kind === 'CENTURY' && rng() < 0.55) {
      return `${nickname} delivers! ${playerName} raises a monumental Century!`;
    }
    if (kind === 'HALF_CENTURY' && rng() < 0.45) {
      return `${nickname} strikes gold! Electric half-century from ${playerName}!`;
    }
  }

  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}

export function createDecisionBoardCall(
  id: number,
  kind: DecisionBoardCallKind,
  options: {
    headline?: string;
    subline?: string;
    compliment?: string;
    milestoneKind?: MilestoneKind;
    drsTracking?: DrsTrackingStepState | null;
  } = {},
): DecisionBoardState {
  switch (kind) {
    case 'OUT':
      return {
        id,
        kind,
        headline: options.headline ?? 'OUT!',
        subline: options.subline,
        compliment: options.compliment,
        accent: 'CRIMSON',
        drsTracking: options.drsTracking ?? null,
      };
    case 'NOT_OUT':
      return {
        id,
        kind,
        headline: options.headline ?? 'NOT OUT',
        subline: options.subline,
        compliment: options.compliment,
        accent: 'EMERALD',
        drsTracking: options.drsTracking ?? null,
      };
    case 'FOUR':
      return {
        id,
        kind,
        headline: options.headline ?? 'FOUR!',
        subline: options.subline,
        accent: 'CYAN',
      };
    case 'SIX':
      return {
        id,
        kind,
        headline: options.headline ?? 'SIX!',
        subline: options.subline,
        accent: 'GOLD',
      };
    case 'FREE_HIT':
      return {
        id,
        kind,
        headline: options.headline ?? 'FREE HIT',
        subline: options.subline ?? 'No bowler dismissal allowed',
        accent: 'AMBER',
      };
    case 'NO_BALL':
      return {
        id,
        kind,
        headline: options.headline ?? 'NO BALL',
        subline: options.subline ?? '+1 Extra • Free Hit Next Ball',
        accent: 'AMBER',
      };
    case 'REVIEW_PENDING':
      return {
        id,
        kind,
        headline: options.headline ?? 'REVIEW PENDING',
        subline: options.subline ?? 'Checking UltraEdge & Ball-Tracking…',
        accent: 'AMBER',
        drsTracking: options.drsTracking ?? null,
      };
    case 'MAIDEN_OVER':
      return {
        id,
        kind,
        headline: options.headline ?? 'MAIDEN OVER',
        subline: options.subline,
        compliment: options.compliment,
        milestoneKind: 'MAIDEN_OVER',
        accent: 'GOLD',
      };
    case 'UMPIRES_CALL':
      return {
        id,
        kind,
        headline: options.headline ?? "UMPIRE'S CALL",
        subline: options.subline ?? 'On-field decision stands • Review retained',
        accent: 'AMBER',
        drsTracking: options.drsTracking ?? null,
      };
    case 'MILESTONE':
    default:
      return {
        id,
        kind: 'MILESTONE',
        headline: options.headline ?? 'MILESTONE!',
        subline: options.subline,
        compliment: options.compliment,
        milestoneKind: options.milestoneKind,
        accent:
          options.milestoneKind === 'HAT_TRICK' ||
          options.milestoneKind === 'FIVE_WICKET_HAUL'
            ? 'CRIMSON'
            : 'GOLD',
      };
  }
}

function clampPct(n: number): number {
  return Math.max(4, Math.min(92, Math.round(n)));
}

export function computeDrsAppealOdds(params: {
  appealType: DrsAppealType;
  onFieldOut: boolean;
  bowlerAccuracy?: number;
  pitchBounce?: number;
  pitchTurn?: number;
  timingQuality?: 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS' | null;
  difficulty?: DifficultyLevel;
}): DrsOdds {
  const {
    appealType,
    onFieldOut,
    bowlerAccuracy = 75,
    pitchBounce = 70,
    pitchTurn = 60,
    timingQuality = null,
    difficulty = 'PRO',
  } = params;

  const accBoost = (bowlerAccuracy - 70) * 0.35;
  const surfaceFactor =
    appealType === 'LBW'
      ? (pitchTurn - 55) * 0.16 + (pitchBounce - 65) * -0.1
      : (pitchBounce - 65) * 0.18;
  const timingFactor =
    timingQuality === 'MISS'
      ? 14
      : timingQuality === 'LATE' || timingQuality === 'EARLY'
        ? 8
        : timingQuality === 'PERFECT'
          ? -18
          : 0;
  const diffBias = difficulty === 'HARDCORE' ? 4 : difficulty === 'CASUAL' ? -3 : 0;

  let outRaw = (onFieldOut ? 56 : 36) + accBoost + surfaceFactor + timingFactor + diffBias;
  let edgeRaw =
    appealType === 'CAUGHT_BEHIND'
      ? (onFieldOut ? 62 : 42) + accBoost * 0.7 + timingFactor * 0.6
      : appealType === 'STUMPED'
        ? 10
        : 18 + (timingQuality === 'EARLY' || timingQuality === 'LATE' ? 12 : 0);
  let umpireRaw =
    appealType === 'LBW'
      ? 24 + Math.max(0, 12 - Math.abs(surfaceFactor))
      : appealType === 'CAUGHT_BEHIND'
        ? 10
        : 16;

  outRaw = clampPct(outRaw);
  edgeRaw = clampPct(edgeRaw);
  umpireRaw = Math.max(6, Math.min(38, Math.round(umpireRaw)));

  return {
    outChancePct: outRaw,
    edgeChancePct: edgeRaw,
    umpiresCallPct: umpireRaw,
  };
}

export function classifyAppealFromCommentary(
  commentary: string,
  outcome: DeliveryOutcome | 'W' | string,
): DrsAppealType | null {
  const lower = commentary.toLowerCase();
  if (lower.includes('lbw')) return 'LBW';
  if (lower.includes('stumped') || lower.includes('st ')) return 'STUMPED';
  if (
    lower.includes('caught behind') ||
    lower.includes('wk') ||
    lower.includes('edge') ||
    lower.includes('keeper') ||
    (outcome === 'W' && lower.includes('caught'))
  ) {
    return 'CAUGHT_BEHIND';
  }
  return null;
}

export function maybeCreateCloseDrsAppeal(params: {
  id: number;
  commentary: string;
  isWicket: boolean;
  runs: number;
  isExtra: boolean;
  batterName: string;
  bowlerName: string;
  userSide: 'BATTING' | 'BOWLING' | null;
  reviewsRemaining: number;
  teamShortCode: string;
  bowlerAccuracy?: number;
  pitch?: PitchProfile | null;
  difficulty?: DifficultyLevel;
  rng?: () => number;
}): DrsAppealState | null {
  const {
    id,
    commentary,
    isWicket,
    runs,
    isExtra,
    batterName,
    bowlerName,
    userSide,
    reviewsRemaining,
    teamShortCode,
    bowlerAccuracy = 75,
    pitch,
    difficulty = 'PRO',
    rng = Math.random,
  } = params;

  if (!userSide || reviewsRemaining <= 0 || isExtra) return null;

  // Never trigger DRS on run-outs or clean bowled
  const lower = commentary.toLowerCase();
  if (lower.includes('run out') || lower.includes('bowled')) return null;

  let appealType: DrsAppealType | null = null;
  let onFieldOut = false;

  if (isWicket) {
    const detected = classifyAppealFromCommentary(commentary, 'W');
    if (detected && rng() < 0.72) {
      appealType = detected;
      onFieldOut = true;
    }
  } else if (runs === 0 && rng() < 0.14) {
    // Occasional close dot-ball appeal for bowling side reviews
    appealType = rng() < 0.62 ? 'LBW' : 'CAUGHT_BEHIND';
    onFieldOut = false;
  }

  if (!appealType) return null;

  // Batting user reviews OUT calls; Bowling user reviews close NOT OUT appeals
  if (userSide === 'BATTING' && !onFieldOut) return null;
  if (userSide === 'BOWLING' && onFieldOut) return null;

  const odds = computeDrsAppealOdds({
    appealType,
    onFieldOut,
    bowlerAccuracy,
    pitchBounce: pitch?.paceBounce ?? 70,
    pitchTurn: pitch?.spinTurn ?? 60,
    difficulty,
  });

  return {
    id,
    appealType,
    batterName,
    bowlerName,
    onFieldOut,
    odds,
    secondsRemaining: DRS_TIMER_SECONDS,
    reviewsRemaining,
    teamShortCode,
    side: userSide,
  };
}

export function resolveDrsReview(
  appeal: DrsAppealState,
  rng: () => number = Math.random,
): DrsResolution {
  const roll = rng() * 100;
  const { outChancePct, umpiresCallPct } = appeal.odds;
  const effectiveOutCut = Math.max(12, Math.min(82, outChancePct));
  const umpireCut = Math.min(96, effectiveOutCut + umpiresCallPct * 0.65);

  let verdict: DrsVerdict;
  let ultraEdgeSpike = false;
  let pitching: DrsResolution['pitching'] = 'INLINE';
  let impact: DrsResolution['impact'] = 'INLINE';
  let wickets: DrsResolution['wickets'] = 'HITTING';

  if (appeal.appealType === 'CAUGHT_BEHIND') {
    if (roll < effectiveOutCut) {
      ultraEdgeSpike = true;
      verdict = 'OUT';
    } else if (roll < umpireCut) {
      ultraEdgeSpike = appeal.onFieldOut;
      verdict = 'UMPIRES_CALL';
    } else {
      ultraEdgeSpike = false;
      verdict = 'NOT_OUT';
    }
  } else if (appeal.appealType === 'STUMPED') {
    ultraEdgeSpike = false;
    if (roll < effectiveOutCut) {
      verdict = 'OUT';
      wickets = 'HITTING';
    } else if (roll < umpireCut) {
      verdict = 'UMPIRES_CALL';
      wickets = 'UMPIRES_CALL';
    } else {
      verdict = 'NOT_OUT';
      wickets = 'MISSING';
    }
  } else {
    // LBW ball-tracking
    ultraEdgeSpike = false;
    if (roll < effectiveOutCut) {
      pitching = rng() < 0.85 ? 'INLINE' : 'OUTSIDE_OFF';
      impact = 'INLINE';
      wickets = 'HITTING';
      verdict = 'OUT';
    } else if (roll < umpireCut) {
      pitching = 'INLINE';
      impact = rng() < 0.5 ? 'UMPIRES_CALL' : 'INLINE';
      wickets = impact === 'UMPIRES_CALL' ? 'HITTING' : 'UMPIRES_CALL';
      verdict = 'UMPIRES_CALL';
    } else {
      const reason = rng();
      if (reason < 0.22) {
        pitching = 'OUTSIDE_LEG';
        impact = 'INLINE';
        wickets = 'HITTING';
      } else if (reason < 0.52) {
        pitching = 'INLINE';
        impact = 'OUTSIDE';
        wickets = 'HITTING';
      } else {
        pitching = 'INLINE';
        impact = 'INLINE';
        wickets = 'MISSING';
      }
      verdict = 'NOT_OUT';
    }
  }

  const overturned =
    verdict !== 'UMPIRES_CALL' &&
    ((appeal.onFieldOut && verdict === 'NOT_OUT') ||
      (!appeal.onFieldOut && verdict === 'OUT'));

  // Retain review on Umpire's Call OR successful overturn; lose 1 only on unsuccessful review
  const retainReview = verdict === 'UMPIRES_CALL' || overturned;

  const summaryText =
    verdict === 'UMPIRES_CALL'
      ? `UMPIRE'S CALL — On-field decision stands. Review retained!`
      : overturned
        ? verdict === 'NOT_OUT'
          ? `DECISION OVERTURNED — ${appeal.batterName} is NOT OUT! Review retained.`
          : `DECISION OVERTURNED — ${appeal.batterName} is OUT! Review retained.`
        : verdict === 'OUT'
          ? `ORIGINAL DECISION STANDS — ${appeal.batterName} is OUT. Review lost.`
          : `ORIGINAL DECISION STANDS — ${appeal.batterName} is NOT OUT. Review lost.`;

  return {
    appealType: appeal.appealType,
    onFieldOut: appeal.onFieldOut,
    pitching,
    impact,
    wickets,
    ultraEdgeSpike,
    verdict,
    overturned,
    retainReview,
    summaryText,
  };
}
