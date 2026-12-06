import React, { useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, ShieldAlert } from 'lucide-react';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import {
  ALL_ERAS,
  EraPool,
  GAME_MODES,
  GameModeId,
  RoomConfig,
} from '../engine/types';

interface HostSetupScreenProps {
  onBack: () => void;
  onCreateRoom: (config: RoomConfig) => void;
}

function generateRoomId(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export const HostSetupScreen: React.FC<HostSetupScreenProps> = ({
  onBack,
  onCreateRoom,
}) => {
  const [roomId, setRoomId] = useState<string>(() => generateRoomId());
  const [roomPin, setRoomPin] = useState<string>('1234');
  const [franchiseName, setFranchiseName] = useState<string>('Mumbai Mavericks');
  const [totalTeams, setTotalTeams] = useState<4 | 6 | 8 | 10>(4);
  const [mode, setMode] = useState<GameModeId>('BLITZ');
  const [leagueRounds, setLeagueRounds] = useState<1 | 2>(1);
  const [selectedEras, setSelectedEras] = useState<EraPool[]>(ALL_ERAS);
  const [error, setError] = useState<string | null>(null);

  const allSelected = selectedEras.length === ALL_ERAS.length;

  const deduplicatedMarqueeCount = useMemo(
    () => filterAndDeduplicatePool(selectedEras).length,
    [selectedEras],
  );

  const toggleEra = (era: EraPool) => {
    setError(null);
    setSelectedEras((prev) =>
      prev.includes(era) ? prev.filter((e) => e !== era) : [...prev, era],
    );
  };

  const toggleAllTime = () => {
    setError(null);
    setSelectedEras((prev) =>
      prev.length === ALL_ERAS.length ? [] : [...ALL_ERAS],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!franchiseName.trim()) {
      setError('Enter a franchise name for your Host team.');
      return;
    }
    if (!/^\d{4}$/.test(roomPin)) {
      setError('Room PIN must be a 4-digit numeric code.');
      return;
    }
    if (selectedEras.length === 0) {
      setError('Select at least one IPL Era pool.');
      return;
    }
    onCreateRoom({
      roomId,
      roomPin,
      hostFranchiseName: franchiseName.trim(),
      totalTeams,
      mode,
      selectedEras,
      leagueRounds: mode === 'SUPER_REALISTIC' ? leagueRounds : 1,
      rtmEnabled: false,
    });
  };

  const selectedSpec = GAME_MODES[mode];

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1040px]">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#111830] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="text-xs font-medium text-slate-400">
            No RTM · Ephemeral RAM Session
          </span>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-2">
          Host Strategic Room
        </h1>
        <p className="text-sm text-slate-400 mb-8">
          Configure local P2P room credentials, franchise count, tournament format, and deduplicated era pools.
        </p>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Room Identity & Teams */}
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/10 bg-[#111830] p-6 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Room ID
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 rounded-lg border border-white/10 bg-[#0B1021] px-4 py-2.5 font-mono-num text-xl font-bold tracking-widest text-[#00E5FF]">
                  {roomId}
                </div>
                <button
                  type="button"
                  onClick={() => setRoomId(generateRoomId())}
                  aria-label="Generate new Room ID"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#0B1021] text-slate-300 hover:border-[#00E5FF]/50 hover:text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="room-pin-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2"
              >
                Room PIN (4 Digits)
              </label>
              <input
                id="room-pin-input"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={roomPin}
                onChange={(e) => {
                  setError(null);
                  setRoomPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                className="w-full rounded-lg border border-white/10 bg-[#0B1021] px-4 py-2.5 font-mono-num text-xl font-bold tracking-widest text-[#D4AF37] focus:border-[#00E5FF] focus:outline-none"
                placeholder="1234"
              />
            </div>

            <div>
              <label
                htmlFor="host-franchise-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2"
              >
                Your Franchise Name
              </label>
              <input
                id="host-franchise-input"
                type="text"
                maxLength={28}
                value={franchiseName}
                onChange={(e) => {
                  setError(null);
                  setFranchiseName(e.target.value);
                }}
                className="w-full rounded-lg border border-white/10 bg-[#0B1021] px-4 py-2.5 text-base font-semibold text-white focus:border-[#00E5FF] focus:outline-none"
                placeholder="Mumbai Mavericks"
              />
            </div>
          </div>

          {/* Total Teams Selector */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-white">Total Teams</h2>
                <p className="text-xs text-slate-400">
                  Unclaimed slots are automatically filled by smart local AI Bot franchises.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-[#0B1021] p-1 border border-white/10">
                {([4, 6, 8, 10] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setTotalTeams(count)}
                    className={`min-w-[64px] rounded-md px-3.5 py-2 text-sm font-bold tabular-nums transition-colors ${
                      totalTeams === count
                        ? 'bg-[#00E5FF] text-[#0B1021]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {count} Teams
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Game Mode Selector */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-white">Game Mode</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => {
                const spec = GAME_MODES[mId];
                const active = mode === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => setMode(mId)}
                    className={`text-left rounded-xl border p-5 transition-colors ${
                      active
                        ? 'border-[#D4AF37] bg-[#16203D]'
                        : 'border-white/10 bg-[#111830] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-display text-2xl font-bold text-white">
                        {spec.label}
                      </span>
                      <span
                        className={`text-xs font-mono-num font-bold ${
                          active ? 'text-[#D4AF37]' : 'text-slate-400'
                        }`}
                      >
                        ₹{spec.startingPurseCr} Cr
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mb-3">
                      {spec.minSquadSize === spec.maxSquadSize
                        ? `${spec.minSquadSize} Players`
                        : `${spec.minSquadSize}–${spec.maxSquadSize} Players`}{' '}
                      · Playing {spec.playingCount} + Impact Sub
                    </p>
                    <p className="text-xs text-slate-400">
                      Max {spec.maxOverseasSquad} Overseas ({spec.maxOverseasPlaying} in XI) ·{' '}
                      {spec.bidTimerSeconds}s Bid Timer
                    </p>
                    <p className="mt-2 text-xs text-[#00E5FF]">
                      {spec.leagueRoundsDescription}
                    </p>
                  </button>
                );
              })}
            </div>

            {mode === 'SUPER_REALISTIC' && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111830] px-5 py-3.5">
                <span className="text-sm font-medium text-slate-200">
                  Super Realistic League Rounds
                </span>
                <div className="flex items-center gap-2 rounded-lg bg-[#0B1021] p-1 border border-white/10">
                  {([1, 2] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setLeagueRounds(r)}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                        leagueRounds === r
                          ? 'bg-[#D4AF37] text-[#0B1021]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {r === 1 ? 'Single Round-Robin' : 'Double Round-Robin'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Era / Year Pool Filter */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Era / Year Pool Filter
                </h2>
                <p className="text-xs text-slate-400">
                  Multi-era stars are deduplicated automatically so no clones ever appear.
                </p>
              </div>
              <span className="font-mono-num text-sm font-semibold text-[#00E5FF]">
                {deduplicatedMarqueeCount} Marquee Icons Selected
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {ALL_ERAS.map((era) => {
                const checked = selectedEras.includes(era);
                return (
                  <label
                    key={era}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-3 text-sm font-medium transition-colors ${
                      checked
                        ? 'border-[#00E5FF]/60 bg-[#16203D] text-white'
                        : 'border-white/10 bg-[#0B1021] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEra(era)}
                      className="h-4 w-4 accent-[#00E5FF]"
                    />
                    <span className="font-mono-num text-xs">{era}</span>
                  </label>
                );
              })}

              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-3 text-sm font-bold transition-colors ${
                  allSelected
                    ? 'border-[#D4AF37] bg-[#16203D] text-[#D4AF37]'
                    : 'border-white/10 bg-[#0B1021] text-slate-300 hover:text-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAllTime}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span className="text-xs">ALL-TIME (2008-2027)</span>
              </label>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
            <div className="text-xs text-slate-400">
              {selectedSpec.label} · {totalTeams} Franchises · ₹{selectedSpec.startingPurseCr} Cr Purse · No RTM
            </div>
            <button
              type="submit"
              className="min-h-[48px] rounded-lg bg-[#D4AF37] px-8 py-3 text-sm font-bold tracking-wide text-[#0B1021] transition-colors hover:bg-[#E5C454] focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
            >
              Open Room Lobby
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};
