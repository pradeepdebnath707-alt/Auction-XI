import React, { useMemo, useState } from 'react';
import { Check, Crown, Lock, ShieldAlert } from 'lucide-react';
import { autoSelectCaptain, formatCr } from '../engine/auctionEngine';
import { Franchise, Player } from '../engine/types';
import { TopHudBar } from './GameHudChrome';
import { getCountryDisplay, getDisplayRoleTag } from './StadiumIcons';
import { soundEngine } from '../utils/soundEngine';

interface CaptainSelectScreenProps {
  franchises: Franchise[];
  userFranchiseId: string;
  onConfirmCaptains: (updatedFranchises: Franchise[]) => void;
}

function summarizeStat(player: Player): string {
  const s = player.publicStats;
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
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selectedCaptainId) {
      setError('Appoint 1 Permanent Captain from your acquired squad to begin the season.');
      return;
    }

    const updated = franchises.map((f) => {
      if (f.id === userFranchise.id) {
        return { ...f, captainId: selectedCaptainId };
      }
      if (f.isBot) {
        return { ...f, captainId: autoSelectCaptain(f) };
      }
      // Fallback for additional local human seats if any
      return { ...f, captainId: f.captainId ?? autoSelectCaptain(f) };
    });

    onConfirmCaptains(updated);
  };

  const selectedEntry = userFranchise.squad.find(
    (s) => s.player.id === selectedCaptainId,
  );

  return (
    <main className="h-[100dvh] overflow-hidden flex flex-col justify-between stadium-canvas text-slate-100">
      <TopHudBar
        roomBadge={`Captaincy · ${userFranchise.name}`}
        purseRemainingCr={userFranchise.purseRemainingCr}
        squadCount={userFranchise.squad.length}
        maxSquadSize={userFranchise.squad.length}
        franchiseShortCode={userFranchise.shortCode}
        franchiseAccentHex={userFranchise.accentHex}
      />

      <div className="flex-1 min-h-0 overflow-y-auto neu-scroll px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-[1120px] space-y-5 pb-2">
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
                      : 'neu-card hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div>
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
                        <h2 className="font-display text-2xl font-bold text-white mt-1">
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

                    {player.abilities && player.abilities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {player.abilities.map((ab) => (
                          <span
                            key={ab}
                            className="neu-pill px-2.5 py-0.5 text-[11px] font-medium text-slate-300"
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

      <footer className="shrink-0 z-20 border-t border-white/[0.07] bg-[#0A0F1E]/95 backdrop-blur-md px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Captain [C]:{' '}
            <strong className="text-[#F5B82E]">
              {selectedEntry ? selectedEntry.player.name : 'Select a squad leader'}
            </strong>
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
            <span>Confirm Permanent Captain &amp; Start Season</span>
          </button>
        </div>
      </footer>
    </main>
  );
};
