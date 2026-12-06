import React from 'react';
import { FastForward, Play, Trophy } from 'lucide-react';
import {
  Franchise,
  GAME_MODES,
  MatchFixture,
  PointsRow,
  RoomConfig,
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
  const mode = GAME_MODES[config.mode];
  const getFranchise = (id: string) =>
    franchises.find((f) => f.id === id);

  const finalFixture = fixtures.find((f) => f.stage === 'FINAL');
  const tournamentFinished = Boolean(finalFixture?.completed);
  const pendingFixtures = fixtures.filter((f) => !f.completed);

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1200px] space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              Room #{config.roomId} · {mode.label}
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Tournament Standings &amp; Fixtures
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

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Points Table */}
          <section className="lg:col-span-6 rounded-xl border border-white/10 bg-[#111830] p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-white mb-4">
              League Standings
            </h2>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-slate-400">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Franchise</th>
                  <th className="py-2 px-2 text-right">P</th>
                  <th className="py-2 px-2 text-right">W</th>
                  <th className="py-2 px-2 text-right">L</th>
                  <th className="py-2 px-2 text-right">PTS</th>
                  <th className="py-2 pl-2 text-right">NRR</th>
                </tr>
              </thead>
              <tbody>
                {pointsTable.map((row, idx) => {
                  const isUser = row.franchiseId === userFranchiseId;
                  return (
                    <tr
                      key={row.franchiseId}
                      className={`border-b border-white/5 ${
                        isUser ? 'bg-[#16203D] text-white font-semibold' : 'text-slate-300'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono-num text-xs text-slate-400">
                        {idx + 1}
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
                      <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#D4AF37]">
                        {row.points}
                      </td>
                      <td
                        className={`py-2.5 pl-2 text-right font-mono-num ${
                          row.nrr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Fixtures */}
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
      </div>
    </main>
  );
};
