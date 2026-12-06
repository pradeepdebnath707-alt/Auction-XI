export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export type EraPool = '2008-2010' | '2011-2015' | '2016-2020' | '2021-2027';

export const ALL_ERAS: EraPool[] = [
  '2008-2010',
  '2011-2015',
  '2016-2020',
  '2021-2027',
];

export interface OfficialFranchise {
  id: string;
  name: string;
  shortCode: string;
  primaryHex: string;
  secondaryHex: string;
  status: 'ACTIVE' | 'HISTORIC';
}

export const OFFICIAL_IPL_FRANCHISES: OfficialFranchise[] = [
  {
    id: 'csk',
    name: 'Chennai Super Kings',
    shortCode: 'CSK',
    primaryHex: '#FDB913',
    secondaryHex: '#0081E9',
    status: 'ACTIVE',
  },
  {
    id: 'dc',
    name: 'Delhi Capitals',
    shortCode: 'DC',
    primaryHex: '#17449B',
    secondaryHex: '#D71920',
    status: 'ACTIVE',
  },
  {
    id: 'gt',
    name: 'Gujarat Titans',
    shortCode: 'GT',
    primaryHex: '#1B2133',
    secondaryHex: '#B89D59',
    status: 'ACTIVE',
  },
  {
    id: 'kkr',
    name: 'Kolkata Knight Riders',
    shortCode: 'KKR',
    primaryHex: '#3A225D',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'lsg',
    name: 'Lucknow Super Giants',
    shortCode: 'LSG',
    primaryHex: '#0057E2',
    secondaryHex: '#D6336C',
    status: 'ACTIVE',
  },
  {
    id: 'mi',
    name: 'Mumbai Indians',
    shortCode: 'MI',
    primaryHex: '#004BA0',
    secondaryHex: '#D1AB3E',
    status: 'ACTIVE',
  },
  {
    id: 'pbks',
    name: 'Punjab Kings',
    shortCode: 'PBKS',
    primaryHex: '#DD1F2D',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'rr',
    name: 'Rajasthan Royals',
    shortCode: 'RR',
    primaryHex: '#EA1A85',
    secondaryHex: '#254AA5',
    status: 'ACTIVE',
  },
  {
    id: 'rcb',
    name: 'Royal Challengers Bengaluru',
    shortCode: 'RCB',
    primaryHex: '#EC1C24',
    secondaryHex: '#D4AF37',
    status: 'ACTIVE',
  },
  {
    id: 'srh',
    name: 'Sunrisers Hyderabad',
    shortCode: 'SRH',
    primaryHex: '#FF822A',
    secondaryHex: '#1A1A1A',
    status: 'ACTIVE',
  },
  {
    id: 'dcg',
    name: 'Deccan Chargers',
    shortCode: 'DCG',
    primaryHex: '#3B4D7B',
    secondaryHex: '#B4C2D8',
    status: 'HISTORIC',
  },
  {
    id: 'pwi',
    name: 'Pune Warriors India',
    shortCode: 'PWI',
    primaryHex: '#008B8B',
    secondaryHex: '#D4AF37',
    status: 'HISTORIC',
  },
  {
    id: 'rps',
    name: 'Rising Pune Supergiant',
    shortCode: 'RPS',
    primaryHex: '#6B2D5C',
    secondaryHex: '#E5397E',
    status: 'HISTORIC',
  },
  {
    id: 'gl',
    name: 'Gujarat Lions',
    shortCode: 'GL',
    primaryHex: '#F36F21',
    secondaryHex: '#1D428A',
    status: 'HISTORIC',
  },
  {
    id: 'ktk',
    name: 'Kochi Tuskers Kerala',
    shortCode: 'KTK',
    primaryHex: '#EA6A20',
    secondaryHex: '#5F259F',
    status: 'HISTORIC',
  },
];

export interface PublicStats {
  matches?: number;
  runs?: number;
  strikeRate?: number;
  wickets?: number;
  economy?: number;
  catches?: number;
}

export interface HiddenEngine {
  hittingRate: number;
  boundaryBias: number;
  wicketAccuracy: number;
  economyControl: number;
  fieldingImpact: number;
}

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
  nationality: string;
  isOverseas: boolean;
  basePriceCr: number;
  eras: EraPool[];
  abilities: string[];
  publicStats: PublicStats;
  hiddenEngine: HiddenEngine;
}

export type GameModeId = 'BLITZ' | 'STANDARD' | 'SUPER_REALISTIC';

export interface GameModeSpec {
  id: GameModeId;
  label: string;
  minSquadSize: number;
  maxSquadSize: number;
  playingCount: number;
  maxNamedSubs: number;
  startingPurseCr: number;
  maxOverseasSquad: number;
  maxOverseasPlaying: number;
  oversPerInnings: number;
  maxOversPerBowler: number;
  bidTimerSeconds: number;
  acceleratedTimerSeconds: number;
  minMatchesPerTeam: number;
  maxMatchesPerTeam: number;
  hasFullPlayoffs: true;
  formatSummary: string;
}

export const GAME_MODES: Record<GameModeId, GameModeSpec> = {
  BLITZ: {
    id: 'BLITZ',
    label: 'Blitz Mode',
    minSquadSize: 7,
    maxSquadSize: 7,
    playingCount: 5,
    maxNamedSubs: 2,
    startingPurseCr: 20,
    maxOverseasSquad: 2,
    maxOverseasPlaying: 2,
    oversPerInnings: 12,
    maxOversPerBowler: 3,
    bidTimerSeconds: 8,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 2,
    maxMatchesPerTeam: 3,
    hasFullPlayoffs: true,
    formatSummary:
      '7 Players (5 XI + 2 Subs) · 12 Overs/inn (Max 3/bowler) · Top-4 Playoffs',
  },
  STANDARD: {
    id: 'STANDARD',
    label: 'Standard Mode',
    minSquadSize: 15,
    maxSquadSize: 15,
    playingCount: 11,
    maxNamedSubs: 4,
    startingPurseCr: 60,
    maxOverseasSquad: 5,
    maxOverseasPlaying: 3,
    oversPerInnings: 16,
    maxOversPerBowler: 3,
    bidTimerSeconds: 12,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 4,
    maxMatchesPerTeam: 8,
    hasFullPlayoffs: true,
    formatSummary: '16 Overs/inn (Max 3/bowler) · Min 4 League Matches + Top-4 Playoffs',
  },
  SUPER_REALISTIC: {
    id: 'SUPER_REALISTIC',
    label: 'Super Realistic Mode',
    minSquadSize: 18,
    maxSquadSize: 25,
    playingCount: 11,
    maxNamedSubs: 4,
    startingPurseCr: 130,
    maxOverseasSquad: 8,
    maxOverseasPlaying: 4,
    oversPerInnings: 20,
    maxOversPerBowler: 3,
    bidTimerSeconds: 15,
    acceleratedTimerSeconds: 6,
    minMatchesPerTeam: 3,
    maxMatchesPerTeam: 18,
    hasFullPlayoffs: true,
    formatSummary: '20 Overs/inn (Max 3/bowler) · Full League Rounds + Top-4 Playoffs',
  },
};

export interface RoomConfig {
  roomId: string;
  roomPin: string;
  hostFranchiseName: string;
  totalTeams: 4 | 6 | 8 | 10;
  botAllowance: number; // 0 up to totalTeams - 1
  mode: GameModeId;
  selectedEras: EraPool[];
  matchesPerTeam: number;
  leagueRounds: 1 | 2;
  rtmEnabled: false;
}

export interface AcquiredPlayer {
  player: Player;
  boughtPriceCr: number;
}

export interface Franchise {
  id: string;
  name: string;
  shortCode: string;
  accentHex: string;
  secondaryHex?: string;
  isBot: boolean;
  isHost: boolean;
  purseRemainingCr: number;
  captainId: string | null;
  squad: AcquiredPlayer[];
}

export interface AuctionState {
  pool: Player[];
  unsoldPool: Player[];
  isAcceleratedRound: boolean;
  currentIndex: number;
  currentBidCr: number;
  highestBidderId: string | null;
  skippedByFranchiseIds: string[];
  secondsRemaining: number;
  soldLog: Array<{
    player: Player;
    franchiseId: string | null;
    franchiseName: string;
    priceCr: number;
    sold: boolean;
    viaBotResolution?: boolean;
  }>;
  status: 'BIDDING' | 'COMPLETE';
}

export interface MatchLineup {
  franchiseId: string;
  playingIds: string[];
  designatedWkId: string | null;
  namedSubIds: string[];
  primaryImpactId: string | null;
}

export interface BattingLine {
  playerId: string;
  name: string;
  role: PlayerRole;
  isOverseas: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissalText: string;
  isImpactSubIn?: boolean;
  subbedOut?: boolean;
}

export interface BowlingLine {
  playerId: string;
  name: string;
  role: PlayerRole;
  isOverseas: boolean;
  isDesignatedWk: boolean;
  subbedOut?: boolean;
  oversBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
}

export interface BallOutcomeEvent {
  innings: 1 | 2;
  overNumber: number;
  ballInOver: number;
  runs: number;
  isWicket: boolean;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isExtra: boolean;
  commentary: string;
  batterName: string;
  bowlerName: string;
  impactTriggeredText?: string;
}

export interface OverSummary {
  overNumber: number;
  bowlerId: string;
  bowlerName: string;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  wicketDescriptions: string[];
  balls: string[];
}

export interface InningsState {
  battingFranchiseId: string;
  bowlingFranchiseId: string;
  designatedWkId: string | null;
  lastBowlerId: string | null;
  runs: number;
  wickets: number;
  ballsBowled: number;
  maxOvers: number;
  maxOversPerBowler: number;
  maxWickets: number;
  battingCard: BattingLine[];
  bowlingCard: BowlingLine[];
  strikerIndex: number;
  nonStrikerIndex: number;
  currentBowlerIndex: number;
  impactSubUsed: boolean;
  impactSubInId: string | null;
  impactSubInName: string | null;
  impactSubOutId: string | null;
  impactSubOutName: string | null;
  currentOverBalls: string[];
  currentOverRuns: number;
  currentOverWickets: number;
  currentOverFours: number;
  currentOverSixes: number;
  currentOverWicketTexts: string[];
  overSummaries: OverSummary[];
  events: BallOutcomeEvent[];
}

export type FixtureStage =
  | 'LEAGUE'
  | 'QUALIFIER_1'
  | 'ELIMINATOR'
  | 'QUALIFIER_2'
  | 'FINAL';

export interface MatchFixture {
  id: string;
  stage: FixtureStage;
  label: string;
  homeFranchiseId: string;
  awayFranchiseId: string;
  tossWinnerId?: string | null;
  tossDecision?: 'BAT' | 'BOWL' | null;
  firstInningsTeamId?: string | null;
  secondInningsTeamId?: string | null;
  completed: boolean;
  winnerId: string | null;
  resultSummary: string | null;
  innings1: InningsState | null;
  innings2: InningsState | null;
}

export interface PointsRow {
  franchiseId: string;
  franchiseName: string;
  shortCode: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  runsScored: number;
  ballsFaced: number;
  runsConceded: number;
  ballsBowled: number;
  nrr: number;
}

export interface OrangeCapRow {
  playerId: string;
  playerName: string;
  franchiseId: string;
  franchiseName: string;
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  highestScore: number;
  strikeRate: number;
}

export interface PurpleCapRow {
  playerId: string;
  playerName: string;
  franchiseId: string;
  franchiseName: string;
  matches: number;
  oversBalls: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  bestWickets: number;
  bestRuns: number;
}

export interface SquadPlayerTournamentStat {
  playerId: string;
  playerName: string;
  role: PlayerRole;
  isOverseas: boolean;
  franchiseId: string;
  matches: number;
  runs: number;
  balls: number;
  strikeRate: number;
  wickets: number;
  oversBalls: number;
  economy: number;
  mvpPoints: number;
}

export type ScreenRoute =
  | 'HOME'
  | 'HOST_SETUP'
  | 'JOIN_ROOM'
  | 'LOBBY'
  | 'AUCTION'
  | 'CAPTAIN_SELECT'
  | 'TOURNAMENT_HUB'
  | 'LINEUP'
  | 'TOSS'
  | 'MATCH_SIM'
  | 'CHAMPION';
