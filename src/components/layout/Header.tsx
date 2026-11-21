'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Menu,
  Plus,
  Search,
  Bot,
  Megaphone,
  Upload,
  Users,
  Building2,
  ChevronDown,
} from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { IndianClockAndCalendar } from './IndianClockAndCalendar';
import { useAuth } from '@/components/auth/AuthProvider';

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
  const { user } = useAuth();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'KD';

  return (
    <header className="h-16 px-4 sm:px-6 flex items-center justify-between z-30 shrink-0 w-full bg-white/70 backdrop-blur-xl border-b border-[#EFEAE2]/80 text-slate-800">
      {/* Left: Logo & Workspace Pill */}
      <div className="flex items-center gap-3 sm:gap-4">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Existing IndiaCalling.ai Logo */}
        <Link href="/dashboard" className="flex items-center transition-transform active:scale-95">
          <IndiaCallingLogo size="md" showBadge={false} />
        </Link>

        {/* Workspace Pill */}
        <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-slate-50 border border-slate-200/90 text-slate-800 shadow-2xs">
          <Building2 className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold tracking-tight text-slate-800">
            {organization.displayName || organization.name}
          </span>
          <span className="text-[10px] font-extrabold text-[#FF6A00] tracking-wider uppercase">
            {organization.industry?.toUpperCase() || 'REAL ESTATE'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </div>
      </div>

      {/* Right Controls: + Create, Live IST Clock, Date, Search, Notification, Avatar */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* + Create Action with Dropdown */}
        <div className="relative">
          <button
            onClick={() => setCreateMenuOpen(!createMenuOpen)}
            className="bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold px-4 py-1.5 rounded-full flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
            aria-expanded={createMenuOpen}
            aria-haspopup="true"
          >
            <Plus className="w-3.5 h-3.5 text-white" />
            <span>Create</span>
          </button>

          {createMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-[69]"
                onClick={() => setCreateMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-48 bg-white/98 backdrop-blur-2xl border border-slate-200 rounded-2xl shadow-xl p-1.5 z-[70] text-xs text-slate-800 animate-in fade-in zoom-in-95">
                <Link
                  href="/dashboard/agents/create"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium transition-colors"
                >
                  <Bot className="w-4 h-4 text-[#FF6A00]" />
                  <span>New AI Agent</span>
                </Link>
                <Link
                  href="/dashboard/campaigns"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium transition-colors"
                >
                  <Megaphone className="w-4 h-4 text-[#FF6A00]" />
                  <span>Launch Campaign</span>
                </Link>
                <Link
                  href="/dashboard/knowledge"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#FF6A00]" />
                  <span>Upload Knowledge</span>
                </Link>
                <Link
                  href="/dashboard/leads"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium transition-colors"
                >
                  <Users className="w-4 h-4 text-[#FF6A00]" />
                  <span>Add Lead</span>
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Live IST Clock & Calendar Pill Widgets */}
        <div className="hidden lg:block">
          <IndianClockAndCalendar />
        </div>

        {/* Circular Search Button */}
        <Link
          href="/dashboard/call-history"
          className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors"
          title="Search calls & leads"
        >
          <Search className="w-3.5 h-3.5" />
        </Link>

        {/* Notification Bell */}
        <NotificationBell />

        {/* User Initials Avatar Circle */}
        <Link
          href="/dashboard/settings?tab=profile"
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 flex items-center justify-center font-bold text-xs transition-colors shadow-2xs"
          title={user?.fullName || 'User Profile'}
        >
          {initials}
        </Link>
      </div>
    </header>
  );
}

export default Header;
