import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Home, Trophy } from 'lucide-react';
import { isMegaAuctionTriggerYear } from '../engine/careerEngine';
import {
  CareerState,
  Franchise,
  MatchFixture,
  OrangeCapRow,
  PointsRow,
  PurpleCapRow,
  RoomConfig,
  SquadPlayerTournamentStat,
  resolveModeSpec,
} from '../engine/types';
import {
  buildSavedSeasonRecord,
  loadLeagueHistory,
  saveLeagueSeasonToHistory,
  SavedLeagueSeason,
} from '../utils/leagueHistory';
import { soundEngine } from '../utils/soundEngine';
import { TopHudBar } from './GameHudChrome';
import { HistoryDrawer } from './HistoryDrawer';
import { CapBadgeSvg } from './StadiumIcons';

interface ChampionScreenProps {
  seasonId: string;
  config: RoomConfig;
  champion: Franchise;
  franchises: Franchise[];
  fixtures: MatchFixture[];
  finalFixture: MatchFixture | undefined;
  orangeCap: OrangeCapRow | null;
  purpleCap: PurpleCapRow | null;
  mvpLeader?: SquadPlayerTournamentStat | null;
  pointsTable: PointsRow[];
  userFranchiseShortCode: string;
  career?: CareerState | null;
  onOpenLegacyVault?: () => void;
  onProceedToOffseason?: () => void;
  onReturnToDynastyHub?: () => void;
  onReturnToSetup: () => void;
}

export const ChampionScreen: React.FC<ChampionScreenProps> = ({
  seasonId,
  config,
  champion,
  franchises,
  fixtures,
  finalFixture,
  orangeCap,
  purpleCap,
  mvpLeader,
  pointsTable,
  userFranchiseShortCode,
  career = null,
  onOpenLegacyVault,
  onProceedToOffseason,
  onReturnToDynastyHub,
  onReturnToSetup,
}) => {
  const savedSeasonRef = useRef<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedSeasons, setSavedSeasons] = useState<SavedLeagueSeason[]>(() =>
    loadLeagueHistory(),
  );

  useEffect(() => {
    soundEngine.playChampionFanfare();
    if (savedSeasonRef.current === seasonId) return;
    savedSeasonRef.current = seasonId;

    const modeSpec = resolveModeSpec(config);
    const record = buildSavedSeasonRecord({
      seasonId,
      careerId: career?.careerId,
      careerYear: career?.currentYear,
      modeLabel: modeSpec.label,
      totalTeams: config.totalTeams,
      userFranchiseShortCode,
      champion,
      franchises,
      fixtures,
      pointsTable,
      orangeCap,
      purpleCap,
      mvpLeader: mvpLeader ?? null,
    });
    const updated = saveLeagueSeasonToHistory(record);
    setSavedSeasons(updated);
  }, [
    seasonId,
    career,
    config,
    userFranchiseShortCode,
    champion,
    franchises,
    fixtures,
    pointsTable,
    orangeCap,
    purpleCap,
    mvpLeader,
  ]);

  const careerCtaLabel = career
    ? career.currentYear >= career.maxYears
      ? 'View 16-Year Career Finale'
      : isMegaAuctionTriggerYear(career.currentYear)
        ? `Enter Year ${career.currentYear + 1} Mega Auction Retentions`
        : `Enter Year ${career.currentYear} Off-Season & Trades`
    : null;

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={
          career
            ? `Year ${career.currentYear}/${career.maxYears} Grand Finale`
            : 'Season Grand Finale'
        }
        franchiseShortCode={champion.shortCode}
        franchiseAccentHex={champion.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1060px] space-y-6">
          <section className="neu-card-gold grid grid-cols-1 items-center gap-6 p-6 sm:p-8 md:grid-cols-12">
            <div className="md:col-span-4 flex justify-center">
              <div className="relative flex items-center justify-center p-2">
                <div
                  aria-hidden="true"
                  className="absolute inset-2 rounded-full bg-[#F5B82E]/20 blur-2xl"
                />
                <img
                  src="/src/assets/images/trophy_crest_art_1796498720655.jpg"
                  alt="IPL Championship Trophy"
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-56 w-56 rounded-2xl object-cover border-2 border-[#F5B82E]/50 ring-1 ring-[#F5B82E]/30 shadow-[0_0_32px_rgba(245,184,46,0.25)]"
                />
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F5B82E]">
                <Trophy className="h-4 w-4" />
                <span>Tournament Champions · Saved to History</span>
              </div>
              <h1 className="font-display text-4xl sm:text-6xl font-extrabold gold-metallic-text">
                {champion.name}
              </h1>
              {finalFixture?.resultSummary && (
                <p className="text-sm sm:text-base text-slate-200">
                  Grand Final: {finalFixture.resultSummary}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                <div className="neu-inset p-4 flex items-start gap-3">
                  <CapBadgeSvg variant="ORANGE" className="h-9 w-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                      Orange Cap
                    </div>
                    {orangeCap ? (
                      <>
                        <div className="text-sm font-bold text-white truncate">
                          {orangeCap.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          {orangeCap.franchiseShortCode} ·{' '}
                          <span className="font-bold text-orange-300">
                            {orangeCap.runs} Runs (SR {orangeCap.strikeRate.toFixed(1)})
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500">N/A</div>
                    )}
                  </div>
                </div>

                <div className="neu-inset p-4 flex items-start gap-3">
                  <CapBadgeSvg variant="PURPLE" className="h-9 w-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">
                      Purple Cap
                    </div>
                    {purpleCap ? (
                      <>
                        <div className="text-sm font-bold text-white truncate">
                          {purpleCap.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          {purpleCap.franchiseShortCode} ·{' '}
                          <span className="font-bold text-purple-300">
                            {purpleCap.wickets} Wkts (Econ {purpleCap.economy.toFixed(2)})
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500">N/A</div>
                    )}
                  </div>
                </div>

                <div className="neu-inset p-4 flex items-start gap-3">
                  <CapBadgeSvg variant="GOLD" className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5B82E]">
                      Tournament MVP
                    </div>
                    {mvpLeader ? (
                      <>
                        <div className="text-sm font-bold text-white truncate">
                          {mvpLeader.playerName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          {mvpLeader.franchiseShortCode} ·{' '}
                          <span className="font-bold text-[#00E5FF]">
                            {mvpLeader.mvpPoints.toFixed(1)} / 1000
                          </span>{' '}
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
                      <div className="text-xs text-slate-500">N/A</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="neu-card p-5">
            <h2 className="text-sm font-bold text-white mb-3">
              Final Standings Snapshot
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {pointsTable.map((row, idx) => (
                <div key={row.franchiseId} className="neu-inset px-4 py-3">
                  <div className="text-[11px] text-slate-400">Rank #{idx + 1}</div>
                  <div className="text-sm font-bold text-white truncate">
                    {row.franchiseName}
                  </div>
                  <div className="mt-1 font-mono-num text-xs text-[#F5B82E]">
                    {row.points} PTS · NRR{' '}
                    {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Pinned Footer CTA */}
      <footer className="shrink-0 border-t border-white/[0.08] bg-[#0B1020]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-[1060px] flex flex-wrap items-center justify-center gap-3">
          {onReturnToDynastyHub ? (
            <button
              type="button"
              data-start="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onReturnToDynastyHub();
              }}
              className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold shadow-lg focus-visible:outline-2 focus-visible:outline-[#F5B041]"
            >
              <span>Board Review &amp; Dynasty Hub</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            career && careerCtaLabel && onProceedToOffseason && (
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  onProceedToOffseason();
                }}
                className="gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold shadow-lg focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
              >
                <span>{careerCtaLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )
          )}

          <button
            type="button"
            data-start={!career ? 'true' : undefined}
            onClick={() => {
              soundEngine.playButtonTouch();
              onReturnToSetup();
            }}
            className={`${
              career
                ? 'neu-card neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-bold text-slate-200 hover:border-white/30'
                : 'gold-metallic-btn neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold shadow-lg'
            } focus-visible:outline-2 focus-visible:outline-[#00E5FF]`}
          >
            <Home className="h-4 w-4" />
            <span>{career ? 'End Career' : 'Return to Setup'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              setSavedSeasons(loadLeagueHistory());
              setHistoryOpen(true);
            }}
            className="neu-card neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 px-6 py-2.5 text-sm font-bold text-[#00E5FF] hover:border-[#00E5FF]/50 focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Trophy className="h-4 w-4" />
            <span>League History</span>
          </button>

          {onOpenLegacyVault && (
            <button
              type="button"
              data-open-legacy-vault="true"
              onClick={() => {
                soundEngine.playButtonTouch();
                onOpenLegacyVault();
              }}
              className="neu-card neu-press inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#F5B82E]/55 bg-[#F5B82E]/12 px-6 py-2.5 text-sm font-extrabold text-[#FDE047] hover:border-[#FDE047] focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
            >
              <Trophy className="h-4 w-4" />
              <span>Legacy &amp; Records</span>
            </button>
          )}
        </div>
      </footer>

      {historyOpen && (
        <HistoryDrawer
          seasons={savedSeasons}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </main>
  );
};
