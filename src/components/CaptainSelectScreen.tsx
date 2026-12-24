import React, { useMemo, useState } from 'react';
import { Check, Crown, Lock, MapPin, ShieldAlert } from 'lucide-react';
import { autoSelectCaptain, formatCr } from '../engine/auctionEngine';
import {
  PITCH_DATABASE,
  assignHomePitchesToFranchises,
  getPitchById,
} from '../engine/pitchDatabase';
import { sanitizeDisplayAbilities } from '../engine/playerLoader';
import { Franchise, PitchId, Player } from '../engine/types';
import { TopHudBar } from './GameHudChrome';
import { RankOvrPill } from './PlayerRankMeta';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';
import { soundEngine } from '../utils/soundEngine';

interface CaptainSelectScreenProps {
  franchises: Franchise[];
  userFranchiseId: string;
  onConfirmCaptains: (updatedFranchises: Franchise[]) => void;
}

function summarizeStat(player: Player): string {
  if (player.isMemePlayer) {
    return player.memeSpecialty ?? player.abilityTag ?? '';
  }
  const s = player.base2026Stats ?? player.publicStats;
  const parts: string[] = [];
  if (s.matches !== undefined) parts.push(`${s.matches}M`);
  if (s.runs !== undefined) parts.push(`${s.runs} Runs (SR ${(s.strikeRate ?? 0).toFixed(1)})`);
  if (s.wickets !== undefined) parts.push(`${s.wickets} Wkts (Econ ${(s.economy ?? 0).toFixed(2)})`);
  if (s.catches !== undefined && player.role === 'WK') parts.push(`${s.catches} Ct`);
  return parts.join(' · ');
}

export const CaptainSelectScreen: React.FC<CaptainSelectScreenProps> = ({
  franchises,
  userFranchiseId,
  onConfirmCaptains,
}) => {
  const userFranchise =
    franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];

  const suggestedCaptainId = useMemo(
    () => autoSelectCaptain(userFranchise),
    [userFranchise],
  );

  const [selectedCaptainId, setSelectedCaptainId] = useState<string | null>(
    userFranchise.captainId ?? suggestedCaptainId,
  );
  const [selectedHomePitchId, setSelectedHomePitchId] = useState<PitchId>(
    userFranchise.homePitchId && userFranchise.homePitchId !== 'neutral_championship'
      ? userFranchise.homePitchId
      : 'wankhede',
  );
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selectedCaptainId) {
      setError('Appoint 1 Permanent Captain from your acquired squad to begin the season.');
      return;
    }

    const withCaptains = franchises.map((f) => {
      if (f.id === userFranchise.id) {
        return { ...f, captainId: selectedCaptainId, homePitchId: selectedHomePitchId };
      }
      if (f.isBot) {
        return { ...f, captainId: autoSelectCaptain(f) };
      }
      return { ...f, captainId: f.captainId ?? autoSelectCaptain(f) };
    });

    const updated = assignHomePitchesToFranchises(
      withCaptains,
      userFranchise.id,
      selectedHomePitchId,
    );

    onConfirmCaptains(updated);
  };

  const selectedEntry = userFranchise.squad.find(
    (s) => s.player.id === selectedCaptainId,
  );
  const selectedHomePitch = getPitchById(selectedHomePitchId);

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`Captaincy & Home Ground · ${userFranchise.name}`}
        purseRemainingCr={userFranchise.purseRemainingCr}
        squadCount={userFranchise.squad.length}
        maxSquadSize={userFranchise.squad.length}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1160px] space-y-6 pb-2">
          {/* Home Ground & Pitch DNA Selector */}
          <section
            aria-label="Select Home Fortress Stadium"
            className="neu-card-highlight p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F5B82E]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Home Ground Advantage (Playoffs Lock to Neutral Track)</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Select Home Fortress Stadium
                </h2>
              </div>
              <div className="neu-pill px-3 py-1.5 text-xs font-bold text-purple-200">
                Selected: <span className="text-[#F5B82E]">{selectedHomePitch.name}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {PITCH_DATABASE.map((pitch) => {
                const isPitchSelected = pitch.id === selectedHomePitchId;
                return (
                  <button
                    key={pitch.id}
                    type="button"
                    aria-pressed={isPitchSelected}
                    onClick={() => {
                      soundEngine.playButtonTouch();
                      setSelectedHomePitchId(pitch.id);
                    }}
                    className={`neu-press rounded-xl p-3 text-left transition-all ${
                      isPitchSelected
                        ? 'neu-card-gold border-[#F5B82E]'
                        : 'neu-inset hover:border-purple-400/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-display text-base font-extrabold text-white leading-tight truncate">
                        {pitch.name.split('(')[0].trim()}
                      </span>
                      {isPitchSelected && (
                        <Check className="h-3.5 w-3.5 text-[#F5B82E] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] font-semibold text-purple-300 truncate mt-0.5">
                      {pitch.tagline}
                    </div>
                    <div className="mt-2 space-y-1 text-[10px] font-mono-num">
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Spin Turn</span>
                        <span className="text-emerald-300 font-bold">{pitch.spinTurn}</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${pitch.spinTurn}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Pace Bounce</span>
                        <span className="text-sky-300 font-bold">{pitch.paceBounce}</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${pitch.paceBounce}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Flatness / Outfield</span>
                        <span className="text-[#F5B82E] font-bold">
                          {pitch.battingFlatness}/{pitch.outfieldSpeed}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Appoint Season Captain
              </h1>
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B82E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Season Lock: Auto-included in XI · Cannot be Impact Subbed</span>
              </div>
            </div>
            {selectedEntry && (
              <div className="neu-card-gold px-4 py-2 text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Captain [C]
                </div>
                <div className="font-display text-xl font-bold text-[#F5B82E]">
                  {selectedEntry.player.name}
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {userFranchise.squad.map(({ player, boughtPriceCr }) => {
              const isSelected = player.id === selectedCaptainId;
              const roleTag = getDisplayRoleTag(player.role, player.bowlingStyle);
              const country = getCountryDisplay(player.nationality);
              const cleanAbilities = sanitizeDisplayAbilities(player.abilities, player);
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    setError(null);
                    setSelectedCaptainId(player.id);
                  }}
                  className={`neu-press flex flex-col justify-between p-5 text-left ${
                    isSelected
                      ? 'neu-card-gold'
                      : 'neu-card hover:border-purple-400/35'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 ${roleTag.bgClass} ${roleTag.textClass} ${roleTag.borderClass}`}
                          >
                            {roleTag.label}
                          </span>
                          <span className="text-slate-300">
                            {country.flag} {country.code}
                          </span>
                          {player.isOverseas && (
                            <span className="text-[#F5B82E]">· OVS</span>
                          )}
                        </div>
                        <RankOvrPill player={player} compact />
                        <h2 className="font-display text-2xl font-bold text-white mt-1 truncate">
                          {player.name}
                        </h2>
                      </div>
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                          isSelected
                            ? 'border-[#F5B82E] bg-[#F5B82E] text-[#090D1A]'
                            : 'border-white/15 bg-[#090D1A] text-slate-500'
                        }`}
                      >
                        {isSelected ? <Check className="h-4 w-4" /> : <Crown className="h-3.5 w-3.5" />}
                      </span>
                    </div>

                    <p className="neu-inset px-3 py-2 font-mono-num text-xs text-slate-300 mb-3">
                      {summarizeStat(player)}
                    </p>

                    {cleanAbilities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {cleanAbilities.map((ab) => (
                          <span
                            key={ab}
                            className="neu-pill px-2.5 py-0.5 text-[11px] font-medium text-purple-200"
                          >
                            {ab}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs">
                    <span className="text-slate-400">Signed For</span>
                    <span className="font-mono-num font-bold text-[#F5B82E]">
                      {formatCr(boughtPriceCr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="shrink-0 z-20 border-t border-purple-400/15 bg-[#070812]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Captain [C]:{' '}
            <strong className="text-[#F5B82E]">
              {selectedEntry ? selectedEntry.player.name : 'Select a squad leader'}
            </strong>
            <span className="mx-2 text-slate-600">·</span>
            Home Ground:{' '}
            <strong className="text-purple-200">{selectedHomePitch.name}</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonTouch();
              handleConfirm();
            }}
            className="gold-metallic-btn neu-press inline-flex min-h-[44px] items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Crown className="h-4 w-4" />
            <span>Confirm Captain &amp; Home Ground</span>
          </button>
        </div>
      </footer>
    </main>
  );
};
