'use client';

import React from 'react';
import { Menu } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { IndianClockAndCalendar } from './IndianClockAndCalendar';

interface HeaderProps {
  organization: {
    id: string;
    name: string;
    industry: string;
    displayName?: string;
    balanceInr?: number;
    telephonyRatePerMin?: number;
  };
  dateRange?: string;
  onDateRangeChange?: (range: any) => void;
  onOpenMobileMenu?: () => void;
}

export function Header({ organization, onOpenMobileMenu }: HeaderProps) {
  return (
    <header className="h-16 border-b border-[#E7E0D5] bg-white/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between z-10 shrink-0">
      {/* Left: Mobile Toggle & Organization Info */}
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-xl text-[#292524] hover:bg-[#F3F0E9] transition-colors"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm sm:text-base font-bold text-[#292524] tracking-tight">
            {organization.displayName || organization.name}
          </h2>
          <span className="text-[10px] font-semibold text-[#FF6A00] bg-[#FFF1E6] px-2.5 py-0.5 rounded-full border border-[#FFD8BF]">
            {organization.industry?.toUpperCase() || 'ENTERPRISE'}
          </span>
        </div>
      </div>

      {/* Right: Indian Live Clock & Calendar + Notifications */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Widget 1 & 2: Indian Live Clock and Indian Date & Calendar Popover */}
        <IndianClockAndCalendar />

        {/* Notification Bell */}
        <NotificationBell />
      </div>
    </header>
  );
}