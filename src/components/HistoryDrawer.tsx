import React, { useState } from 'react';
import {
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  Trophy,
  X,
} from 'lucide-react';
import { SavedLeagueSeason } from '../utils/leagueHistory';
import { soundEngine } from '../utils/soundEngine';
import { CapBadgeSvg } from './StadiumIcons';

interface HistoryDrawerProps {
  seasons: SavedLeagueSeason[];
  onClose: () => void;
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  seasons,
  onClose,
}) => {
  const [expandedSeasonId, setExpandedSeasonId] = useState<string | null>(
    seasons[0]?.id ?? null,
  );
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Past Leagues and Matches"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
    >
      <div className="neu-card flex h-[86dvh] w-full max-w-3xl flex-col overflow-hidden">
        <header className="shrink-0 flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="neu-inset flex h-9 w-9 items-center justify-center text-[#F5B82E]">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white leading-none">
                League History
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {seasons.length} Saved Season{seasons.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close League History"
            onClick={() => {
              soundEngine.playButtonTouch();
              onClose();
            }}
            className="neu-inset neu-press inline-flex h-10 w-10 items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-4 sm:p-5 space-y-3">
          {seasons.length === 0 ? (
            <div className="neu-inset flex flex-col items-center justify-center py-14 px-6 text-center">
              <Trophy className="h-10 w-10 text-slate-600 mb-3" />
              <div className="font-display text-xl font-bold text-slate-300">
                No Completed Seasons Yet
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Finish a tournament to record champions, cap winners, and match scorecards here.
              </p>
            </div>
          ) : (
            seasons.map((season) => {
              const isOpen = expandedSeasonId === season.id;
              return (
                <article
                  key={season.id}
                  className={isOpen ? 'neu-card-gold p-4 space-y-4' : 'neu-inset p-4'}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setExpandedSeasonId(isOpen ? null : season.id);
                    }}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-xs font-extrabold text-white shadow"
                        style={{ backgroundColor: season.champion.accentHex }}
                      >
                        {season.champion.shortCode}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {season.careerYear !== undefined && (
                            <span className="rounded bg-[#00E5FF]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#00E5FF]">
                              Yr {season.careerYear}/16
                            </span>
                          )}
                          <span className="font-display text-lg font-extrabold text-white truncate">
                            {season.champion.name}
                          </span>
                          <span className="text-[11px] font-bold text-[#F5B82E]">
                            Champions
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span>{season.modeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{season.totalTeams} Teams</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDateShort(season.completedAtIso)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 text-slate-400">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-white/[0.08] pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                        <span>{season.finalSummary}</span>
                        {season.runnerUp && (
                          <span className="text-slate-400">
                            Runner-up:{' '}
                            <strong className="text-white">
                              {season.runnerUp.shortCode}
                            </strong>
                          </span>
                        )}
                      </div>

                      {/* Awards Strip */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div className="neu-inset p-3 flex items-center gap-2.5">
                          <CapBadgeSvg variant="GOLD" className="h-7 w-7 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase text-[#F5B82E]">
                              MVP
                            </div>
                            <div className="truncate text-xs font-bold text-white">
                              {season.mvp ? season.mvp.playerName : '—'}
                            </div>
                            {season.mvp && (
                              <div className="font-mono-num text-[11px] text-[#00E5FF]">
                                {season.mvp.mvpPoints.toFixed(1)} Pts
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="neu-inset p-3 flex items-center gap-2.5">
                          <CapBadgeSvg variant="ORANGE" className="h-7 w-7 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase text-orange-400">
                              Orange Cap
                            </div>
                            <div className="truncate text-xs font-bold text-white">
                              {season.orangeCap ? season.orangeCap.playerName : '—'}
                            </div>
                            {season.orangeCap && (
                              <div className="font-mono-num text-[11px] text-orange-300">
                                {season.orangeCap.runs} Runs
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="neu-inset p-3 flex items-center gap-2.5">
                          <CapBadgeSvg variant="PURPLE" className="h-7 w-7 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase text-purple-400">
                              Purple Cap
                            </div>
                            <div className="truncate text-xs font-bold text-white">
                              {season.purpleCap ? season.purpleCap.playerName : '—'}
                            </div>
                            {season.purpleCap && (
                              <div className="font-mono-num text-[11px] text-purple-300">
                                {season.purpleCap.wickets} Wkts
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Match Scorecards */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00E5FF]">
                          <Award className="h-3.5 w-3.5" />
                          <span>Match Scorecards ({season.matches.length})</span>
                        </div>
                        <div className="space-y-2">
                          {season.matches.map((m) => {
                            const matchKey = `${season.id}_${m.id}`;
                            const matchOpen = expandedMatchId === matchKey;
                            return (
                              <div
                                key={matchKey}
                                className="rounded-xl border border-white/[0.06] bg-[#090D1A] p-3"
                              >
                                <button
                                  type="button"
                                  aria-expanded={matchOpen}
                                  onClick={() => {
                                    soundEngine.playButtonTouch();
                                    setExpandedMatchId(matchOpen ? null : matchKey);
                                  }}
                                  className="flex w-full items-center justify-between gap-2 text-left text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-white truncate">
                                      {m.label}: {m.homeShortCode} vs {m.awayShortCode}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {m.resultSummary}
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-slate-400">
                                    {matchOpen ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                  </span>
                                </button>

                                {matchOpen && (
                                  <div className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
                                    {m.manOfTheMatchName && (
                                      <div className="text-[#F5B82E] font-semibold">
                                        POTM: {m.manOfTheMatchName} ({m.manOfTheMatchTeam}) ·{' '}
                                        {m.manOfTheMatchFigures}
                                      </div>
                                    )}
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                      {m.innings.map((inn, iIdx) => (
                                        <div
                                          key={`${matchKey}_inn_${iIdx}`}
                                          className="rounded-lg bg-[#12192E] p-2.5 space-y-1.5"
                                        >
                                          <div className="flex items-center justify-between font-bold text-white">
                                            <span>{inn.teamShortCode}</span>
                                            <span className="font-mono-num text-[#00E5FF]">
                                              {inn.runs}/{inn.wickets} ({inn.oversText})
                                            </span>
                                          </div>
                                          {inn.topBatters.length > 0 && (
                                            <div className="text-slate-300 space-y-0.5">
                                              {inn.topBatters.map((b, bi) => (
                                                <div
                                                  key={`${b.name}_${bi}`}
                                                  className="flex justify-between font-mono-num"
                                                >
                                                  <span className="truncate font-sans">
                                                    {b.name}
                                                  </span>
                                                  <span>
                                                    {b.runs}
                                                    {b.out ? '' : '*'} ({b.balls})
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                          {inn.topBowlers.length > 0 && (
                                            <div className="border-t border-white/[0.06] pt-1 text-slate-400 space-y-0.5">
                                              {inn.topBowlers.map((bw, bwi) => (
                                                <div
                                                  key={`${bw.name}_${bwi}`}
                                                  className="flex justify-between font-mono-num"
                                                >
                                                  <span className="truncate font-sans">
                                                    {bw.name}
                                                  </span>
                                                  <span>
                                                    {bw.wickets}/{bw.runsConceded} ({bw.oversText})
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
