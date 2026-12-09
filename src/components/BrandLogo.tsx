import React, { useState } from 'react';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'h-7 w-7 rounded-lg object-cover',
  alt = 'My Auction Squad logo',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <svg
        viewBox="0 0 64 64"
        role="img"
        aria-label={alt}
        className={className}
      >
        <defs>
          <linearGradient id="brandFallbackBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="brandFallbackGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F5B82E" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="url(#brandFallbackBg)" />
        <path
          d="M27 48V29l-4-2v-7l6-4h5l5 3 8-12 4 3-9 14v24H27z"
          fill="url(#brandFallbackGold)"
        />
        <circle cx="31" cy="13" r="4.5" fill="#FDE047" />
      </svg>
    );
  }

  return (
    <img
      src="/logo/app-logo.png"
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
