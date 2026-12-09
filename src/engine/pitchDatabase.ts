import { PitchId, PitchProfile } from './types';

export const PITCH_DATABASE: readonly PitchProfile[] = [
  {
    id: 'wankhede',
    name: 'Wankhede Stadium',
    city: 'Mumbai, India',
    tagline: 'Batting Paradise & Pace Bounce',
    description:
      'True bounce and lightning outfield reward fearless strokeplay while hard new-ball seamers find early carry.',
    pitchType: 'BATTING_PARADISE',
    batMultiplier: 1.14,
    paceMultiplier: 1.08,
    spinMultiplier: 0.90,
    wicketFactor: 0.95,
    sixBoundaryFactor: 1.12,
  },
  {
    id: 'chepauk',
    name: 'MA Chidambaram Stadium (Chepauk)',
    city: 'Chennai, India',
    tagline: 'Spin Heaven & Rank Turner',
    description:
      'Gripping dry surface where spinners extract sharp turn (+25% spin wicket threat) and batters struggle to score freely against spin.',
    pitchType: 'BOWLER_FRIENDLY',
    batMultiplier: 0.88,
    paceMultiplier: 0.94,
    spinMultiplier: 1.25,
    wicketFactor: 1.15,
    sixBoundaryFactor: 0.85,
  },
  {
    id: 'chinnaswamy',
    name: 'M. Chinnaswamy Stadium',
    city: 'Bengaluru, India',
    tagline: 'Run-Fest Belter & Short Boundaries',
    description:
      'Flat batting deck with rapid altitude carry and short fences — high totals and six-hitting fireworks.',
    pitchType: 'BATTING_PARADISE',
    batMultiplier: 1.20,
    paceMultiplier: 0.88,
    spinMultiplier: 0.86,
    wicketFactor: 0.88,
    sixBoundaryFactor: 1.25,
  },
  {
    id: 'eden',
    name: 'Eden Gardens',
    city: 'Kolkata, India',
    tagline: 'Sporting Dual-Pace Colosseum',
    description:
      'Even contest under lights: early seam movement gives way to crisp batting and clever spin in the middle overs.',
    pitchType: 'BALANCED',
    batMultiplier: 1.05,
    paceMultiplier: 1.06,
    spinMultiplier: 1.04,
    wicketFactor: 1.00,
    sixBoundaryFactor: 1.04,
  },
  {
    id: 'narendra_modi',
    name: 'Narendra Modi Stadium',
    city: 'Ahmedabad, India',
    tagline: 'Balanced Championship Track',
    description:
      'Grand championship strip offering true carry for top-order batters and equal reward for disciplined pace and wrist-spin.',
    pitchType: 'BALANCED',
    batMultiplier: 1.02,
    paceMultiplier: 1.02,
    spinMultiplier: 1.00,
    wicketFactor: 1.00,
    sixBoundaryFactor: 1.00,
  },
  {
    id: 'lords',
    name: "Lord's Cricket Ground",
    city: 'London, England',
    tagline: 'Seam & Swing Fortress',
    description:
      'Overhead swing and famous slope amplify fast bowlers (+22% pacer wicket chance & tighter economy).',
    pitchType: 'BOWLER_FRIENDLY',
    batMultiplier: 0.90,
    paceMultiplier: 1.22,
    spinMultiplier: 0.88,
    wicketFactor: 1.18,
    sixBoundaryFactor: 0.84,
  },
  {
    id: 'mcg',
    name: 'Melbourne Cricket Ground (MCG)',
    city: 'Melbourne, Australia',
    tagline: 'Big-Boundary Tactical Arena',
    description:
      'Sprawling square boundaries curb brute six-hitting, rewarding running between the wickets and versatile all-rounders.',
    pitchType: 'BALANCED',
    batMultiplier: 0.96,
    paceMultiplier: 1.08,
    spinMultiplier: 0.98,
    wicketFactor: 1.02,
    sixBoundaryFactor: 0.72,
    bigBoundary: true,
  },
  {
    id: 'gabba',
    name: 'The Gabba',
    city: 'Brisbane, Australia',
    tagline: 'Extra Pace & Steep Bounce',
    description:
      'Express quicks thrive on steep trampoline bounce while spin stays quiet; horizontal-bat shotmakers can cash in.',
    pitchType: 'BOWLER_FRIENDLY',
    batMultiplier: 0.94,
    paceMultiplier: 1.18,
    spinMultiplier: 0.85,
    wicketFactor: 1.12,
    sixBoundaryFactor: 0.95,
  },
  {
    id: 'wanderers',
    name: 'The Wanderers Stadium',
    city: 'Johannesburg, South Africa',
    tagline: 'High-Altitude Thunder',
    description:
      'Thin Highveld air sends the ball flying off the bat even as fast bowlers extract sharp seam and steep carry.',
    pitchType: 'BATTING_PARADISE',
    batMultiplier: 1.10,
    paceMultiplier: 1.14,
    spinMultiplier: 0.84,
    wicketFactor: 1.06,
    sixBoundaryFactor: 1.16,
  },
  {
    id: 'dubai',
    name: 'Dubai International Stadium',
    city: 'Dubai, UAE',
    tagline: 'Dry Grip & Second-Innings Dew',
    description:
      'Middle-over spin grips firmly in the first half before evening dew settles in to aid second-innings chasers.',
    pitchType: 'BALANCED',
    batMultiplier: 0.98,
    paceMultiplier: 1.00,
    spinMultiplier: 1.14,
    wicketFactor: 1.04,
    sixBoundaryFactor: 0.96,
    dewChasingBonus: true,
  },
] as const;

export function getPitchById(id?: PitchId | string | null): PitchProfile {
  return PITCH_DATABASE.find((p) => p.id === id) ?? PITCH_DATABASE[4];
}

export function getRandomPitch(rng: () => number = Math.random): PitchProfile {
  const idx = Math.min(
    PITCH_DATABASE.length - 1,
    Math.max(0, Math.floor(rng() * PITCH_DATABASE.length)),
  );
  return PITCH_DATABASE[idx];
}

export function getPitchBadges(pitch: PitchProfile): Array<{
  label: string;
  tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE';
}> {
  const badges: Array<{
    label: string;
    tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE';
  }> = [];

  if (pitch.batMultiplier >= 1.1) {
    badges.push({ label: 'Bat Friendly', tone: 'GOLD' });
  } else if (pitch.batMultiplier <= 0.92) {
    badges.push({ label: 'Bowler Friendly', tone: 'ROSE' });
  } else {
    badges.push({ label: 'Balanced Track', tone: 'CYAN' });
  }

  if (pitch.paceMultiplier >= 1.12) {
    badges.push({
      label: `Pace +${Math.round((pitch.paceMultiplier - 1) * 100)}%`,
      tone: 'CYAN',
    });
  }
  if (pitch.spinMultiplier >= 1.12) {
    badges.push({
      label: `Spin +${Math.round((pitch.spinMultiplier - 1) * 100)}%`,
      tone: 'EMERALD',
    });
  }
  if (pitch.bigBoundary) {
    badges.push({ label: 'Big Boundaries', tone: 'GOLD' });
  }
  if (pitch.dewChasingBonus) {
    badges.push({ label: '2nd Inn Dew', tone: 'CYAN' });
  }
  return badges;
}
