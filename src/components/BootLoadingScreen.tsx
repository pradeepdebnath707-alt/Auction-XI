import React, { useEffect, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';

interface BootLoadingScreenProps {
  onComplete: () => void;
}

const TACTICAL_TIPS = [
  'Tip: Save purse for death-over specialists and multi-role all-rounders.',
  'Tip: Secure 1 Wicketkeeper early so final-slot purse locks never trap your squad.',
  'Tip: Use +₹5 Cr & +₹10 Cr Jump-Bids to break rival AI bidding rhythm.',
  'Tip: Impact Subs can replace a bowled-out 3-over specialist or dismissed batter.',
];

export const BootLoadingScreen: React.FC<BootLoadingScreenProps> = ({
  onComplete,
}) => {
  const [progress, setProgress] = useState<number>(12);
  const [tipIndex, setTipIndex] = useState<number>(0);

  useEffect(() => {
    const start = performance.now();
    const durationMs = 1150;
    let rafId = 0;
    let done = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round(12 + (elapsed / durationMs) * 88));
      setProgress(pct);
      if (pct >= 100 && !done) {
        done = true;
        soundEngine.playLoadingPulse();
        window.setTimeout(onComplete, 180);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % TACTICAL_TIPS.length);
    }, 650);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(tipTimer);
    };
  }, [onComplete]);

  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress / 100);

  return (
    <main
      aria-label="Loading Auction XI Stadium Arena"
      className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between stadium-canvas px-6 py-8 text-slate-100"
    >
      {/* Top quiet header */}
      <div className="flex items-center justify-between max-w-4xl w-full mx-auto">
        <span className="font-display text-xl font-extrabold tracking-widest gold-metallic-text">
          AUCTION XI
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playButtonTouch();
            soundEngine.playLoadingPulse();
            onComplete();
          }}
          className="neu-pill neu-press px-4 py-1.5 text-xs font-semibold text-[#00E5FF] hover:border-[#00E5FF]/50"
        >
          Skip Intro
        </button>
      </div>

      {/* Centerpiece: Rotating Golden-Rimmed Circular Crest Ring + Radial Arc */}
      <section className="flex-1 min-h-0 flex flex-col items-center justify-center text-center">
        <div className="relative flex h-44 w-44 items-center justify-center">
          {/* Outer Rotating Gold Crest Ring */}
          <svg
            viewBox="0 0 160 160"
            className="absolute inset-0 h-full w-full animate-crest-spin"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bootGoldRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="50%" stopColor="#F5B82E" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <circle
              cx="80"
              cy="80"
              r="74"
              fill="none"
              stroke="url(#bootGoldRing)"
              strokeWidth="2"
              strokeDasharray="14 8 4 8"
              strokeOpacity="0.8"
            />
          </svg>

          {/* Animated Radial Progress Arc */}
          <svg
            viewBox="0 0 160 160"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#090D1A"
              strokeWidth="6"
            />
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#00E5FF"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-100"
            />
          </svg>

          {/* Inner Neumorphic Emblem Medallion */}
          <div className="neu-card flex h-28 w-28 items-center justify-center rounded-full border border-[#F5B82E]/40">
            <svg
              viewBox="0 0 64 64"
              className="h-14 w-14"
              role="img"
              aria-label="Cricket Ball and Auction Gavel Emblem"
            >
              <defs>
                <radialGradient id="ballGlow" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="55%" stopColor="#F5B82E" />
                  <stop offset="100%" stopColor="#B45309" />
                </radialGradient>
              </defs>
              {/* Gavel Handle & Head */}
              <g transform="rotate(-24 32 32)">
                <rect x="29" y="28" width="6" height="24" rx="3" fill="#00E5FF" />
                <rect
                  x="16"
                  y="14"
                  width="32"
                  height="13"
                  rx="4"
                  fill="url(#ballGlow)"
                />
                <rect x="14" y="16" width="4" height="9" rx="2" fill="#FDE047" />
                <rect x="46" y="16" width="4" height="9" rx="2" fill="#FDE047" />
              </g>
              {/* Glowing Cricket Seam Accent */}
              <circle
                cx="47"
                cy="47"
                r="9"
                fill="#090D1A"
                stroke="#00E5FF"
                strokeWidth="2"
              />
              <path
                d="M42 42 Q47 47 52 52"
                stroke="#F5B82E"
                strokeWidth="1.6"
                fill="none"
                strokeDasharray="2 1.5"
              />
            </svg>
          </div>
        </div>

        <h1 className="mt-6 font-display text-4xl sm:text-5xl font-extrabold tracking-wider text-white">
          AUCTION <span className="gold-metallic-text">XI</span>
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-wide text-slate-400">
          Initializing Franchise Purses, Scouting Archive &amp; Match Engine
        </p>
      </section>

      {/* Bottom: Sleek Neumorphic Progress Pill Bar + Dynamic Tactical Tips */}
      <footer className="w-full max-w-xl mx-auto space-y-3">
        <div className="flex items-center justify-between text-xs font-mono-num">
          <span className="text-slate-400">Arena Sync</span>
          <span className="font-bold text-[#00E5FF]">{progress}%</span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="neu-inset h-3 w-full overflow-hidden rounded-full p-0.5"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] via-[#38BDF8] to-[#F5B82E] transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="neu-card px-4 py-2.5 text-center">
          <p className="text-xs font-medium text-slate-300">
            {TACTICAL_TIPS[tipIndex]}
          </p>
        </div>
      </footer>
    </main>
  );
};
