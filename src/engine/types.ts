export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export type EraPool = '2008-2010' | '2011-2015' | '2016-2020' | '2021-2027';

export const ALL_ERAS: EraPool[] = [
  '2008-2010',
  '2011-2015',
  '2016-2020',
  '2021-2027',
];

export interface PublicStats {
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
  startingPurseCr: number;
  maxOverseasSquad: number;
  maxOverseasPlaying: number;
  bidTimerSeconds: number;
  leagueRoundsDescription: string;
  hasFullPlayoffs: boolean;
}

export const GAME_MODES: Record<GameModeId, GameModeSpec> = {
  BLITZ: {
    id: 'BLITZ',
    label: 'Blitz Mode',
    minSquadSize: 6,
    maxSquadSize: 6,
    playingCount: 5,
    startingPurseCr: 40,
    maxOverseasSquad: 2,
    maxOverseasPlaying: 2,
    bidTimerSeconds: 8,
    leagueRoundsDescription: 'Single round-robin (2–3 matches/team) + Final',
    hasFullPlayoffs: false,
  },
  STANDARD: {
    id: 'STANDARD',
    label: 'Standard Mode',
    minSquadSize: 15,
    maxSquadSize: 15,
    playingCount: 11,
    startingPurseCr: 80,
    maxOverseasSquad: 5,
    maxOverseasPlaying: 3,
    bidTimerSeconds: 12,
    leagueRoundsDescription: 'Single round-robin + Final',
    hasFullPlayoffs: false,
  },
  SUPER_REALISTIC: {
    id: 'SUPER_REALISTIC',
    label: 'Super Realistic Mode',
    minSquadSize: 18,
    maxSquadSize: 25,
    playingCount: 11,
    startingPurseCr: 130,
    maxOverseasSquad: 8,
    maxOverseasPlaying: 4,
    bidTimerSeconds: 15,
    leagueRoundsDescription: 'Configurable league rounds + IPL Playoffs (Q1, Elim, Q2, Final)',
    hasFullPlayoffs: true,
  },
};

export interface RoomConfig {
  roomId: string;
  roomPin: string;
  hostFranchiseName: string;
  totalTeams: 4 | 6 | 8 | 10;
  mode: GameModeId;
  selectedEras: EraPool[];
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
  isBot: boolean;
  isHost: boolean;
  purseRemainingCr: number;
  squad: AcquiredPlayer[];
}

export interface AuctionState {
  pool: Player[];
  currentIndex: number;
  currentBidCr: number;
  highestBidderId: string | null;
  secondsRemaining: number;
  soldLog: Array<{
    player: Player;
    franchiseId: string | null;
    franchiseName: string;
    priceCr: number;
    sold: boolean;
  }>;
  status: 'BIDDING' | 'SOLD_BANNER' | 'UNSOLD_BANNER' | 'COMPLETE';
}

export interface MatchLineup {
  franchiseId: string;
  playingIds: string[];
  impactPlayerId: string | null;
}

export interface BattingLine {
  playerId: string;
  name: string;
  role: PlayerRole;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissalText: string;
  isImpactSubIn?: boolean;
}

export interface BowlingLine {
  playerId: string;
  name: string;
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

export interface InningsState {
  battingFranchiseId: string;
  bowlingFranchiseId: string;
  runs: number;
  wickets: number;
  ballsBowled: number;
  maxOvers: number;
  maxWickets: number;
  battingCard: BattingLine[];
  bowlingCard: BowlingLine[];
  strikerIndex: number;
  nonStrikerIndex: number;
  currentBowlerIndex: number;
  impactSubUsed: boolean;
  impactSubInName: string | null;
  impactSubOutName: string | null;
  currentOverBalls: string[];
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

export type ScreenRoute =
  | 'HOME'
  | 'HOST_SETUP'
  | 'JOIN_ROOM'
  | 'LOBBY'
  | 'AUCTION'
  | 'TOURNAMENT_HUB'
  | 'LINEUP'
  | 'MATCH_SIM'
  | 'CHAMPION';
