import React from 'react';
import { PlayerRole } from '../engine/types';

const COUNTRY_CODES: Record<string, string> = {
  India: 'IND',
  IND: 'IND',
  Australia: 'AUS',
  AUS: 'AUS',
  England: 'ENG',
  ENG: 'ENG',
  'South Africa': 'SA',
  SA: 'SA',
  RSA: 'SA',
  'New Zealand': 'NZ',
  NZ: 'NZ',
  'West Indies': 'WI',
  WI: 'WI',
  'Sri Lanka': 'SL',
  SL: 'SL',
  Afghanistan: 'AFG',
  AFG: 'AFG',
  Bangladesh: 'BAN',
  BAN: 'BAN',
  Pakistan: 'PAK',
  PAK: 'PAK',
  Zimbabwe: 'ZIM',
  ZIM: 'ZIM',
  Netherlands: 'NED',
  NED: 'NED',
  UAE: 'UAE',
  USA: 'USA',
  Singapore: 'SGP',
  Ireland: 'IRE',
  IRE: 'IRE',
};

const COUNTRY_FLAGS: Record<string, string> = {
  IND: '🇮🇳',
  AUS: '🇦🇺',
  ENG: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  SA: '🇿🇦',
  NZ: '🇳🇿',
  WI: '🌴',
  SL: '🇱🇰',
  AFG: '🇦🇫',
  BAN: '🇧🇩',
  PAK: '🇵🇰',
  ZIM: '🇿🇼',
  NED: '🇳🇱',
  UAE: '🇦🇪',
  USA: '🇺🇸',
  IRE: '🇮🇪',
};

export function getCountryDisplay(nationality: string): {
  code: string;
  flag: string;
} {
  const code =
    COUNTRY_CODES[nationality] ?? nationality.slice(0, 3).toUpperCase();
  const flag = COUNTRY_FLAGS[code] ?? '🌐';
  return { code, flag };
}

export function getDisplayRoleTag(
  role: PlayerRole,
  bowlingStyle?: 'PACE' | 'SPIN',
): {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
} {
  if (role === 'WK') {
    return {
      label: 'WK',
      bgClass: 'bg-amber-500/15',
      textClass: 'text-[#F5B82E]',
      borderClass: 'border-[#F5B82E]/45',
    };
  }
  if (role === 'BAT') {
    return {
      label: 'BAT',
      bgClass: 'bg-cyan-500/15',
      textClass: 'text-[#00E5FF]',
      borderClass: 'border-[#00E5FF]/45',
    };
  }
  if (role === 'AR') {
    return {
      label: 'ALL',
      bgClass: 'bg-emerald-500/15',
      textClass: 'text-emerald-300',
      borderClass: 'border-emerald-400/45',
    };
  }
  if (bowlingStyle === 'SPIN') {
    return {
      label: 'SPIN',
      bgClass: 'bg-purple-500/15',
      textClass: 'text-purple-300',
      borderClass: 'border-purple-400/45',
    };
  }
  return {
    label: 'PACE',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/45',
  };
}

export const CapBadgeSvg: React.FC<{
  variant: 'ORANGE' | 'PURPLE' | 'GOLD';
  className?: string;
}> = ({ variant, className = 'h-10 w-10' }) => {
  const colors =
    variant === 'ORANGE'
      ? {
          top: '#FF9E44',
          mid: '#FF6B00',
          dark: '#9A3412',
          visor: '#FDBA74',
          glow: 'rgba(255, 107, 0, 0.45)',
        }
      : variant === 'PURPLE'
        ? {
            top: '#D8B4FE',
            mid: '#A855F7',
            dark: '#581C87',
            visor: '#C084FC',
            glow: 'rgba(168, 85, 247, 0.45)',
          }
        : {
            top: '#FDE047',
            mid: '#F5B82E',
            dark: '#B45309',
            visor: '#FEF08A',
            glow: 'rgba(245, 184, 46, 0.45)',
          };

  const gradId = `capGrad-${variant}`;
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      style={{ filter: `drop-shadow(0 0 10px ${colors.glow})` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={colors.top} />
          <stop offset="55%" stopColor={colors.mid} />
          <stop offset="100%" stopColor={colors.dark} />
        </linearGradient>
      </defs>
      {variant === 'GOLD' ? (
        <g>
          <path
            d="M12 44 L16 20 L27 31 L32 15 L37 31 L48 20 L52 44 Z"
            fill={`url(#${gradId})`}
            stroke="#FEF08A"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="12" y="45" width="40" height="6" rx="2.5" fill={`url(#${gradId})`} />
          <circle cx="32" cy="14" r="3" fill="#FEF08A" />
          <circle cx="15" cy="19" r="2.5" fill="#FEF08A" />
          <circle cx="49" cy="19" r="2.5" fill="#FEF08A" />
        </g>
      ) : (
        <g>
          <path
            d="M12 37 C12 22, 22 15, 34 15 C46 15, 52 24, 52 37 Z"
            fill={`url(#${gradId})`}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />
          <path
            d="M34 15 C32 23, 32 30, 32 37"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
            fill="none"
          />
          <path
            d="M11 37 Q34 34 57 42 Q41 48 11 41 Z"
            fill={colors.visor}
            opacity="0.92"
          />
          <circle cx="34" cy="14" r="2.4" fill={colors.top} />
        </g>
      )}
    </svg>
  );
};
