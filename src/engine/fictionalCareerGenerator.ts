import { assignRandomJerseyNumber } from './jerseyStudioEngine';
import { OfficialFranchise, Player, PlayerRole } from './types';

/** 12 State / City prefixes for Career Mode fictional franchises */
export const FICTIONAL_STATE_CITIES = [
  'Hyderabad',
  'Pune',
  'Mumbai',
  'Kolkata',
  'Chennai',
  'Bengaluru',
  'Jaipur',
  'Ahmedabad',
  'Lucknow',
  'Kochi',
  'Chandigarh',
  'Guwahati',
] as const;

export type FictionalStateCity = (typeof FICTIONAL_STATE_CITIES)[number];

export const FICTIONAL_TEAM_SUFFIXES = [
  'Devils',
  'Kings',
  'Riders',
  'Warriors',
  'Titans',
  'Blazers',
  'Royals',
  'Strikers',
  'Vipers',
  'Monarchs',
  'Storm',
  'Falcons',
] as const;

export const FICTIONAL_COLORS: Array<{ primary: string; secondary: string }> = [
  { primary: '#0B1F3A', secondary: '#F5B041' },
  { primary: '#1E1B4B', secondary: '#8B5CF6' },
  { primary: '#3B0A14', secondary: '#E85D3F' },
  { primary: '#064E3B', secondary: '#22C55E' },
  { primary: '#0F172A', secondary: '#38BDF8' },
  { primary: '#451A03', secondary: '#D9822B' },
  { primary: '#312E81', secondary: '#F5B041' },
  { primary: '#18181B', secondary: '#E85D3F' },
  { primary: '#0C4A6E', secondary: '#38BDF8' },
  { primary: '#14532D', secondary: '#F5B041' },
  { primary: '#581C87', secondary: '#C084FC' },
  { primary: '#7C2D12', secondary: '#FDBA74' },
];

export function makeFictionalShortCode(city: string, suffix: string): string {
  const c = city.replace(/[^A-Za-z]/g, '').toUpperCase();
  const s = suffix.replace(/[^A-Za-z]/g, '').toUpperCase();
  return `${c.slice(0, 2)}${s.slice(0, 1)}`;
}

export function generateRandomFictionalFranchise(
  city?: string,
  suffix?: string,
  rng: () => number = Math.random,
): OfficialFranchise {
  const chosenCity =
    city && city.trim()
      ? city.trim()
      : FICTIONAL_STATE_CITIES[Math.floor(rng() * FICTIONAL_STATE_CITIES.length)];
  const chosenSuffix =
    suffix && suffix.trim()
      ? suffix.trim()
      : FICTIONAL_TEAM_SUFFIXES[Math.floor(rng() * FICTIONAL_TEAM_SUFFIXES.length)];
  const palette = FICTIONAL_COLORS[Math.floor(rng() * FICTIONAL_COLORS.length)];
  const slug = `${chosenCity}_${chosenSuffix}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return {
    id: `fic_${slug}`,
    name: `${chosenCity} ${chosenSuffix}`,
    shortCode: makeFictionalShortCode(chosenCity, chosenSuffix),
    homeFortress: `${chosenCity} Grand Arena`,
    primaryHex: palette.primary,
    secondaryHex: palette.secondary,
    status: 'ACTIVE',
  };
}

export function generateFictionalLeagueFranchises(
  totalTeams: number,
  userFranchise?: OfficialFranchise,
  rng: () => number = Math.random,
): OfficialFranchise[] {
  const results: OfficialFranchise[] = [];
  const usedCities = new Set<string>();
  const usedCodes = new Set<string>();

  if (userFranchise) {
    results.push(userFranchise);
    usedCities.add(userFranchise.name.split(' ')[0].toLowerCase());
    usedCodes.add(userFranchise.shortCode.toUpperCase());
  }

  const cityPool = [...FICTIONAL_STATE_CITIES].sort(() => rng() - 0.5);
  const suffixPool = [...FICTIONAL_TEAM_SUFFIXES].sort(() => rng() - 0.5);

  let idx = 0;
  while (results.length < totalTeams && idx < 40) {
    const city = cityPool[idx % cityPool.length];
    const suffix = suffixPool[(idx * 3 + Math.floor(rng() * suffixPool.length)) % suffixPool.length];
    const code = makeFictionalShortCode(city, suffix);
    idx += 1;
    if (usedCities.has(city.toLowerCase())) continue;
    const palette = FICTIONAL_COLORS[(results.length + idx) % FICTIONAL_COLORS.length];
    const finalCode = usedCodes.has(code) ? `${city.slice(0, 2).toUpperCase()}${results.length + 1}` : code;
    usedCities.add(city.toLowerCase());
    usedCodes.add(finalCode);
    results.push({
      id: `fic_${city.toLowerCase()}_${suffix.toLowerCase()}_${results.length}`,
      name: `${city} ${suffix}`,
      shortCode: finalCode,
      homeFortress: `${city} Grand Arena`,
      primaryHex: palette.primary,
      secondaryHex: palette.secondary,
      status: 'ACTIVE',
    });
  }

  return results;
}

/* ==================== PROCEDURAL PLAYER NAME BANKS (NO REAL CRICKETERS) ==================== */

const INDIAN_FIRST_NAMES = [
  'Aarav', 'Rohan', 'Siddharth', 'Kabir', 'Pranav', 'Nikhil', 'Advait', 'Varun',
  'Karan', 'Harsh', 'Tanmay', 'Devansh', 'Samarth', 'Yashwant', 'Raghav', 'Anirudh',
  'Mayank', 'Tejas', 'Omkar', 'Ritvik', 'Arjun', 'Gaurav', 'Chirag', 'Soham',
  'Mihir', 'Vihaan', 'Darshan', 'Kunal', 'Atharva', 'Shreyas', 'Nitin', 'Piyush',
];

const INDIAN_LAST_NAMES = [
  'Deshpande', 'Nair', 'Sharma', 'Patil', 'Kulkarni', 'Reddy', 'Iyer', 'Banerjee',
  'Rathore', 'Verma', 'Choudhary', 'Menon', 'Joshi', 'Kamble', 'Bhatt', 'Gill',
  'Sawant', 'Sengupta', 'Tiwari', 'Bhosale', 'Pillai', 'Malhotra', 'Pawar', 'Mukherjee',
  'Solanki', 'Chavan', 'Shetty', 'Dixit', 'Pradhan', 'Gokhale', 'Thakur', 'Rao',
];

const OVERSEAS_POOLS: Record<string, { first: string[]; last: string[] }> = {
  Australia: {
    first: ['Lachlan', 'Callum', 'Brodie', 'Jarrod', 'Toby', 'Hayden', 'Connor', 'Blake'],
    last: ['Whitaker', 'McAllister', 'Halstead', 'Brennan', 'Fletcher', 'Hargreaves', 'Sutton', 'Donovan'],
  },
  England: {
    first: ['Oliver', 'Finley', 'Harrison', 'Declan', 'Alfie', 'George', 'Theo', 'Liam'],
    last: ['Pemberton', 'Bramwell', 'Aldridge', 'Thornton', 'Whitfield', 'Barker', 'Rowley', 'Ashford'],
  },
  'South Africa': {
    first: ['Ruan', 'Danie', 'Pieter', 'Thabo', 'Kobus', 'Stefan', 'Jaco', 'Willem'],
    last: ['Pretorius', 'Marais', 'Van Wyk', 'Mokoena', 'Botha', 'Khumalo', 'Ndlovu', 'Steynberg'],
  },
  'New Zealand': {
    first: ['Hamish', 'Kieran', 'Angus', 'Lachlan', 'Fraser', 'Bryn', 'Corbin', 'Tane'],
    last: ['McGregor', 'Henderson', 'Campbell', 'Sinclair', 'Kerr', 'Mackenzie', 'Reid', 'Walters'],
  },
  'West Indies': {
    first: ['Devon', 'Romario', 'Kevon', 'Jermaine', 'Shamar', 'Trevon', 'Darnell', 'Andre'],
    last: ['Baptiste', 'Cummings', 'Hector', 'Josephs', 'Ramdeen', 'Springer', 'Charles', 'Alleyne'],
  },
  'Sri Lanka': {
    first: ['Dinesh', 'Kasun', 'Nimal', 'Lahiru', 'Supun', 'Charith', 'Roshan', 'Bhanuka'],
    last: ['Jayaweera', 'Fernando', 'Perera', 'Bandara', 'Ranasinghe', 'Weerasinghe', 'Senanayake', 'Gunawardena'],
  },
};

const OVERSEAS_COUNTRIES = Object.keys(OVERSEAS_POOLS);
const SKIN_TONES: Array<'fair' | 'medium_tan' | 'deep_dark'> = ['fair', 'medium_tan', 'deep_dark'];
const BODY_BUILDS: Array<'lean' | 'athletic' | 'muscular'> = ['lean', 'athletic', 'muscular'];

export function generateProceduralCareerPool(
  count = 140,
  rng: () => number = Math.random,
): Player[] {
  const players: Player[] = [];
  const usedNames = new Set<string>();
  const usedNums: number[] = [];

  for (let i = 0; i < count; i++) {
    const isOverseas = rng() < 0.32;
    let name = '';
    let nationality = 'India';
    for (let attempt = 0; attempt < 25; attempt++) {
      if (isOverseas) {
        nationality = OVERSEAS_COUNTRIES[Math.floor(rng() * OVERSEAS_COUNTRIES.length)];
        const bank = OVERSEAS_POOLS[nationality];
        const f = bank.first[Math.floor(rng() * bank.first.length)];
        const l = bank.last[Math.floor(rng() * bank.last.length)];
        name = `${f} ${l}`;
      } else {
        nationality = 'India';
        const f = INDIAN_FIRST_NAMES[Math.floor(rng() * INDIAN_FIRST_NAMES.length)];
        const l = INDIAN_LAST_NAMES[Math.floor(rng() * INDIAN_LAST_NAMES.length)];
        name = `${f} ${l}`;
      }
      if (!usedNames.has(name)) {
        usedNames.add(name);
        break;
      }
    }
    if (!name) name = `Prospect ${i + 1}`;

    const roleRoll = rng();
    const role: PlayerRole =
      roleRoll < 0.36 ? 'BAT' : roleRoll < 0.68 ? 'BOWL' : roleRoll < 0.88 ? 'AR' : 'WK';
    const ovr = Math.round(58 + Math.pow(rng(), 0.9) * 34); // 58..92
    const rank = ovr >= 87 ? 'S' : ovr >= 79 ? 'A' : ovr >= 68 ? 'B' : 'C';
    const basePriceCr =
      rank === 'S' ? 2.0 : rank === 'A' ? 1.5 : rank === 'B' ? 0.75 : 0.3;
    const battingBase =
      role === 'BAT' || role === 'WK'
        ? Math.min(94, ovr + Math.round((rng() - 0.3) * 8))
        : role === 'AR'
          ? Math.min(88, ovr - 2 + Math.round((rng() - 0.5) * 10))
          : Math.max(38, ovr - 18 + Math.round((rng() - 0.5) * 12));
    const bowlingBase =
      role === 'BOWL'
        ? Math.min(94, ovr + Math.round((rng() - 0.3) * 8))
        : role === 'AR'
          ? Math.min(88, ovr - 2 + Math.round((rng() - 0.5) * 10))
          : Math.max(32, ovr - 22 + Math.round((rng() - 0.5) * 10));
    const age = 19 + Math.floor(rng() * 19); // 19..37
    const jerseyNum = assignRandomJerseyNumber(usedNums, rng);
    usedNums.push(jerseyNum);

    const abilities: string[] = [];
    if (isOverseas) abilities.push('OVERSEAS');
    abilities.push(
      role === 'BAT'
        ? ovr >= 84
          ? 'Anchor & Finisher'
          : 'Clean Timer'
        : role === 'BOWL'
          ? ovr >= 84
            ? 'Strike Spearhead'
            : 'Tight Line'
          : role === 'WK'
            ? 'Sharp Gloves'
            : 'Utility All-Rounder',
    );

    const bowlingStyle =
      role === 'BAT' || role === 'WK' ? undefined : rng() > 0.44 ? 'PACE' : 'SPIN';

    players.push({
      id: `proc_p_${i + 1}_${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      name,
      role,
      battingStyle: rng() > 0.32 ? 'RHB' : 'LHB',
      bowlingStyle,
      auctionSet: role === 'AR' ? 'ALL' : role,
      nationality,
      isOverseas,
      basePriceCr,
      eras: ['2021-2027'],
      abilities,
      abilityTag: isOverseas ? 'OVERSEAS' : rank === 'S' ? 'FRANCHISE ICON' : undefined,
      attributes: {
        consistency: Math.max(40, Math.min(95, battingBase + Math.round((rng() - 0.5) * 8))),
        strikeTempo: Math.max(45, Math.min(96, battingBase + Math.round((rng() - 0.3) * 10))),
        boundaryHit: Math.max(40, Math.min(96, battingBase + Math.round((rng() - 0.4) * 12))),
      },
      publicStats: {
        matches: Math.max(6, Math.round((age - 17) * (2.5 + rng() * 3.5))),
        runs: role === 'BOWL' ? Math.round(80 + rng() * 350) : Math.round(450 + battingBase * 18 * rng()),
        average: Number((role === 'BOWL' ? 11 + rng() * 8 : 22 + battingBase * 0.22).toFixed(1)),
        strikeRate: Number((role === 'BOWL' ? 98 + rng() * 26 : 118 + battingBase * 0.32).toFixed(1)),
        wickets: role === 'BAT' || role === 'WK' ? 0 : Math.round(12 + bowlingBase * 0.7 * rng()),
        economy: Number((role === 'BAT' ? 9.4 : Math.max(6.2, 9.6 - bowlingBase * 0.032)).toFixed(2)),
      },
      rank,
      rankTier: rank,
      ovr,
      currentFranchiseOVR: ovr,
      age,
      retirementAge: 38 + (i % 3),
      skinTone: isOverseas
        ? nationality === 'West Indies'
          ? 'deep_dark'
          : nationality === 'Sri Lanka'
            ? 'medium_tan'
            : SKIN_TONES[Math.floor(rng() * 2)]
        : SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)],
      bodyBuild: BODY_BUILDS[Math.floor(rng() * BODY_BUILDS.length)],
      jerseyNumber: jerseyNum,
      jerseyNumberLabel: String(jerseyNum),
      hiddenEngine: {
        hittingRate: Math.max(0.38, Math.min(0.92, battingBase / 100)),
        boundaryBias: Math.max(0.18, Math.min(0.62, battingBase / 150)),
        wicketAccuracy: Math.max(0.35, Math.min(0.92, bowlingBase / 100)),
        economyControl: Math.max(0.35, Math.min(0.92, bowlingBase / 102)),
        fieldingImpact: Number((0.55 + rng() * 0.35).toFixed(2)),
      },
    });
  }

  return players;
}
