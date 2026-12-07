import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Play,
  QrCode,
  RefreshCw,
  User,
  Wifi,
} from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import {
  Franchise,
  OfficialFranchise,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import {
  ConnectionStatusInfo,
  WebHybridHostTransport,
  buildHostEndpointMeta,
  getTransportMeta,
} from '../network/GameTransport';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';

interface LobbyScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  onSwitchFranchise: (official: OfficialFranchise) => void;
  onLeaveRoom: () => void;
  onStartAuction: () => void;
}

function buildQrGrid(seed: string): boolean[] {
  const size = 9;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        const outer =
          r === 0 ||
          r === 2 ||
          r === size - 1 ||
          r === size - 3 ||
          c === 0 ||
          c === 2 ||
          c === size - 1 ||
          c === size - 3;
        const center =
          (r === 1 && c === 1) ||
          (r === 1 && c === size - 2) ||
          (r === size - 2 && c === 1);
        cells.push(outer || center);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c), 16777619);
        cells.push((hash >>> 0) % 2 === 0);
      }
    }
  }
  return cells;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  config,
  franchises,
  userFranchiseId,
  onSwitchFranchise,
  onLeaveRoom,
  onStartAuction,
}) => {
  const modeSpec = resolveModeSpec(config);
  const userFranchise = franchises.find((f) => f.id === userFranchiseId);
  const transportMode = config.transportMode ?? 'WIFI_HOTSPOT';
  const transportMeta = getTransportMeta(transportMode);
  const endpointMeta = buildHostEndpointMeta(config);

  const hostTransportRef = useRef<WebHybridHostTransport | null>(null);
  const [connStatus, setConnStatus] = useState<ConnectionStatusInfo>(() => ({
    mode: transportMode,
    health: 'CONNECTED',
    endpointLabel: endpointMeta.endpointLabel,
    joinCode: endpointMeta.joinCode,
    roomId: config.roomId,
    roomPin: config.roomPin,
    latencyMs: transportMode === 'ONLINE_RELAY' ? 28 : transportMode === 'NEARBY_P2P' ? 12 : 4,
    connectedPeers: 1,
    lastHeartbeatAt: Date.now(),
  }));
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [reconnecting, setReconnecting] = useState<boolean>(false);

  useEffect(() => {
    const transport = new WebHybridHostTransport(transportMode);
    hostTransportRef.current = transport;
    let active = true;
    transport.start(config).then((st) => {
      if (active) setConnStatus(st);
    });
    return () => {
      active = false;
      transport.closeAndWipe();
      hostTransportRef.current = null;
    };
  }, [config, transportMode]);

  const handleCopyJoinCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(connStatus.joinCode).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleReconnect = async () => {
    if (!hostTransportRef.current) return;
    setReconnecting(true);
    setConnStatus((prev) => ({ ...prev, health: 'RECONNECTING' }));
    try {
      const next = await hostTransportRef.current.reconnect();
      setConnStatus(next);
    } finally {
      window.setTimeout(() => setReconnecting(false), 350);
    }
  };

  const qrCells = useMemo(
    () => buildQrGrid(connStatus.joinCode),
    [connStatus.joinCode],
  );

  const botCount = franchises.filter((f) => f.isBot).length;
  const humanCount = franchises.length - botCount;

  const takenHumanNames = franchises
    .filter((f) => f.id !== userFranchiseId && !f.isBot)
    .map((f) => f.name);
  const botAssignedNames = franchises
    .filter((f) => f.isBot)
    .map((f) => f.name);

  return (
    <main className="min-h-screen bg-[#0B1021] text-slate-100 px-6 py-8 sm:px-10">
      <div className="mx-auto max-w-[1140px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#111830] px-4 py-2 text-sm font-medium text-slate-300 hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Close Room</span>
          </button>

          <div className="text-sm text-slate-300">
            Room{' '}
            <span className="font-mono-num font-bold text-[#00E5FF]">
              #{config.roomId}
            </span>
            <span className="mx-2 text-slate-600">·</span>
            PIN/Pass{' '}
            <span className="font-mono-num font-bold text-[#D4AF37]">
              {config.roomPin}
            </span>
            <span className="mx-2 text-slate-600">·</span>
            <span>{modeSpec.label}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-6">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-1">
              Multiplayer Auction Lobby
            </h1>
            <p className="text-sm text-slate-400">
              {humanCount} Human · {botCount} AI Bots · {modeSpec.minSquadSize}–
              {modeSpec.maxSquadSize} Squad · {modeSpec.oversPerInnings} Overs/inn ·{' '}
              {config.matchesPerTeam} Matches/Team + Top-4 Playoffs
            </p>
          </div>

          <button
            type="button"
            onClick={onStartAuction}
            className="inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold text-[#0B1021] transition-colors hover:bg-[#E5C454] focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Start Live Auction</span>
          </button>
        </div>

        {/* Live Connection Status Badge, Join Code, QR & One-Tap Reconnect */}
        <section
          aria-label="Connection Diagnostics and Invite"
          className="rounded-xl border border-[#00E5FF]/40 bg-[#111830] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              {/* Visual QR Code Matrix */}
              <div
                aria-label={`QR badge for ${connStatus.joinCode}`}
                className="rounded-lg border border-white/15 bg-white p-2 shrink-0"
              >
                <svg
                  width="54"
                  height="54"
                  viewBox="0 0 9 9"
                  className="block"
                  role="img"
                  aria-label="Room Join QR"
                >
                  {qrCells.map((on, i) =>
                    on ? (
                      <rect
                        key={i}
                        x={i % 9}
                        y={Math.floor(i / 9)}
                        width="1"
                        height="1"
                        fill="#0B1021"
                      />
                    ) : null,
                  )}
                </svg>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                      connStatus.health === 'CONNECTED'
                        ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                        : 'border-amber-500/40 bg-amber-950/50 text-amber-300'
                    }`}
                  >
                    <Wifi className="h-3 w-3" />
                    <span>{connStatus.health}</span>
                  </span>
                  <span className="text-xs font-bold text-[#00E5FF]">
                    {transportMeta.title}
                  </span>
                  <span className="font-mono-num text-xs text-slate-400">
                    ({connStatus.latencyMs}ms)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>
                    Endpoint:{' '}
                    <span className="font-mono-num font-semibold text-white">
                      {connStatus.endpointLabel}
                    </span>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    Join Code:{' '}
                    <span className="font-mono-num font-bold text-[#D4AF37]">
                      {connStatus.joinCode}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <QrCode className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>
                    Share Join Code or QR · Room #{config.roomId} isolated by PIN/Pass{' '}
                    <strong className="text-slate-200">{config.roomPin}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyJoinCode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B1021] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-[#D4AF37] hover:text-white"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                )}
                <span>{copiedCode ? 'Copied Join Code' : 'Copy Join Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleReconnect}
                disabled={reconnecting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/50 bg-[#16203D] px-3.5 py-2 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#0B1021] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${reconnecting ? 'animate-spin' : ''}`}
                />
                <span>{reconnecting ? 'Reconnecting...' : 'Reconnect'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Active Room Slots */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Franchise Lineup ({franchises.length} Teams)
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {franchises.map((f, index) => {
              const isYou = f.id === userFranchiseId;
              return (
                <div
                  key={f.id}
                  className={`rounded-xl border p-5 ${
                    isYou
                      ? 'border-[#00E5FF]/60 bg-[#16203D]'
                      : 'border-white/10 bg-[#111830]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-lg font-display text-sm font-extrabold text-white"
                        style={{
                          backgroundColor: f.accentHex,
                          border: `2px solid ${f.secondaryHex ?? '#D4AF37'}`,
                        }}
                      >
                        {f.shortCode}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">{f.name}</h3>
                        <p className="text-xs text-slate-400">
                          Slot {index + 1} ·{' '}
                          {f.isBot
                            ? 'AI Bot Franchise'
                            : isYou
                              ? 'You (Host/Client)'
                              : 'Human LAN Seat'}
                        </p>
                      </div>
                    </div>
                    {f.isBot ? (
                      <Bot className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <User className="h-4 w-4 text-[#00E5FF] shrink-0" />
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                    <span className="text-slate-400">Starting Purse</span>
                    <span className="font-mono-num font-bold text-[#D4AF37]">
                      {formatCr(f.purseRemainingCr)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Official IPL Franchise Selector inside Lobby */}
        <section className="rounded-xl border border-white/10 bg-[#111830] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Switch Your Official IPL Franchise
              </h2>
              <p className="text-xs text-slate-400">
                Human-claimed teams are marked Taken. Picking any unclaimed or Bot team assigns it exclusively to you.
              </p>
            </div>
            {userFranchise && (
              <span className="text-xs font-bold text-[#00E5FF]">
                Your Team: {userFranchise.name} ({userFranchise.shortCode})
              </span>
            )}
          </div>

          <OfficialFranchiseGrid
            selectedName={userFranchise?.name ?? config.hostFranchiseName}
            takenNames={takenHumanNames}
            botAssignedNames={botAssignedNames}
            onSelect={onSwitchFranchise}
          />
        </section>
      </div>
    </main>
  );
};
