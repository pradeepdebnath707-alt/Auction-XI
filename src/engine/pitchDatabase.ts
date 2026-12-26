import { CustomGroundProfile, Franchise, PitchId, PitchProfile } from './types';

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
    spinTurn: 28,
    paceBounce: 78,
    battingFlatness: 88,
    outfieldSpeed: 92,
    sixBoundaryFactor: 1.12,
  },
  {
    id: 'chepauk',
    name: 'MA Chidambaram Stadium (Chepauk)',
    city: 'Chennai, India',
    tagline: 'Spin Heaven & Rank Turner',
    description:
      'Gripping dry surface where spinners extract sharp turn (2x spin dominance) and batters struggle to score freely against spin.',
    pitchType: 'BOWLER_FRIENDLY',
    batMultiplier: 0.88,
    paceMultiplier: 0.94,
    spinMultiplier: 1.25,
    wicketFactor: 1.15,
    spinTurn: 94,
    paceBounce: 42,
    battingFlatness: 38,
    outfieldSpeed: 64,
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
    spinTurn: 24,
    paceBounce: 58,
    battingFlatness: 96,
    outfieldSpeed: 95,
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
    spinTurn: 62,
    paceBounce: 68,
    battingFlatness: 74,
    outfieldSpeed: 84,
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
    spinTurn: 54,
    paceBounce: 62,
    battingFlatness: 72,
    outfieldSpeed: 80,
    sixBoundaryFactor: 1.00,
  },
  {
    id: 'lords',
    name: "Lord's Cricket Ground",
    city: 'London, England',
    tagline: 'Seam & Swing Fortress',
    description:
      'Overhead swing and famous slope amplify fast bowlers (2x green seam bounce & tighter economy).',
    pitchType: 'BOWLER_FRIENDLY',
    batMultiplier: 0.90,
    paceMultiplier: 1.22,
    spinMultiplier: 0.88,
    wicketFactor: 1.18,
    spinTurn: 30,
    paceBounce: 92,
    battingFlatness: 42,
    outfieldSpeed: 72,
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
    spinTurn: 48,
    paceBounce: 76,
    battingFlatness: 65,
    outfieldSpeed: 76,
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
    spinTurn: 20,
    paceBounce: 96,
    battingFlatness: 52,
    outfieldSpeed: 86,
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
    spinTurn: 22,
    paceBounce: 86,
    battingFlatness: 80,
    outfieldSpeed: 91,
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
    spinTurn: 80,
    paceBounce: 52,
    battingFlatness: 66,
    outfieldSpeed: 75,
    sixBoundaryFactor: 0.96,
    dewChasingBonus: true,
  },
] as const;

export const NEUTRAL_CHAMPIONSHIP_PITCH: PitchProfile = {
  id: 'neutral_championship',
  name: 'Neutral Championship Arena',
  city: 'Playoff Ground',
  tagline: 'Neutral Championship Pitch',
  description:
    'Balanced neutral playoff strip engineered for fair knockout warfare between top-4 contenders.',
  pitchType: 'BALANCED',
  batMultiplier: 1.0,
  paceMultiplier: 1.03,
  spinMultiplier: 1.03,
  wicketFactor: 1.02,
  spinTurn: 55,
  paceBounce: 62,
  battingFlatness: 68,
  outfieldSpeed: 82,
  sixBoundaryFactor: 1.0,
  isNeutralChampionship: true,
};

export function buildCustomGroundPitch(profile: CustomGroundProfile): PitchProfile {
  const spinPct = Math.max(0, Math.min(100, Math.round(profile.spinPct)));
  const pacePct = Math.max(0, Math.min(100, Math.round(profile.pacePct)));
  const battingPct = Math.max(0, Math.min(100, Math.round(profile.battingPct)));
  const groundName = profile.name.trim().slice(0, 38) || 'Custom Home Fortress';

  const spinMultiplier = Number((0.78 + (spinPct / 100) * 0.56).toFixed(3));
  const paceMultiplier = Number((0.78 + (pacePct / 100) * 0.52).toFixed(3));
  const batMultiplier = Number((0.80 + (battingPct / 100) * 0.44).toFixed(3));
  const sixBoundaryFactor = Number((0.76 + (battingPct / 100) * 0.50).toFixed(3));
  const rawWicket =
    1.22 - (battingPct / 100) * 0.24 + ((spinPct + pacePct - 100) / 200) * 0.16;
  const wicketFactor = Number(Math.max(0.82, Math.min(1.28, rawWicket)).toFixed(3));
  const outfieldSpeed = Math.max(50, Math.min(96, Math.round(52 + battingPct * 0.42)));

  let pitchType: PitchProfile['pitchType'] = 'BALANCED';
  if (battingPct >= 70 && battingPct >= Math.max(spinPct, pacePct)) {
    pitchType = 'BATTING_PARADISE';
  } else if (Math.max(spinPct, pacePct) >= 70 && battingPct < 60) {
    pitchType = 'BOWLER_FRIENDLY';
  }

  const dominantTag =
    spinPct >= pacePct && spinPct >= battingPct && spinPct >= 65
      ? 'Custom Spin Fortress'
      : pacePct >= spinPct && pacePct >= battingPct && pacePct >= 65
        ? 'Custom Pace Track'
        : battingPct >= 65
          ? 'Custom Batting Deck'
          : 'Custom Balanced Strip';

  return {
    id: 'custom_home',
    name: groundName,
    city: 'Home Fortress',
    tagline: dominantTag,
    description: `Spin ${spinPct}% · Pace ${pacePct}% · Batting ${battingPct}% (Active on your franchise home matches).`,
    pitchType,
    batMultiplier,
    paceMultiplier,
    spinMultiplier,
    wicketFactor,
    spinTurn: spinPct,
    paceBounce: pacePct,
    battingFlatness: battingPct,
    outfieldSpeed,
    sixBoundaryFactor,
    isCustomGround: true,
    customGround: {
      name: groundName,
      spinPct,
      pacePct,
      battingPct,
    },
  };
}

export function getPitchById(
  id?: PitchId | string | null,
  customGround?: CustomGroundProfile | null,
): PitchProfile {
  if (id === 'custom_home' && customGround) {
    return buildCustomGroundPitch(customGround);
  }
  if (id === 'neutral_championship') return NEUTRAL_CHAMPIONSHIP_PITCH;
  return PITCH_DATABASE.find((p) => p.id === id) ?? PITCH_DATABASE[4];
}

export function getRandomPitch(rng: () => number = Math.random): PitchProfile {
  const idx = Math.min(
    PITCH_DATABASE.length - 1,
    Math.max(0, Math.floor(rng() * PITCH_DATABASE.length)),
  );
  return PITCH_DATABASE[idx];
}

const DEFAULT_HOME_PITCH_BY_CODE: Record<string, PitchId> = {
  MI: 'wankhede',
  CSK: 'chepauk',
  RCB: 'chinnaswamy',
  KKR: 'eden',
  GT: 'narendra_modi',
  DC: 'dubai',
  PBKS: 'wanderers',
  RR: 'gabba',
  LSG: 'chepauk',
  SRH: 'wankhede',
  DCG: 'eden',
  PWI: 'lords',
  RPS: 'mcg',
  GL: 'narendra_modi',
  KTK: 'dubai',
};

export function assignHomePitchesToFranchises(
  franchises: Franchise[],
  userFranchiseId: string,
  userHomePitchId?: PitchId,
  userCustomGround?: CustomGroundProfile | null,
): Franchise[] {
  const taken = new Set<PitchId>();
  const userObj = franchises.find((f) => f.id === userFranchiseId);
  const resolvedUserPitch =
    userHomePitchId && userHomePitchId !== 'neutral_championship'
      ? userHomePitchId
      : userObj?.homePitchId ?? 'wankhede';
  const resolvedCustomGround =
    resolvedUserPitch === 'custom_home'
      ? userCustomGround ?? userObj?.customGround ?? null
      : null;

  if (resolvedUserPitch !== 'custom_home') {
    taken.add(resolvedUserPitch);
  }

  return franchises.map((f, idx) => {
    if (f.id === userFranchiseId) {
      return {
        ...f,
        homePitchId: resolvedUserPitch,
        customGround: resolvedCustomGround,
      };
    }
    if (
      f.homePitchId &&
      f.homePitchId !== 'neutral_championship' &&
      f.homePitchId !== 'custom_home'
    ) {
      taken.add(f.homePitchId);
      return f;
    }
    const mapped = DEFAULT_HOME_PITCH_BY_CODE[f.shortCode];
    if (mapped && !taken.has(mapped)) {
      taken.add(mapped);
      return { ...f, homePitchId: mapped };
    }
    const unused = PITCH_DATABASE.find((p) => !taken.has(p.id));
    const fallbackPitch =
      unused?.id ?? PITCH_DATABASE[idx % PITCH_DATABASE.length].id;
    taken.add(fallbackPitch);
    return { ...f, homePitchId: fallbackPitch };
  });
}

export function getPitchBadges(pitch: PitchProfile): Array<{
  label: string;
  tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE';
}> {
  const badges: Array<{
    label: string;
    tone: 'GOLD' | 'CYAN' | 'EMERALD' | 'ROSE';
  }> = [];

  if (pitch.isNeutralChampionship) {
    badges.push({ label: 'Neutral Playoff Strip', tone: 'GOLD' });
  } else if (pitch.batMultiplier >= 1.1) {
    badges.push({ label: 'Bat Friendly', tone: 'GOLD' });
  } else if (pitch.batMultiplier <= 0.92) {
    badges.push({ label: 'Bowler Friendly', tone: 'ROSE' });
  } else {
    badges.push({ label: 'Balanced Track', tone: 'CYAN' });
  }

  if (pitch.paceMultiplier >= 1.12 || pitch.paceBounce >= 80) {
    badges.push({
      label: `Pace Bounce ${pitch.paceBounce}`,
      tone: 'CYAN',
    });
  }
  if (pitch.spinMultiplier >= 1.12 || pitch.spinTurn >= 75) {
    badges.push({
      label: `Spin Turn ${pitch.spinTurn}`,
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
