import React from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { Franchise, Player } from '../engine/types';
import { CricketAthleteRig } from './CricketAthleteRig';

interface AuctionPodiumStageProps {
  player: Player;
  initials: string;
  isRankS: boolean;
  countryCode: string;
  roleLabel: string;
  rankTier: string;
  ovr: number;
  highestBidder?: Franchise;
  currentBidFormatted: string;
  lotBidCount: number;
}

export const AuctionPodiumStage: React.FC<AuctionPodiumStageProps> = ({
  player,
  isRankS,
  countryCode,
  roleLabel,
  rankTier,
  ovr,
  highestBidder,
  currentBidFormatted,
  lotBidCount,
}) => {
  const isMeme = Boolean(player.isMemePlayer);
  const accentRingHex = highestBidder
    ? highestBidder.accentHex
    : isMeme
      ? '#C084FC'
      : isRankS
        ? '#F5D26A'
        : '#D4AF37';

  return (
    <div
      data-testid="auction-podium-stage"
      data-podium-rank={rankTier}
      data-podium-meme={isMeme ? 'true' : 'false'}
      className="relative flex flex-col items-center justify-between h-full min-h-0 overflow-hidden rounded-xl px-1.5 py-1.5 lg:px-3 lg:py-3"
    >
      {/* Overhead Volumetric Spotlight Beam */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 bottom-[14%] ${
          isMeme ? 'vintage-meme-beam' : 'vintage-spotlight-beam'
        }`}
        style={{
          opacity: isRankS ? 0.98 : isMeme ? 0.9 : 0.74,
        }}
      />

      {/* Soft Upper Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[10%] left-1/2 -translate-x-1/2 w-[84%] aspect-square rounded-full blur-2xl"
        style={{
          background: isMeme
            ? 'radial-gradient(circle, rgba(192,132,252,0.30) 0%, rgba(212,175,55,0.12) 48%, transparent 72%)'
            : isRankS
              ? 'radial-gradient(circle, rgba(245,210,106,0.34) 0%, rgba(212,175,55,0.12) 52%, transparent 72%)'
              : 'radial-gradient(circle, rgba(212,175,55,0.20) 0%, rgba(19,26,38,0.1) 52%, transparent 72%)',
        }}
      />

      {/* Top Subtle Status Ribbon + Quick Rank/Role Caption */}
      <div className="relative z-10 flex flex-col items-center gap-0.5 shrink-0">
        {isRankS ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#F5D26A]/75 bg-[#2A200C]/85 px-2 py-0.5 font-display text-[8px] lg:text-[10px] font-extrabold uppercase tracking-widest text-[#FBE497] whitespace-nowrap shadow-[0_0_12px_rgba(212,175,55,0.35)]">
            <Crown className="h-2.5 w-2.5 lg:h-3 lg:w-3 shrink-0" />
            <span>Marquee Icon</span>
          </span>
        ) : isMeme ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/75 bg-[#241332]/85 px-2 py-0.5 font-display text-[8px] lg:text-[10px] font-extrabold uppercase tracking-widest text-purple-200 whitespace-nowrap shadow-[0_0_12px_rgba(192,132,252,0.3)]">
            <Sparkles className="h-2.5 w-2.5 lg:h-3 lg:w-3 shrink-0" />
            <span>Meme Lord</span>
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full border border-[#9C7A3C]/55 bg-[#0E1014]/80 px-2 py-0.5 font-display text-[8px] lg:text-[9.5px] font-bold uppercase tracking-widest text-[#D4AF37] whitespace-nowrap">
            <span className="lg:hidden">Lot Spotlight</span>
            <span className="hidden lg:inline">Auction Block Spotlight</span>
          </span>
        )}
        <div className="font-mono-num text-[7.5px] lg:text-[9.5px] font-bold uppercase tracking-wider text-[#F1F5F9]/80 whitespace-nowrap">
          {countryCode} <span className="text-[#D4AF37]">•</span> {roleLabel}{' '}
          <span className="text-[#D4AF37]">•</span>{' '}
          <span className="text-[#FBE497]">
            {rankTier} {ovr}
          </span>
        </div>
      </div>

      {/* Center Full-Body Standing Cricketer + Illuminated Circular Golden Podium */}
      <div className="relative z-10 flex flex-1 min-h-0 flex-col items-center justify-end w-full">
        {/* Subtle rotating halo behind character shoulders for S-Rank / Meme / active leader */}
        {(isRankS || isMeme || highestBidder) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 180 180"
            className="pointer-events-none absolute bottom-[30px] lg:bottom-[86px] left-1/2 -translate-x-1/2 w-[112px] h-[112px] [@media(min-height:381px)]:w-[132px] [@media(min-height:381px)]:h-[132px] lg:w-[220px] lg:h-[220px] animate-vintage-halo opacity-50"
          >
            <circle
              cx="90"
              cy="90"
              r="82"
              fill="none"
              stroke={accentRingHex}
              strokeWidth="1.1"
              strokeDasharray="6 8"
            />
            <circle
              cx="90"
              cy="90"
              r="74"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="0.7"
              strokeOpacity="0.4"
              strokeDasharray="2 6"
            />
          </svg>
        )}

        {/* Full-Body Realistic Standing Cricketer — feet planted flush on podium inner plate */}
        <div className="relative z-20 flex flex-1 min-h-0 w-full items-end justify-center -mb-[18px] [@media(min-height:381px)]:-mb-[22px] lg:-mb-[36px] pointer-events-none">
          <CricketAthleteRig
            player={player}
            pose="auction_idle"
            teamCode={highestBidder?.shortCode ?? null}
            customJerseyKit={highestBidder?.customJerseyKit ?? null}
            isRankS={isRankS}
            className="h-full max-h-full w-auto max-w-[92%]"
          />
        </div>

        {/* Illuminated Tiered Circular Golden Podium Base */}
        <div className="relative z-10 flex flex-col items-center w-full shrink-0 pb-0.5">
          <div className="relative w-[88%] max-w-[244px] h-[24px] [@media(min-height:381px)]:h-[28px] lg:h-[46px] flex items-center justify-center">
            {/* Bid-Raise Pulse Wave */}
            {lotBidCount > 0 && (
              <div
                key={lotBidCount}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-1 h-[16px] lg:h-[28px] rounded-[100%] border-2 animate-podium-pulse"
                style={{ borderColor: accentRingHex }}
              />
            )}

            {/* Floor Glow Reflection */}
            <div
              aria-hidden="true"
              className="absolute inset-x-[-8%] bottom-0 h-[20px] lg:h-[36px] rounded-[100%] blur-md"
              style={{
                background: highestBidder
                  ? `radial-gradient(ellipse at center, ${highestBidder.accentHex}55 0%, rgba(212,175,55,0.24) 52%, transparent 78%)`
                  : 'radial-gradient(ellipse at center, rgba(212,175,55,0.38) 0%, rgba(156,122,60,0.14) 56%, transparent 78%)',
              }}
            />

            {/* Outer Tier 1 Ring */}
            <div
              aria-hidden="true"
              className="absolute bottom-0 w-full h-[14px] lg:h-[24px] rounded-[100%] border border-[#D4AF37]/85 bg-gradient-to-b from-[#2B2212] via-[#17130C] to-[#0A0B0E] shadow-[0_0_18px_rgba(212,175,55,0.45)]"
            />
            {/* Middle Tier 2 Ring */}
            <div
              aria-hidden="true"
              className="absolute bottom-[4px] lg:bottom-[7px] w-[82%] h-[11px] lg:h-[19px] rounded-[100%] border border-[#F5D26A]/85 bg-gradient-to-b from-[#3A2E17] to-[#111318]"
            />
            {/* Inner Illuminated Plate */}
            <div
              aria-hidden="true"
              className="absolute bottom-[8px] lg:bottom-[12px] w-[62%] h-[8px] lg:h-[14px] rounded-[100%] border border-[#FBE497]/95 shadow-[inset_0_0_10px_rgba(251,228,151,0.58),0_0_14px_rgba(212,175,55,0.6)]"
              style={{
                background: highestBidder
                  ? `linear-gradient(180deg, ${highestBidder.accentHex}CC 0%, #1F190D 100%)`
                  : 'linear-gradient(180deg, rgba(245,210,106,0.62) 0%, rgba(30,24,14,0.92) 100%)',
              }}
            />
          </div>

          {/* Compact Status / Leading-Bid Pill Underneath Podium */}
          <div className="mt-1 flex items-center justify-center gap-1.5 rounded-full border border-[#9C7A3C]/55 bg-[#0E1014]/92 px-2.5 py-0.5 max-w-full">
            {highestBidder ? (
              <>
                <span
                  className="rounded px-1.5 py-0.2 font-display text-[8px] lg:text-[9.5px] font-extrabold text-white shrink-0"
                  style={{ backgroundColor: highestBidder.accentHex }}
                >
                  {highestBidder.shortCode}
                </span>
                <span className="font-mono-num text-[9px] lg:text-[11px] font-extrabold text-[#FBE497] whitespace-nowrap">
                  {currentBidFormatted}
                </span>
              </>
            ) : (
              <span className="font-display text-[8px] lg:text-[9.5px] font-bold uppercase tracking-widest text-[#D4AF37] whitespace-nowrap">
                <span className="lg:hidden">On Block</span>
                <span className="hidden lg:inline">On The Block</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
