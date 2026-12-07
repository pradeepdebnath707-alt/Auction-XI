import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bluetooth, Globe, RefreshCw, ShieldAlert, Sliders, Wifi } from 'lucide-react';
import { filterAndDeduplicatePool } from '../engine/auctionEngine';
import {
  ALL_ERAS,
  BalancedShuffleDeckConfig,
  DEFAULT_FREESTYLE_RULES,
  DEFAULT_SHUFFLE_DECK_CONFIG,
  DEFAULT_TEST_FORMAT_RULES,
  EraPool,
  FreestyleRules,
  GAME_MODES,
  GameModeId,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
  TransportMode,
  resolveModeSpec,
} from '../engine/types';
import { TRANSPORT_OPTIONS } from '../network/GameTransport';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';
import { ShuffleDeckRatioControl } from './ShuffleDeckRatioControl';

interface HostSetupScreenProps {
  initialTransport?: TransportMode;
  onBack: () => void;
  onCreateRoom: (config: RoomConfig) => void;
}

function generateRoomId(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export const HostSetupScreen: React.FC<HostSetupScreenProps> = ({
  initialTransport = 'WIFI_HOTSPOT',
  onBack,
  onCreateRoom,
}) => {
  const [roomId, setRoomId] = useState<string>(() => generateRoomId());
  const [roomPin, setRoomPin] = useState<string>('1234');
  const [transportMode, setTransportMode] = useState<TransportMode>(initialTransport);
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
  const [freestyle, setFreestyle] = useState<FreestyleRules>(
    DEFAULT_FREESTYLE_RULES,
  );
  const [shuffleDeckConfig, setShuffleDeckConfig] = useState<BalancedShuffleDeckConfig>(
    DEFAULT_SHUFFLE_DECK_CONFIG,
  );
  const [selectedEras, setSelectedEras] = useState<EraPool[]>(ALL_ERAS);
  const [error, setError] = useState<string | null>(null);

  const allSelected = selectedEras.length === ALL_ERAS.length;

  const deduplicatedPoolCount = useMemo(
    () => filterAndDeduplicatePool(selectedEras).length,
    [selectedEras],
  );

  const handleTotalTeamsChange = (count: 4 | 6 | 8 | 10) => {
    setTotalTeams(count);
    setBotAllowance((prev) => Math.min(prev, count - 1));
  };

  const updateFreestyle = (patch: Partial<FreestyleRules>) => {
    setError(null);
    setFreestyle((prev) => {
      const next: FreestyleRules = { ...prev, ...patch };
      next.purseCr = Math.max(10, Math.min(250, Math.round(next.purseCr)));
      next.minSquadSize = Math.max(5, Math.min(30, Math.round(next.minSquadSize)));
      if (patch.playingCount !== undefined) {
        next.playingCount = Math.max(5, Math.min(15, Math.round(next.playingCount)));
        if (next.playingCount > next.minSquadSize) {
          next.minSquadSize = next.playingCount;
        }
      }
      next.maxSquadSize = Math.max(
        next.minSquadSize,
        Math.min(30, Math.round(next.maxSquadSize)),
      );
      next.playingCount = Math.max(
        5,
        Math.min(15, next.minSquadSize, Math.round(next.playingCount)),
      );
      next.maxOverseasSquad = Math.max(
        0,
        Math.min(next.maxSquadSize, Math.round(next.maxOverseasSquad)),
      );
      next.maxOverseasPlaying = Math.max(
        0,
        Math.min(
          next.playingCount,
          next.maxOverseasSquad,
          Math.round(next.maxOverseasPlaying),
        ),
      );
      next.oversPerInnings = Math.max(
        5,
        Math.min(100, Math.round(next.oversPerInnings)),
      );
      if (
        patch.oversPerInnings !== undefined &&
        patch.maxOversPerBowler === undefined
      ) {
        if (next.oversPerInnings > 20) {
          const minBowlerCap = Math.ceil(
            next.oversPerInnings / Math.max(1, next.playingCount - 1),
          );
          next.maxOversPerBowler = Math.min(
            next.oversPerInnings,
            Math.max(Math.ceil(next.oversPerInnings / 5), minBowlerCap),
          );
        } else if (prev.oversPerInnings > 20) {
          next.maxOversPerBowler = Math.min(3, next.oversPerInnings);
        }
      }
      next.maxOversPerBowler = Math.max(
        1,
        Math.min(next.oversPerInnings, Math.round(next.maxOversPerBowler)),
      );
      next.matchesPerTeam = Math.max(
        1,
        Math.min(14, Math.round(next.matchesPerTeam)),
      );
      return next;
    });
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
        : mode === 'FREESTYLE'
          ? freestyle.matchesPerTeam
          : (totalTeams - 1) * leagueRounds;

  const previewRoomConfig = useMemo<RoomConfig>(
    () => ({
      roomId,
      roomPin,
      hostFranchiseName: franchiseName,
      totalTeams,
      botAllowance,
      mode,
      selectedEras,
      matchesPerTeam: computedMatchesPerTeam,
      leagueRounds: mode === 'SUPER_REALISTIC' ? leagueRounds : 1,
      rtmEnabled: false,
      transportMode,
      customRules: mode === 'FREESTYLE' ? freestyle : undefined,
      shuffleDeckConfig,
    }),
    [
      roomId,
      roomPin,
      franchiseName,
      totalTeams,
      botAllowance,
      mode,
      selectedEras,
      computedMatchesPerTeam,
      leagueRounds,
      transportMode,
      freestyle,
      shuffleDeckConfig,
    ],
  );

  const selectedSpec = useMemo(
    () => resolveModeSpec(previewRoomConfig),
    [previewRoomConfig],
  );

  const requiredBowlers = Math.ceil(
    selectedSpec.oversPerInnings / selectedSpec.maxOversPerBowler,
  );
  const maxAvailableBowlersInLineup = Math.max(0, selectedSpec.playingCount - 1);
  const bowlerCoverageInvalid =
    mode === 'FREESTYLE' && maxAvailableBowlersInLineup < requiredBowlers;

  const minPlayersNeededForLeague = totalTeams * selectedSpec.minSquadSize;
  const poolTooSmallForLeague = deduplicatedPoolCount < minPlayersNeededForLeague;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!franchiseName.trim()) {
      setError('Select an official IPL franchise for your Host team.');
      return;
    }
    if (roomPin.trim().length < 4 || roomPin.trim().length > 12) {
      setError('Room Password / PIN must be 4 to 12 characters.');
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
    if (bowlerCoverageInvalid) {
      setError(
        `${selectedSpec.oversPerInnings} overs at max ${selectedSpec.maxOversPerBowler} ov/bowler requires ${requiredBowlers} non-WK bowlers, but a ${selectedSpec.playingCount}-player lineup only has ${maxAvailableBowlersInLineup} non-WK slots.`,
      );
      return;
    }
    if (poolTooSmallForLeague) {
      setError(
        `Selected Era pool (${deduplicatedPoolCount} players) is smaller than minimum ${minPlayersNeededForLeague} squad slots needed (${totalTeams} teams x ${selectedSpec.minSquadSize}). Select more Eras or lower Min Squad Size.`,
      );
      return;
    }
    onCreateRoom({
      roomId,
      roomPin: roomPin.trim(),
      hostFranchiseName: franchiseName.trim(),
      totalTeams,
      botAllowance,
      mode,
      selectedEras,
      matchesPerTeam: computedMatchesPerTeam,
      leagueRounds: mode === 'SUPER_REALISTIC' ? leagueRounds : 1,
      rtmEnabled: false,
      transportMode,
      customRules: mode === 'FREESTYLE' ? freestyle : undefined,
      shuffleDeckConfig,
    });
  };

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
            Wi-Fi LAN NSD · No RTM · Set-Wise Auction · Ephemeral RAM Session
          </span>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-2">
          Host Strategic Room
        </h1>
        <p className="text-sm text-slate-400 mb-8">
          Configure local LAN credentials, pick your Official IPL Franchise, set AI Bot allowance, choose from 4 Game Modes (including Freestyle Sandbox), and select curated IPL era pools.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Room Credentials & Transport Mode */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6 space-y-5">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Room ID (Isolation Key)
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
                  Room Password / PIN (4–12 chars)
                </label>
                <input
                  id="room-pin-input"
                  type="text"
                  maxLength={12}
                  value={roomPin}
                  onChange={(e) => {
                    setError(null);
                    setRoomPin(e.target.value.replace(/\s/g, '').slice(0, 12));
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#0B1021] px-4 py-2.5 font-mono-num text-xl font-bold tracking-widest text-[#D4AF37] focus:border-[#00E5FF] focus:outline-none"
                  placeholder="1234"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Active Multiplayer Transport
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {TRANSPORT_OPTIONS.map((opt) => {
                  const active = transportMode === opt.mode;
                  const Icon =
                    opt.mode === 'WIFI_HOTSPOT'
                      ? Wifi
                      : opt.mode === 'NEARBY_P2P'
                        ? Bluetooth
                        : Globe;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => setTransportMode(opt.mode)}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#00E5FF] bg-[#16203D]'
                          : 'border-white/10 bg-[#0B1021] hover:border-white/25'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          active ? 'text-[#00E5FF]' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className="text-xs font-bold text-white">
                          {opt.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {opt.discoveryProtocol}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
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

          {/* 4 Game Modes & Custom Freestyle Sandbox */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">
              Game Mode &amp; Compulsory Playoffs (4 Modes)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => {
                const baseSpec = GAME_MODES[mId];
                const displaySpec =
                  mId === 'FREESTYLE' && mode === 'FREESTYLE' ? selectedSpec : baseSpec;
                const active = mode === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode(mId);
                    }}
                    className={`text-left rounded-xl border p-5 transition-colors flex flex-col justify-between ${
                      active
                        ? 'border-[#D4AF37] bg-[#16203D]'
                        : 'border-white/10 bg-[#111830] hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-display text-2xl font-bold text-white">
                          {baseSpec.label}
                        </span>
                        <span
                          className={`text-xs font-mono-num font-bold shrink-0 ${
                            active ? 'text-[#D4AF37]' : 'text-slate-400'
                          }`}
                        >
                          ₹{displaySpec.startingPurseCr} Cr
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mb-2">
                        {displaySpec.minSquadSize === displaySpec.maxSquadSize
                          ? `${displaySpec.minSquadSize} Players`
                          : `${displaySpec.minSquadSize}–${displaySpec.maxSquadSize} Players`}{' '}
                        · Playing {displaySpec.playingCount} + {displaySpec.maxNamedSubs} Subs
                      </p>
                      <p className="text-xs text-slate-400 mb-2">
                        Max {displaySpec.maxOverseasSquad} OVS ({displaySpec.maxOverseasPlaying} in XI) ·{' '}
                        {displaySpec.bidTimerSeconds}s Bid Timer
                      </p>
                    </div>
                    <p className="text-xs text-[#00E5FF]">{displaySpec.formatSummary}</p>
                  </button>
                );
              })}
            </div>

            {/* Interactive Freestyle Custom Rules Panel */}
            {mode === 'FREESTYLE' && (
              <section
                aria-label="Freestyle Custom Rules Panel"
                className="rounded-xl border border-[#D4AF37]/50 bg-[#16203D]/80 p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <Sliders className="h-5 w-5 text-[#D4AF37]" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Freestyle Custom Rules Panel
                      </h3>
                      <p className="text-xs text-slate-300">
                        Configure Purse, Squad Bounds (5–30), Playing Lineup (5–15), Overs (5–100), or launch Test Format (2 Inn/Team).
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setFreestyle(DEFAULT_TEST_FORMAT_RULES);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                        freestyle.isTestFormat
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B1021]'
                          : 'border-[#D4AF37]/60 bg-[#0B1021] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B1021]'
                      }`}
                    >
                      Test Format Preset (100 Ov · 2 Inn)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setFreestyle(DEFAULT_FREESTYLE_RULES);
                      }}
                      className="rounded-lg border border-white/15 bg-[#0B1021] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#00E5FF] hover:text-white"
                    >
                      Reset Defaults
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {/* 1. Auction Purse */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="fs-purse"
                        className="text-xs font-bold uppercase tracking-wider text-slate-300"
                      >
                        1. Auction Purse
                      </label>
                      <span className="font-mono-num text-sm font-bold text-[#D4AF37]">
                        ₹{freestyle.purseCr} Cr
                      </span>
                    </div>
                    <input
                      id="fs-purse"
                      type="range"
                      min={10}
                      max={250}
                      step={5}
                      value={freestyle.purseCr}
                      onChange={(e) =>
                        updateFreestyle({ purseCr: Number(e.target.value) })
                      }
                      className="w-full accent-[#D4AF37]"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Min ₹10 Cr</span>
                      <span>Max ₹250 Cr</span>
                    </div>
                  </div>

                  {/* 2A. Squad Size Min & Max */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        2A. Squad Min / Max (5–30)
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#00E5FF]">
                        {freestyle.minSquadSize}–{freestyle.maxSquadSize}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="fs-min-squad"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Min Squad
                        </label>
                        <input
                          id="fs-min-squad"
                          type="number"
                          min={5}
                          max={30}
                          value={freestyle.minSquadSize}
                          onChange={(e) =>
                            updateFreestyle({
                              minSquadSize: Number(e.target.value) || 5,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="fs-max-squad"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Max Squad
                        </label>
                        <input
                          id="fs-max-squad"
                          type="number"
                          min={freestyle.minSquadSize}
                          max={30}
                          value={freestyle.maxSquadSize}
                          onChange={(e) =>
                            updateFreestyle({
                              maxSquadSize: Number(e.target.value) || freestyle.minSquadSize,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2B. Playing Lineup Size (5-15 Players) */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="fs-playing"
                        className="text-xs font-bold uppercase tracking-wider text-slate-300"
                      >
                        2B. Playing Lineup (5–15)
                      </label>
                      <span className="font-mono-num text-sm font-bold text-[#00E5FF]">
                        {freestyle.playingCount} Players
                      </span>
                    </div>
                    <input
                      id="fs-playing"
                      type="range"
                      min={5}
                      max={15}
                      value={freestyle.playingCount}
                      onChange={(e) =>
                        updateFreestyle({ playingCount: Number(e.target.value) })
                      }
                      className="w-full accent-[#00E5FF]"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>5 Min</span>
                      <span>
                        {freestyle.playingCount > 11
                          ? `Expanded XI (${freestyle.playingCount})`
                          : 'Up to 15 Max'}
                      </span>
                    </div>
                  </div>

                  {/* 3. Dual Overseas Limits */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        3. Dual Overseas Limits
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#D4AF37]">
                        {freestyle.maxOverseasSquad} Squad / {freestyle.maxOverseasPlaying} XI
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="fs-ovs-squad"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Max OVS Squad
                        </label>
                        <input
                          id="fs-ovs-squad"
                          type="number"
                          min={0}
                          max={freestyle.maxSquadSize}
                          value={freestyle.maxOverseasSquad}
                          onChange={(e) =>
                            updateFreestyle({
                              maxOverseasSquad: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="fs-ovs-playing"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Max OVS Playing XI
                        </label>
                        <input
                          id="fs-ovs-playing"
                          type="number"
                          min={0}
                          max={Math.min(
                            freestyle.playingCount,
                            freestyle.maxOverseasSquad,
                          )}
                          value={freestyle.maxOverseasPlaying}
                          onChange={(e) =>
                            updateFreestyle({
                              maxOverseasPlaying: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4. Match Overs (5-100) & Bowler Cap */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        4. Overs (5–100) &amp; Cap
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#00E5FF]">
                        {freestyle.oversPerInnings} Ov · Max {freestyle.maxOversPerBowler}/bwl
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="fs-overs"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Overs (5–100)
                        </label>
                        <input
                          id="fs-overs"
                          type="number"
                          min={5}
                          max={100}
                          value={freestyle.oversPerInnings}
                          onChange={(e) =>
                            updateFreestyle({
                              oversPerInnings: Number(e.target.value) || 5,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="fs-bowler-cap"
                          className="block text-[11px] text-slate-400 mb-1"
                        >
                          Max Ov / Bowler
                        </label>
                        <input
                          id="fs-bowler-cap"
                          type="number"
                          min={1}
                          max={freestyle.oversPerInnings}
                          value={freestyle.maxOversPerBowler}
                          onChange={(e) =>
                            updateFreestyle({
                              maxOversPerBowler: Number(e.target.value) || 1,
                            })
                          }
                          className="w-full rounded border border-white/15 bg-[#111830] px-2.5 py-1.5 font-mono-num text-sm font-bold text-white"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 pt-1">
                      {[20, 50, 100].map((ov) => (
                        <button
                          key={ov}
                          type="button"
                          onClick={() => updateFreestyle({ oversPerInnings: ov })}
                          className={`flex-1 rounded border py-1 font-mono-num text-[11px] font-bold transition-colors ${
                            freestyle.oversPerInnings === ov
                              ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                              : 'border-white/10 bg-[#111830] text-slate-400 hover:text-white'
                          }`}
                        >
                          {ov} Ov
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5. League Matches & 2-Innings Test Format Toggle */}
                  <div className="rounded-lg border border-white/10 bg-[#0B1021] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="fs-matches"
                        className="text-xs font-bold uppercase tracking-wider text-slate-300"
                      >
                        5. League Matches &amp; Innings
                      </label>
                      <span className="font-mono-num text-sm font-bold text-[#D4AF37]">
                        {freestyle.matchesPerTeam} + Playoffs
                      </span>
                    </div>
                    <input
                      id="fs-matches"
                      type="range"
                      min={1}
                      max={14}
                      value={freestyle.matchesPerTeam}
                      onChange={(e) =>
                        updateFreestyle({ matchesPerTeam: Number(e.target.value) })
                      }
                      className="w-full accent-[#D4AF37]"
                    />
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-slate-300 font-semibold">
                        2 Innings / Team (Test)
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(freestyle.isTestFormat)}
                        aria-label="Enable 2 Innings Test Format"
                        onClick={() =>
                          updateFreestyle({ isTestFormat: !freestyle.isTestFormat })
                        }
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          freestyle.isTestFormat
                            ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B1021]'
                            : 'border-white/15 bg-[#111830] text-slate-300 hover:border-[#00E5FF]'
                        }`}
                      >
                        {freestyle.isTestFormat ? 'ON (4 Inn)' : 'OFF (2 Inn)'}
                      </button>
                    </div>
                  </div>
                </div>

                {bowlerCoverageInvalid && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
                    <span>
                      Bowler Quota Warning: {selectedSpec.oversPerInnings} overs at max{' '}
                      {selectedSpec.maxOversPerBowler} ov/bowler needs {requiredBowlers}{' '}
                      non-WK bowlers, but a {selectedSpec.playingCount}-player lineup has{' '}
                      {maxAvailableBowlersInLineup} non-WK slots.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateFreestyle({
                          maxOversPerBowler: Math.ceil(
                            selectedSpec.oversPerInnings /
                              Math.max(1, maxAvailableBowlersInLineup),
                          ),
                        })
                      }
                      className="rounded border border-amber-400/50 bg-[#0B1021] px-3 py-1 font-bold text-amber-300 hover:text-white"
                    >
                      Auto-Adjust Bowler Cap
                    </button>
                  </div>
                )}
              </section>
            )}

            {mode !== 'FREESTYLE' && (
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
            )}
          </div>

          {/* Era Pool Filter */}
          <div className="rounded-xl border border-white/10 bg-[#111830] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Era / Year Pool Filter (Curated Master Archive)
                </h2>
                <p className="text-xs text-slate-400">
                  Real IPL players (2008–2027) deduplicated via eras array and auctioned strictly Set-by-Set (Marquee → Batters → All-Rounders → Wicketkeepers → Bowlers).
                </p>
              </div>
              <span
                className={`font-mono-num text-sm font-semibold ${
                  poolTooSmallForLeague ? 'text-amber-300' : 'text-[#00E5FF]'
                }`}
              >
                {deduplicatedPoolCount} Curated IPL Players Selected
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

          {/* Optional Balanced Shuffle Deck Sizing & Role Ratio */}
          <section
            aria-label="Balanced Shuffle Deck Sizing and Role Ratio"
            className="rounded-xl border border-white/10 bg-[#111830] p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-white">
                Balanced Shuffle Deck Sizing &amp; Role Ratio (Optional)
              </h2>
              <p className="text-xs text-slate-400">
                When choosing the Balanced Shuffle Deck before the auction starts, deck size scales automatically for {selectedSpec.label} across {totalTeams} franchises while locking the minimum Wicketkeeper floor.
              </p>
            </div>

            <ShuffleDeckRatioControl
              config={previewRoomConfig}
              deckConfig={shuffleDeckConfig}
              onChange={setShuffleDeckConfig}
            />
          </section>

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
              {selectedSpec.startingPurseCr} Cr · {selectedSpec.oversPerInnings} Overs (Max{' '}
              {selectedSpec.maxOversPerBowler}/bwl) · {computedMatchesPerTeam} Matches · Top-4 Playoffs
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
