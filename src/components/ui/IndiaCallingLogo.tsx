import React from 'react';

/**
 * Official IndiaCalling logo.
 * The mark is rendered from the unmodified brand asset (public/icon.svg) and the
 * wordmark uses the logo's own colours (saffron #FF6A00 + green #00C853), matching
 * public/indiacalling-logo-full.png. Do not recolour or redraw.
 */
export interface IndiaCallingLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showBadge?: boolean;
  badgeText?: string;
  /** Render only the square mark (e.g. collapsed sidebar). */
  markOnly?: boolean;
  className?: string;
}

const MARK_SIZE = { sm: 28, md: 32, lg: 40 } as const;
const TEXT_SIZE = { sm: 'text-base', md: 'text-lg', lg: 'text-2xl' } as const;

export function IndiaCallingLogo({
  size = 'md',
  variant = 'light',
  showBadge = false,
  badgeText = 'CLIENT',
  markOnly = false,
  className = '',
}: IndiaCallingLogoProps) {
  const px = MARK_SIZE[size];
  const isDark = variant === 'dark';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon.svg"
        width={px}
        height={px}
        alt={markOnly ? 'IndiaCalling.ai' : ''}
        aria-hidden={markOnly ? undefined : true}
        className={`shrink-0 ${isDark ? 'ring-1 ring-white/15 rounded-[26%]' : ''}`}
      />
      {!markOnly && (
        <span className={`flex items-center leading-none font-bold tracking-tight ${TEXT_SIZE[size]}`}>
          <span className="text-[#FF6A00]">IndiaCalling</span>
          <span className="text-[#00C853]">.ai</span>
        </span>
      )}
      {showBadge && !markOnly && (
        <span
          className={`ml-0.5 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide rounded-md border ${
            isDark ? 'border-white/20 text-white/80' : 'border-[#E6DFD1] bg-[#FFFDF8] text-[#6E6556]'
          }`}
        >
          {badgeText}
        </span>
      )}
    </span>
  );
}

export default IndiaCallingLogo;
