import React, { useEffect, useMemo } from 'react';
import { Award, ChevronRight } from 'lucide-react';
import matchStadiumHero from '../assets/images/match_stadium_hero_1796813845449.jpg';
import { AthletePose, AthleteVisualInput } from '../engine/athleteRig';
import { JerseyKitConfig } from '../engine/types';
import { CricketAthleteRig } from './CricketAthleteRig';

export type MilestoneEventKind =
  | 'FIFTY'
  | 'CENTURY'
  | 'THREE_WICKETS'
  | 'FIVE_WICKETS'
  | 'HAT_TRICK'
  | 'TRIPLE_WICKET_BURST'
  | 'MAIDEN_WICKET_OVER';

export interface MilestoneCelebrationEvent {
  id: string;
  kind: MilestoneEventKind;
  playerId: string;
  playerName: string;
  headline: string;
  subline: string;
  statLabel: string;
  teamCode: string;
  teamAccentHex: string;
  isWicketMilestone: boolean;
  playerVisual: AthleteVisualInput;
  customJerseyKit?: JerseyKitConfig | null;
  forceHelmet?: boolean;
}

interface MilestoneCelebrationOverlayProps {
  event: MilestoneCelebrationEvent;
  durationMs?: number;
  onDismiss: () => void;
}

export const MilestoneCelebrationOverlay: React.FC<
  MilestoneCelebrationOverlayProps
> = ({ event, durationMs = 3000, onDismiss }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [event.id, durationMs, onDismiss]);

  const accent = event.teamAccentHex || '#F5B041';
  const pose: AthletePose = event.isWicketMilestone
    ? 'bowl_release'
    : 'bat_loft';

  const particles = useMemo(() => {
    const colors = [accent, '#F5B041', '#F8F6F0', '#D9822B'];
    return Array.from({ length: 20 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 20;
      const dist = 110 + (i % 4) * 32;
      return {
        id: i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist * 0.65),
        rot: ((i * 59) % 360) - 180,
        size: 5 + (i % 3) * 2,
        delay: (i % 6) * 65,
        dur: 1500 + (i % 3) * 300,
        color: colors[i % colors.length],
      };
    });
  }, [event.id, accent]);

  const milestoneBadge =
    event.kind === 'CENTURY'
      ? '100 — CENTURY!'
      : event.kind === 'FIFTY'
        ? '50 — HALF-CENTURY!'
        : event.kind === 'HAT_TRICK'
          ? 'HAT-TRICK!'
          : event.kind === 'FIVE_WICKETS'
            ? '5-WICKET HAUL!'
            : event.kind === 'TRIPLE_WICKET_BURST'
              ? 'TRIPLE WICKET BURST!'
              : event.kind === 'MAIDEN_WICKET_OVER'
                ? 'MAIDEN WICKET OVER!'
                : '3-WICKET HAUL!';

  return (
    <div
      key={event.id}
      role="dialog"
      aria-label={`${event.playerName} ${milestoneBadge}`}
      data-milestone-celebration={event.kind}
      onClick={onDismiss}
      className="fixed inset-0 z-[75] flex cursor-pointer items-center justify-center overflow-hidden bg-[#0B0B0D]/84 p-4 backdrop-blur-sm"
    >
      {/* Floodlight Stadium Backdrop + Soft Bokeh Orbs */}
      <img
        src={matchStadiumHero}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-32"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -left-10 top-12 h-36 w-36 rounded-full bg-[#F5B041]/18 blur-3xl" />
        <span className="absolute right-0 top-8 h-40 w-40 rounded-full bg-[#38BDF8]/16 blur-3xl" />
        <span className="absolute left-1/4 bottom-10 h-32 w-32 rounded-full bg-[#F5B041]/12 blur-3xl" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${accent}38 0%, rgba(11,11,13,0.78) 54%, rgba(11,11,13,0.96) 100%)`,
        }}
      />

      {/* Celebratory Card */}
      <div
        className="animate-milestone-enter relative w-full max-w-[420px] overflow-hidden rounded-2xl border-2 bg-[#141418]/96 shadow-2xl"
        style={{
          borderColor: '#F5B041',
          boxShadow: `0 24px 64px rgba(0,0,0,0.88), 0 0 40px ${accent}44`,
        }}
      >
        {/* Top Floodlight Beam */}
        <div
          aria-hidden="true"
          className="vintage-spotlight-beam absolute left-1/2 top-0 h-[230px] w-[260px] -translate-x-1/2 opacity-80"
        />

        {/* Particles behind Rig */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[115px] -translate-x-1/2"
        >
          {particles.map((pt) => (
            <span
              key={pt.id}
              className="animate-boundary-particle absolute block rounded-full"
              style={
                {
                  width: `${pt.size}px`,
                  height: `${pt.size}px`,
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

        <div className="relative z-10 px-5 pt-5 pb-4 text-center space-y-2.5">
          {/* Top Label */}
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F5B041]">
            <Award className="h-3.5 w-3.5" />
            <span>{milestoneBadge}</span>
          </div>

          {/* Unified Athlete Rig (detailed face for standard, mandatory helmet for Meme Lords) */}
          <div className="mx-auto flex h-[175px] w-[150px] items-end justify-center">
            <CricketAthleteRig
              player={event.playerVisual}
              pose={pose}
              teamCode={event.teamCode}
              customJerseyKit={event.customJerseyKit ?? null}
              isRankS={event.kind === 'CENTURY' || event.kind === 'HAT_TRICK' || event.kind === 'FIVE_WICKETS'}
              wearsHelmet={Boolean(event.forceHelmet)}
              className="h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)]"
            />
          </div>

          {/* Player Name & Stat Readout */}
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[#F8F6F0]">
              {event.playerName}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[#A3A097]">
              {event.subline}
            </p>
          </div>

          <div
            className="mx-auto rounded-xl border border-[#2B2B33] bg-[#0B0B0D]/90 px-4 py-2.5 font-mono-num tabular-nums"
          >
            <div className="text-lg sm:text-xl font-extrabold text-[#F5B041]">
              {event.statLabel}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#A3A097]">
              {event.headline}
            </div>
          </div>

          {/* Continue Button */}
          <button
            type="button"
            data-milestone-continue="true"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="gold-metallic-btn inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-extrabold"
          >
            <span>Continue</span>
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="text-[10px] font-semibold text-[#A3A097]">
            Tap anywhere to skip · Auto-continues in 3s
          </div>
        </div>

        {/* 3-Second Auto-Continue Bar */}
        <div className="h-1.5 w-full bg-[#0B0B0D]">
          <div
            className="animate-broadcast-timer h-full w-full bg-gradient-to-r from-[#D9822B] to-[#F5B041]"
            style={{ ['--timer-ms' as string]: `${durationMs}ms` }}
          />
        </div>
      </div>
    </div>
  );
};
