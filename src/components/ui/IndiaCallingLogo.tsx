'use client';

import React from 'react';

interface IndiaCallingLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showBadge?: boolean;
  badgeText?: string;
  className?: string;
}

export function IndiaCallingLogo({
  size = 'md',
  showBadge = false,
  badgeText = 'CLIENT',
  className = '',
}: IndiaCallingLogoProps) {
  const iconSizes = {
    sm: 'w-7 h-7 rounded-lg',
    md: 'w-8 h-8 rounded-xl',
    lg: 'w-10 h-10 rounded-2xl',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Black Icon Box with White Arrow & Equalizer Bars */}
      <div
        className={`${iconSizes[size]} bg-[#0C0D11] shadow-sm flex items-center justify-center shrink-0 p-1.5 transition-transform duration-200 hover:scale-105`}
      >
        <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
          {/* Chevron Arrow */}
          <path
            d="M26 48 L50 26 L74 48"
            stroke="#FFFFFF"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Saffron / Orange bar */}
          <rect x="34.5" y="55" width="7" height="19" rx="3.5" fill="#FF6A00" />
          {/* White bar */}
          <rect x="46.5" y="51" width="7" height="23" rx="3.5" fill="#FFFFFF" />
          {/* Green bar */}
          <rect x="58.5" y="55" width="7" height="19" rx="3.5" fill="#00C853" />
        </svg>
      </div>

      {/* Brand Name Text: IndiaCalling (Orange) .ai (Green) */}
      <div className="flex items-center tracking-tight leading-none">
        <span className={`font-bold text-[#FF6A00] ${textSizes[size]}`}>
          IndiaCalling
        </span>
        <span className={`font-bold text-[#00C853] ${textSizes[size]}`}>
          .ai
        </span>
      </div>

      {/* Optional Badge (e.g. CLIENT pill in screenshot 1) */}
      {showBadge && (
        <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded border border-amber-300/60 bg-[#FFF7ED] text-[#C2410C]">
          {badgeText}
        </span>
      )}
    </div>
  );
}

export default IndiaCallingLogo;
