'use client';

import React from 'react';
import { Calendar, Wallet, Phone } from 'lucide-react';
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
  dateRange: 'today' | '7d' | '30d' | 'all';
  onDateRangeChange: (range: 'today' | '7d' | '30d' | 'all') => void;
}

export function Header({
  organization,
  dateRange,
  onDateRangeChange,
}: HeaderProps) {
  const balance = organization.balanceInr || 0;
  const rate = organization.telephonyRatePerMin || 3.5;

  return (
    <header className="h-16 border-b border-[#EBE6DC] bg-white/90 backdrop-blur-md px-6 flex items-center justify-between z-10 shrink-0 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
      {/* Left: Organization Title & Industry */}
      <div className="flex items-center gap-3">
        <h1 className="text-base font-semibold text-stone-900 tracking-tight">
          {organization.displayName || organization.name}
        </h1>
        <span className="text-[11px] font-semibold text-[#C2410C] bg-[#FFF2E5] px-2.5 py-0.5 rounded-full border border-[#FFD8BF]">
          {organization.industry}
        </span>
      </div>

      {/* Right: Operational controls & Balance */}
      <div className="flex items-center gap-3">
        {/* Calling Rate Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-xs text-stone-700">
          <Phone className="w-3.5 h-3.5 text-[#00B853]" />
          <span className="text-stone-500">Rate:</span>
          <span className="font-semibold text-stone-900">₹{rate.toFixed(2)}/min</span>
        </div>

        {/* Credit Balance Pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-xs text-stone-700">
          <Wallet className="w-3.5 h-3.5 text-[#FF6A00]" />
          <span className="text-stone-500">Balance:</span>
          <span className={`font-semibold ${balance > 0 ? 'text-[#00B853]' : 'text-stone-900'}`}>
            ₹{balance.toFixed(2)}
          </span>
        </div>

        {/* In-App Notification Bell */}
        <NotificationBell />

        {/* Date Filter */}
        <div className="flex items-center gap-1 bg-[#FAF7F2] border border-[#EBE6DC] rounded-xl p-1 text-xs">
          <Calendar className="w-3.5 h-3.5 text-stone-400 ml-1.5" />
          {(['today', '7d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              onClick={() => onDateRangeChange(r)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-150 active:scale-95 ${
                dateRange === r
                  ? 'bg-white text-stone-900 shadow-sm border border-[#EBE6DC] font-semibold'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              {r === 'today' ? 'Today' : r === '7d' ? '7D' : r === '30d' ? '30D' : 'All'}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
