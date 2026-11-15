'use client';

import React from 'react';
import { Calendar, Wallet, Phone, Sparkles } from 'lucide-react';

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
    <header className="h-16 border-b border-zinc-800/80 bg-[#0E0E10]/80 backdrop-blur-md px-6 flex items-center justify-between z-10 shrink-0">
      {/* Left: Organization Title & Industry */}
      <div className="flex items-center gap-3">
        <h1 className="text-base font-semibold text-white tracking-tight">
          {organization.displayName || organization.name}
        </h1>
        <span className="text-[11px] font-medium text-brand bg-brand/10 px-2 py-0.5 rounded-full border border-brand/20">
          {organization.industry}
        </span>
      </div>

      {/* Right: Operational controls & Balance */}
      <div className="flex items-center gap-3">
        {/* Calling Rate Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
          <Phone className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-zinc-500">Rate:</span>
          <span className="font-semibold text-white">₹{rate.toFixed(2)}/min</span>
        </div>

        {/* Credit Balance Pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
          <Wallet className="w-3.5 h-3.5 text-brand" />
          <span className="text-zinc-500">Balance:</span>
          <span className={`font-semibold ${balance > 0 ? 'text-emerald-400' : 'text-zinc-300'}`}>
            ₹{balance.toFixed(2)}
          </span>
        </div>

        {/* Date Filter */}
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg p-1 text-xs">
          <Calendar className="w-3.5 h-3.5 text-zinc-500 ml-1.5" />
          {(['today', '7d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              onClick={() => onDateRangeChange(r)}
              className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                dateRange === r
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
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
