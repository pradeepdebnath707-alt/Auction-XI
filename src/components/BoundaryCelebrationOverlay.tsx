import React, { useMemo } from 'react';

export interface BoundaryCelebrationEvent {
  id: number;
  runs: 4 | 6;
  batterName: string;
  teamShortCode: string;
  teamAccentHex: string;
  teamSecondaryHex?: string;
}

interface BoundaryCelebrationOverlayProps {
  event: BoundaryCelebrationEvent;
}

interface ParticleSpec {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  size: number;
  delay: number;
  dur: number;
  color: string;
  shape: 'circle' | 'spark';
}

export const BoundaryCelebrationOverlay: React.FC<
  BoundaryCelebrationOverlayProps
> = ({ event }) => {
  const isSix = event.runs === 6;
  const primary = event.teamAccentHex || '#F5B041';
  const secondary = event.teamSecondaryHex || (isSix ? '#F5B041' : '#38BDF8');

  const particles = useMemo<ParticleSpec[]>(() => {
    const count = isSix ? 28 : 18;
    const palette = [primary, secondary, '#F5B041', '#38BDF8', '#14B8A6', '#F8F6F0'];
    const out: ParticleSpec[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + ((event.id + i * 17) % 10) * 0.04;
      const dist = (isSix ? 115 : 88) + ((event.id * 7 + i * 31) % 72);
      out.push({
        id: i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist * 0.72),
        rot: ((i * 73 + event.id) % 360) - 180,
        size: isSix ? 6 + (i % 4) * 2 : 5 + (i % 3) * 2,
        delay: (i % 5) * 30,
        dur: 1020 + (i % 4) * 180,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'spark' : 'circle',
      });
    }
    return out;
  }, [event.id, isSix, primary, secondary]);

  return (
    <div
      key={event.id}
      role="status"
      aria-live="polite"
      data-boundary-celebration={isSix ? '6' : '4'}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden px-4"
    >
      {/* Subtle Golden/Blue/Teal Screen-Edge Pulse (leaves bottom score strip clear) */}
      <div
        aria-hidden="true"
        className="animate-boundary-pulse absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${primary}48 0%, #14B8A618 38%, transparent 72%)`,
          boxShadow: `inset 0 0 84px ${isSix ? '#F5B04155' : '#38BDF848'}`,
        }}
      />

      {/* Centered Pop Badge + Particle Burst */}
      <div className="relative flex items-center justify-center">
        {/* Confetti / Sparkle Sprinkles */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
        >
          {particles.map((pt) => (
            <span
              key={pt.id}
              className="animate-boundary-particle absolute block"
              style={
                {
                  width: pt.shape === 'spark' ? `${pt.size * 1.6}px` : `${pt.size}px`,
                  height: pt.shape === 'spark' ? `${Math.max(3, pt.size * 0.55)}px` : `${pt.size}px`,
                  borderRadius: pt.shape === 'spark' ? '2px' : '9999px',
                  backgroundColor: pt.color,
                  boxShadow: `0 0 10px ${pt.color}`,
                  ['--tx' as string]: `${pt.tx}px`,
                  ['--ty' as string]: `${pt.ty}px`,
                  ['--rot' as string]: `${pt.rot}deg`,
                  ['--dur' as string]: `${pt.dur}ms`,
                  ['--delay' as string]: `${pt.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Punchy Boundary Callout Card */}
        <div
          className="animate-boundary-pop relative rounded-2xl border-2 px-7 py-3.5 text-center shadow-2xl"
          style={{
            borderColor: isSix ? '#F5B041' : primary,
            background:
              'linear-gradient(160deg, rgba(11,11,13,0.95) 0%, rgba(20,20,24,0.96) 100%)',
            boxShadow: `0 18px 46px rgba(0,0,0,0.82), 0 0 36px ${primary}66`,
          }}
        >
          <div className="flex items-center justify-center gap-3">
            <span
              className="font-display font-mono-num text-5xl sm:text-6xl font-extrabold leading-none tabular-nums"
              style={{
                color: isSix ? '#F5B041' : primary,
                textShadow: `0 0 22px ${isSix ? '#F5B04188' : `${primary}88`}`,
              }}
            >
              {event.runs}
            </span>
            <div className="text-left">
              <div
                className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider leading-none"
                style={{ color: '#F8F6F0' }}
              >
                {isSix ? 'MASSIVE SIX!' : 'FOUR!'}
              </div>
              <div className="mt-1 text-xs font-bold text-[#A3A097] truncate max-w-[190px]">
                {event.batterName} · {event.teamShortCode}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
