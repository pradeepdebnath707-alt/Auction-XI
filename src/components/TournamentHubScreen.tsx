import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  ChevronDown,
  ChevronUp,
  Crown,
  FastForward,
  Flame,
  Gavel,
  Lock,
  Play,
  ShieldCheck,
  Shirt,
  Swords,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import { formatOvers } from '../engine/matchSimulator';
import {
  computeTournamentLeaderboards,
  getNextActiveFixtureId,
} from '../engine/tournamentScheduler';
import {
  AuctionState,
  CareerDynastyState,
  CareerState,
  Franchise,
  MatchFixture,
  PointsRow,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { CricketAthleteRig } from './CricketAthleteRig';
import { DynastyTradeWindowPanel } from './DynastyTradeWindowPanel';
import { BottomNavDock, DockTabId, TopHudBar } from './GameHudChrome';
import { CapBadgeSvg, getDisplayRoleTag } from './StadiumIcons';
import { SimulationMatchPhase, SimulationMode } from '../engine/types';

interface TournamentHubScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  fixtures: MatchFixture[];
  pointsTable: PointsRow[];
  userFranchiseId: string;
  career?: CareerState | null;
  dynasty?: CareerDynastyState | null;
  devMode?: boolean;
  auctionSoldLog?: AuctionState['soldLog'];
  onPlayMatch: (fixture: MatchFixture) => void;
  onSimSingleFixture: (fixtureId: string) => void;
  onSimAllRemaining: () => void;
  onViewChampion: () => void;
  onOpenLegacyVault?: () => void;
  onOpenDynastyHub?: (tab?: 'OVERVIEW' | 'TRADES' | 'TREASURY' | 'FACILITIES' | 'ROOKIE_SALON' | 'LIFECYCLE' | 'STADIUM') => void;
  onUpdateDynasty?: (nextDynasty: CareerDynastyState, nextFranchises?: Franchise[]) => void;
  onOpenJerseyStudio?: () => void;
  onUpdateCaptaincy?: (captainId: string, viceCaptainId: string | null) => void;
  simulationMode?: SimulationMode;
  onToggleSimulationMode?: (nextMode: SimulationMode, phase: SimulationMatchPhase) => void;
}

type AwardsSubTab = 'ORANGE_CAP' | 'PURPLE_CAP' | 'SQUAD_MVP';

export const TournamentHubScreen: React.FC<TournamentHubScreenProps> = ({
  config,
  franchises,
  fixtures,
  pointsTable,
  userFranchiseId,
  career = null,
  dynasty = null,
  devMode = false,
  auctionSoldLog = [],
  onPlayMatch,
  onSimSingleFixture,
  onSimAllRemaining,
  onViewChampion,
  onOpenLegacyVault,
  onOpenDynastyHub,
  onUpdateDynasty,
  onOpenJerseyStudio,
  onUpdateCaptaincy,
  simulationMode = 'unreal',
  onToggleSimulationMode,
}) => {
  const mode = resolveModeSpec(config);
  const [dockTab, setDockTab] = useState<DockTabId>('STANDINGS');
  const [awardsTab, setAwardsTab] = useState<AwardsSubTab>('ORANGE_CAP');
  const [selectedSquadTeamId, setSelectedSquadTeamId] = useState<string>(() =>
    onOpenDynastyHub ? userFranchiseId : 'ALL',
  );
  const [expandedFranchiseId, setExpandedFranchiseId] = useState<string | null>(
    null,
  );
  const [chairStripExpanded, setChairStripExpanded] = useState<boolean>(true);

  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const leaderboards = useMemo(
    () => computeTournamentLeaderboards(fixtures, franchises),
    [fixtures, franchises],
  );

  const getFranchise = (id: string) => franchises.find((f) => f.id === id);

  const finalFixture = fixtures.find((f) => f.stage === 'FINAL');
  const tournamentFinished = Boolean(finalFixture?.completed);
  const pendingFixtures = fixtures.filter((f) => !f.completed);
  const nextActiveFixtureId = useMemo(
    () => getNextActiveFixtureId(fixtures),
    [fixtures],
  );
  const prioritizedQuickFixtures = useMemo(() => {
    const active = nextActiveFixtureId
      ? fixtures.find((f) => f.id === nextActiveFixtureId)
      : null;
    const upcomingLocked = fixtures.filter(
      (f) => !f.completed && f.id !== nextActiveFixtureId,
    );
    const completed = fixtures.filter((f) => f.completed);
    const ordered = [
      ...(active ? [active] : []),
      ...upcomingLocked,
      ...completed,
    ];
    return ordered.slice(0, 8);
  }, [fixtures, nextActiveFixtureId]);
  const orderedScheduleFixtures = useMemo(() => {
    const active = nextActiveFixtureId
      ? fixtures.find((f) => f.id === nextActiveFixtureId)
      : null;
    const rest = fixtures.filter((f) => f.id !== nextActiveFixtureId);
    return active ? [active, ...rest] : rest;
  }, [fixtures, nextActiveFixtureId]);

  const playerMetaById = useMemo(() => {
    const map = new Map<string, { ovr: number; specialAttr: string }>();
    for (const f of franchises) {
      for (const s of f.squad) {
        map.set(s.player.id, {
          ovr: s.player.ovr ?? 70,
          specialAttr: s.player.abilities?.[0] ?? '',
        });
      }
    }
    return map;
  }, [franchises]);

  const teamPlayers =
    selectedSquadTeamId === 'ALL'
      ? leaderboards.mvpLeaderboard
      : leaderboards.mvpLeaderboard.filter(
          (s) => s.franchiseId === selectedSquadTeamId,
        );

  const orangeLeader = leaderboards.orangeCapList[0] ?? null;
  const purpleLeader = leaderboards.purpleCapList[0] ?? null;
  const mvpLeader = leaderboards.mvpLeaderboard[0] ?? null;

  const maxPoints = Math.max(
    1,
    ...pointsTable.map((r) => Math.max(r.points, r.played * 2)),
  );

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={
          career
            ? `Year ${career.currentYear}/${career.maxYears} · ${mode.label}`
            : `${mode.label} · Season Hub`
        }
        purseRemainingCr={userFranchise?.purseRemainingCr}
        squadCount={userFranchise?.squad.length}
        maxSquadSize={mode.maxSquadSize}
        franchiseShortCode={userFranchise?.shortCode}
        franchiseAccentHex={userFranchise?.accentHex}
        rightActions={
          <>
            {onOpenDynastyHub && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onOpenDynastyHub('OVERVIEW');
                }}
                className="neu-pill neu-press inline-flex min-h-[34px] items-center gap-1.5 border-[#F5B041]/55 bg-[#F5B041]/12 px-2.5 py-1 text-[11px] font-extrabold text-[#F5B041] hover:bg-[#F5B041]/25 whitespace-nowrap"
              >
                <Trophy className="h-3 w-3" />
                <span>Dynasty Hub</span>
              </button>
            )}
            {!tournamentFinished && pendingFixtures.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onSimAllRemaining();
                }}
                className="neu-pill neu-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#F5B82E]/60 hover:text-white"
              >
                <FastForward className="h-3.5 w-3.5 text-[#F5B82E]" />
                <span>Simulate All Pending</span>
              </button>
            )}
            {tournamentFinished && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onViewChampion();
                }}
                className="gold-metallic-btn neu-press inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Crown Champion</span>
              </button>
            )}
          </>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-4 sm:px-8">
        <div className="mx-auto max-w-[1240px] space-y-5">
          {/* Compact Section Header */}
          <div className="neu-card px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#00E5FF]">
                {mode.oversPerInnings} Overs/Inn · Top-4 Playoffs ·{' '}
                {pendingFixtures.length} Pending Matches
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold gold-metallic-text">
                {dockTab === 'STANDINGS'
                  ? 'League Standings & Cutoff'
                  : dockTab === 'MATCHES'
                    ? 'Season Fixtures & Playoffs'
                    : dockTab === 'AWARDS'
                      ? 'Trophy Room & Cap Race'
                      : dockTab === 'SQUAD'
                        ? 'Franchise Squads & Stats'
                        : 'Auction Floor Recap'}
              </h1>
            </div>

            {pendingFixtures.length > 0 && dockTab === 'STANDINGS' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playScreenSlide();
                  setDockTab('MATCHES');
                }}
                className="neu-inset neu-press inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#00E5FF] hover:border-[#00E5FF]/50"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>Open Match Schedule ({pendingFixtures.length})</span>
              </button>
            )}
          </div>

          {career?.expansionLog && career.expansionLog.length > 0 && (
            <div className="rounded-xl border border-purple-400/35 bg-[#1B1033]/85 px-4 py-2.5 text-xs font-semibold text-purple-100 flex items-center justify-between gap-2">
              <span>
                League Expansion Bulletin: {career.expansionLog[career.expansionLog.length - 1]}
              </span>
              <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#F5B82E] shrink-0">
                Yr {career.currentYear}
              </span>
            </div>
          )}

          {/* DOCK TAB 1: STANDINGS */}
          {dockTab === 'STANDINGS' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              <section
                aria-label="Points Table"
                className="lg:col-span-7 neu-card p-5 overflow-x-auto"
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-white">
                    Points Table (Click any row for Team Spotlight)
                  </h2>
                  <span className="text-xs font-semibold text-[#00E5FF]">
                    Top 4 Qualify
                  </span>
                </div>

                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-3">Franchise</th>
                      <th className="py-2 px-2 text-right">P</th>
                      <th className="py-2 px-2 text-right">W</th>
                      <th className="py-2 px-2 text-right">L</th>
                      <th className="py-2 px-2 text-right">D</th>
                      <th className="py-2 px-2 text-right">NRR</th>
                      <th className="py-2 pl-2 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pointsTable.map((row, idx) => {
                      const isUser = row.franchiseId === userFranchiseId;
                      const inTop4 = idx < 4;
                      const franchiseObj = getFranchise(row.franchiseId);
                      const isExpanded = expandedFranchiseId === row.franchiseId;
                      const captainPlayer = franchiseObj?.squad.find(
                        (s) => s.player.id === franchiseObj.captainId,
                      );
                      const pct = Math.min(
                        100,
                        Math.round((row.points / maxPoints) * 100),
                      );

                      return (
                        <React.Fragment key={row.franchiseId}>
                          <tr
                            onClick={() => {
                              soundEngine.playButtonTouch();
                              setExpandedFranchiseId((prev) =>
                                prev === row.franchiseId ? null : row.franchiseId,
                              );
                            }}
                            aria-expanded={isExpanded}
                            className={`cursor-pointer border-b border-white/5 transition-colors hover:bg-[#17213E] ${
                              isUser
                                ? 'bg-[#16203D]/90 text-white font-semibold'
                                : inTop4
                                  ? 'bg-[#0E182F]/50 text-slate-200'
                                  : 'text-slate-300'
                            }`}
                          >
                            <td className="py-2.5 pr-2 font-mono-num text-xs">
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  inTop4
                                    ? 'text-[#00E5FF] font-bold'
                                    : 'text-slate-500'
                                }`}
                              >
                                {idx + 1}
                                {inTop4 ? 'Q' : ''}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className="inline-flex h-5 items-center rounded px-1.5 font-display text-[10px] font-extrabold text-white shrink-0"
                                  style={{
                                    backgroundColor:
                                      franchiseObj?.accentHex ?? '#1D4ED8',
                                  }}
                                >
                                  {row.shortCode}
                                </span>
                                <span className="truncate">
                                  {row.franchiseName}
                                  {isUser ? ' (You)' : ''}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {row.played}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-emerald-300">
                              {row.won}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-rose-300">
                              {row.lost}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {row.tied}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono-num ${
                                row.nrr >= 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {row.nrr >= 0
                                ? `+${row.nrr.toFixed(3)}`
                                : row.nrr.toFixed(3)}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono-num font-extrabold text-[#F5B82E]">
                              {row.points}
                            </td>
                          </tr>

                          {isExpanded && franchiseObj && (
                            <tr className="border-b border-white/10">
                              <td colSpan={8} className="p-3 bg-[#090D1A]/75">
                                <div className="neu-inset p-3.5 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
                                        Team Spotlight
                                      </span>
                                      <div className="font-bold text-white">
                                        {franchiseObj.name} · Capt:{' '}
                                        <span className="text-[#F5B82E]">
                                          {captainPlayer?.player.name ?? 'TBD'}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
                                      <span className="neu-pill px-2.5 py-0.5 text-emerald-300">
                                        W: {row.won}
                                      </span>
                                      <span className="neu-pill px-2.5 py-0.5 text-rose-300">
                                        L: {row.lost}
                                      </span>
                                      <span className="neu-pill px-2.5 py-0.5 text-[#00E5FF]">
                                        NRR:{' '}
                                        {row.nrr >= 0
                                          ? `+${row.nrr.toFixed(3)}`
                                          : row.nrr.toFixed(3)}
                                      </span>
                                      <span className="neu-pill px-2.5 py-0.5 text-[#F5B82E]">
                                        Purse Left:{' '}
                                        {formatCr(franchiseObj.purseRemainingCr)}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                                      <span>League Standing Progress</span>
                                      <span className="font-mono-num font-bold text-[#F5B82E]">
                                        {row.points} PTS ({row.played} Played)
                                      </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#050811]">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#F5B82E] transition-all duration-300"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}

                          {idx === 3 && pointsTable.length > 4 && (
                            <tr>
                              <td colSpan={8} className="py-2">
                                <div className="flex items-center gap-2">
                                  <div className="h-px flex-1 border-t border-dashed border-[#00E5FF]/60 shadow-[0_0_8px_rgba(0,229,255,0.45)]" />
                                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
                                    PLAYOFF CUTOFF
                                  </span>
                                  <div className="h-px flex-1 border-t border-dashed border-[#00E5FF]/60 shadow-[0_0_8px_rgba(0,229,255,0.45)]" />
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </section>

              {/* Quick Fixtures Preview beside Points Table */}
              <section
                aria-label="Upcoming Fixtures Quick View"
                className="lg:col-span-5 neu-card p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">
                    Next Fixtures
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playScreenSlide();
                      setDockTab('MATCHES');
                    }}
                    className="text-xs font-bold text-[#00E5FF] hover:underline"
                  >
                    View All ({fixtures.length})
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[430px] overflow-y-auto neu-scroll pr-1">
                  {prioritizedQuickFixtures.map((fx) => {
                    const home = getFranchise(fx.homeFranchiseId);
                    const away = getFranchise(fx.awayFranchiseId);
                    const involvesUser =
                      fx.homeFranchiseId === userFranchiseId ||
                      fx.awayFranchiseId === userFranchiseId;
                    const isUnlocked =
                      !fx.completed && fx.id === nextActiveFixtureId;
                    const isLocked = !fx.completed && !isUnlocked;
                    return (
                      <div
                        key={fx.id}
                        data-fixture-locked={isLocked ? 'true' : 'false'}
                        data-fixture-active={isUnlocked ? 'true' : 'false'}
                        className={`p-3.5 transition ${
                          isUnlocked
                            ? 'neu-card-highlight ring-1 ring-[#F5B041]/55'
                            : isLocked
                              ? 'neu-inset opacity-60'
                              : 'neu-inset'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F5B82E]">
                              {isUnlocked && (
                                <span className="inline-flex items-center gap-1 text-[#F5B041]">
                                  UP NEXT ·
                                </span>
                              )}
                              {isLocked && (
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <Lock className="h-3 w-3" />
                                  LOCKED ·
                                </span>
                              )}
                              <span className={isLocked ? 'text-slate-400' : ''}>
                                {fx.label}
                                {involvesUser ? ' · Your Match' : ''}
                              </span>
                              {fx.superOver && (
                                <span className="rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200">
                                  SUPER OVER
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-sm font-bold truncate ${
                                isLocked ? 'text-slate-300' : 'text-white'
                              }`}
                            >
                              {home?.shortCode ?? 'TBD'} vs{' '}
                              {away?.shortCode ?? 'TBD'}
                            </div>
                            {fx.pitch && (
                              <div className="text-[10px] text-purple-200/80 truncate mt-0.5">
                                {fx.pitch.name}
                                {fx.stage !== 'LEAGUE' ? ' · Neutral Playoff Strip' : ''}
                              </div>
                            )}
                            {fx.completed && fx.resultSummary && (
                              <p className="text-[11px] text-emerald-400 mt-0.5">
                                {fx.resultSummary}
                              </p>
                            )}
                            {isLocked && (
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                Complete previous match to unlock
                              </p>
                            )}
                          </div>

                          {!fx.completed && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() => {
                                  if (isLocked) return;
                                  soundEngine.playButtonTouch();
                                  onPlayMatch(fx);
                                }}
                                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                                  isLocked
                                    ? 'cursor-not-allowed border border-white/10 bg-[#141418] text-slate-500'
                                    : 'neu-press bg-[#00E5FF] text-[#090D1A] hover:bg-[#3CEBFF]'
                                }`}
                              >
                                {isLocked ? (
                                  <Lock className="h-3 w-3" />
                                ) : (
                                  <Play className="h-3 w-3 fill-current" />
                                )}
                                <span>{isLocked ? 'Locked' : 'Play Live'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() => {
                                  if (isLocked) return;
                                  soundEngine.playButtonTouch();
                                  onSimSingleFixture(fx.id);
                                }}
                                className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                                  isLocked
                                    ? 'cursor-not-allowed border border-white/10 bg-[#141418] text-slate-600'
                                    : 'neu-card neu-press text-slate-200 hover:text-white'
                                }`}
                              >
                                Instant
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* DOCK TAB 2: MATCHES */}
          {dockTab === 'MATCHES' && (
            <section aria-label="Full Match Schedule" className="space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {orderedScheduleFixtures.map((fx) => {
                  const home = getFranchise(fx.homeFranchiseId);
                  const away = getFranchise(fx.awayFranchiseId);
                  const involvesUser =
                    fx.homeFranchiseId === userFranchiseId ||
                    fx.awayFranchiseId === userFranchiseId;
                  const isUnlocked =
                    !fx.completed && fx.id === nextActiveFixtureId;
                  const isLocked = !fx.completed && !isUnlocked;
                  return (
                    <div
                      key={fx.id}
                      data-fixture-locked={isLocked ? 'true' : 'false'}
                      data-fixture-active={isUnlocked ? 'true' : 'false'}
                      className={`p-4 transition ${
                        isUnlocked
                          ? 'neu-card-highlight ring-1 ring-[#F5B041]/60 md:col-span-2'
                          : isLocked
                            ? 'neu-card opacity-55'
                            : fx.stage === 'FINAL'
                              ? 'neu-card-gold'
                              : 'neu-card'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5B82E]">
                            {isUnlocked && (
                              <span className="inline-flex items-center gap-1 text-[#F5B041]">
                                PRIORITY · NEXT MATCH ·
                              </span>
                            )}
                            {isLocked && (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Lock className="h-3.5 w-3.5" />
                                LOCKED ·
                              </span>
                            )}
                            <span className={isLocked ? 'text-slate-400' : ''}>
                              {fx.label}
                              {involvesUser ? ' · Your Match' : ''}
                            </span>
                            {fx.stage !== 'LEAGUE' && (
                              <span className="rounded border border-purple-400/40 bg-purple-900/45 px-1.5 py-0.5 text-[9px] font-bold text-purple-200">
                                Neutral Playoff Strip
                              </span>
                            )}
                            {fx.superOver && (
                              <span className="rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200">
                                SUPER OVER
                              </span>
                            )}
                          </div>
                          <div
                            className={`flex flex-wrap items-center gap-2 text-base font-bold ${
                              isLocked ? 'text-slate-300' : 'text-white'
                            }`}
                          >
                            <span
                              className="rounded px-1.5 py-0.5 font-display text-xs font-extrabold text-white"
                              style={{
                                backgroundColor: home?.accentHex ?? '#1D4ED8',
                              }}
                            >
                              {home?.shortCode ?? 'TBD'}
                            </span>
                            <span className="truncate">{home?.name ?? 'TBD'}</span>
                            <span className="text-slate-500 text-xs">vs</span>
                            <span
                              className="rounded px-1.5 py-0.5 font-display text-xs font-extrabold text-white"
                              style={{
                                backgroundColor: away?.accentHex ?? '#B91C1C',
                              }}
                            >
                              {away?.shortCode ?? 'TBD'}
                            </span>
                            <span className="truncate">{away?.name ?? 'TBD'}</span>
                          </div>
                          {fx.pitch && (
                            <p className="text-[11px] text-purple-200/80">
                              Pitch: {fx.pitch.name} · {fx.pitch.tagline}
                            </p>
                          )}
                          {fx.completed && fx.resultSummary && (
                            <p className="text-xs text-emerald-400">
                              {fx.resultSummary}
                            </p>
                          )}
                          {fx.completed && fx.manOfTheMatch && (
                            <p className="text-[11px] text-[#F5B82E]">
                              POTM: {fx.manOfTheMatch.playerName} (
                              {fx.manOfTheMatch.primaryFigures})
                            </p>
                          )}
                          {isLocked && (
                            <p className="text-[11px] text-slate-400">
                              Unlocks automatically once the active fixture is completed.
                            </p>
                          )}
                        </div>

                        {!fx.completed && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                if (isLocked) return;
                                soundEngine.playButtonTouch();
                                onPlayMatch(fx);
                              }}
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                                isLocked
                                  ? 'cursor-not-allowed border border-white/10 bg-[#141418] text-slate-500'
                                  : 'neu-press bg-[#00E5FF] text-[#090D1A] hover:bg-[#3CEBFF]'
                              }`}
                            >
                              {isLocked ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 fill-current" />
                              )}
                              <span>{isLocked ? 'Locked' : 'Play Live'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                if (isLocked) return;
                                soundEngine.playButtonTouch();
                                onSimSingleFixture(fx.id);
                              }}
                              className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold ${
                                isLocked
                                  ? 'cursor-not-allowed border border-white/10 bg-[#141418] text-slate-600'
                                  : 'neu-inset neu-press text-slate-200 hover:text-white'
                              }`}
                            >
                              Instant
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* DOCK TAB 3: AWARDS SHOWCASE (ZERO-PILL TROPHY ROOM + 4 CAREER EXTENSIONS) */}
          {dockTab === 'AWARDS' && (
            <div className="space-y-4">
              {/* Career Mode Only: 1. Chairperson Hub Control Strip */}
              {dynasty && (
                <section
                  data-chairperson-control-strip="true"
                  className="border-b border-[#2B2B33] bg-[#141418] rounded-xl px-3.5 py-2.5 space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => setChairStripExpanded((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#F5B041]">
                        <Crown className="h-3.5 w-3.5" />
                        <span>Chairperson Hub</span>
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#22C55E] tabular-nums inline-flex items-center gap-1">
                        <Wallet className="h-3 w-3" />
                        {devMode ? '₹∞ Cr' : formatCr(dynasty.clubTreasuryCr)}
                      </span>
                      <span className="text-[11px] text-[#A3A097] truncate">
                        {dynasty.sponsorships.length} Sponsors Active
                      </span>
                    </div>
                    {chairStripExpanded ? (
                      <ChevronUp className="h-4 w-4 text-[#A3A097] shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#A3A097] shrink-0" />
                    )}
                  </button>
                  {chairStripExpanded && onOpenDynastyHub && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#2B2B33] pt-2 text-[11px] font-bold">
                      {(
                        [
                          { tab: 'FACILITIES', label: 'Facilities & Medical' },
                          { tab: 'FACILITIES', label: 'Scouting & Coaching' },
                          { tab: 'ROOKIE_SALON', label: 'Rookie & Salon' },
                          { tab: 'STADIUM', label: 'Stadium & Pitch' },
                          { tab: 'TREASURY', label: 'Treasury & Swaps' },
                        ] as const
                      ).map((lnk) => (
                        <button
                          key={lnk.label}
                          type="button"
                          onClick={() => {
                            soundEngine.playButtonTouch();
                            onOpenDynastyHub(lnk.tab);
                          }}
                          className="min-h-[32px] border-b border-transparent text-[#F8F6F0]/85 hover:border-[#F5B041] hover:text-[#F5B041] transition whitespace-nowrap"
                        >
                          {lnk.label}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* 3-Card Hero Trophy Room (clean unboxed dark surfaces, zero blocky blue pills) */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Tournament MVP */}
                <div className="rounded-xl border border-[#F5B041]/35 bg-[#141418] p-4 flex items-center gap-3.5 relative overflow-hidden">
                  <div className="relative shrink-0 h-14 w-14 flex items-center justify-center">
                    <CapBadgeSvg variant="GOLD" className="h-11 w-11 relative z-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5B041]">
                      Tournament MVP
                    </div>
                    {mvpLeader ? (
                      <>
                        <div className="font-display text-xl font-extrabold text-[#F8F6F0] truncate">
                          {mvpLeader.playerName}
                        </div>
                        <div className="text-xs text-[#A3A097] font-mono-num tabular-nums">
                          {mvpLeader.franchiseShortCode} ·{' '}
                          <strong className="text-[#F5B041]">
                            {mvpLeader.mvpPoints.toFixed(1)}
                          </strong>{' '}
                          · {mvpLeader.mvpAwardsCount} POTM
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-[#A3A097]">
                        Play matches to crown MVP
                      </div>
                    )}
                  </div>
                </div>

                {/* Orange Cap */}
                <div className="rounded-xl border border-[#E85D3F]/35 bg-[#141418] p-4 flex items-center gap-3.5">
                  <div className="shrink-0 h-14 w-14 flex items-center justify-center">
                    <CapBadgeSvg variant="ORANGE" className="h-11 w-11" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#E85D3F]">
                      Orange Cap
                    </div>
                    {orangeLeader ? (
                      <>
                        <div className="font-display text-xl font-extrabold text-[#F8F6F0] truncate">
                          {orangeLeader.playerName}
                        </div>
                        <div className="text-xs text-[#A3A097] font-mono-num tabular-nums">
                          {orangeLeader.franchiseShortCode} ·{' '}
                          <strong className="text-[#E85D3F]">
                            {orangeLeader.runs} Runs
                          </strong>{' '}
                          · SR {orangeLeader.strikeRate.toFixed(1)}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-[#A3A097]">
                        Play matches to unlock
                      </div>
                    )}
                  </div>
                </div>

                {/* Purple Cap */}
                <div className="rounded-xl border border-[#8B5CF6]/35 bg-[#141418] p-4 flex items-center gap-3.5">
                  <div className="shrink-0 h-14 w-14 flex items-center justify-center">
                    <CapBadgeSvg variant="PURPLE" className="h-11 w-11" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8B5CF6]">
                      Purple Cap
                    </div>
                    {purpleLeader ? (
                      <>
                        <div className="font-display text-xl font-extrabold text-[#F8F6F0] truncate">
                          {purpleLeader.playerName}
                        </div>
                        <div className="text-xs text-[#A3A097] font-mono-num tabular-nums">
                          {purpleLeader.franchiseShortCode} ·{' '}
                          <strong className="text-[#8B5CF6]">
                            {purpleLeader.wickets} Wkts
                          </strong>{' '}
                          · Econ {purpleLeader.economy.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-[#A3A097]">
                        Play matches to unlock
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Career Mode Only: 2. Board Evaluation Scorecard + 3. Jersey Studio Quick-Access + 4. Inline Captaincy Panel */}
              {dynasty && userFranchise && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {/* 2. Board Evaluation Scorecard */}
                  {(() => {
                    const conf = dynasty.boardConfidence;
                    const statusLabel =
                      conf >= 82 ? 'Bonus Unlocked' : conf >= 58 ? 'Secure' : 'Under Review';
                    const statusColor =
                      conf >= 82 ? 'text-[#22C55E]' : conf >= 58 ? 'text-[#F5B041]' : 'text-[#E85D3F]';
                    const userStanding = pointsTable.find((r) => r.franchiseId === userFranchiseId);
                    const finHealth = dynasty.clubTreasuryCr >= 15 ? 'Strong' : dynasty.clubTreasuryCr >= 0 ? 'Stable' : 'Deficit';
                    return (
                      <div
                        data-board-evaluation-scorecard="true"
                        className="rounded-xl border border-[#2B2B33] bg-[#141418] p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#F8F6F0]">
                            <ShieldCheck className="h-4 w-4 text-[#F5B041]" />
                            <span>Board Evaluation</span>
                          </span>
                          <span className={`font-mono-num text-xs font-extrabold tabular-nums ${statusColor}`}>
                            {conf}% · {statusLabel}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0B0D]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#D9822B] to-[#F5B041]"
                            style={{ width: `${Math.min(100, Math.max(0, conf))}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                          <div>
                            <div className="text-[#A3A097]">Season Record</div>
                            <div className="font-mono-num font-bold text-[#F8F6F0]">
                              {userStanding ? `${userStanding.won}W-${userStanding.lost}L` : '0W-0L'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#A3A097]">Financial Health</div>
                            <div className="font-mono-num font-bold text-[#22C55E]">{finHealth}</div>
                          </div>
                          <div>
                            <div className="text-[#A3A097]">Fan Loyalty</div>
                            <div className="font-mono-num font-bold text-[#38BDF8]">{dynasty.stadium.fanLoyaltyPct}%</div>
                          </div>
                          <div>
                            <div className="text-[#A3A097]">Objectives</div>
                            <div className="font-mono-num font-bold text-[#F5B041]">
                              S{dynasty.seasonNumber}/16 · Top-4
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 3. Jersey Studio Quick-Access Card */}
                  <div
                    data-jersey-quick-access-card="true"
                    className="rounded-xl border border-[#2B2B33] bg-[#141418] p-4 flex items-center gap-3"
                  >
                    <div className="h-[96px] w-[72px] shrink-0 flex items-end justify-center overflow-hidden rounded-lg bg-[#0B0B0D]">
                      <CricketAthleteRig
                        player={
                          userFranchise.squad[0]?.player ?? {
                            id: 'preview_award',
                            name: userFranchise.name,
                            shortName: userFranchise.shortCode,
                            skinTone: 'medium_tan',
                            bodyBuild: 'athletic',
                          }
                        }
                        teamCode={userFranchise.shortCode}
                        customJerseyKit={dynasty.jerseyKit}
                        className="h-full w-auto"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#F5B041]">
                          <Shirt className="h-3.5 w-3.5" />
                          <span>Active Kit</span>
                        </div>
                        <div className="font-display text-sm font-extrabold text-[#F8F6F0] truncate">
                          {dynasty.jerseyKit.styleId.replace(/_/g, ' ')}
                        </div>
                        <div className="text-[10.5px] text-[#A3A097] truncate">
                          {dynasty.jerseyKit.materialId.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonTouch();
                          if (onOpenJerseyStudio) onOpenJerseyStudio();
                          else onOpenDynastyHub?.('OVERVIEW');
                        }}
                        className="w-full min-h-[40px] gold-metallic-btn neu-press rounded-lg px-3 py-1.5 text-xs font-extrabold text-[#0B0B0D]"
                      >
                        Customize Jersey
                      </button>
                    </div>
                  </div>

                  {/* 4. Inline Captaincy Panel (C & VC synced instantly) */}
                  <div
                    data-inline-captaincy-panel="true"
                    className="rounded-xl border border-[#2B2B33] bg-[#141418] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#F8F6F0]">
                        <Activity className="h-4 w-4 text-[#F5B041]" />
                        <span>Captaincy (C / VC)</span>
                      </span>
                      <span className="text-[10px] text-[#22C55E]">Instant Sync</span>
                    </div>
                    {userFranchise.squad.length === 0 ? (
                      <p className="text-xs text-[#A3A097]">Complete auction to assign Captain &amp; Vice-Captain.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <label className="block space-y-1">
                          <span className="text-[10px] font-bold uppercase text-[#F5B041]">Captain (C)</span>
                          <select
                            aria-label="Assign Captain"
                            value={userFranchise.captainId ?? userFranchise.squad[0].player.id}
                            onChange={(e) => {
                              const nextC = e.target.value;
                              const nextVc =
                                userFranchise.viceCaptainId === nextC
                                  ? null
                                  : (userFranchise.viceCaptainId ?? null);
                              onUpdateCaptaincy?.(nextC, nextVc);
                            }}
                            className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-xs text-[#F8F6F0]"
                          >
                            {userFranchise.squad.map((s) => (
                              <option key={s.player.id} value={s.player.id}>
                                {s.player.name} ({s.player.role})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] font-bold uppercase text-[#38BDF8]">Vice-Captain (VC)</span>
                          <select
                            aria-label="Assign Vice-Captain"
                            value={userFranchise.viceCaptainId ?? ''}
                            onChange={(e) => {
                              const nextC = userFranchise.captainId ?? userFranchise.squad[0].player.id;
                              const val = e.target.value || null;
                              onUpdateCaptaincy?.(nextC, val === nextC ? null : val);
                            }}
                            className="w-full min-h-[40px] rounded-lg border border-[#2B2B33] bg-[#0B0B0D] px-2.5 py-1.5 text-xs text-[#F8F6F0]"
                          >
                            <option value="">None</option>
                            {userFranchise.squad
                              .filter((s) => s.player.id !== userFranchise.captainId)
                              .map((s) => (
                                <option key={s.player.id} value={s.player.id}>
                                  {s.player.name} ({s.player.role})
                                </option>
                              ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sub-tab Selector — Unboxed Clean Underline Tabs (Zero Blocky Navy/Blue Pills) */}
              <div
                role="tablist"
                aria-label="Awards Leaderboards"
                className="flex flex-wrap items-center gap-5 border-b border-[#2B2B33] px-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={awardsTab === 'ORANGE_CAP'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setAwardsTab('ORANGE_CAP');
                  }}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-bold transition ${
                    awardsTab === 'ORANGE_CAP'
                      ? 'border-[#E85D3F] text-[#E85D3F]'
                      : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>Orange Cap</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={awardsTab === 'PURPLE_CAP'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setAwardsTab('PURPLE_CAP');
                  }}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-bold transition ${
                    awardsTab === 'PURPLE_CAP'
                      ? 'border-[#8B5CF6] text-[#8B5CF6]'
                      : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Purple Cap</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={awardsTab === 'SQUAD_MVP'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setAwardsTab('SQUAD_MVP');
                  }}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-bold transition ${
                    awardsTab === 'SQUAD_MVP'
                      ? 'border-[#F5B041] text-[#F5B041]'
                      : 'border-transparent text-[#A3A097] hover:text-[#F8F6F0]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>MVP</span>
                </button>
                {onOpenLegacyVault && (
                  <button
                    type="button"
                    data-open-legacy-vault="true"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      onOpenLegacyVault();
                    }}
                    className="ml-auto min-h-[40px] inline-flex items-center gap-1.5 border-b-2 border-transparent pb-2 text-xs font-extrabold uppercase tracking-wide text-[#F5B041] hover:border-[#F5B041] transition"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Legacy &amp; Records</span>
                  </button>
                )}
              </div>

              {awardsTab === 'ORANGE_CAP' && (
                <section className="neu-card p-5 overflow-x-auto">
                  <h2 className="text-sm font-bold text-orange-400 mb-3">
                    Orange Cap — Top Run Scorers
                  </h2>
                  {leaderboards.orangeCapList.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      Complete a match to populate tournament batting statistics.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-3">Player</th>
                          <th className="py-2 pr-3">Franchise</th>
                          <th className="py-2 px-2 text-right">M</th>
                          <th className="py-2 px-2 text-right">R</th>
                          <th className="py-2 px-2 text-right">HS</th>
                          <th className="py-2 px-2 text-right">SR</th>
                          <th className="py-2 px-2 text-right">4s</th>
                          <th className="py-2 px-2 text-right">6s</th>
                          <th className="py-2 pl-2 text-right">POTM</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboards.orangeCapList.slice(0, 15).map((r, idx) => (
                          <tr
                            key={r.playerId}
                            className={`border-b border-white/5 ${
                              idx < 5 ? 'bg-orange-500/[0.04]' : ''
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-white">
                              {r.playerName}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-300">
                              {r.franchiseShortCode}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.matches}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num font-bold text-orange-400">
                              {r.runs}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.highestScore}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.strikeRate.toFixed(1)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-[#00E5FF]">
                              {r.fours}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-[#F5B82E]">
                              {r.sixes}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono-num font-bold text-amber-300">
                              {r.mvpAwardsCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              )}

              {awardsTab === 'PURPLE_CAP' && (
                <section className="neu-card p-5 overflow-x-auto">
                  <h2 className="text-sm font-bold text-purple-400 mb-3">
                    Purple Cap — Top Wicket Takers
                  </h2>
                  {leaderboards.purpleCapList.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      Complete a match to populate tournament bowling statistics.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-3">Player</th>
                          <th className="py-2 pr-3">Franchise</th>
                          <th className="py-2 px-2 text-right">M</th>
                          <th className="py-2 px-2 text-right">Overs</th>
                          <th className="py-2 px-2 text-right">W</th>
                          <th className="py-2 px-2 text-right">ECON</th>
                          <th className="py-2 px-2 text-right">4s</th>
                          <th className="py-2 px-2 text-right">6s</th>
                          <th className="py-2 px-2 text-right">Best</th>
                          <th className="py-2 pl-2 text-right">POTM</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboards.purpleCapList.slice(0, 15).map((r, idx) => (
                          <tr
                            key={r.playerId}
                            className={`border-b border-white/5 ${
                              idx < 5 ? 'bg-purple-500/[0.05]' : ''
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-white">
                              {r.playerName}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-300">
                              {r.franchiseShortCode}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.matches}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {formatOvers(r.oversBalls)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num font-bold text-purple-400">
                              {r.wickets}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.economy.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                              {r.foursConceded}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-rose-300">
                              {r.sixesConceded}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {r.bestWickets}/{r.bestRuns}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono-num font-bold text-amber-300">
                              {r.mvpAwardsCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              )}

              {awardsTab === 'SQUAD_MVP' && (
                <section className="neu-card p-5 overflow-x-auto">
                  <h2 className="text-sm font-bold text-[#F5B82E] mb-3">
                    MVP / Player of the Tournament Standings
                  </h2>
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Player</th>
                        <th className="py-2 pr-3">Team</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 px-2 text-right">M</th>
                        <th className="py-2 px-2 text-right">Runs</th>
                        <th className="py-2 px-2 text-right">Wkts</th>
                        <th className="py-2 px-2 text-right">Ct/St</th>
                        <th className="py-2 px-2 text-right">POTM</th>
                        <th className="py-2 pl-2 text-right">MVP (/1000)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboards.mvpLeaderboard.slice(0, 20).map((p, idx) => (
                        <tr
                          key={p.playerId}
                          className={`border-b border-white/5 ${
                            idx < 5 ? 'bg-[#F5B82E]/[0.05]' : ''
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-white">
                            {p.playerName}
                            {p.isOverseas ? ' (OVS)' : ''}
                          </td>
                          <td className="py-2.5 pr-3 text-xs font-semibold text-slate-300">
                            {p.franchiseShortCode}
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-slate-400">
                            {p.role}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.matches}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.runs}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.wickets}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                            {p.catches + p.stumpings}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#F5B82E]">
                            {p.mvpAwardsCount}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono-num font-bold text-[#00E5FF]">
                            <div className="inline-flex flex-col items-end gap-1 min-w-[82px]">
                              <span>{p.mvpPoints.toFixed(1)}</span>
                              <div className="h-1 w-20 overflow-hidden rounded-full bg-[#090D1A]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#F5B82E]"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, (p.mvpPoints / 1000) * 100))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          )}

          {/* DOCK TAB 4: SQUAD */}
          {dockTab === 'SQUAD' && (
            <section className="neu-card p-5 space-y-4 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#F5B82E]">
                    Franchise Squads &amp; Season Stats
                  </h2>
                  <p className="text-xs text-slate-400">
                    Filter by franchise to inspect player stats and impact ratings.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSelectedSquadTeamId('ALL');
                    }}
                    className={`neu-press rounded-lg px-3 py-1.5 text-xs font-bold ${
                      selectedSquadTeamId === 'ALL'
                        ? 'bg-[#F5B82E] text-[#090D1A]'
                        : 'neu-inset text-slate-300'
                    }`}
                  >
                    All Franchises
                  </button>
                  {franchises.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonTouch();
                        setSelectedSquadTeamId(f.id);
                      }}
                      className={`neu-press rounded-lg px-3 py-1.5 text-xs font-bold ${
                        selectedSquadTeamId === f.id
                          ? 'bg-[#00E5FF] text-[#090D1A]'
                          : 'neu-inset text-slate-300'
                      }`}
                    >
                      {f.shortCode}
                    </button>
                  ))}
                </div>
              </div>

              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Player</th>
                    <th className="py-2 pr-3">Team</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 px-2 text-right">OVR</th>
                    <th className="py-2 px-2 text-right">M</th>
                    <th className="py-2 px-2 text-right">Runs</th>
                    <th className="py-2 px-2 text-right">Wkts</th>
                    <th className="py-2 px-2 text-right">Ct/St</th>
                    <th className="py-2 px-2 text-right">POTM</th>
                    <th className="py-2 pl-2 text-right">Impact Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {teamPlayers
                    .slice(0, selectedSquadTeamId === 'ALL' ? 25 : 40)
                    .map((p, idx) => {
                      const tag = getDisplayRoleTag(p.role);
                      const meta = playerMetaById.get(p.playerId);
                      return (
                        <tr
                          key={p.playerId}
                          className="border-b border-white/5 text-slate-200"
                        >
                          <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-white">
                            <div>
                              {p.playerName}
                              {p.isOverseas ? ' (OVS)' : ''}
                            </div>
                            {meta?.specialAttr && (
                              <div className="text-[10px] font-semibold text-[#F5B041]">
                                ★ {meta.specialAttr}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-xs font-semibold text-slate-300">
                            {p.franchiseShortCode}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tag.bgClass} ${tag.textClass} ${tag.borderClass}`}
                            >
                              {tag.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num font-extrabold text-[#F5B041]">
                            {meta?.ovr ?? '—'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.matches}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.runs}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            {p.wickets}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                            {p.catches + p.stumpings}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#F5B82E]">
                            {p.mvpAwardsCount}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono-num font-bold text-[#00E5FF]">
                            {p.mvpPoints.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </section>
          )}

          {/* DOCK TAB 5: AUCTION RECAP LOG */}
          {dockTab === 'AUCTION' && (
            <section className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {franchises.map((f) => (
                  <div key={f.id} className="neu-card p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded px-2 py-0.5 font-display text-xs font-extrabold text-white"
                        style={{ backgroundColor: f.accentHex }}
                      >
                        {f.shortCode}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#F5B82E]">
                        {formatCr(f.purseRemainingCr)}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {f.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {f.squad.length} Players Signed
                    </div>
                  </div>
                ))}
              </div>

              <div className="neu-card p-5 overflow-x-auto">
                <div className="flex items-center gap-2 mb-3">
                  <Gavel className="h-4 w-4 text-[#F5B82E]" />
                  <h2 className="text-sm font-bold text-white">
                    Auction Ledger ({auctionSoldLog.length} Recorded Lots)
                  </h2>
                </div>
                {auctionSoldLog.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Auction completed via fast resolution; inspect Franchise Squads under the SQUAD tab.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {auctionSoldLog.slice(0, 48).map((entry, idx) => {
                      const roleTag = getDisplayRoleTag(
                        entry.player.role,
                        entry.player.bowlingStyle,
                      );
                      return (
                        <div
                          key={`${entry.player.id}-${idx}`}
                          className="neu-inset flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded border px-1 py-0 text-[10px] font-bold ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                              >
                                {roleTag.label}
                              </span>
                              <span className="truncate font-bold text-white">
                                {entry.player.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {entry.sold
                                ? `${entry.franchiseName}${entry.viaBotResolution ? ' · Auto' : ''}`
                                : 'Unsold'}
                            </div>
                          </div>
                          <span
                            className={`font-mono-num font-bold shrink-0 ${
                              entry.sold ? 'text-[#F5B82E]' : 'text-rose-400'
                            }`}
                          >
                            {entry.sold ? formatCr(entry.priceCr) : 'UNSOLD'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {dockTab === 'TRADES' && dynasty && (
            <section className="space-y-3" data-tournament-trades-tab="true">
              <DynastyTradeWindowPanel
                dynasty={dynasty}
                franchises={franchises}
                userFranchiseId={userFranchiseId}
                devMode={devMode}
                isPostSeason={Boolean(tournamentFinished || dynasty.tradeWindowSurgeActive)}
                onExecuteTrade={(nextDynasty, nextFranchises) => {
                  onUpdateDynasty?.(nextDynasty, nextFranchises);
                }}
              />
            </section>
          )}
        </div>
      </div>

      <BottomNavDock
        activeTab={dockTab}
        onSelectTab={setDockTab}
        showTradesTab={Boolean(dynasty)}
      />
    </main>
  );
};
