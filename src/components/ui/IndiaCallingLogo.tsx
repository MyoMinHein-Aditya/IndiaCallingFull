import React from 'react';

export interface IndiaCallingLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showBadge?: boolean;
  badgeText?: string;
  className?: string;
}

export function IndiaCallingLogo({
  size = 'md',
  variant = 'light',
  showBadge = false,
  badgeText = 'CLIENT',
  className = '',
}: IndiaCallingLogoProps) {
  const iconSizes = {
    sm: 'w-7 h-7 rounded-lg',
    md: 'w-8 h-8 rounded-[10px]',
    lg: 'w-10 h-10 rounded-xl',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  const isDark = variant === 'dark';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Graphite Mark with Chevron & Voice Equalizer Bars */}
      <div
        className={`${iconSizes[size]} ${
          isDark
            ? 'bg-[#27272A] border border-white/10'
            : 'bg-[#18181B]'
        } shadow-[0_1px_2px_rgba(24,24,27,0.12)] flex items-center justify-center shrink-0 p-1.5`}
      >
        <svg viewBox="0 0 100 100" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Chevron Arrow */}
          <path
            d="M26 48 L50 26 L74 48"
            stroke="#FFFFFF"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Equalizer Bars (clean Orange + White + Zinc) */}
          <rect x="34.5" y="55" width="7" height="19" rx="3.5" fill="#EA580C" />
          <rect x="46.5" y="51" width="7" height="23" rx="3.5" fill="#FFFFFF" />
          <rect x="58.5" y="55" width="7" height="19" rx="3.5" fill="#A1A1AA" />
        </svg>
      </div>

      {/* Brand Wordmark */}
      <div className="flex items-center tracking-tight leading-none">
        <span className={`font-semibold text-[#EA580C] ${textSizes[size]}`}>
          IndiaCalling
        </span>
        <span
          className={`font-semibold ${
            isDark ? 'text-white' : 'text-[#18181B]'
          } ${textSizes[size]}`}
        >
          .ai
        </span>
      </div>

      {/* Optional Role / Environment Badge */}
      {showBadge && (
        <span
          className={`ml-0.5 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase rounded-md border ${
            isDark
              ? 'border-[#EA580C]/40 bg-[#EA580C]/15 text-[#FED7AA]'
              : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
          }`}
        >
          {badgeText}
        </span>
      )}
    </div>
  );
}

export default IndiaCallingLogo;
