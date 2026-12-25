import {
  ALL_ERAS,
  AuctionSetId,
  BattingStyle,
  BowlingStyle,
  Franchise,
  Player,
  PlayerRole,
  RankTierCode,
} from './types';

export type MemeClassCode = 'S' | 'A' | 'B' | 'C' | 'D';

interface RawMemePlayerSpec {
  num: number;
  name: string;
  memeClass: MemeClassCode;
  ovr: number;
  role: PlayerRole;
  specialty: string;
  quote: string;
  battingStyle?: BattingStyle;
  bowlingStyle?: BowlingStyle;
  isOverseas?: boolean;
  nationality?: string;
}

const RAW_MEME_PLAYERS: RawMemePlayerSpec[] = [
  { num: 1, name: 'Binod (Vinod)', memeClass: 'B', ovr: 81, role: 'BOWL', specialty: 'Off-Spinner', bowlingStyle: 'SPIN', quote: 'Binod... bas itna hi kaafi hai.' },
  { num: 2, name: 'GodModi', memeClass: 'S', ovr: 93, role: 'BAT', specialty: 'Anchor / Captain Material', battingStyle: 'RHB', quote: 'Mitron, aaj raat 8 baje se boundary sirf 6 run ki hogi.' },
  { num: 3, name: 'Shaky', memeClass: 'S', ovr: 90, role: 'AR', specialty: 'Middle Order / Fast Pacer', bowlingStyle: 'PACE', quote: 'The Sekhar.' },
  { num: 4, name: 'Chaddi', memeClass: 'S', ovr: 90, role: 'BAT', specialty: 'Middle Order', quote: 'Dhiruuu.' },
  { num: 5, name: 'Microsoft King', memeClass: 'S', ovr: 90, role: 'WK', specialty: 'Wicketkeeper (+12% Toss Luck)', quote: 'Luck with Soham brings me your team. The toss winning chances will increase by 12%.' },
  { num: 6, name: 'Tharki Boss', memeClass: 'S', ovr: 90, role: 'AR', specialty: 'Top Order / Spin / Captain Material Planner', bowlingStyle: 'SPIN', quote: 'Omkar Dada.' },
  { num: 7, name: 'The Cr', memeClass: 'B', ovr: 80, role: 'AR', specialty: 'Medium Pacer', bowlingStyle: 'PACE', quote: 'The Shivaji.' },
  { num: 8, name: 'Bhupendra Jogi', memeClass: 'B', ovr: 79, role: 'BAT', specialty: 'Opener', quote: 'US mein bohot jagah gaya hoon — naam bataye? Bhupendra Jogi!' },
  { num: 9, name: 'Nana Patekar', memeClass: 'A', ovr: 88, role: 'BOWL', specialty: 'Fast Pacer / Aggressive', bowlingStyle: 'PACE', quote: 'Tribute to the legends.' },
  { num: 10, name: 'Skylord', memeClass: 'A', ovr: 87, role: 'BAT', specialty: 'Finisher', quote: 'Tribute to the legends.' },
  { num: 11, name: 'Technoblade', memeClass: 'S', ovr: 94, role: 'AR', specialty: 'Fast Pacer / Clutch Finisher', bowlingStyle: 'PACE', isOverseas: true, nationality: 'USA', quote: 'Tribute to the legends.' },
  { num: 12, name: 'CarryMinati', memeClass: 'A', ovr: 86, role: 'BAT', specialty: 'Aggressive Opener', quote: 'TikTok giraya hai maine!' },
  { num: 13, name: 'Yassuu', memeClass: 'A', ovr: 85, role: 'BOWL', specialty: 'Leg-Spinner', bowlingStyle: 'SPIN', quote: 'Mera Yassuu Yassuu — wicket bhi bolne lagega!' },
  { num: 14, name: 'Lord Puneet', memeClass: 'B', ovr: 82, role: 'AR', specialty: 'Chaotic Pacer', bowlingStyle: 'PACE', quote: 'Aaj kal ke nalle berozgar ball nahi daal pa rahe!' },
  { num: 15, name: 'Ashish Chanchlani', memeClass: 'S', ovr: 91, role: 'BAT', specialty: 'Captain Material / Middle Order', quote: 'Hamare yahan aisa hi hota hai!' },
  { num: 16, name: 'Doglapan Man', memeClass: 'C', ovr: 74, role: 'BOWL', specialty: 'Medium Pacer', bowlingStyle: 'PACE', quote: 'Ashneer Grover — Ye sab doglapan hai!' },
  { num: 17, name: 'Kachra Seth', memeClass: 'C', ovr: 73, role: 'WK', specialty: 'Wicketkeeper', quote: 'Dedh sau rupiya dega — usse zyada bid mat lagana.' },
  { num: 18, name: 'Dolly Chaiwala', memeClass: 'D', ovr: 68, role: 'WK', specialty: 'Wicketkeeper', quote: 'Chai peelo, wicket lelo — Bil Gates style!' },
  { num: 19, name: 'Karan Aujla', memeClass: 'B', ovr: 82, role: 'BAT', specialty: 'Stylish Opener', quote: 'Tauba Tauba — bowler ki line-length kharab.' },
  { num: 20, name: 'Badshah', memeClass: 'B', ovr: 80, role: 'BOWL', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: "It's your boy Badshah — speed full, no mercy." },
  { num: 21, name: 'Pookie Baba', memeClass: 'C', ovr: 75, role: 'BOWL', specialty: 'Off-Spinner', bowlingStyle: 'SPIN', quote: 'Pookie mood mein sirf dot balls dalengi beta.' },
  { num: 22, name: 'Tung Tung Sahur', memeClass: 'B', ovr: 79, role: 'BOWL', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Tung Tung Tung Sahur — raat ko alarm, subah ko yorker!' },
  { num: 23, name: 'Sheru Bhai', memeClass: 'A', ovr: 85, role: 'BAT', specialty: 'Power Hitter', quote: 'Sheru Bhai aa gaye hain, field khali karo.' },
  { num: 24, name: 'Samay Raina', memeClass: 'A', ovr: 86, role: 'AR', specialty: 'Spinner / Captain Material', bowlingStyle: 'SPIN', quote: 'Dark humour aur leg-spin — dono samajh nahi aate.' },
  { num: 25, name: 'Deepak Kalal', memeClass: 'D', ovr: 66, role: 'BOWL', specialty: 'Leg-Spinner', bowlingStyle: 'SPIN', quote: 'Mera shot dekh ke poora stadium hil jayega.' },
  { num: 26, name: 'Lord Ravi Kishan', memeClass: 'A', ovr: 88, role: 'BAT', specialty: 'Opener', quote: 'Money follows my brother — aur runs follow me!' },
  { num: 27, name: 'Triggered Insaan', memeClass: 'B', ovr: 81, role: 'BAT', specialty: 'Middle Order', quote: 'Arre bhai bhai bhai, ye kya shot tha!' },
  { num: 28, name: 'OG', memeClass: 'A', ovr: 87, role: 'AR', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Purane khiladi hain, vibe alag hai.' },
  { num: 29, name: 'ScoutNoOp', memeClass: 'A', ovr: 86, role: 'BAT', specialty: 'Clutch Finisher', quote: 'No scope, no mercy — sidha boundary ke bahar!' },
  { num: 30, name: 'Cillian Murphy', memeClass: 'S', ovr: 92, role: 'BOWL', specialty: 'Fast Pacer / Captain Material', bowlingStyle: 'PACE', isOverseas: true, nationality: 'IRL', quote: 'I am become Yorker, the destroyer of stumps.' },
  { num: 31, name: 'Mentalist', memeClass: 'S', ovr: 93, role: 'BOWL', specialty: 'Mystery Spinner', bowlingStyle: 'SPIN', isOverseas: true, nationality: 'USA', quote: 'I can control the whole field with my mind.' },
  { num: 32, name: 'Johnny Siiii', memeClass: 'A', ovr: 88, role: 'AR', specialty: 'Fast Pacer / Utility Specialist', bowlingStyle: 'PACE', isOverseas: true, nationality: 'USA', quote: 'Har role mein fit — coach, bowler, finisher, sab kuch!' },
  { num: 33, name: 'Sperman Puch', memeClass: 'B', ovr: 80, role: 'BOWL', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Ek punch aur stump udd jayega.' },
  { num: 34, name: 'Messiiii', memeClass: 'A', ovr: 89, role: 'BAT', specialty: 'Anchor / Opener', battingStyle: 'LHB', isOverseas: true, nationality: 'ARG', quote: 'Messiiiii messiiiii messiiiii!' },
  { num: 35, name: 'Ronaldo', memeClass: 'A', ovr: 89, role: 'BAT', specialty: 'Blazing Opener', isOverseas: true, nationality: 'POR', quote: 'Suiiiiii!' },
  { num: 36, name: 'Spider-Man', memeClass: 'A', ovr: 88, role: 'AR', specialty: 'Medium Pacer / Elite Fielder', bowlingStyle: 'PACE', isOverseas: true, nationality: 'USA', quote: 'With great bowling comes great responsibility.' },
  { num: 37, name: 'Batman', memeClass: 'S', ovr: 93, role: 'AR', specialty: 'Fast Pacer / Captain Material', bowlingStyle: 'PACE', isOverseas: true, nationality: 'USA', quote: "I'm vengeance — aur raat ke match mein unstoppable." },
  { num: 38, name: 'Ghee Refill', memeClass: 'C', ovr: 74, role: 'BOWL', specialty: 'Off-Spinner', bowlingStyle: 'SPIN', quote: 'Full energy refill, ab spin dekho.' },
  { num: 39, name: 'Patta Se Headshot Boy', memeClass: 'B', ovr: 82, role: 'BOWL', specialty: 'Fast Pacer / Bouncer Specialist', bowlingStyle: 'PACE', quote: 'Sidha patta se headshot — bouncer on point!' },
  { num: 40, name: 'Amit Kumar', memeClass: 'C', ovr: 72, role: 'BAT', specialty: 'Middle Order', quote: 'Amit Kumar ooooooooo!' },
  { num: 41, name: 'Chunaid Khan', memeClass: 'D', ovr: 65, role: 'BOWL', specialty: 'Medium Pacer', bowlingStyle: 'PACE', quote: 'Line-length ka bharosa nahi, luck chal gaya toh out.' },
  { num: 42, name: 'Nobita The Goat', memeClass: 'B', ovr: 78, role: 'BAT', specialty: 'Late Finisher', quote: 'Doraemon, ek 6 maarne wala gadget de do!' },
  { num: 43, name: 'Guru Randhawa', memeClass: 'B', ovr: 81, role: 'BAT', specialty: 'Stylish Middle Order', quote: 'Fine sHeet!' },
  { num: 44, name: 'Thanos', memeClass: 'S', ovr: 94, role: 'AR', specialty: 'Fast Pacer / Finisher', bowlingStyle: 'PACE', isOverseas: true, nationality: 'TTN', quote: 'I am inevitable — ek snap aur aadhi team out.' },
  { num: 45, name: 'Jack', memeClass: 'A', ovr: 88, role: 'BAT', specialty: 'Aggressive Top Order Opener', quote: 'Main toh duniya ka papa hoon!' },
  { num: 46, name: 'ToonPur Ka SuperHero', memeClass: 'B', ovr: 80, role: 'AR', specialty: 'Medium Pacer', bowlingStyle: 'PACE', quote: 'Cartoon world se sidha stadium mein entry.' },
  { num: 47, name: 'NotYourType', memeClass: 'A', ovr: 85, role: 'WK', specialty: 'Wicketkeeper', quote: 'Stumping itni fast ki animation lag kar jaye.' },
  { num: 48, name: 'Kick Buttowski', memeClass: 'B', ovr: 82, role: 'WK', specialty: 'Wicketkeeper', isOverseas: true, nationality: 'USA', quote: 'Awesomeness loading — fearless diving catches!' },
  { num: 49, name: 'Ash', memeClass: 'A', ovr: 87, role: 'AR', specialty: 'Fast Pacer / Captain Material', bowlingStyle: 'PACE', isOverseas: true, nationality: 'JPN', quote: "Gotta catch 'em all — aur trophy bhi!" },
  { num: 50, name: 'Ben', memeClass: 'A', ovr: 88, role: 'AR', specialty: 'Pace & Spin Switch', bowlingStyle: 'PACE', isOverseas: true, nationality: 'USA', quote: "It's hero time — Omnitrix mode activated!" },
  { num: 51, name: 'Henry', memeClass: 'B', ovr: 79, role: 'BAT', specialty: 'Mischievous Finisher', isOverseas: true, nationality: 'GBR', quote: 'Horrid shots, par scoreboard chalta rehta hai.' },
  { num: 52, name: 'Shreeram Bhau', memeClass: 'A', ovr: 86, role: 'BOWL', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Full Josh, sidha stump pe nishana.' },
  { num: 53, name: 'Krrish Ka Gana', memeClass: 'B', ovr: 80, role: 'AR', specialty: 'Spin', bowlingStyle: 'SPIN', quote: 'Dil na diya — par ball zaroor daalunga!' },
  { num: 54, name: 'Baalveer', memeClass: 'B', ovr: 81, role: 'BAT', specialty: 'Top Order', quote: 'Pariyon ka aashirwad, boundary pakki hai.' },
  { num: 55, name: 'Shaktiman', memeClass: 'S', ovr: 92, role: 'AR', specialty: 'Spinner / Captain Material', bowlingStyle: 'SPIN', quote: 'Sorry Shaktiman — par ye wicket mera tha.' },
  { num: 56, name: 'Katappa', memeClass: 'A', ovr: 89, role: 'BOWL', specialty: 'Fast Pacer / Loyal Enforcer', bowlingStyle: 'PACE', quote: 'Katappa ne bahubali ko kyun out kiya? Yorker se!' },
  { num: 57, name: 'Mahesh Dalle', memeClass: 'B', ovr: 79, role: 'BOWL', specialty: 'Off-Spinner', bowlingStyle: 'SPIN', quote: 'Meme legend mode — opponents confused!' },
  { num: 58, name: 'SupremeLeader', memeClass: 'S', ovr: 91, role: 'BAT', specialty: 'Opener / Captain Material', quote: 'Match rules ab main set karunga.' },
  { num: 59, name: 'Gian', memeClass: 'B', ovr: 80, role: 'BAT', specialty: 'Power Hitter', quote: 'Main hoon Gian — sabko out karna mera kaam!' },
  { num: 60, name: 'Bagha (From TMKC)', memeClass: 'C', ovr: 76, role: 'WK', specialty: 'Wicketkeeper', quote: 'Jaisi jiski soch — Sethji ne catching sikhayi hai.' },
  { num: 61, name: 'Taarak', memeClass: 'S', ovr: 92, role: 'BAT', specialty: 'Middle Order / Mastermind Captain', quote: 'Fire brigade aa gaya hai, ab team safe hai.' },
  { num: 62, name: 'Jethalal Gada', memeClass: 'S', ovr: 95, role: 'BAT', specialty: 'Blazing Opener', quote: 'Hey Maa, Mataji — ye six toh dukaan ke paar gaya!' },
  { num: 63, name: 'Tapu', memeClass: 'A', ovr: 86, role: 'AR', specialty: 'Fast Pacer / Top Order', bowlingStyle: 'PACE', quote: 'Tapu Sena ready hai — match jeetna pakka!' },
  { num: 64, name: 'Popatlal', memeClass: 'A', ovr: 85, role: 'WK', specialty: 'Wicketkeeper', quote: 'Cancel! Cancel! Cancel! Umpire ye out nahi hai!' },
  { num: 65, name: 'YoYo Spin', memeClass: 'B', ovr: 81, role: 'BOWL', specialty: 'Leg-Spinner', bowlingStyle: 'SPIN', quote: 'Ghoom ke aayegi ball, Honey style!' },
  { num: 66, name: 'Massss', memeClass: 'A', ovr: 86, role: 'BAT', specialty: 'Power Hitter', quote: 'Full mass entry, bgm automatically bajta hai.' },
  { num: 67, name: 'Physics Wallah', memeClass: 'A', ovr: 87, role: 'BOWL', specialty: 'Off-Spinner', bowlingStyle: 'SPIN', quote: 'Tum IPS ki taiyari chhod dooo!' },
  { num: 68, name: 'Shinchan', memeClass: 'S', ovr: 94, role: 'BAT', specialty: 'Unpredictable Opener', isOverseas: true, nationality: 'JPN', quote: 'Bachpan ka pyar mera!' },
  { num: 69, name: 'Principal The Mafia', memeClass: 'A', ovr: 86, role: 'BOWL', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Assembly mein late? Ab sidha pavilion jao.' },
  { num: 70, name: 'Donut Drum', memeClass: 'B', ovr: 78, role: 'BOWL', specialty: 'Medium Pacer', bowlingStyle: 'PACE', quote: 'Beat drop hotey hi batsman bowled.' },
  { num: 71, name: 'Divine', memeClass: 'A', ovr: 87, role: 'BAT', specialty: 'Middle Order', quote: 'Apna time aayega — abhi death overs chal rahe hain.' },
  { num: 72, name: 'Keshav Jha', memeClass: 'A', ovr: 86, role: 'BOWL', specialty: 'Mystery Spinner', bowlingStyle: 'SPIN', quote: 'A murkh, apni chavi sudhar!' },
  { num: 73, name: 'The Penguin', memeClass: 'B', ovr: 80, role: 'BAT', specialty: 'Anchor', quote: 'Lo siento Wilson.' },
  { num: 74, name: 'Salman', memeClass: 'A', ovr: 88, role: 'BAT', specialty: 'Aggressive Opener', quote: 'Moye moyeee moyee!' },
  { num: 75, name: 'SRK', memeClass: 'S', ovr: 92, role: 'BAT', specialty: 'Opener / Captain Material', quote: 'Chal be hakle!' },
  { num: 76, name: 'ACP Pradyuman', memeClass: 'A', ovr: 88, role: 'BOWL', specialty: 'Fast Pacer / Captain Material', bowlingStyle: 'PACE', quote: 'Padhai karne ki umar mein game kheli jaa rahi hai!' },
  { num: 77, name: 'Inspector Abhijeet', memeClass: 'A', ovr: 87, role: 'AR', specialty: 'Fast Pacer', bowlingStyle: 'PACE', quote: 'Ek chata marunga na sadak pe...' },
];

const RANK_TITLES: Record<MemeClassCode, string> = {
  S: 'Meme God',
  A: 'Meme Star',
  B: 'Meme Icon',
  C: 'Meme Rookie',
  D: 'Meme Wildcard',
};

function toEngineRank(c: MemeClassCode): RankTierCode {
  return c === 'D' ? 'C' : c;
}

function basePriceForClass(c: MemeClassCode): number {
  switch (c) {
    case 'S':
      return 2.0;
    case 'A':
      return 1.5;
    case 'B':
      return 1.0;
    case 'C':
      return 0.5;
    case 'D':
    default:
      return 0.2;
  }
}

function auctionSetForSpec(spec: RawMemePlayerSpec): AuctionSetId {
  if (spec.memeClass === 'S') return 'MARQUEE';
  if (spec.role === 'WK') return 'WK';
  if (spec.role === 'AR') return 'ALL';
  if (spec.role === 'BAT') return 'BAT';
  return 'BOWL';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function buildMemePlayer(spec: RawMemePlayerSpec): Player {
  const slug = spec.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const id = `meme_${String(spec.num).padStart(2, '0')}_${slug}`;
  const isBatFocus = spec.role === 'BAT' || spec.role === 'WK';
  const isBowlFocus = spec.role === 'BOWL';
  const isAr = spec.role === 'AR';
  const ovr = spec.ovr;
  const engineRank = toEngineRank(spec.memeClass);

  const isOverseas = Boolean(spec.isOverseas);
  const nationality = spec.nationality ?? (isOverseas ? 'INT' : 'IND');
  const bowlingStyle: BowlingStyle | undefined =
    spec.role === 'BOWL' || spec.role === 'AR'
      ? spec.bowlingStyle ?? 'PACE'
      : undefined;
  const battingStyle: BattingStyle = spec.battingStyle ?? 'RHB';

  return {
    id,
    name: spec.name,
    shortName: spec.name.split(' ')[0],
    role: spec.role,
    battingStyle,
    bowlingStyle,
    auctionSet: auctionSetForSpec(spec),
    nationality,
    isOverseas,
    basePriceCr: basePriceForClass(spec.memeClass),
    eras: [...ALL_ERAS],
    activeYears: [2008, 2010, 2016, 2019, 2020, 2024, 2026],
    debutYear: 2008,
    peakYear: 2026,
    abilities: [spec.specialty],
    abilityTag: spec.specialty,
    rank: engineRank,
    rankTier: engineRank,
    rankTitle: RANK_TITLES[spec.memeClass],
    ovr,
    baseEraOvr: ovr,
    currentFranchiseOVR: ovr,
    isMemePlayer: true,
    quote: spec.quote,
    memeSpecialty: spec.specialty,
    previousTeam: null,
    skinTone:
      nationality === 'IRL' || nationality === 'USA' || nationality === 'ENG' || nationality === 'AUS'
        ? spec.num % 4 === 0
          ? 'deep_dark'
          : 'fair'
        : spec.num % 6 === 0
          ? 'deep_dark'
          : spec.num % 4 === 1
            ? 'fair'
            : 'medium_tan',
    bodyBuild:
      spec.role === 'BOWL' && spec.bowlingStyle === 'SPIN'
        ? 'lean'
        : spec.num % 3 === 0
          ? 'muscular'
          : spec.num % 3 === 1
            ? 'athletic'
            : 'lean',
    attributes: {
      consistency: isBatFocus ? clamp(ovr, 55, 99) : isAr ? clamp(ovr - 4, 52, 95) : clamp(ovr - 22, 35, 78),
      strikeTempo: isBatFocus ? clamp(ovr + 3, 58, 99) : isAr ? clamp(ovr + 1, 55, 98) : clamp(ovr - 20, 35, 75),
      boundaryHit: isBatFocus ? clamp(ovr + 2, 56, 99) : isAr ? clamp(ovr, 54, 96) : clamp(ovr - 24, 34, 74),
    },
    base2026Stats: undefined,
    publicStats: {},
    hiddenEngine: {
      hittingRate: isBatFocus ? Number((0.68 + (ovr - 65) * 0.006).toFixed(3)) : isAr ? Number((0.6 + (ovr - 65) * 0.005).toFixed(3)) : 0.34,
      boundaryBias: isBatFocus ? Number((0.28 + (ovr - 65) * 0.005).toFixed(3)) : isAr ? 0.28 : 0.12,
      wicketAccuracy: isBowlFocus ? Number((0.55 + (ovr - 65) * 0.006).toFixed(3)) : isAr ? Number((0.42 + (ovr - 65) * 0.005).toFixed(3)) : 0.05,
      economyControl: isBowlFocus ? Number((0.55 + (ovr - 65) * 0.006).toFixed(3)) : isAr ? 0.48 : 0.1,
      fieldingImpact: Number((0.48 + (ovr - 65) * 0.006).toFixed(3)),
    },
  };
}

let cachedMemePlayers: Player[] | null = null;

export function getMemePlayers(): Player[] {
  if (!cachedMemePlayers) {
    cachedMemePlayers = RAW_MEME_PLAYERS.map(buildMemePlayer);
  }
  return cachedMemePlayers.map((p) => ({ ...p }));
}

export function getMemePlayerByIdOrName(idOrName?: string | null): Player | null {
  if (!idOrName) return null;
  const list = getMemePlayers();
  const exactId = list.find((p) => p.id === idOrName);
  if (exactId) return exactId;
  const lower = idOrName.trim().toLowerCase();
  return list.find((p) => p.name.toLowerCase() === lower) ?? null;
}

export function getMemeClassByName(name?: string | null): MemeClassCode | null {
  if (!name) return null;
  const lower = name.trim().toLowerCase();
  return RAW_MEME_PLAYERS.find((s) => s.name.toLowerCase() === lower)?.memeClass ?? null;
}

export const MICROSOFT_KING_TOSS_BONUS = 0.12;

export function franchiseHasMicrosoftKing(franchise?: Franchise | null): boolean {
  if (!franchise) return false;
  return franchise.squad.some(
    (s) => s.player.name.toLowerCase() === 'microsoft king' || s.player.id.includes('microsoft_king'),
  );
}

/**
 * Returns caller's toss win probability (0..1).
 * Microsoft King boosts his franchise's toss win chance by +12% (0.62 vs 0.50).
 */
export function resolveTossWinProbability(
  callerFranchise?: Franchise | null,
  opponentFranchise?: Franchise | null,
): number {
  const callerBoost = franchiseHasMicrosoftKing(callerFranchise) ? MICROSOFT_KING_TOSS_BONUS : 0;
  const oppBoost = franchiseHasMicrosoftKing(opponentFranchise) ? MICROSOFT_KING_TOSS_BONUS : 0;
  return Math.max(0.15, Math.min(0.85, 0.5 + callerBoost - oppBoost));
}
