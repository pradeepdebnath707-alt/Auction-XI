import React, { useMemo, useState } from 'react';
import { Award, FastForward, Flame, Play, Trophy, Users } from 'lucide-react';
import { formatOvers } from '../engine/matchSimulator';
import { computeTournamentLeaderboards } from '../engine/tournamentScheduler';
import {
  Franchise,
  MatchFixture,
  PointsRow,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';

interface TournamentHubScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  fixtures: MatchFixture[];
  pointsTable: PointsRow[];
  userFranchiseId: string;
  onPlayMatch: (fixture: MatchFixture) => void;
  onSimSingleFixture: (fixtureId: string) => void;
  onSimAllRemaining: () => void;
  onViewChampion: () => void;
}

type HubTab = 'STANDINGS' | 'ORANGE_CAP' | 'PURPLE_CAP' | 'SQUAD_MVP';

export const TournamentHubScreen: React.FC<TournamentHubScreenProps> = ({
  config,
  franchises,
  fixtures,
  pointsTable,
  userFranchiseId,
  onPlayMatch,
  onSimSingleFixture,
  onSimAllRemaining,
  onViewChampion,
}) => {
  const mode = resolveModeSpec(config);
  const [activeTab, setActiveTab] = useState<HubTab>('STANDINGS');
  const [selectedSquadTeamId, setSelectedSquadTeamId] = useState<string>('ALL');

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

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1220px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              Room #{config.roomId} · {mode.label} · {mode.oversPerInnings} Overs/Inn · Top-4 Playoffs
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Tournament Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!tournamentFinished && pendingFixtures.length > 0 && (
              <button
                type="button"
                onClick={onSimAllRemaining}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#111830] px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-[#D4AF37]"
              >
                <FastForward className="h-4 w-4 text-[#D4AF37]" />
                <span>Simulate All Pending</span>
              </button>
            )}
            {tournamentFinished && (
              <button
                type="button"
                onClick={onViewChampion}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-[#0B1021] hover:bg-[#E5C454]"
              >
                <Trophy className="h-4 w-4" />
                <span>Crown Champion</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Tab Tournament Center Bar */}
        <div
          role="tablist"
          aria-label="Tournament Hub Sections"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#111830] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'STANDINGS'}
            onClick={() => setActiveTab('STANDINGS')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'STANDINGS'
                ? 'bg-[#00E5FF] text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Points Table &amp; Fixtures</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ORANGE_CAP'}
            onClick={() => setActiveTab('ORANGE_CAP')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'ORANGE_CAP'
                ? 'bg-orange-400 text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Orange Cap</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PURPLE_CAP'}
            onClick={() => setActiveTab('PURPLE_CAP')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'PURPLE_CAP'
                ? 'bg-purple-400 text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>Purple Cap</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SQUAD_MVP'}
            onClick={() => setActiveTab('SQUAD_MVP')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'SQUAD_MVP'
                ? 'bg-[#D4AF37] text-[#0B1021]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>MVP &amp; Player of Tournament</span>
          </button>
        </div>

        {/* Tab 1: Points Table & Fixtures */}
        {activeTab === 'STANDINGS' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <section className="lg:col-span-6 rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-white">Points Table</h2>
                <span className="text-xs text-[#00E5FF]">
                  Top 4 Qualify for Playoffs
                </span>
              </div>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Franchise</th>
                    <th className="py-2 px-2 text-right">P</th>
                    <th className="py-2 px-2 text-right">W</th>
                    <th className="py-2 px-2 text-right">L</th>
                    <th className="py-2 px-2 text-right">D</th>
                    <th className="py-2 px-2 text-right">PTS</th>
                    <th className="py-2 pl-2 text-right">NRR</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsTable.map((row, idx) => {
                    const isUser = row.franchiseId === userFranchiseId;
                    const inTop4 = idx < 4;
                    return (
                      <tr
                        key={row.franchiseId}
                        className={`border-b border-white/5 ${
                          isUser
                            ? 'bg-[#16203D] text-white font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-mono-num text-xs">
                          <span
                            className={
                              inTop4 ? 'text-[#00E5FF] font-bold' : 'text-slate-500'
                            }
                          >
                            {idx + 1}
                            {inTop4 ? ' (Q)' : ''}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          {row.franchiseName}
                          {isUser ? ' (You)' : ''}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num">
                          {row.played}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num">
                          {row.won}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num">
                          {row.lost}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num">
                          {row.tied}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#D4AF37]">
                          {row.points}
                        </td>
                        <td
                          className={`py-2.5 pl-2 text-right font-mono-num ${
                            row.nrr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {row.nrr >= 0
                            ? `+${row.nrr.toFixed(3)}`
                            : row.nrr.toFixed(3)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            <section className="lg:col-span-6 space-y-3">
              <h2 className="text-base font-bold text-white">Match Schedule</h2>
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {fixtures.map((fx) => {
                  const home = getFranchise(fx.homeFranchiseId);
                  const away = getFranchise(fx.awayFranchiseId);
                  const involvesUser =
                    fx.homeFranchiseId === userFranchiseId ||
                    fx.awayFranchiseId === userFranchiseId;
                  return (
                    <div
                      key={fx.id}
                      className={`rounded-xl border p-4 ${
                        involvesUser && !fx.completed
                          ? 'border-[#00E5FF]/50 bg-[#16203D]'
                          : 'border-white/10 bg-[#111830]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                            {fx.label}
                            {involvesUser ? ' · Your Match' : ''}
                          </div>
                          <div className="text-base font-bold text-white mt-0.5">
                            {home?.name ?? 'TBD'} vs {away?.name ?? 'TBD'}
                          </div>
                          {fx.completed && fx.resultSummary && (
                            <p className="text-xs text-emerald-400 mt-1">
                              {fx.resultSummary}
                            </p>
                          )}
                        </div>

                        {!fx.completed && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onPlayMatch(fx)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00E5FF] px-3.5 py-2 text-xs font-bold text-[#0B1021] hover:bg-[#3CEBFF]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Play Live</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSimSingleFixture(fx.id)}
                              className="rounded-lg border border-white/15 bg-[#0B1021] px-3 py-2 text-xs font-semibold text-slate-300 hover:border-white/30 hover:text-white"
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

        {/* Tab 2: Orange Cap Leaderboard */}
        {activeTab === 'ORANGE_CAP' && (
          <section className="rounded-xl border border-white/10 bg-[#111830] p-6 overflow-x-auto">
            <h2 className="text-base font-bold text-orange-400 mb-4">
              Orange Cap — Top Run Scorers
            </h2>
            {leaderboards.orangeCapList.length === 0 ? (
              <p className="text-sm text-slate-400">
                Complete a match to populate tournament batting statistics.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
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
                      className="border-b border-white/5 text-slate-200"
                    >
                      <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-white">
                        {r.playerName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">
                        <span className="font-semibold text-slate-200">
                          {r.franchiseShortCode}
                        </span>{' '}
                        <span className="hidden sm:inline text-xs text-slate-500">
                          · {r.franchiseName}
                        </span>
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
                      <td className="py-2.5 px-2 text-right font-mono-num text-[#D4AF37]">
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

        {/* Tab 3: Purple Cap Leaderboard */}
        {activeTab === 'PURPLE_CAP' && (
          <section className="rounded-xl border border-white/10 bg-[#111830] p-6 overflow-x-auto">
            <h2 className="text-base font-bold text-purple-400 mb-4">
              Purple Cap — Top Wicket Takers
            </h2>
            {leaderboards.purpleCapList.length === 0 ? (
              <p className="text-sm text-slate-400">
                Complete a match to populate tournament bowling statistics.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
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
                      className="border-b border-white/5 text-slate-200"
                    >
                      <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-white">
                        {r.playerName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">
                        <span className="font-semibold text-slate-200">
                          {r.franchiseShortCode}
                        </span>{' '}
                        <span className="hidden sm:inline text-xs text-slate-500">
                          · {r.franchiseName}
                        </span>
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

        {/* Tab 4: MVP / Player of the Tournament Leaderboard + Franchise Filter */}
        {activeTab === 'SQUAD_MVP' && (
          <section className="rounded-xl border border-white/10 bg-[#111830] p-6 space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#D4AF37]">
                  MVP / Player of the Tournament Leaderboard
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ranked by cumulative Tournament Impact Points &amp; Man of the Match awards across league + playoffs.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSquadTeamId('ALL')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    selectedSquadTeamId === 'ALL'
                      ? 'bg-[#D4AF37] text-[#0B1021]'
                      : 'border border-white/10 bg-[#0B1021] text-slate-300'
                  }`}
                >
                  All Franchises
                </button>
                {franchises.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedSquadTeamId(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      selectedSquadTeamId === f.id
                        ? 'bg-[#D4AF37] text-[#0B1021]'
                        : 'border border-white/10 bg-[#0B1021] text-slate-300'
                    }`}
                  >
                    {f.shortCode}
                  </button>
                ))}
              </div>
            </div>

            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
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
                {teamPlayers.slice(0, selectedSquadTeamId === 'ALL' ? 25 : 40).map((p, idx) => (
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
                    <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#D4AF37]">
                      {p.mvpAwardsCount}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono-num font-bold text-[#00E5FF]">
                      {p.mvpPoints.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </main>
  );
};
