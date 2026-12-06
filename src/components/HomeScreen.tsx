import React, { useEffect } from 'react';
import { Code2, Radio, Trophy, Volume2, VolumeX } from 'lucide-react';

interface HomeScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onHostRoom: () => void;
  onJoinRoom: () => void;
  onOpenKotlinSource: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  muted,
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
              'linear-gradient(100deg, rgba(11,16,33,0.96) 0%, rgba(11,16,33,0.84) 44%, rgba(11,16,33,0.38) 100%)',
          }}
        />
      </div>

      {/* Top Utility Cluster */}
      <div className="relative z-10 flex items-center justify-end gap-3 px-6 py-5 sm:px-10">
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

      {/* Asymmetric Left-Third Hero Title Lockup */}
      <section className="relative z-10 mx-auto flex w-full max-w-[1240px] flex-1 items-center px-6 py-8 sm:px-10">
        <div className="max-w-xl">
          {/* Bespoke Inline SVG Title Emblem */}
          <svg
            viewBox="0 0 540 160"
            className="mb-5 w-full max-w-[500px] h-auto"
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
            {/* Gavel & Stumps Emblem */}
            <g transform="translate(4, 18)">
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
            {/* Display Lockup */}
            <text
              x="92"
              y="56"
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
              y="92"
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
              y1="108"
              x2="340"
              y2="108"
              stroke="#00E5FF"
              strokeWidth="2"
              strokeOpacity="0.7"
            />
            <text
              x="92"
              y="132"
              fill="#94A3B8"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="13.5"
              letterSpacing="0.4"
            >
              Ephemeral RAM Rooms · Dual-Layer Scouting · Impact Sub Tactics
            </text>
          </svg>

          <p className="mb-8 max-w-md text-base leading-relaxed text-slate-300">
            Outbid rival AI and local franchises under hard purse locks, scout
            multi-era legends by public numbers alone, and command 20-over
            championship chases with tactical Impact Substitutions.
          </p>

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
      <footer className="relative z-10 px-6 py-5 sm:px-10">
        <p className="text-xs font-medium tracking-wide text-slate-400">
          Enter Host Room · B Place Bid · Space Fast-Forward · M Mute Audio
        </p>
      </footer>
    </main>
  );
};
