import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock, Radio, ShieldAlert } from 'lucide-react';
import {
  ALL_ERAS,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';

interface DiscoveredHost {
  roomId: string;
  hostFranchiseName: string;
  modeLabel: string;
  totalTeams: number;
  expectedPin: string;
  endpointInfo: string;
  config: RoomConfig;
}

interface JoinRoomScreenProps {
  onBack: () => void;
  onJoinSuccess: (config: RoomConfig, guestName: string) => void;
}

const DEMO_LAN_HOST: DiscoveredHost = {
  roomId: '4829',
  hostFranchiseName: 'Chennai Super Kings',
  modeLabel: 'Blitz Mode (12 Ov · 7 Players)',
  totalTeams: 4,
  expectedPin: '1234',
  endpointInfo: '192.168.43.1:8742 · _iplaysim._tcp.',
  config: {
    roomId: '4829',
    roomPin: '1234',
    hostFranchiseName: 'Chennai Super Kings',
    totalTeams: 4,
    botAllowance: 2,
    mode: 'BLITZ',
    selectedEras: ALL_ERAS,
    matchesPerTeam: 2,
    leagueRounds: 1,
    rtmEnabled: false,
  },
};

export const JoinRoomScreen: React.FC<JoinRoomScreenProps> = ({
  onBack,
  onJoinSuccess,
}) => {
  const [hosts, setHosts] = useState<DiscoveredHost[]>([DEMO_LAN_HOST]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('4829');
  const [pinInput, setPinInput] = useState<string>('');
  const [guestName, setGuestName] = useState<string>(
    OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'RCB')?.name ??
      'Royal Challengers Bengaluru',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('ipl_auction_lan_ws');
    channel.postMessage({ type: 'NSD_DISCOVER' });
    channel.onmessage = (ev) => {
      if (ev.data?.type === 'NSD_ADVERTISE' && ev.data.config) {
        const cfg = ev.data.config as RoomConfig;
        const spec = resolveModeSpec(cfg);
        setHosts((prev) => {
          const without = prev.filter((h) => h.roomId !== cfg.roomId);
          return [
            {
              roomId: cfg.roomId,
              hostFranchiseName: cfg.hostFranchiseName,
              modeLabel: `${spec.label} (${spec.oversPerInnings} Ov · ${spec.minSquadSize}-${spec.maxSquadSize} Players)`,
              totalTeams: cfg.totalTeams,
              expectedPin: cfg.roomPin,
              endpointInfo: 'Local LAN Subnet · _iplaysim._tcp.',
              config: cfg,
            },
            ...without,
          ];
        });
      }
    };
    return () => channel.close();
  }, []);

  const selectedHost = hosts.find((h) => h.roomId === selectedRoomId);
  const takenNames = selectedHost ? [selectedHost.hostFranchiseName] : [];

  useEffect(() => {
    if (
      selectedHost &&
      selectedHost.hostFranchiseName.toLowerCase() === guestName.toLowerCase()
    ) {
      const nextAvailable = OFFICIAL_IPL_FRANCHISES.find(
        (f) => f.name.toLowerCase() !== selectedHost.hostFranchiseName.toLowerCase(),
      );
      if (nextAvailable) setGuestName(nextAvailable.name);
    }
  }, [selectedHost, guestName]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const target = hosts.find((h) => h.roomId === selectedRoomId);
    if (!target) {
      setError('Select an active LAN room first.');
      return;
    }
    if (!guestName.trim()) {
      setError('Select an Official IPL Franchise.');
      return;
    }
    if (guestName.trim().toLowerCase() === target.hostFranchiseName.toLowerCase()) {
      setError('That franchise is already taken by the Host. Pick an available team.');
      return;
    }
    if (pinInput.trim() !== target.expectedPin) {
      setError('Invalid Room PIN. Demo LAN host PIN is 1234.');
      return;
    }
    onJoinSuccess(target.config, guestName.trim());
  };

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1040px]">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#111830] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-2">
          Join Wi-Fi LAN Room
        </h1>
        <p className="text-sm text-slate-400 mb-8">
          Discovers local NSD services (_iplaysim._tcp.) across your Wi-Fi / Hotspot subnet and locks already-taken franchises.
        </p>

        <div className="mb-6 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Discovered LAN Hosts
          </h2>
          {hosts.map((h) => {
            const active = selectedRoomId === h.roomId;
            return (
              <button
                key={h.roomId}
                type="button"
                onClick={() => {
                  setSelectedRoomId(h.roomId);
                  setError(null);
                }}
                className={`w-full flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#00E5FF] bg-[#16203D]'
                    : 'border-white/10 bg-[#111830] hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Radio
                    className={`h-5 w-5 ${
                      active ? 'text-[#00E5FF]' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-base font-bold text-white">
                      Room #{h.roomId} · {h.hostFranchiseName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {h.modeLabel} · {h.totalTeams} Teams · {h.endpointInfo} (Demo PIN: 1234)
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#D4AF37]">
                  {active ? 'Selected' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleJoin}
          className="space-y-6 rounded-xl border border-white/10 bg-[#111830] p-6"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Select Your Official IPL Franchise
              </h2>
              <span className="text-xs font-semibold text-[#00E5FF]">
                Selected: {guestName}
              </span>
            </div>

            <OfficialFranchiseGrid
              selectedName={guestName}
              takenNames={takenNames}
              onSelect={(team) => {
                setError(null);
                setGuestName(team.name);
              }}
            />
          </div>

          <div className="max-w-xs">
            <label
              htmlFor="join-pin-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2"
            >
              Room PIN
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="join-pin-input"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => {
                  setError(null);
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="1234"
                className="w-full rounded-lg border border-white/10 bg-[#0B1021] pl-10 pr-4 py-2.5 font-mono-num text-lg font-bold tracking-widest text-[#D4AF37] focus:border-[#00E5FF] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm text-rose-200"
            >
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-lg bg-[#00E5FF] px-6 py-3 text-sm font-bold text-[#0B1021] transition-colors hover:bg-[#3CEBFF]"
          >
            Authenticate &amp; Connect WebSocket
          </button>
        </form>
      </div>
    </main>
  );
};
