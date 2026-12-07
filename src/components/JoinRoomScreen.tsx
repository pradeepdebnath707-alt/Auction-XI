import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Globe,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import {
  ALL_ERAS,
  OFFICIAL_IPL_FRANCHISES,
  RoomConfig,
  TransportMode,
  resolveModeSpec,
} from '../engine/types';
import {
  DiscoveredRoomBeacon,
  TRANSPORT_OPTIONS,
  WebHybridClientTransport,
  getTransportMeta,
  parseJoinCode,
  subscribeHybridDiscovery,
} from '../network/GameTransport';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';

interface JoinRoomScreenProps {
  initialTransport?: TransportMode;
  onBack: () => void;
  onJoinSuccess: (config: RoomConfig, guestName: string) => void;
}

const DEMO_ROOMS: DiscoveredRoomBeacon[] = [
  {
    roomId: '4829',
    hostFranchiseName: 'Chennai Super Kings',
    modeLabel: 'Blitz Mode (12 Ov · 7 Players)',
    totalTeams: 4,
    expectedPin: '1234',
    transportMode: 'WIFI_HOTSPOT',
    hostAddress: '192.168.43.1',
    port: 8080,
    joinCode: '192.168.43.1:8080#4829',
    discoverySource: 'NSD (_iplaysim._tcp.) + UDP :8888',
    lastSeenAt: 0,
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
      transportMode: 'WIFI_HOTSPOT',
    },
  },
  {
    roomId: '5512',
    hostFranchiseName: 'Mumbai Indians',
    modeLabel: 'Standard Mode (16 Ov · 15 Players)',
    totalTeams: 6,
    expectedPin: '1234',
    transportMode: 'NEARBY_P2P',
    hostAddress: 'P2P-STAR-5512',
    port: 0,
    joinCode: 'P2P#5512',
    discoverySource: 'Google Nearby Connections (Strategy.P2P_STAR)',
    lastSeenAt: 0,
    config: {
      roomId: '5512',
      roomPin: '1234',
      hostFranchiseName: 'Mumbai Indians',
      totalTeams: 6,
      botAllowance: 3,
      mode: 'STANDARD',
      selectedEras: ALL_ERAS,
      matchesPerTeam: 4,
      leagueRounds: 1,
      rtmEnabled: false,
      transportMode: 'NEARBY_P2P',
    },
  },
  {
    roomId: '7790',
    hostFranchiseName: 'Kolkata Knight Riders',
    modeLabel: 'Super Realistic (20 Ov · 18–25 Players)',
    totalTeams: 8,
    expectedPin: '1234',
    transportMode: 'ONLINE_RELAY',
    hostAddress: 'wss://relay.auctionxi.live/room:7790',
    port: 443,
    joinCode: 'room:7790',
    discoverySource: 'Ephemeral Relay Channel room:7790',
    lastSeenAt: 0,
    config: {
      roomId: '7790',
      roomPin: '1234',
      hostFranchiseName: 'Kolkata Knight Riders',
      totalTeams: 8,
      botAllowance: 5,
      mode: 'SUPER_REALISTIC',
      selectedEras: ALL_ERAS,
      matchesPerTeam: 7,
      leagueRounds: 1,
      rtmEnabled: false,
      transportMode: 'ONLINE_RELAY',
    },
  },
];

function transportIcon(mode: TransportMode) {
  if (mode === 'WIFI_HOTSPOT') return Wifi;
  if (mode === 'NEARBY_P2P') return Bluetooth;
  return Globe;
}

export const JoinRoomScreen: React.FC<JoinRoomScreenProps> = ({
  initialTransport = 'WIFI_HOTSPOT',
  onBack,
  onJoinSuccess,
}) => {
  const [transportFilter, setTransportFilter] =
    useState<TransportMode>(initialTransport);
  const [hosts, setHosts] = useState<DiscoveredRoomBeacon[]>(DEMO_ROOMS);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    DEMO_ROOMS.find((r) => r.transportMode === initialTransport)?.roomId ?? '4829',
  );
  const [manualJoinCode, setManualJoinCode] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [guestName, setGuestName] = useState<string>(
    OFFICIAL_IPL_FRANCHISES.find((f) => f.shortCode === 'RCB')?.name ??
      'Royal Challengers Bengaluru',
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeHybridDiscovery((beacon) => {
      const spec = resolveModeSpec(beacon.config);
      const updatedBeacon: DiscoveredRoomBeacon = {
        ...beacon,
        modeLabel: `${spec.label} (${spec.oversPerInnings} Ov · ${spec.minSquadSize}-${spec.maxSquadSize} Players)`,
      };
      setHosts((prev) => {
        const without = prev.filter((h) => h.roomId !== beacon.roomId);
        return [updatedBeacon, ...without];
      });
    });
    return unsubscribe;
  }, []);

  const visibleHosts = hosts.filter(
    (h) => h.transportMode === transportFilter || !DEMO_ROOMS.some((d) => d.roomId === h.roomId),
  );

  const selectedHost =
    hosts.find((h) => h.roomId === selectedRoomId) ?? visibleHosts[0] ?? hosts[0];
  const takenNames = selectedHost ? [selectedHost.hostFranchiseName] : [];

  useEffect(() => {
    if (
      selectedHost &&
      selectedHost.hostFranchiseName.toLowerCase() === guestName.toLowerCase()
    ) {
      const nextAvailable = OFFICIAL_IPL_FRANCHISES.find(
        (f) =>
          f.name.toLowerCase() !== selectedHost.hostFranchiseName.toLowerCase(),
      );
      if (nextAvailable) setGuestName(nextAvailable.name);
    }
  }, [selectedHost, guestName]);

  const handleApplyManualCode = () => {
    setError(null);
    setNotice(null);
    const parsed = parseJoinCode(manualJoinCode);
    if (!parsed.valid) {
      setError(parsed.error ?? 'Invalid Join Code.');
      return;
    }

    const existing = hosts.find((h) => h.roomId === parsed.roomId);
    if (existing) {
      setTransportFilter(existing.transportMode);
      setSelectedRoomId(existing.roomId);
      setNotice(
        `Resolved Join Code -> Room #${existing.roomId} (${existing.hostAddress}). Enter Room PIN/Password below to join.`,
      );
      return;
    }

    const inferredMode: TransportMode = manualJoinCode
      .trim()
      .toLowerCase()
      .startsWith('room:')
      ? 'ONLINE_RELAY'
      : transportFilter;

    const customBeacon: DiscoveredRoomBeacon = {
      roomId: parsed.roomId,
      hostFranchiseName: 'Custom Direct Host',
      modeLabel: 'Blitz Mode (Direct Join)',
      totalTeams: 4,
      expectedPin: pinInput.trim() || '1234',
      transportMode: inferredMode,
      hostAddress: parsed.hostIp,
      port: parsed.port,
      joinCode:
        inferredMode === 'ONLINE_RELAY'
          ? `room:${parsed.roomId}`
          : `${parsed.hostIp}:${parsed.port}#${parsed.roomId}`,
      discoverySource: 'Manual Direct IP / Join Code Fallback',
      lastSeenAt: Date.now(),
      config: {
        roomId: parsed.roomId,
        roomPin: pinInput.trim() || '1234',
        hostFranchiseName: 'Mumbai Indians',
        totalTeams: 4,
        botAllowance: 2,
        mode: 'BLITZ',
        selectedEras: ALL_ERAS,
        matchesPerTeam: 2,
        leagueRounds: 1,
        rtmEnabled: false,
        transportMode: inferredMode,
      },
    };
    setHosts((prev) => [customBeacon, ...prev.filter((h) => h.roomId !== parsed.roomId)]);
    setTransportFilter(inferredMode);
    setSelectedRoomId(parsed.roomId);
    setNotice(
      `Direct endpoint targeted: ${customBeacon.hostAddress}:${customBeacon.port} (Room #${parsed.roomId}).`,
    );
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const target = selectedHost;
    if (!target) {
      setError('Select an active room or enter a Manual Join Code.');
      return;
    }
    if (!guestName.trim()) {
      setError('Select an Official IPL Franchise.');
      return;
    }
    if (
      guestName.trim().toLowerCase() === target.hostFranchiseName.toLowerCase()
    ) {
      setError(
        'That franchise is already taken by the Host. Pick an available team.',
      );
      return;
    }

    const clientTransport = new WebHybridClientTransport(target.transportMode);
    const result = await clientTransport.connect({
      roomId: target.roomId,
      roomPin: pinInput.trim(),
      franchiseName: guestName.trim(),
      hostAddress: target.hostAddress,
      port: target.port,
      expectedRoomPin: target.expectedPin,
    });
    clientTransport.disconnect();

    if (!result.accepted) {
      setError(
        `${result.error ?? 'Handshake failed.'} (Demo PIN is 1234)`,
      );
      return;
    }

    onJoinSuccess(target.config, guestName.trim());
  };

  const activeTransportMeta = getTransportMeta(transportFilter);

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
          Join Multiplayer Room
        </h1>
        <p className="text-sm text-slate-400 mb-6">
          Active mode: <span className="font-semibold text-[#00E5FF]">{activeTransportMeta.title}</span> ·{' '}
          {activeTransportMeta.discoveryProtocol}
        </p>

        {/* Transport Selector Tabs */}
        <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {TRANSPORT_OPTIONS.map((opt) => {
            const Icon = transportIcon(opt.mode);
            const active = transportFilter === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => {
                  setTransportFilter(opt.mode);
                  const firstMatch = hosts.find((h) => h.transportMode === opt.mode);
                  if (firstMatch) setSelectedRoomId(firstMatch.roomId);
                  setError(null);
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#00E5FF] bg-[#16203D]'
                    : 'border-white/10 bg-[#111830] hover:border-white/25'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-[#00E5FF]' : 'text-slate-400'
                  }`}
                />
                <div>
                  <div className="text-xs font-bold text-white">{opt.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {opt.discoveryProtocol}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Manual Direct IP / Join Code Fallback */}
        <section
          aria-label="Manual Direct IP or Join Code"
          className="mb-6 rounded-xl border border-[#D4AF37]/40 bg-[#111830] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="text-sm font-bold text-white">
                Manual Direct IP / Join Code Fallback
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Bypasses router AP isolation &amp; multicast limits
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              aria-label="Direct IP or Join Code"
              value={manualJoinCode}
              onChange={(e) => {
                setError(null);
                setManualJoinCode(e.target.value);
              }}
              placeholder="192.168.43.1:8080#4829 or room:7790"
              className="flex-1 min-w-[240px] rounded-lg border border-white/15 bg-[#0B1021] px-4 py-2.5 font-mono-num text-sm text-white placeholder:text-slate-500 focus:border-[#00E5FF] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyManualCode}
              className="rounded-lg border border-[#D4AF37] bg-[#16203D] px-4 py-2.5 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B1021]"
            >
              Target Endpoint
            </button>
          </div>
          {notice && (
            <p className="mt-2 text-xs font-medium text-[#00E5FF]">{notice}</p>
          )}
        </section>

        {/* Auto-Scan Discovered Hosts */}
        <div className="mb-6 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Auto-Scan Discovered Hosts (NSD + UDP Beacon + Relay)
          </h2>
          {visibleHosts.map((h) => {
            const active = selectedHost?.roomId === h.roomId;
            return (
              <button
                key={h.roomId}
                type="button"
                onClick={() => {
                  setSelectedRoomId(h.roomId);
                  setError(null);
                }}
                className={`w-full flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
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
                      {h.modeLabel} · {h.totalTeams} Teams · Code:{' '}
                      <span className="font-mono-num text-[#D4AF37]">
                        {h.joinCode}
                      </span>{' '}
                      · (Demo PIN: 1234)
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#00E5FF]">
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
              Room Password / PIN
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="join-pin-input"
                type="text"
                maxLength={12}
                value={pinInput}
                onChange={(e) => {
                  setError(null);
                  setPinInput(e.target.value.replace(/\s/g, '').slice(0, 12));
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
            Authenticate &amp; Connect ({activeTransportMeta.title})
          </button>
        </form>
      </div>
    </main>
  );
};
