import React, { useEffect } from 'react';
import { ArrowLeft, Bot, Play, User } from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import {
  Franchise,
  OfficialFranchise,
  RoomConfig,
  resolveModeSpec,
} from '../engine/types';
import { OfficialFranchiseGrid } from './OfficialFranchiseGrid';

interface LobbyScreenProps {
  config: RoomConfig;
  franchises: Franchise[];
  userFranchiseId: string;
  onSwitchFranchise: (official: OfficialFranchise) => void;
  onLeaveRoom: () => void;
  onStartAuction: () => void;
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

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('ipl_auction_lan_ws');
    channel.postMessage({ type: 'NSD_ADVERTISE', config });
    channel.onmessage = (ev) => {
      if (ev.data?.type === 'NSD_DISCOVER') {
        channel.postMessage({ type: 'NSD_ADVERTISE', config });
      }
    };
    return () => channel.close();
  }, [config]);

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
      <div className="mx-auto max-w-[1140px] space-y-8">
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
            Room <span className="font-mono-num font-bold text-[#00E5FF]">#{config.roomId}</span>
            <span className="mx-2 text-slate-600">·</span>
            PIN <span className="font-mono-num font-bold text-[#D4AF37]">{config.roomPin}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span>{modeSpec.label}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-6">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-wide text-white mb-1">
              LAN Auction Lobby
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
