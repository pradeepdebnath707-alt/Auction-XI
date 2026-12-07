import React, { useEffect } from 'react';
import {
  Bluetooth,
  Code2,
  Globe,
  Radio,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { TransportMode } from '../engine/types';
import { TRANSPORT_OPTIONS } from '../network/GameTransport';

interface HomeScreenProps {
  muted: boolean;
  selectedTransport: TransportMode;
  onSelectTransport: (mode: TransportMode) => void;
  onToggleMute: () => void;
  onHostRoom: () => void;
  onJoinRoom: () => void;
  onOpenKotlinSource: () => void;
}

function transportIcon(mode: TransportMode) {
  if (mode === 'WIFI_HOTSPOT') return Wifi;
  if (mode === 'NEARBY_P2P') return Bluetooth;
  return Globe;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  muted,
  selectedTransport,
  onSelectTransport,
  onToggleMute,
  onHostRoom,
  onJoinRoom,
  onOpenKotlinSource,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onHostRoom();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onHostRoom]);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0B1021] text-slate-100 flex flex-col justify-between">
      {/* Stadium Key-Art Backdrop */}
      <div className="absolute inset-0 z-0">
        <img
          src="/src/assets/images/stadium_title_bg_1796498721671.jpg"
          alt="Midnight floodlit cricket stadium bowl"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(11,16,33,0.96) 0%, rgba(11,16,33,0.86) 52%, rgba(11,16,33,0.42) 100%)',
          }}
        />
      </div>

      {/* Top Utility Cluster */}
      <div className="relative z-10 flex items-center justify-end gap-3 px-6 py-4 sm:px-10">
        <button
          type="button"
          onClick={onOpenKotlinSource}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#111830]/90 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#D4AF37]/60 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00E5FF] whitespace-nowrap shrink-0"
          aria-label="View Android Kotlin Compose source code"
        >
          <Code2 className="h-4 w-4 text-[#D4AF37]" />
          <span>Android Kotlin Source</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            onToggleMute();
            e.currentTarget.blur();
          }}
          tabIndex={-1}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#111830]/90 text-slate-200 transition-colors hover:border-[#00E5FF]/60 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          aria-label={muted ? 'Unmute game audio [M]' : 'Mute game audio [M]'}
          title={muted ? 'Unmute [M]' : 'Mute [M]'}
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-rose-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#00E5FF]" />
          )}
        </button>
      </div>

      {/* Asymmetric Left-Half Hero Title Lockup + Connection Picker */}
      <section className="relative z-10 mx-auto flex w-full max-w-[1240px] flex-1 items-center px-6 py-4 sm:px-10">
        <div className="max-w-2xl">
          {/* Bespoke Inline SVG Title Emblem */}
          <svg
            viewBox="0 0 540 155"
            className="mb-4 w-full max-w-[490px] h-auto"
            role="img"
            aria-label="Paddle & Pitch IPL Strategic Auction"
          >
            <defs>
              <linearGradient id="goldCrestGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F3DC82" />
                <stop offset="55%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#9A781E" />
              </linearGradient>
            </defs>
            <g transform="translate(4, 16)">
              <polygon
                points="34,0 68,18 68,58 34,76 0,58 0,18"
                fill="#111830"
                stroke="url(#goldCrestGrad)"
                strokeWidth="2.5"
              />
              <rect x="23" y="20" width="4" height="34" rx="1.5" fill="#D4AF37" />
              <rect x="32" y="20" width="4" height="34" rx="1.5" fill="#00E5FF" />
              <rect x="41" y="20" width="4" height="34" rx="1.5" fill="#D4AF37" />
              <rect x="21" y="16" width="12" height="3.5" rx="1.5" fill="#F3DC82" />
              <rect x="35" y="16" width="12" height="3.5" rx="1.5" fill="#F3DC82" />
            </g>
            <text
              x="92"
              y="54"
              fill="#F8FAFC"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="800"
              fontSize="46"
              letterSpacing="1.5"
            >
              IPL STRATEGIC AUCTION
            </text>
            <text
              x="92"
              y="90"
              fill="url(#goldCrestGrad)"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="28"
              letterSpacing="3"
            >
              &amp; TOURNAMENT SIMULATOR
            </text>
            <line
              x1="92"
              y1="106"
              x2="340"
              y2="106"
              stroke="#00E5FF"
              strokeWidth="2"
              strokeOpacity="0.7"
            />
            <text
              x="92"
              y="129"
              fill="#94A3B8"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="13.5"
              letterSpacing="0.4"
            >
              Ephemeral RAM Rooms · Dual-Layer Scouting · Impact Sub Tactics
            </text>
          </svg>

          <p className="mb-5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-300">
            Outbid rival AI and multiplayer franchises under hard purse locks,
            scout multi-era legends by public numbers alone, and command
            championship chases with tactical Impact Substitutions.
          </p>

          {/* Hybrid Multiplayer Connection Picker */}
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#00E5FF]">
                Select Multiplayer Connection Mode
              </span>
              <span className="text-[11px] text-slate-400">
                Offline LAN / P2P &amp; Online Ephemeral Relay
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Connection Mode Selector"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            >
              {TRANSPORT_OPTIONS.map((opt) => {
                const Icon = transportIcon(opt.mode);
                const active = selectedTransport === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onSelectTransport(opt.mode)}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[#00E5FF] bg-[#16203D]/95 shadow-md'
                        : 'border-white/15 bg-[#111830]/85 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#00E5FF]' : 'text-slate-400'
                        }`}
                      />
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider ${
                          opt.recommended
                            ? 'text-[#D4AF37]'
                            : active
                              ? 'text-[#00E5FF]'
                              : 'text-slate-400'
                        }`}
                      >
                        {opt.recommended ? 'Recommended' : opt.badge.split('·')[0].trim()}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white leading-snug">
                      {opt.title}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                      {opt.mode === 'WIFI_HOTSPOT'
                        ? 'Auto-Scan + Direct IP/Join Code'
                        : opt.mode === 'NEARBY_P2P'
                          ? 'No Wi-Fi or Hotspot needed'
                          : 'Play with friends anywhere'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-start="true"
              onClick={onHostRoom}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-[#D4AF37] px-7 py-3 text-sm font-bold tracking-wide text-[#0B1021] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#E5C454] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF] whitespace-nowrap shrink-0"
            >
              <Trophy className="h-4 w-4" />
              <span>Host Room</span>
            </button>

            <button
              type="button"
              onClick={onJoinRoom}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg border border-[#00E5FF]/50 bg-[#111830]/90 px-6 py-3 text-sm font-semibold text-[#00E5FF] transition-colors duration-150 hover:border-[#00E5FF] hover:bg-[#16203D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF] whitespace-nowrap shrink-0"
            >
              <Radio className="h-4 w-4" />
              <span>Join Room</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bottom Safe-Margin Control Hint Line */}
      <footer className="relative z-10 px-6 py-4 sm:px-10">
        <p className="text-xs font-medium tracking-wide text-slate-400">
          Enter Host Room · B Place Bid · Space Fast-Forward · M Mute Audio
        </p>
      </footer>
    </main>
  );
};
