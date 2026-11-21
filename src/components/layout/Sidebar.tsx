'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  Megaphone,
  Database,
  Users2,
  CalendarCheck,
  PhoneCall,
  CreditCard,
  Settings2,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';

interface SubmenuItem {
  name: string;
  href: string;
  activePattern?: RegExp;
  badge?: string;
}

interface NavItemConfig {
  id: string;
  name: string;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  activePattern: RegExp;
  submenu?: SubmenuItem[];
}

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string;
  };
  organization: {
    id: string;
    name: string;
    industry: string;
    displayName?: string;
  };
  role: UserRole;
  permissions?: string[];
  onCloseMobile?: () => void;
}

export function Sidebar({
  user,
  organization,
  role,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const sidebarRef = useRef<HTMLDivElement | null>(null);

  // Grouped Navigation Structure: 9 Parent Icons matching existing routes
  const navItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      name: 'Dashboard',
      subtitle: 'Workspace & Overview',
      href: '/dashboard',
      icon: LayoutDashboard,
      activePattern: /^\/dashboard(\/(?:reports)?)?$/,
      submenu: [
        { name: 'Dashboard Overview', href: '/dashboard', activePattern: /^\/dashboard$/ },
        { name: 'Reports & Analytics', href: '/dashboard/reports', activePattern: /^\/dashboard\/reports$/ },
        { name: 'Activity Logs', href: '/dashboard/reports?tab=activity', activePattern: /^\/dashboard\/reports\?tab=activity/ },
      ],
    },
    {
      id: 'agents',
      name: 'AI Agents',
      subtitle: 'Voice & Language Engines',
      href: '/dashboard/agents',
      icon: Bot,
      activePattern: /^\/dashboard\/agents/,
      submenu: [
        { name: 'All Agents', href: '/dashboard/agents', activePattern: /^\/dashboard\/agents$/ },
        { name: '+ Create AI Agent', href: '/dashboard/agents/create', activePattern: /^\/dashboard\/agents\/create/ },
        { name: 'Sub-Agents', href: '/dashboard/agents?filter=subagents' },
        { name: 'Voice & Language', href: '/dashboard/agents?tab=voice' },
        { name: 'Agent Configuration', href: '/dashboard/agents' },
      ],
    },
    {
      id: 'campaigns',
      name: 'Campaigns',
      subtitle: 'Outbound Queues & Results',
      href: '/dashboard/campaigns',
      icon: Megaphone,
      activePattern: /^\/dashboard\/campaigns/,
      submenu: [
        { name: 'All Campaigns', href: '/dashboard/campaigns', activePattern: /^\/dashboard\/campaigns$/ },
        { name: 'Queue & Execution', href: '/dashboard/campaigns/queue', activePattern: /^\/dashboard\/campaigns\/queue/ },
        { name: 'Campaign Results', href: '/dashboard/campaigns?tab=results' },
      ],
    },
    {
      id: 'knowledge',
      name: 'Knowledge Base',
      subtitle: 'Grounding Documents & RAG',
      href: '/dashboard/knowledge',
      icon: Database,
      activePattern: /^\/dashboard\/knowledge/,
      submenu: [
        { name: 'Knowledge Documents', href: '/dashboard/knowledge', activePattern: /^\/dashboard\/knowledge$/ },
        { name: 'Retrieval & RAG Grounding', href: '/dashboard/knowledge#rag' },
      ],
    },
    {
      id: 'leads',
      name: 'Leads & CRM',
      subtitle: 'Pipeline & Qualified Prospects',
      href: '/dashboard/leads',
      icon: Users2,
      activePattern: /^\/dashboard\/leads/,
      submenu: [
        { name: 'Leads Pipeline', href: '/dashboard/leads', activePattern: /^\/dashboard\/leads$/ },
        { name: 'Hot & Qualified Leads', href: '/dashboard/leads?temp=HOT' },
        { name: 'AI Lead Analysis', href: '/dashboard/leads/analysis', activePattern: /^\/dashboard\/leads\/analysis/ },
      ],
    },
    {
      id: 'appointments',
      name: 'Appointments',
      subtitle: 'Calendar & Bookings',
      href: '/dashboard/appointments',
      icon: CalendarCheck,
      activePattern: /^\/dashboard\/appointments/,
      submenu: [
        { name: 'Appointment Calendar', href: '/dashboard/appointments', activePattern: /^\/dashboard\/appointments$/ },
        { name: 'Scheduled Visits', href: '/dashboard/appointments?status=SCHEDULED' },
        { name: "Today's Appointments", href: '/dashboard/appointments?status=TODAY' },
        { name: 'Past Appointments', href: '/dashboard/appointments?status=COMPLETED' },
      ],
    },
    {
      id: 'calls',
      name: 'Calling Operations',
      subtitle: 'Call History, Recordings & Audio',
      href: '/dashboard/call-history',
      icon: PhoneCall,
      activePattern: /^\/dashboard\/(call-history|calls)/,
      submenu: [
        { name: 'Call History', href: '/dashboard/call-history', activePattern: /^\/dashboard\/call-history$/ },
        { name: 'Audio Recordings', href: '/dashboard/calls/recordings', activePattern: /^\/dashboard\/calls\/recordings/ },
        { name: 'Call Transcripts', href: '/dashboard/calls/transcripts', activePattern: /^\/dashboard\/calls\/transcripts/ },
      ],
    },
    {
      id: 'billing',
      name: 'Billing',
      subtitle: 'Usage, Invoices & Ledger',
      href: '/dashboard/billing',
      icon: CreditCard,
      activePattern: /^\/dashboard\/billing/,
      submenu: [
        { name: 'Billing & Usage', href: '/dashboard/billing', activePattern: /^\/dashboard\/billing$/ },
        { name: 'Tax Invoices', href: '/dashboard/billing/invoices', activePattern: /^\/dashboard\/billing\/invoices/ },
        { name: 'Call-Wise Ledger', href: '/dashboard/billing/usage', activePattern: /^\/dashboard\/billing\/usage/ },
      ],
    },
    {
      id: 'settings',
      name: 'Settings',
      subtitle: 'Profile, Workspace & Legal',
      href: '/dashboard/settings',
      icon: Settings2,
      activePattern: /^\/dashboard\/(settings|team|terms)/,
      submenu: [
        { name: 'Profile', href: '/dashboard/settings?tab=profile' },
        { name: 'Organization Settings', href: '/dashboard/settings?tab=organization' },
        { name: 'Team Members & Roles', href: '/dashboard/team', activePattern: /^\/dashboard\/team/ },
        { name: 'Telecom Compliance', href: '/dashboard/settings/compliance', activePattern: /^\/dashboard\/settings\/compliance/ },
        { name: 'Integrations', href: '/dashboard/settings/integrations', activePattern: /^\/dashboard\/settings\/integrations/ },
        { name: 'Terms & Conditions', href: '/dashboard/terms', activePattern: /^\/dashboard\/terms/ },
      ],
    },
  ];

  // Active route matching
  const isNavActive = (item: NavItemConfig) => {
    if (item.id === 'dashboard') {
      return pathname === '/dashboard' || pathname === '/dashboard/' || pathname === '/dashboard/reports';
    }
    return item.activePattern.test(pathname);
  };

  const isSubmenuActive = (sub: SubmenuItem) => {
    if (sub.activePattern) {
      return sub.activePattern.test(pathname);
    }
    if (sub.href.includes('?')) {
      const [base] = sub.href.split('?');
      if (pathname !== base) return false;
      if (typeof window !== 'undefined' && window.location.search) {
        const query = sub.href.split('?')[1];
        return window.location.search.includes(query);
      }
      return false;
    }
    return pathname === sub.href;
  };

  // Close flyout on outside click or escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        setHoveredNavId(null);
        setMobileExpandedId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHoveredNavId(null);
        setMobileExpandedId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Hover handlers with debounce / anti-flicker grace period (200ms)
  const handleMouseEnterNav = (id: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredNavId(id);
  };

  const handleMouseLeaveNav = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredNavId(null);
    }, 200);
  };

  const handleMouseEnterSubmenu = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const handleMouseLeaveSubmenu = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredNavId(null);
    }, 200);
  };

  // Vertical placement of flyout to stay within viewport bounds
  const getSubmenuPositionClass = (index: number, total: number) => {
    if (index <= 1) return 'top-0';
    if (index >= total - 2) return 'bottom-0';
    return 'top-1/2 -translate-y-1/2';
  };

  const activeFlyoutId = mobileExpandedId || hoveredNavId;

  return (
    <div ref={sidebarRef} className="relative select-none z-50 my-auto py-2">
      {/* Compact Vertical Icon Rail (Matching Super Admin aesthetic) */}
      <aside className="w-[72px] bg-white/95 backdrop-blur-2xl border border-slate-200/90 rounded-3xl py-4 px-2.5 flex flex-col items-center justify-between shadow-lg shadow-slate-200/60">
        {/* Navigation Items Stack */}
        <div className="flex flex-col items-center gap-2.5 w-full">
          {navItems.map((item, index) => {
            const active = isNavActive(item);
            const isHovered = activeFlyoutId === item.id;
            const Icon = item.icon;
            const hasSubmenu = Boolean(item.submenu && item.submenu.length > 0);

            return (
              <div
                key={item.id}
                className="relative flex items-center justify-center w-full"
                onMouseEnter={() => handleMouseEnterNav(item.id)}
                onMouseLeave={handleMouseLeaveNav}
              >
                {/* Compact Icon Button */}
                <Link
                  href={item.href}
                  onClick={(e) => {
                    // On touch / small screens, toggle submenu
                    if (window.innerWidth < 768 && hasSubmenu) {
                      e.preventDefault();
                      setMobileExpandedId(mobileExpandedId === item.id ? null : item.id);
                    } else if (onCloseMobile) {
                      setHoveredNavId(null);
                      setMobileExpandedId(null);
                      onCloseMobile();
                    }
                  }}
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-200 relative group cursor-pointer ${
                    active
                      ? 'bg-orange-50 border border-orange-200 text-[#FF6A00] scale-105 shadow-2xs font-bold'
                      : isHovered
                      ? 'bg-slate-100 text-slate-900 scale-105'
                      : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                  title={item.name}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0 transition-transform group-hover:scale-110" />

                  {/* Active Orange Pill Indicator */}
                  {active && (
                    <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-3.5 rounded-r-full bg-[#FF6A00]" />
                  )}
                </Link>

                {/* Submenu Flyout Menu (Adjacent Pop-Up) */}
                {isHovered && hasSubmenu && item.submenu && (
                  <div
                    className={`absolute left-full ml-3.5 w-64 bg-white border border-slate-200 rounded-3xl p-3.5 shadow-2xl z-[100] text-slate-900 animate-in fade-in slide-in-from-left-2 duration-150 before:absolute before:-left-3.5 before:top-0 before:w-3.5 before:h-full ${getSubmenuPositionClass(
                      index,
                      navItems.length
                    )}`}
                    onMouseEnter={handleMouseEnterSubmenu}
                    onMouseLeave={handleMouseLeaveSubmenu}
                  >
                    {/* Header */}
                    <Link
                      href={item.href}
                      onClick={() => {
                        setHoveredNavId(null);
                        setMobileExpandedId(null);
                        if (onCloseMobile) onCloseMobile();
                      }}
                      className="block group/head pb-2.5 border-b border-slate-100 mb-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-xl bg-orange-50 text-[#FF6A00] border border-orange-200/60 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 group-hover/head:text-[#FF6A00] transition-colors truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium truncate">
                            {item.subtitle}
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover/head:text-[#FF6A00] transition-colors shrink-0" />
                      </div>
                    </Link>

                    {/* Submenu Items List */}
                    <div className="space-y-1 text-xs">
                      {item.submenu.map((sub, idx) => {
                        const isSubActive = isSubmenuActive(sub);
                        return (
                          <Link
                            key={idx}
                            href={sub.href}
                            onClick={() => {
                              setHoveredNavId(null);
                              setMobileExpandedId(null);
                              if (onCloseMobile) onCloseMobile();
                            }}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                              isSubActive
                                ? 'bg-orange-50 border border-orange-200 text-[#FF6A00] font-bold shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate">{sub.name}</span>
                            {isSubActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FF6A00] shrink-0" />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Logout Button */}
        <div className="pt-3 border-t border-slate-100 mt-2 w-full flex justify-center">
          <button
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
              } catch {
                // ignore
              }
              window.location.href = '/login';
            }}
            title="Sign out of India Calling"
            className="w-9 h-9 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </div>
  );
}

export default Sidebar;
