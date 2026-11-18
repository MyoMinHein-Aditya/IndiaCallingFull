'use client';

import React from 'react';
import { Menu, Phone, Wallet } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';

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
  const balance = organization.balanceInr || 0;
  const rate = organization.telephonyRatePerMin || 3.5;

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

      {/* Right: Operational Controls & Balance */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Calling Rate Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs text-[#292524]">
          <Phone className="w-3.5 h-3.5 text-[#16A34A]" />
          <span className="text-[#78716C]">Rate:</span>
          <span className="font-semibold text-[#292524]">₹{rate.toFixed(2)}/min</span>
        </div>

        {/* Credit Balance Pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs text-[#292524]">
          <Wallet className="w-3.5 h-3.5 text-[#FF6A00]" />
          <span className="text-[#78716C]">Balance:</span>
          <span className={`font-semibold ${balance > 0 ? 'text-[#16A34A]' : 'text-[#292524]'}`}>
            ₹{balance.toFixed(2)}
          </span>
        </div>

        {/* Notification Bell */}
        <NotificationBell />
      </div>
    </header>
  );
}