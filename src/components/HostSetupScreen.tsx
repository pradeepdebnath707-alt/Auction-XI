import React, { useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, ShieldAlert } from 'lucide-react';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import {
  ALL_ERAS,
  EraPool,
  GAME_MODES,
  GameModeId,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
} from '../engine/types';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';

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
  const [franchiseName, setFranchiseName] = useState<string>(
    OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'MI')?.name ??
      'Mumbai Indians',
  );
  const [totalTeams, setTotalTeams] = useState<4 | 6 | 8 | 10>(4);
  const [botAllowance, setBotAllowance] = useState<number>(3);
  const [mode, setMode] = useState<GameModeId>('BLITZ');
  const [blitzMatches, setBlitzMatches] = useState<2 | 3>(2);
  const [standardMatches, setStandardMatches] = useState<number>(4);
  const [leagueRounds, setLeagueRounds] = useState<1 | 2>(1);
  const [selectedEras, setSelectedEras] = useState<EraPool[]>(ALL_ERAS);
  const [error, setError] = useState<string | null>(null);

  const allSelected = selectedEras.length === ALL_ERAS.length;

  const deduplicatedMarqueeCount = useMemo(
    () => filterAndDeduplicatePool(selectedEras).length,
    [selectedEras],
  );

  const handleTotalTeamsChange = (count: 4 | 6 | 8 | 10) => {
    setTotalTeams(count);
    setBotAllowance((prev) => Math.min(prev, count - 1));
  };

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

  const computedMatchesPerTeam =
    mode === 'BLITZ'
      ? blitzMatches
      : mode === 'STANDARD'
        ? Math.max(4, standardMatches)
        : (totalTeams - 1) * leagueRounds;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!franchiseName.trim()) {
      setError('Select an official IPL franchise for your Host team.');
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
    if (mode === 'STANDARD' && standardMatches < 4) {
      setError('Standard Mode requires a minimum of 4 league matches per team.');
      return;
    }
    onCreateRoom({
      roomId,
      roomPin,
      hostFranchiseName: franchiseName.trim(),
      totalTeams,
      botAllowance,
      mode,
      selectedEras,
      matchesPerTeam: computedMatchesPerTeam,
      leagueRounds: mode === 'SUPER_REALISTIC' ? leagueRounds : 1,
      rtmEnabled: false,
    });
  };

  const selectedSpec = GAME_MODES[mode];
  const humanSlots = totalTeams - botAllowance;

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1140px]">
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
            Wi-Fi LAN NSD · No RTM · Ephemeral RAM Session
          </span>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-2">
          Host Strategic Room
        </h1>
        <p className="text-sm text-slate-400 mb-8">
          Configure local LAN credentials, pick your Official IPL Franchise, set AI Bot allowance, match format, and era pools.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Room Credentials */}
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/10 bg-[#111830] p-6 md:grid-cols-2">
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
          </div>

          {/* Official All-Time IPL Franchise Selector */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">
                  Official All-Time IPL Franchise Selector
                </h2>
                <p className="text-xs text-slate-400">
                  Pick from all 15 current and historic IPL teams. Remaining teams are randomly assigned to AI Bots.
                </p>
              </div>
              <span className="font-semibold text-sm text-[#00E5FF]">
                Selected: {franchiseName}
              </span>
            </div>

            <OfficialFranchiseGrid
              selectedName={franchiseName}
              onSelect={(team) => {
                setError(null);
                setFranchiseName(team.name);
              }}
            />
          </div>

          {/* Total Teams & Explicit Bot Allowance */}
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/10 bg-[#111830] p-6 md:grid-cols-2">
            <div>
              <h2 className="text-base font-bold text-white mb-1">Total Teams</h2>
              <p className="text-xs text-slate-400 mb-3">
                Select league size (4 to 10 franchises).
              </p>
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#0B1021] p-1 border border-white/10">
                {([4, 6, 8, 10] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => handleTotalTeamsChange(count)}
                    className={`flex-1 min-w-[68px] rounded-md px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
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

            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-base font-bold text-white">Bot Allowance</h2>
                <span className="font-mono-num text-xs font-bold text-[#D4AF37]">
                  {botAllowance} AI Bots · {humanSlots} Human{humanSlots > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Choose 0 to {totalTeams - 1} AI Bot franchises alongside human LAN players.
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Bot Allowance"
                  min={0}
                  max={totalTeams - 1}
                  value={botAllowance}
                  onChange={(e) => setBotAllowance(Number(e.target.value))}
                  className="flex-1 accent-[#D4AF37]"
                />
                <span className="w-14 rounded-lg border border-white/10 bg-[#0B1021] py-1.5 text-center font-mono-num text-sm font-bold text-white">
                  {botAllowance}
                </span>
              </div>
            </div>
          </div>

          {/* Game Mode & League Matches Config */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-white">
              Game Mode &amp; Compulsory Playoffs
            </h2>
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
                    <p className="text-xs text-slate-300 mb-2">
                      {spec.minSquadSize === spec.maxSquadSize
                        ? `${spec.minSquadSize} Players`
                        : `${spec.minSquadSize}–${spec.maxSquadSize} Players`}{' '}
                      · Playing {spec.playingCount} + {spec.maxNamedSubs} Subs
                    </p>
                    <p className="text-xs text-slate-400 mb-2">
                      Max {spec.maxOverseasSquad} Overseas ({spec.maxOverseasPlaying} in XI) ·{' '}
                      {spec.bidTimerSeconds}s Bid Timer
                    </p>
                    <p className="text-xs text-[#00E5FF]">{spec.formatSummary}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111830] px-5 py-4">
              <div>
                <div className="text-sm font-bold text-white">
                  League Matches per Team
                </div>
                <div className="text-xs text-slate-400">
                  {mode === 'BLITZ'
                    ? 'Blitz requires 2 or 3 league matches per franchise before Top-4 Playoffs.'
                    : mode === 'STANDARD'
                      ? 'Standard requires a minimum of 4 compulsory league matches per franchise.'
                      : 'Configure Single or Double round-robin before Top-4 Playoffs.'}
                </div>
              </div>

              {mode === 'BLITZ' && (
                <div className="flex items-center gap-2 rounded-lg bg-[#0B1021] p-1 border border-white/10">
                  {([2, 3] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBlitzMatches(m)}
                      className={`rounded-md px-4 py-1.5 text-xs font-bold ${
                        blitzMatches === m
                          ? 'bg-[#D4AF37] text-[#0B1021]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m} Matches / Team
                    </button>
                  ))}
                </div>
              )}

              {mode === 'STANDARD' && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStandardMatches((v) => Math.max(4, v - 1))}
                    className="h-9 w-9 rounded-lg border border-white/10 bg-[#0B1021] text-sm font-bold text-white"
                  >
                    -
                  </button>
                  <span className="font-mono-num text-sm font-bold text-[#D4AF37]">
                    {standardMatches} Matches / Team (min 4)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setStandardMatches((v) =>
                        Math.min(Math.max(4, (totalTeams - 1) * 2), v + 1),
                      )
                    }
                    className="h-9 w-9 rounded-lg border border-white/10 bg-[#0B1021] text-sm font-bold text-white"
                  >
                    +
                  </button>
                </div>
              )}

              {mode === 'SUPER_REALISTIC' && (
                <div className="flex items-center gap-2 rounded-lg bg-[#0B1021] p-1 border border-white/10">
                  {([1, 2] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setLeagueRounds(r)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-bold ${
                        leagueRounds === r
                          ? 'bg-[#D4AF37] text-[#0B1021]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {r === 1
                        ? `Single Round (${totalTeams - 1} each)`
                        : `Double Round (${(totalTeams - 1) * 2} each)`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Era Pool Filter */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Era / Year Pool Filter
                </h2>
                <p className="text-xs text-slate-400">
                  Multi-era legends are deduplicated via master eras array in players.json.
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
              {selectedSpec.label} · {totalTeams} Teams ({botAllowance} Bots) · ₹
              {selectedSpec.startingPurseCr} Cr · {selectedSpec.oversPerInnings} Overs · Top-4 Playoffs
            </div>
            <button
              type="submit"
              className="min-h-[48px] rounded-lg bg-[#D4AF37] px-8 py-3 text-sm font-bold tracking-wide text-[#0B1021] transition-colors hover:bg-[#E5C454] focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
            >
              Open LAN Room Lobby
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};
