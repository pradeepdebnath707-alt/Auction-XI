import { CAREER_STORAGE_KEY } from '../engine/careerEngine';
import { formatOvers } from '../engine/matchSimulator';
import {
  Franchise,
  InningsState,
  MatchFixture,
  OrangeCapRow,
  PointsRow,
  PurpleCapRow,
  SquadPlayerTournamentStat,
} from '../engine/types';

export const LEAGUE_HISTORY_STORAGE_KEY = 'auction_xi_history';
export const ACTIVE_SEASON_STORAGE_KEY = 'auction_xi_active_season_v1';

export interface SavedInningsSummary {
  teamShortCode: string;
  runs: number;
  wickets: number;
  oversText: string;
  topBatters: Array<{ name: string; runs: number; balls: number; out: boolean }>;
  topBowlers: Array<{ name: string; wickets: number; runsConceded: number; oversText: string }>;
}

export interface SavedMatchRecord {
  id: string;
  label: string;
  stage: MatchFixture['stage'];
  homeShortCode: string;
  awayShortCode: string;
  winnerShortCode: string | null;
  resultSummary: string;
  manOfTheMatchName: string | null;
  manOfTheMatchTeam: string | null;
  manOfTheMatchFigures: string | null;
  innings: SavedInningsSummary[];
}

export interface SavedLeagueSeason {
  id: string;
  completedAtIso: string;
  careerId?: string;
  careerYear?: number;
  modeLabel: string;
  totalTeams: number;
  userFranchiseShortCode: string;
  champion: {
    id: string;
    name: string;
    shortCode: string;
    accentHex: string;
  };
  runnerUp: {
    id: string;
    name: string;
    shortCode: string;
    accentHex: string;
  } | null;
  finalSummary: string;
  orangeCap: {
    playerName: string;
    franchiseShortCode: string;
    runs: number;
    strikeRate: number;
  } | null;
  purpleCap: {
    playerName: string;
    franchiseShortCode: string;
    wickets: number;
    economy: number;
  } | null;
  mvp: {
    playerName: string;
    franchiseShortCode: string;
    mvpPoints: number;
    mvpAwardsCount: number;
  } | null;
  standings: Array<{
    franchiseId: string;
    shortCode: string;
    franchiseName: string;
    played: number;
    won: number;
    lost: number;
    points: number;
    nrr: number;
  }>;
  matches: SavedMatchRecord[];
}

function summarizeInnings(
  inn: InningsState | null | undefined,
  franchises: Franchise[],
): SavedInningsSummary | null {
  if (!inn) return null;
  const team = franchises.find((f) => f.id === inn.battingFranchiseId);
  const topBatters = [...inn.battingCard]
    .filter((b) => b.balls > 0 || b.runs > 0 || b.out)
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 3)
    .map((b) => ({ name: b.name, runs: b.runs, balls: b.balls, out: b.out }));
  const topBowlers = [...inn.bowlingCard]
    .filter((b) => b.oversBalls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
    .slice(0, 3)
    .map((b) => ({
      name: b.name,
      wickets: b.wickets,
      runsConceded: b.runsConceded,
      oversText: formatOvers(b.oversBalls),
    }));
  return {
    teamShortCode: team?.shortCode ?? inn.battingFranchiseId,
    runs: inn.runs,
    wickets: inn.wickets,
    oversText: formatOvers(inn.ballsBowled),
    topBatters,
    topBowlers,
  };
}

export function buildSavedSeasonRecord(params: {
  seasonId: string;
  careerId?: string;
  careerYear?: number;
  modeLabel: string;
  totalTeams: number;
  userFranchiseShortCode: string;
  champion: Franchise;
  franchises: Franchise[];
  fixtures: MatchFixture[];
  pointsTable: PointsRow[];
  orangeCap: OrangeCapRow | null;
  purpleCap: PurpleCapRow | null;
  mvpLeader: SquadPlayerTournamentStat | null;
}): SavedLeagueSeason {
  const {
    seasonId,
    careerId,
    careerYear,
    modeLabel,
    totalTeams,
    userFranchiseShortCode,
    champion,
    franchises,
    fixtures,
    pointsTable,
    orangeCap,
    purpleCap,
    mvpLeader,
  } = params;

  const finalFixture = fixtures.find((f) => f.stage === 'FINAL');
  const runnerUpId =
    finalFixture && finalFixture.winnerId
      ? finalFixture.homeFranchiseId === finalFixture.winnerId
        ? finalFixture.awayFranchiseId
        : finalFixture.homeFranchiseId
      : pointsTable.find((r) => r.franchiseId !== champion.id)?.franchiseId;
  const runnerUpFranchise = franchises.find((f) => f.id === runnerUpId) ?? null;

  const completedMatches: SavedMatchRecord[] = fixtures
    .filter((f) => f.completed)
    .map((f) => {
      const home = franchises.find((fr) => fr.id === f.homeFranchiseId);
      const away = franchises.find((fr) => fr.id === f.awayFranchiseId);
      const winner = franchises.find((fr) => fr.id === f.winnerId);
      const inningsList = [f.innings1, f.innings2, f.innings3, f.innings4]
        .map((inn) => summarizeInnings(inn, franchises))
        .filter((x): x is SavedInningsSummary => x !== null);

      return {
        id: f.id,
        label: f.label,
        stage: f.stage,
        homeShortCode: home?.shortCode ?? 'HOME',
        awayShortCode: away?.shortCode ?? 'AWAY',
        winnerShortCode: winner?.shortCode ?? null,
        resultSummary: f.resultSummary ?? 'Completed',
        manOfTheMatchName: f.manOfTheMatch?.playerName ?? null,
        manOfTheMatchTeam: f.manOfTheMatch?.franchiseShortCode ?? null,
        manOfTheMatchFigures: f.manOfTheMatch?.primaryFigures ?? null,
        innings: inningsList,
      };
    });

  return {
    id: seasonId,
    completedAtIso: new Date().toISOString(),
    careerId,
    careerYear,
    modeLabel,
    totalTeams,
    userFranchiseShortCode,
    champion: {
      id: champion.id,
      name: champion.name,
      shortCode: champion.shortCode,
      accentHex: champion.accentHex,
    },
    runnerUp: runnerUpFranchise
      ? {
          id: runnerUpFranchise.id,
          name: runnerUpFranchise.name,
          shortCode: runnerUpFranchise.shortCode,
          accentHex: runnerUpFranchise.accentHex,
        }
      : null,
    finalSummary: finalFixture?.resultSummary ?? `${champion.name} won the championship`,
    orangeCap: orangeCap
      ? {
          playerName: orangeCap.playerName,
          franchiseShortCode: orangeCap.franchiseShortCode,
          runs: orangeCap.runs,
          strikeRate: orangeCap.strikeRate,
        }
      : null,
    purpleCap: purpleCap
      ? {
          playerName: purpleCap.playerName,
          franchiseShortCode: purpleCap.franchiseShortCode,
          wickets: purpleCap.wickets,
          economy: purpleCap.economy,
        }
      : null,
    mvp: mvpLeader
      ? {
          playerName: mvpLeader.playerName,
          franchiseShortCode: mvpLeader.franchiseShortCode,
          mvpPoints: mvpLeader.mvpPoints,
          mvpAwardsCount: mvpLeader.mvpAwardsCount,
        }
      : null,
    standings: pointsTable.map((row) => ({
      franchiseId: row.franchiseId,
      shortCode: row.shortCode,
      franchiseName: row.franchiseName,
      played: row.played,
      won: row.won,
      lost: row.lost,
      points: row.points,
      nrr: row.nrr,
    })),
    matches: completedMatches,
  };
}

export function loadLeagueHistory(
  storage: Pick<Storage, 'getItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): SavedLeagueSeason[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LEAGUE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedLeagueSeason[];
  } catch {
    return [];
  }
}

export function saveLeagueSeasonToHistory(
  season: SavedLeagueSeason,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): SavedLeagueSeason[] {
  const existing = loadLeagueHistory(storage);
  const filtered = existing.filter((s) => s.id !== season.id);
  const updated = [season, ...filtered].slice(0, 25);
  if (storage) {
    try {
      storage.setItem(LEAGUE_HISTORY_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota exceeded errors
    }
  }
  historyListeners.forEach((fn) => fn(updated));
  return updated;
}

export function wipeAllAuctionXiStorage(
  storage: Pick<Storage, 'removeItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.removeItem(LEAGUE_HISTORY_STORAGE_KEY);
    storage.removeItem(ACTIVE_SEASON_STORAGE_KEY);
    storage.removeItem(CAREER_STORAGE_KEY);
    storage.removeItem('auction_xi_save_slots_v1');
  } catch {
    // Ignore storage removal errors
  }
}

const historyListeners = new Set<(seasons: SavedLeagueSeason[]) => void>();
const wipeListeners = new Set<() => void>();

export function subscribeLeagueHistory(
  listener: (seasons: SavedLeagueSeason[]) => void,
): () => void {
  historyListeners.add(listener);
  return () => {
    historyListeners.delete(listener);
  };
}

export function subscribeWipeAllData(listener: () => void): () => void {
  wipeListeners.add(listener);
  return () => {
    wipeListeners.delete(listener);
  };
}

export function triggerWipeAllSaveData(): void {
  wipeAllAuctionXiStorage();
  historyListeners.forEach((fn) => fn([]));
  wipeListeners.forEach((fn) => fn());
}

