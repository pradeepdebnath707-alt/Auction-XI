import React from 'react';
import { Award, Flame, Power, Trophy } from 'lucide-react';
import {
  Franchise,
  MatchFixture,
  OrangeCapRow,
  PointsRow,
  PurpleCapRow,
  SquadPlayerTournamentStat,
} from '../engine/types';

interface ChampionScreenProps {
  champion: Franchise;
  finalFixture: MatchFixture | undefined;
  orangeCap: OrangeCapRow | null;
  purpleCap: PurpleCapRow | null;
  mvpLeader?: SquadPlayerTournamentStat | null;
  pointsTable: PointsRow[];
  onWipeMemoryAndClose: () => void;
}

export const ChampionScreen: React.FC<ChampionScreenProps> = ({
  champion,
  finalFixture,
  orangeCap,
  purpleCap,
  mvpLeader,
  pointsTable,
  onWipeMemoryAndClose,
}) => {
  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-[1040px] space-y-8">
        <section className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-[#D4AF37]/50 bg-[#111830] p-8 md:grid-cols-12">
          <div className="md:col-span-4 flex justify-center">
            <img
              src="/src/assets/images/trophy_crest_art_1796498720655.jpg"
              alt="IPL Championship Trophy"
              referrerPolicy="no-referrer"
              className="h-60 w-60 rounded-xl object-cover border border-[#D4AF37]/30"
            />
          </div>

          <div className="md:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
              <Trophy className="h-4 w-4" />
              <span>Tournament Champions</span>
            </div>
            <h1 className="font-display text-5xl font-extrabold text-white">
              {champion.name}
            </h1>
            {finalFixture?.resultSummary && (
              <p className="text-base text-slate-300">
                Grand Final: {finalFixture.resultSummary}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div className="rounded-xl border border-orange-500/30 bg-[#0B1021] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400 mb-1">
                  <Flame className="h-4 w-4" />
                  <span>Orange Cap</span>
                </div>
                {orangeCap ? (
                  <>
                    <div className="text-base font-bold text-white">
                      {orangeCap.playerName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {orangeCap.franchiseShortCode} ·{' '}
                      <span className="font-mono-num font-bold text-orange-300">
                        {orangeCap.runs} Runs (SR {orangeCap.strikeRate.toFixed(1)})
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500">N/A</div>
                )}
              </div>

              <div className="rounded-xl border border-purple-500/30 bg-[#0B1021] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">
                  <Award className="h-4 w-4" />
                  <span>Purple Cap</span>
                </div>
                {purpleCap ? (
                  <>
                    <div className="text-base font-bold text-white">
                      {purpleCap.playerName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {purpleCap.franchiseShortCode} ·{' '}
                      <span className="font-mono-num font-bold text-purple-300">
                        {purpleCap.wickets} Wkts (Econ {purpleCap.economy.toFixed(2)})
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500">N/A</div>
                )}
              </div>

              <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B1021] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4AF37] mb-1">
                  <Trophy className="h-4 w-4" />
                  <span>Tournament MVP</span>
                </div>
                {mvpLeader ? (
                  <>
                    <div className="text-base font-bold text-white">
                      {mvpLeader.playerName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {mvpLeader.franchiseShortCode} ·{' '}
                      <span className="font-mono-num font-bold text-[#00E5FF]">
                        {mvpLeader.mvpPoints.toFixed(1)} Pts · {mvpLeader.mvpAwardsCount} POTM
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500">N/A</div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-white/10 bg-[#111830] p-6">
          <h2 className="text-base font-bold text-white mb-4">
            Final Standings Snapshot
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {pointsTable.map((row, idx) => (
              <div
                key={row.franchiseId}
                className="rounded-lg border border-white/10 bg-[#0B1021] px-4 py-3"
              >
                <div className="text-xs text-slate-400">Rank #{idx + 1}</div>
                <div className="text-sm font-bold text-white">
                  {row.franchiseName}
                </div>
                <div className="mt-1 font-mono-num text-xs text-[#D4AF37]">
                  {row.points} PTS · NRR{' '}
                  {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-center pt-2">
          <button
            type="button"
            data-start="true"
            onClick={onWipeMemoryAndClose}
            className="inline-flex min-h-[52px] items-center gap-2.5 rounded-lg bg-rose-600 px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Power className="h-4 w-4" />
            <span>Close Room &amp; Wipe Memory</span>
          </button>
        </div>
      </div>
    </main>
  );
};
