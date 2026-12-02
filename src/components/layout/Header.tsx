'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  LayoutDashboard,
  PhoneCall,
  CalendarCheck,
  Database,
  BarChart3,
  Mic,
  FileText,
  Plug,
  ShieldCheck,
  ArrowRight,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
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

const QUICK_ROUTES = [
  { label: 'Overview Dashboard', section: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'AI Agents Directory', section: 'AI Workspace', href: '/dashboard/agents', icon: Bot },
  { label: 'Create New AI agent', section: 'Quick Action', href: '/dashboard/agents/create', icon: Plus },
  { label: 'Knowledge Base & FAQs', section: 'AI Workspace', href: '/dashboard/knowledge', icon: Database },
  { label: 'Call History & Logs', section: 'Calling', href: '/dashboard/call-history', icon: PhoneCall },
  { label: 'Campaigns Orchestrator', section: 'Calling', href: '/dashboard/campaigns', icon: Megaphone },
  { label: 'Queue & Execution', section: 'Calling', href: '/dashboard/campaigns/queue', icon: ListChecks },
  { label: 'Leads & CRM Pipeline', section: 'Calling', href: '/dashboard/leads', icon: Users2 },
  { label: 'AI Lead Analysis', section: 'Analytics', href: '/dashboard/leads/analysis', icon: Sparkles },
  { label: 'Appointments Calendar', section: 'Calling', href: '/dashboard/appointments', icon: CalendarCheck },
  { label: 'Analytics & Reports', section: 'Analytics', href: '/dashboard/reports', icon: BarChart3 },
  { label: 'Audio Call Recordings', section: 'Media', href: '/dashboard/calls/recordings', icon: Mic },
  { label: 'Call Transcripts', section: 'Media', href: '/dashboard/calls/transcripts', icon: FileText },
  { label: 'Billing & INR Wallet', section: 'Workspace', href: '/dashboard/billing', icon: CreditCard },
  { label: 'Invoices & GST Statements', section: 'Workspace', href: '/dashboard/billing/invoices', icon: FileText },
  { label: 'Team members & RBAC', section: 'Workspace', href: '/dashboard/team', icon: Users },
  { label: 'Integrations & CRM Webhooks', section: 'Workspace', href: '/dashboard/settings/integrations', icon: Plug },
  { label: 'TRAI Compliance & DND', section: 'Workspace', href: '/dashboard/settings/compliance', icon: ShieldCheck },
  { label: 'Organization & Profile Settings', section: 'Workspace', href: '/dashboard/settings', icon: Settings },
];

export function Header({ organization, onOpenMobileMenu }: HeaderProps) {
  const router = useRouter();
  const { user, membership } = useAuth();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCreateMenuOpen(false);
        setProfileMenuOpen(false);
        setCommandOpen((prev) => !prev);
        return;
      }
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

  const filteredRoutes = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return QUICK_ROUTES;
    return QUICK_ROUTES.filter(
      (r) => r.label.toLowerCase().includes(q) || r.section.toLowerCase().includes(q)
    );
  }, [commandQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [commandQuery, commandOpen]);

  const handleNavigateRoute = (href: string) => {
    setCommandOpen(false);
    setCommandQuery('');
    router.push(href);
  };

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
    : 'AB';

  const roleLabel = membership?.role
    ? membership.role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Member';

  return (
    <>
      <header className="sticky top-0 h-16 px-3 sm:px-6 flex items-center justify-between gap-2 z-30 shrink-0 w-full bg-[#F5F1E8]/85 backdrop-blur-md border-b border-[#E6DFD1]/80 text-[#17150F]">
        {/* Left: Mobile Menu Trigger, Mobile Brand Mark, Workspace Context Chip */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="md:hidden p-2 rounded-[10px] text-[#17150F] hover:bg-[#F5F1E8] border border-[#E6DFD1] transition-colors cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Compact Brand on Mobile Only */}
          <Link href="/dashboard" className="md:hidden flex items-center shrink-0 min-w-0">
            <span className="min-[421px]:hidden"><IndiaCallingLogo size="sm" markOnly /></span>
            <span className="max-[420px]:hidden"><IndiaCallingLogo size="sm" /></span>
          </Link>

          {/* Workspace Context Chip */}
          <div className="hidden md:flex items-center gap-2 min-w-0 text-[13px]">
            <Building2 className="w-4 h-4 text-[#A3998A] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#17150F] truncate max-w-[200px] lg:max-w-[280px]">
              {organization.displayName || organization.name}
            </span>
            {organization.industry && (
              <span className="text-[#A3998A] truncate max-w-[180px] hidden lg:inline">
                / {organization.industry.replace(/_/g, ' ')}
              </span>
            )}
          </div>
        </div>

        {/* Right Controls: Quick Jump Search, + Create, IST Clock & Calendar, NotificationBell, User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Quick Jump Palette Trigger */}
          <button
            type="button"
            onClick={() => {
              setCreateMenuOpen(false);
              setProfileMenuOpen(false);
              setCommandOpen(true);
            }}
            className="inline-flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-[10px] bg-[#FFFDF8]/80 hover:bg-[#FFFDF8] border border-[#E6DFD1] text-xs text-[#6E6556] hover:text-[#17150F] transition-colors cursor-pointer"
            title="Quick jump to any workspace page (Ctrl+K)"
            aria-label="Quick command search"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-[#FFFDF8] border border-[#E6DFD1] rounded text-[#6E6556]">
              Ctrl K
            </kbd>
          </button>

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
              className="px-2.5 sm:px-3"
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
                className="absolute right-0 mt-2 w-52 bg-[#FFFDF8] border border-[#E6DFD1] rounded-2xl shadow-elevated p-1.5 z-50 text-xs text-[#17150F]"
              >
                <Link
                  role="menuitem"
                  href="/dashboard/agents/create"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF4E8] text-[#17150F] hover:text-[#C24D00] font-medium transition-colors"
                >
                  <Bot className="w-4 h-4 text-[#E65C00]" />
                  <span>New AI agent</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/dashboard/campaigns"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF4E8] text-[#17150F] hover:text-[#C24D00] font-medium transition-colors"
                >
                  <Megaphone className="w-4 h-4 text-[#E65C00]" />
                  <span>New campaign</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/dashboard/knowledge"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF4E8] text-[#17150F] hover:text-[#C24D00] font-medium transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#E65C00]" />
                  <span>Upload knowledge</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/dashboard/leads"
                  onClick={() => setCreateMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FFF4E8] text-[#17150F] hover:text-[#C24D00] font-medium transition-colors"
                >
                  <Users className="w-4 h-4 text-[#E65C00]" />
                  <span>Add lead</span>
                </Link>
              </div>
            )}
          </div>

          {/* Live IST Clock & Calendar Pill */}
          <div className="hidden lg:block">
            <IndianClockAndCalendar />
          </div>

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
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-[#E6DFD1] bg-[#FFFDF8] hover:bg-[#FAF7F0] transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-[#17150F] text-[#FFFDF8] flex items-center justify-center font-semibold text-xs">
                {initials}
              </span>
              <span className="hidden xl:inline text-xs font-medium text-[#17150F] max-w-[110px] truncate">
                {user?.fullName || 'Workspace User'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6E6556] hidden sm:block" />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="User profile menu"
                className="absolute right-0 mt-2 w-60 bg-[#FFFDF8] border border-[#E6DFD1] rounded-2xl shadow-elevated overflow-hidden z-50 text-xs text-[#17150F]"
              >
                <div className="px-4 py-3 border-b border-[#E6DFD1] bg-[#FAF7F0]">
                  <div className="font-semibold text-[#17150F] truncate">
                    {user?.fullName || 'Workspace User'}
                  </div>
                  <div className="text-[11px] text-[#6E6556] truncate mt-0.5">
                    {user?.email || roleLabel}
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <Link
                    role="menuitem"
                    href="/dashboard/settings?tab=profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] text-[#17150F] font-medium transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[#6E6556]" />
                    <span>Settings and profile</span>
                  </Link>
                  <Link
                    role="menuitem"
                    href="/dashboard/team"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] text-[#17150F] font-medium transition-colors"
                  >
                    <Users2 className="w-4 h-4 text-[#6E6556]" />
                    <span>Team members</span>
                  </Link>
                  <Link
                    role="menuitem"
                    href="/dashboard/billing"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F5F1E8] text-[#17150F] font-medium transition-colors"
                  >
                    <CreditCard className="w-4 h-4 text-[#6E6556]" />
                    <span>Billing</span>
                  </Link>
                </div>

                <div className="p-1.5 border-t border-[#E6DFD1]">
                  <button
                    role="menuitem"
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#FEF2F2] text-[#DC2626] font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Command Quick-Jump Palette Modal */}
      <Modal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        size="md"
        ariaLabel="Quick workspace navigation"
        showCloseButton={false}
        contentClassName="p-0"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E6DFD1]">
          <Search className="w-4 h-4 text-[#6E6556] shrink-0" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={commandQuery}
            onChange={(e) => setCommandQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredRoutes.length > 0 ? (prev + 1) % filteredRoutes.length : 0
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredRoutes.length > 0
                    ? (prev - 1 + filteredRoutes.length) % filteredRoutes.length
                    : 0
                );
              } else if (e.key === 'Enter' && filteredRoutes[activeIndex]) {
                e.preventDefault();
                handleNavigateRoute(filteredRoutes[activeIndex].href);
              }
            }}
            placeholder="Jump to agents, campaigns, billing, transcripts, settings..."
            aria-label="Search workspace routes"
            className="w-full bg-transparent text-sm text-[#17150F] placeholder-[#A3998A] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="px-2 py-0.5 text-[11px] font-mono rounded-md bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] hover:text-[#17150F]"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filteredRoutes.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6E6556]">
              No matching workspace sections found.
            </div>
          ) : (
            filteredRoutes.map((route, idx) => {
              const Icon = route.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={route.href}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleNavigateRoute(route.href)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFF4E8] text-[#17150F]'
                      : 'text-[#17150F] hover:bg-[#F5F1E8]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#FFFDF8] border-[#FCD9B6] text-[#E65C00]'
                          : 'bg-[#F5F1E8] border-[#E6DFD1] text-[#6E6556]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{route.label}</div>
                      <div className="text-[11px] text-[#6E6556] truncate">{route.section}</div>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      isSelected ? 'text-[#E65C00] translate-x-0.5' : 'text-[#A3998A]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })
          )}
        </div>
      </Modal>
    </>
  );
}

export default Header;
