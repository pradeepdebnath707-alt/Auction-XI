import React, { useEffect } from 'react';
import { FastForward, MapPin, ShieldCheck } from 'lucide-react';
import matchStadiumHero from '../assets/images/match_stadium_hero_1796813845449.jpg';
import { getPitchBadges } from '../engine/pitchDatabase';
import {
  Franchise,
  MatchFixture,
  MatchLineup,
  PitchProfile,
} from '../engine/types';

export interface MatchIntroOverlayProps {
  fixture: MatchFixture;
  homeFranchise: Franchise;
  awayFranchise: Franchise;
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  pitch: PitchProfile;
  durationMs?: number;
  onComplete: () => void;
}

export const MatchIntroOverlay: React.FC<MatchIntroOverlayProps> = ({
  fixture,
  homeFranchise,
  awayFranchise,
  homeLineup,
  awayLineup,
  pitch,
  durationMs = 3500,
  onComplete,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, onComplete]);

  const tossWinner =
    fixture.tossWinnerId === homeFranchise.id
      ? homeFranchise
      : fixture.tossWinnerId === awayFranchise.id
        ? awayFranchise
        : null;

  const pitchBadges = getPitchBadges(pitch).slice(0, 3);

  const getPlayerNames = (franchise: Franchise, lineup: MatchLineup): string[] =>
    lineup.playingIds
      .map((id) => franchise.squad.find((s) => s.player.id === id)?.player.name)
      .filter((name): name is string => Boolean(name));

  const homeXI = getPlayerNames(homeFranchise, homeLineup);
  const awayXI = getPlayerNames(awayFranchise, awayLineup);

  return (
    <div
      role="dialog"
      aria-label="Pre-Match Broadcast Intro"
      data-match-intro-overlay="true"
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-[#0B0B0D] text-[#F8F6F0]"
    >
      {/* Stadium Backdrop + Measured Scrim */}
      <img
        src={matchStadiumHero}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/90 via-[#0B0B0D]/72 to-[#0B0B0D]/95"
      />

      {/* Top Broadcast Strip + Skip */}
      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-[#2B2B33] bg-[#0B0B0D]/75 px-4 py-3 backdrop-blur-md">
        <div className="min-w-0">
          <div className="font-mono-num text-[10px] font-extrabold uppercase tracking-widest text-[#F5B041]">
            MATCHDAY BROADCAST · {fixture.label}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#A3A097] truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F5B041]" />
            <span className="truncate">
              {pitch.name}, {pitch.city}
            </span>
          </div>
        </div>
        <button
          type="button"
          data-skip-match-intro="true"
          onClick={onComplete}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#F5B041]/60 bg-[#F5B041]/15 px-4 py-2 text-xs font-extrabold text-[#F5B041] hover:bg-[#F5B041] hover:text-[#0B0B0D] transition"
        >
          <span>Skip</span>
          <FastForward className="h-3.5 w-3.5" />
        </button>
      </header>

      {/* Center Matchup, Toss & Pitch + Compact Starting XIs */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col justify-center">
        <div className="mx-auto w-full max-w-[920px] space-y-4">
          {/* Team Faceoff */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
            <div className="rounded-xl border border-[#2B2B33] bg-[#141418]/90 px-3 py-3">
              <div
                className="mx-auto mb-1.5 inline-flex h-11 w-14 items-center justify-center rounded-lg font-display text-lg font-extrabold text-white shadow"
                style={{ backgroundColor: homeFranchise.accentHex }}
              >
                {homeFranchise.shortCode}
              </div>
              <div className="font-display text-sm sm:text-lg font-extrabold text-white truncate">
                {homeFranchise.name}
              </div>
            </div>

            <div className="font-display text-xl sm:text-3xl font-extrabold tracking-widest text-[#F5B041]">
              VS
            </div>

            <div className="rounded-xl border border-[#2B2B33] bg-[#141418]/90 px-3 py-3">
              <div
                className="mx-auto mb-1.5 inline-flex h-11 w-14 items-center justify-center rounded-lg font-display text-lg font-extrabold text-white shadow"
                style={{ backgroundColor: awayFranchise.accentHex }}
              >
                {awayFranchise.shortCode}
              </div>
              <div className="font-display text-sm sm:text-lg font-extrabold text-white truncate">
                {awayFranchise.name}
              </div>
            </div>
          </div>

          {/* Toss + Pitch Conditions */}
          <div className="rounded-xl border border-[#F5B041]/40 bg-[#141418]/92 px-4 py-3 text-center space-y-1.5">
            {tossWinner && fixture.tossDecision ? (
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#F8F6F0]">
                <ShieldCheck className="h-4 w-4 text-[#F5B041] shrink-0" />
                <span>
                  {tossWinner.name} won the toss and elected to{' '}
                  <span className="text-[#F5B041]">
                    {fixture.tossDecision === 'BAT' ? 'BAT FIRST' : 'BOWL FIRST'}
                  </span>
                </span>
              </div>
            ) : (
              <div className="text-xs sm:text-sm font-extrabold text-[#F5B041]">
                Starting Over 1 Shortly
              </div>
            )}
            <div className="text-[11px] text-[#A3A097]">
              {pitch.tagline}
              {pitchBadges.length > 0
                ? ` · ${pitchBadges.map((b) => b.label).join(' · ')}`
                : ''}
            </div>
          </div>

          {/* Starting XIs */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#2B2B33] bg-[#141418]/88 p-3">
              <div
                className="mb-2 border-b border-[#2B2B33] pb-1 font-display text-xs font-extrabold uppercase tracking-wider truncate"
                style={{ color: homeFranchise.accentHex }}
              >
                {homeFranchise.shortCode} Playing XI
              </div>
              <ol className="space-y-0.5 text-[10.5px] sm:text-xs text-[#F8F6F0]/90">
                {homeXI.slice(0, 11).map((name, idx) => (
                  <li key={`${homeFranchise.id}-${idx}`} className="truncate">
                    <span className="font-mono-num tabular-nums text-[#A3A097] mr-1">
                      {idx + 1}.
                    </span>
                    {name}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-[#2B2B33] bg-[#141418]/88 p-3">
              <div
                className="mb-2 border-b border-[#2B2B33] pb-1 font-display text-xs font-extrabold uppercase tracking-wider truncate"
                style={{ color: awayFranchise.accentHex }}
              >
                {awayFranchise.shortCode} Playing XI
              </div>
              <ol className="space-y-0.5 text-[10.5px] sm:text-xs text-[#F8F6F0]/90">
                {awayXI.slice(0, 11).map((name, idx) => (
                  <li key={`${awayFranchise.id}-${idx}`} className="truncate">
                    <span className="font-mono-num tabular-nums text-[#A3A097] mr-1">
                      {idx + 1}.
                    </span>
                    {name}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 3.5s Auto-Advance Progress Bar */}
      <footer className="relative z-10 border-t border-[#2B2B33] bg-[#0B0B0D]/90 px-4 py-2.5">
        <div className="mx-auto max-w-[920px] space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#A3A097]">
            <span>Entering Arena · Over 1</span>
            <span className="font-mono-num tabular-nums text-[#F5B041]">
              {(durationMs / 1000).toFixed(1)}s
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E24]">
            <div
              className="animate-broadcast-timer h-full w-full rounded-full bg-gradient-to-r from-[#D9822B] to-[#F5B041]"
              style={{ ['--timer-ms' as string]: `${durationMs}ms` }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
};
