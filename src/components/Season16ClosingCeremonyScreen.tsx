import React from 'react';
import { Award, Crown, HeartHandshake, Home, Landmark, Trophy } from 'lucide-react';
import { Season16ClosingSummary } from '../engine/types';
import { soundEngine } from '../utils/soundEngine';
import { TopHudBar } from './GameHudChrome';

interface Season16ClosingCeremonyScreenProps {
  summary: Season16ClosingSummary;
  onOpenLegacyVault: () => void;
  onReturnToMainMenu: () => void;
}

export const Season16ClosingCeremonyScreen: React.FC<Season16ClosingCeremonyScreenProps> = ({
  summary,
  onOpenLegacyVault,
  onReturnToMainMenu,
}) => {
  return (
    <main
      className="h-[100dvh] overflow-hidden flex flex-col stadium-canvas text-slate-100"
      data-season16-closing-ceremony="true"
    >
      <TopHudBar
        roomBadge={`Season ${summary.completedSeason} · Closing Ceremony`}
        franchiseShortCode={summary.franchiseShortCode}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-6 safe-area-pb">
        <div className="mx-auto w-full max-w-4xl space-y-4">
          {/* Congratulatory Hall of Fame Hero Card */}
          <section className="rounded-2xl border border-[#F5B041]/55 bg-gradient-to-br from-[#1B160B] via-[#131A29] to-[#0D111C] p-5 text-center shadow-[0_12px_40px_rgba(245,176,65,0.12)] sm:p-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#F5B041]/60 bg-[#F5B041]/15 text-[#F5B041]">
              <Crown className="h-7 w-7" />
            </div>
            <p className="mt-3 text-xs font-semibold text-[#F5B041]">
              16-Season Career Dynasty Complete · Hall of Fame Recap
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {summary.franchiseName}
            </h1>
            <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
              Congratulations, <strong className="text-white">{summary.chairpersonName}</strong>.
              You guided your club across {summary.leagueGrowthLabel} with a final Board Grade of{' '}
              <strong className="text-[#F5B041]">{summary.finalBoardGrade}</strong>.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-[#0D111C]/80 p-3">
                <div className="text-[11px] text-slate-400">Trophies Won</div>
                <div className="mt-1 flex items-center justify-center gap-1.5 font-display text-xl font-extrabold tabular-nums text-[#F5B041]">
                  <Trophy className="h-4 w-4" />
                  <span>{summary.titlesWon}</span>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0D111C]/80 p-3">
                <div className="text-[11px] text-slate-400">Final Valuation</div>
                <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-white">
                  ₹{summary.finalValuationCr.toFixed(0)} Cr
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0D111C]/80 p-3">
                <div className="text-[11px] text-slate-400">Club Treasury</div>
                <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-emerald-300">
                  ₹{summary.finalTreasuryCr.toFixed(1)} Cr
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0D111C]/80 p-3">
                <div className="text-[11px] text-slate-400">Hall of Famers</div>
                <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#38BDF8]">
                  {summary.hallOfFameCount}
                </div>
              </div>
            </div>
          </section>

          {/* Legacy Leaderboards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Top Run-Scorers */}
            <section className="rounded-xl border border-white/10 bg-[#131A29] p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Award className="h-4 w-4 text-[#F5B041]" />
                <span>Top Run-Scorers</span>
              </h2>
              <div className="mt-3 divide-y divide-white/10">
                {summary.topRunScorers.length === 0 ? (
                  <p className="py-3 text-xs text-slate-400">No batting records logged yet.</p>
                ) : (
                  summary.topRunScorers.map((p, idx) => (
                    <div key={p.playerId} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {idx + 1}. {p.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          #{p.jerseyNumber} · {p.role} · {p.isRetired ? 'Retired' : 'Active'}
                        </div>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-[#F5B041]">
                        {p.runs.toLocaleString()} r
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Top Wicket-Takers */}
            <section className="rounded-xl border border-white/10 bg-[#131A29] p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Award className="h-4 w-4 text-[#38BDF8]" />
                <span>Top Wicket-Takers</span>
              </h2>
              <div className="mt-3 divide-y divide-white/10">
                {summary.topWicketTakers.length === 0 ? (
                  <p className="py-3 text-xs text-slate-400">No bowling records logged yet.</p>
                ) : (
                  summary.topWicketTakers.map((p, idx) => (
                    <div key={p.playerId} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {idx + 1}. {p.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          #{p.jerseyNumber} · {p.role} · {p.isRetired ? 'Retired' : 'Active'}
                        </div>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-[#38BDF8]">
                        {p.wickets} w
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Player Loyalty Index */}
            <section className="rounded-xl border border-white/10 bg-[#131A29] p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <HeartHandshake className="h-4 w-4 text-emerald-400" />
                <span>Player Loyalty Index</span>
              </h2>
              <div className="mt-3 divide-y divide-white/10">
                {summary.loyaltyLeaderboard.length === 0 ? (
                  <p className="py-3 text-xs text-slate-400">No tenure records logged yet.</p>
                ) : (
                  summary.loyaltyLeaderboard.map((p, idx) => (
                    <div key={p.playerId} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {idx + 1}. {p.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          #{p.jerseyNumber} · {p.matches} mat · {p.isRetired ? 'Club Icon' : 'Active'}
                        </div>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-emerald-300">
                        {p.seasonsWithUserClub} yr{p.seasonsWithUserClub === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Footer Actions */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonTouch();
                onOpenLegacyVault();
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#F5B041]/50 bg-[#F5B041]/15 px-4 text-sm font-bold text-[#F5B041] hover:bg-[#F5B041]/25"
            >
              <Landmark className="h-4 w-4" />
              <span>Open 50-Year Legacy Vault</span>
            </button>
            <button
              type="button"
              data-closing-return-home="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onReturnToMainMenu();
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F5B041] px-4 text-sm font-extrabold text-[#0B0D14] hover:opacity-95"
            >
              <Home className="h-4 w-4" />
              <span>Return to Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
