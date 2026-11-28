'use client';

import React, { useState, useEffect, useRef } from 'react';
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
  Settings,
  CreditCard,
  LogOut,
  Users2,
} from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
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
  onDateRangeChange?: (range: string) => void;
  onOpenMobileMenu?: () => void;
}

export function Header({ organization, onOpenMobileMenu }: HeaderProps) {
  const { user, membership } = useAuth();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const createRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (createRef.current && !createRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    window.location.href = '/login?logout=1';
  };

  const initials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'IC';

  const roleLabel = membership?.role
    ? membership.role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Member';

  return (
    <header className="sticky top-0 h-16 px-4 sm:px-6 flex items-center justify-between z-30 shrink-0 w-full bg-white border-b border-[#E4E4E7] text-[#18181B]">
      {/* Left: Mobile Menu Trigger, Mobile Brand Mark, Workspace Context Chip */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-[10px] text-[#18181B] hover:bg-[#F4F4F5] border border-[#E4E4E7] transition-colors cursor-pointer shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}

        {/* Compact Brand on Mobile Only (Desktop displays brand in Graphite Sidebar) */}
        <Link href="/dashboard" className="md:hidden flex items-center shrink-0 min-w-0">
          <IndiaCallingLogo size="sm" showBadge={false} />
        </Link>

        {/* Workspace Context Chip */}
        <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] min-w-0">
          <Building2 className="w-4 h-4 text-[#71717A] shrink-0" />
          <span className="text-xs font-semibold text-[#18181B] truncate max-w-[180px] lg:max-w-[240px]">
            {organization.displayName || organization.name}
          </span>
          <Badge variant="orange" size="sm">
            {organization.industry?.replace(/_/g, ' ').toUpperCase() || 'WORKSPACE'}
          </Badge>
        </div>
      </div>

      {/* Right Controls: + Create, IST Clock & Calendar, Search, NotificationBell, User Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* + Create Quick Menu */}
        <div className="relative" ref={createRef}>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setCreateMenuOpen((prev) => !prev);
              setProfileMenuOpen(false);
            }}
            className="px-2 sm:px-3"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            rightIcon={<ChevronDown className="hidden sm:inline w-3.5 h-3.5 opacity-80" />}
            aria-label="Create new resource"
            aria-expanded={createMenuOpen}
            aria-haspopup="menu"
          >
            <span className="hidden sm:inline">Create</span>
          </Button>

          {createMenuOpen && (
            <div
              role="menu"
              aria-label="Quick create actions"
              className="absolute right-0 mt-2 w-52 bg-white border border-[#E4E4E7] rounded-2xl shadow-[0_12px_32px_rgba(24,24,27,0.12)] p-1.5 z-50 text-xs text-[#18181B]"
            >
              <Link
                role="menuitem"
                href="/dashboard/agents/create"
                onClick={() => setCreateMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF7ED] text-[#18181B] hover:text-[#C2410C] font-medium transition-colors"
              >
                <Bot className="w-4 h-4 text-[#EA580C]" />
                <span>New AI Agent</span>
              </Link>
              <Link
                role="menuitem"
                href="/dashboard/campaigns"
                onClick={() => setCreateMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF7ED] text-[#18181B] hover:text-[#C2410C] font-medium transition-colors"
              >
                <Megaphone className="w-4 h-4 text-[#EA580C]" />
                <span>Launch Campaign</span>
              </Link>
              <Link
                role="menuitem"
                href="/dashboard/knowledge"
                onClick={() => setCreateMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF7ED] text-[#18181B] hover:text-[#C2410C] font-medium transition-colors"
              >
                <Upload className="w-4 h-4 text-[#EA580C]" />
                <span>Upload Knowledge</span>
              </Link>
              <Link
                role="menuitem"
                href="/dashboard/leads"
                onClick={() => setCreateMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF7ED] text-[#18181B] hover:text-[#C2410C] font-medium transition-colors"
              >
                <Users className="w-4 h-4 text-[#EA580C]" />
                <span>Add Lead</span>
              </Link>
            </div>
          )}
        </div>

        {/* Live IST Clock & Calendar Pill */}
        <div className="hidden lg:block">
          <IndianClockAndCalendar />
        </div>

        {/* Search Shortcut */}
        <Link
          href="/dashboard/call-history"
          className="w-8 h-8 rounded-[10px] bg-white hover:bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center text-[#71717A] hover:text-[#18181B] transition-colors"
          title="Search call history & logs"
          aria-label="Search call history"
        >
          <Search className="w-4 h-4" />
        </Link>

        {/* Notification Bell */}
        <NotificationBell />

        {/* User Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen((prev) => !prev);
              setCreateMenuOpen(false);
            }}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#18181B] text-white flex items-center justify-center font-semibold text-xs">
              {initials}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#71717A] hidden sm:block" />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              aria-label="User profile menu"
              className="absolute right-0 mt-2 w-60 bg-white border border-[#E4E4E7] rounded-2xl shadow-[0_12px_32px_rgba(24,24,27,0.12)] overflow-hidden z-50 text-xs text-[#18181B]"
            >
              <div className="px-4 py-3 border-b border-[#E4E4E7] bg-[#FAFAFA]">
                <div className="font-semibold text-[#18181B] truncate">
                  {user?.fullName || 'Workspace User'}
                </div>
                <div className="text-[11px] text-[#71717A] truncate mt-0.5">
                  {user?.email || roleLabel}
                </div>
              </div>

              <div className="p-1.5 space-y-0.5">
                <Link
                  role="menuitem"
                  href="/dashboard/settings?tab=profile"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F4F4F5] text-[#18181B] font-medium transition-colors"
                >
                  <Settings className="w-4 h-4 text-[#71717A]" />
                  <span>Settings &amp; Profile</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/dashboard/team"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F4F4F5] text-[#18181B] font-medium transition-colors"
                >
                  <Users2 className="w-4 h-4 text-[#71717A]" />
                  <span>Team Members</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/dashboard/billing"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F4F4F5] text-[#18181B] font-medium transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-[#71717A]" />
                  <span>Billing &amp; Credits</span>
                </Link>
              </div>

              <div className="p-1.5 border-t border-[#E4E4E7]">
                <button
                  role="menuitem"
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FEF2F2] text-[#DC2626] font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
