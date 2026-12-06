import React, { useMemo, useState } from 'react';
import { Check, Crown, Lock, ShieldAlert } from 'lucide-react';
import { autoSelectCaptain, formatCr } from '../engine/auctionEngine';
import { Franchise, Player } from '../engine/types';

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
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1120px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-1">
              Post-Auction Mandatory Leadership Appointment · {userFranchise.name}
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Appoint Your Captain
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Select 1 Permanent Season Captain. AI Bot franchises automatically appoint their highest-rated leader.
            </p>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold text-[#0B1021] transition-colors hover:bg-[#E5C454] focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Crown className="h-4 w-4" />
            <span>Confirm Permanent Captain &amp; Start Season</span>
          </button>
        </div>

        {/* Permanent Lock Rule Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D4AF37]/40 bg-[#16203D] px-5 py-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-200 leading-relaxed">
              <strong className="text-[#D4AF37]">Permanent Season Lock Rule:</strong>{' '}
              Once confirmed, your Captain is locked for the entire tournament—they are automatically locked into every match&apos;s Starting Lineup, cannot be benched, and cannot be substituted out via Impact Sub.
            </div>
          </div>
          {selectedEntry && (
            <div className="text-right shrink-0">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Appointed Captain [C]
              </div>
              <div className="font-display text-xl font-bold text-[#D4AF37]">
                {selectedEntry.player.name}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {userFranchise.squad.map(({ player, boughtPriceCr }) => {
            const isSelected = player.id === selectedCaptainId;
            return (
              <button
                key={player.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setError(null);
                  setSelectedCaptainId(player.id);
                }}
                className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                  isSelected
                    ? 'border-[#D4AF37] bg-[#16203D]'
                    : 'border-white/10 bg-[#111830] hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
                        {player.role} · {player.nationality}
                        {player.isOverseas ? ' · Overseas' : ''}
                      </div>
                      <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                        {player.name}
                      </h2>
                    </div>
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B1021]'
                          : 'border-white/15 bg-[#0B1021] text-slate-500'
                      }`}
                    >
                      {isSelected ? <Check className="h-4 w-4" /> : <Crown className="h-3.5 w-3.5" />}
                    </span>
                  </div>

                  <p className="font-mono-num text-xs text-slate-300 mb-3">
                    {summarizeStat(player)}
                  </p>

                  {player.abilities && player.abilities.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {player.abilities.map((ab) => (
                        <span
                          key={ab}
                          className="rounded border border-white/10 bg-[#0B1021] px-2 py-0.5 text-[11px] font-medium text-slate-300"
                        >
                          {ab}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                  <span className="text-slate-400">Signed For</span>
                  <span className="font-mono-num font-bold text-[#D4AF37]">
                    {formatCr(boughtPriceCr)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
};
