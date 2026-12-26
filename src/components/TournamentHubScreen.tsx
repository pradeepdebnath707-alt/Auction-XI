import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  FastForward,
  Flame,
  Gavel,
  Play,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import { formatOvers } from '../engine/matchSimulator';
import { computeTournamentLeaderboards } from '../engine/tournamentScheduler';
import {
  AuctionState,
  CareerState,
  Franchise,
  MatchFixture,
  PointsRow,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { BottomNavDock, DockTabId, TopHudBar } from './GameHudChrome';
import { CapBadgeSvg, getDisplayRoleTag } from './StadiumIcons';

interface TournamentHubScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  fixtures: MatchFixture[];
  pointsTable: PointsRow[];
  userFranchiseId: string;
  career?: CareerState | null;
  auctionSoldLog?: AuctionState['soldLog'];
  onPlayMatch: (fixture: MatchFixture) => void;
  onSimSingleFixture: (fixtureId: string) => void;
  onSimAllRemaining: () => void;
  onViewChampion: () => void;
  onOpenLegacyVault?: () => void;
  onOpenDynastyHub?: () => void;
}

type AwardsSubTab = 'ORANGE_CAP' | 'PURPLE_CAP' | 'SQUAD_MVP';

export const TournamentHubScreen: React.FC<TournamentHubScreenProps> = ({
  config,
  franchises,
  fixtures,
  pointsTable,
  userFranchiseId,
  career = null,
  auctionSoldLog = [],
  onPlayMatch,
  onSimSingleFixture,
  onSimAllRemaining,
  onViewChampion,
  onOpenLegacyVault,
  onOpenDynastyHub,
}) => {
  const mode = resolveModeSpec(config);
  const [dockTab, setDockTab] = useState<DockTabId>('STANDINGS');
  const [awardsTab, setAwardsTab] = useState<AwardsSubTab>('ORANGE_CAP');
  const [selectedSquadTeamId, setSelectedSquadTeamId] = useState<string>('ALL');
  const [expandedFranchiseId, setExpandedFranchiseId] = useState<string | null>(
    null,
  );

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
                  onOpenDynastyHub();
                }}
                className="neu-pill neu-press inline-flex items-center gap-1.5 border-[#F5B041]/55 bg-[#F5B041]/12 px-2.5 py-1.5 text-[11px] font-extrabold text-[#F5B041] hover:bg-[#F5B041]/25 whitespace-nowrap"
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
                  {fixtures.slice(0, 8).map((fx) => {
                    const home = getFranchise(fx.homeFranchiseId);
                    const away = getFranchise(fx.awayFranchiseId);
                    const involvesUser =
                      fx.homeFranchiseId === userFranchiseId ||
                      fx.awayFranchiseId === userFranchiseId;
                    return (
                      <div
                        key={fx.id}
                        className={`p-3.5 ${
                          involvesUser && !fx.completed
                            ? 'neu-card-highlight'
                            : 'neu-inset'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F5B82E]">
                              <span>
                                {fx.label}
                                {involvesUser ? ' · Your Match' : ''}
                              </span>
                              {fx.superOver && (
                                <span className="rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200">
                                  SUPER OVER
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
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
                          </div>

                          {!fx.completed && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playButtonTouch();
                                  onPlayMatch(fx);
                                }}
                                className="neu-press inline-flex items-center gap-1 rounded-lg bg-[#00E5FF] px-3 py-1.5 text-xs font-extrabold text-[#090D1A] hover:bg-[#3CEBFF]"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                <span>Play Live</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playButtonTouch();
                                  onSimSingleFixture(fx.id);
                                }}
                                className="neu-card neu-press px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-white"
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
                {fixtures.map((fx) => {
                  const home = getFranchise(fx.homeFranchiseId);
                  const away = getFranchise(fx.awayFranchiseId);
                  const involvesUser =
                    fx.homeFranchiseId === userFranchiseId ||
                    fx.awayFranchiseId === userFranchiseId;
                  return (
                    <div
                      key={fx.id}
                      className={`p-4 ${
                        involvesUser && !fx.completed
                          ? 'neu-card-highlight'
                          : fx.stage === 'FINAL'
                            ? 'neu-card-gold'
                            : 'neu-card'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5B82E]">
                            <span>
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
                          <div className="flex items-center gap-2 text-base font-bold text-white">
                            <span
                              className="rounded px-1.5 py-0.5 font-display text-xs font-extrabold text-white"
                              style={{
                                backgroundColor: home?.accentHex ?? '#1D4ED8',
                              }}
                            >
                              {home?.shortCode ?? 'TBD'}
                            </span>
                            <span>{home?.name ?? 'TBD'}</span>
                            <span className="text-slate-500 text-xs">vs</span>
                            <span
                              className="rounded px-1.5 py-0.5 font-display text-xs font-extrabold text-white"
                              style={{
                                backgroundColor: away?.accentHex ?? '#B91C1C',
                              }}
                            >
                              {away?.shortCode ?? 'TBD'}
                            </span>
                            <span>{away?.name ?? 'TBD'}</span>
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
                        </div>

                        {!fx.completed && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                onPlayMatch(fx);
                              }}
                              className="neu-press inline-flex items-center gap-1.5 rounded-xl bg-[#00E5FF] px-3.5 py-2 text-xs font-extrabold text-[#090D1A] hover:bg-[#3CEBFF]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Play Live</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playButtonTouch();
                                onSimSingleFixture(fx.id);
                              }}
                              className="neu-inset neu-press px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white"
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

          {/* DOCK TAB 3: AWARDS SHOWCASE (TROPHY ROOM) */}
          {dockTab === 'AWARDS' && (
            <div className="space-y-5">
              {/* 3-Card Hero Trophy Room */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {/* Tournament MVP */}
                <div className="neu-card-gold p-5 flex items-center gap-4 relative overflow-hidden">
                  <div className="relative shrink-0 h-16 w-16 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#F5B82E]/50 animate-crest-spin" />
                    <CapBadgeSvg variant="GOLD" className="h-12 w-12 relative z-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#F5B82E]">
                      Tournament MVP Leader
                    </div>
                    {mvpLeader ? (
                      <>
                        <div className="font-display text-2xl font-extrabold text-white truncate">
                          {mvpLeader.playerName}
                        </div>
                        <div className="text-xs text-slate-300 font-mono-num">
                          {mvpLeader.franchiseShortCode} ·{' '}
                          <strong className="text-[#F5B82E]">
                            {mvpLeader.mvpPoints.toFixed(1)} / 1000
                          </strong>{' '}
                          · {mvpLeader.mvpAwardsCount} POTM
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#090D1A]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#F5B82E]"
                            style={{
                              width: `${Math.min(100, Math.max(0, (mvpLeader.mvpPoints / 1000) * 100))}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Play matches to crown MVP leader
                      </div>
                    )}
                  </div>
                </div>

                {/* Orange Cap */}
                <div className="neu-card p-5 border-orange-500/35 flex items-center gap-4">
                  <div className="shrink-0 h-16 w-16 neu-inset flex items-center justify-center rounded-full">
                    <CapBadgeSvg variant="ORANGE" className="h-12 w-12" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400">
                      Orange Cap Holder
                    </div>
                    {orangeLeader ? (
                      <>
                        <div className="font-display text-2xl font-extrabold text-white truncate">
                          {orangeLeader.playerName}
                        </div>
                        <div className="text-xs text-slate-300 font-mono-num">
                          {orangeLeader.franchiseShortCode} ·{' '}
                          <strong className="text-orange-400">
                            {orangeLeader.runs} Runs
                          </strong>{' '}
                          · SR {orangeLeader.strikeRate.toFixed(1)}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Play matches to unlock Orange Cap
                      </div>
                    )}
                  </div>
                </div>

                {/* Purple Cap */}
                <div className="neu-card p-5 border-purple-500/35 flex items-center gap-4">
                  <div className="shrink-0 h-16 w-16 neu-inset flex items-center justify-center rounded-full">
                    <CapBadgeSvg variant="PURPLE" className="h-12 w-12" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-purple-400">
                      Purple Cap Holder
                    </div>
                    {purpleLeader ? (
                      <>
                        <div className="font-display text-2xl font-extrabold text-white truncate">
                          {purpleLeader.playerName}
                        </div>
                        <div className="text-xs text-slate-300 font-mono-num">
                          {purpleLeader.franchiseShortCode} ·{' '}
                          <strong className="text-purple-400">
                            {purpleLeader.wickets} Wkts
                          </strong>{' '}
                          · Econ {purpleLeader.economy.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Play matches to unlock Purple Cap
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-tab Selector */}
              <div
                role="tablist"
                aria-label="Awards Leaderboards"
                className="neu-card inline-flex flex-wrap items-center gap-1.5 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={awardsTab === 'ORANGE_CAP'}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setAwardsTab('ORANGE_CAP');
                  }}
                  className={`neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    awardsTab === 'ORANGE_CAP'
                      ? 'bg-orange-400 text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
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
                  className={`neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    awardsTab === 'PURPLE_CAP'
                      ? 'bg-purple-400 text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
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
                  className={`neu-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    awardsTab === 'SQUAD_MVP'
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>MVP &amp; Player of Tournament</span>
                </button>
                {onOpenLegacyVault && (
                  <button
                    type="button"
                    data-open-legacy-vault="true"
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      onOpenLegacyVault();
                    }}
                    className="neu-press inline-flex items-center gap-1.5 rounded-xl border border-[#F5B82E]/55 bg-[#F5B82E]/15 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[#FDE047] hover:bg-[#F5B82E]/25"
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
                      return (
                        <tr
                          key={p.playerId}
                          className="border-b border-white/5 text-slate-200"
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
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tag.bgClass} ${tag.textClass} ${tag.borderClass}`}
                            >
                              {tag.label}
                            </span>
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
        </div>
      </div>

      <BottomNavDock activeTab={dockTab} onSelectTab={setDockTab} />
    </main>
  );
};
