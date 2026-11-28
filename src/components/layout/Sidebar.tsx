'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  PhoneCall,
  Megaphone,
  ListChecks,
  Users2,
  CalendarCheck,
  Bot,
  PlusCircle,
  Database,
  BarChart3,
  Sparkles,
  Mic,
  FileText,
  Users,
  CreditCard,
  Plug,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Tooltip } from '@/components/ui/Tooltip';

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string) => boolean;
}

export interface SidebarSection {
  title: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'OVERVIEW',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        match: (p) => p === '/dashboard' || p === '/dashboard/',
      },
    ],
  },
  {
    title: 'CALLING',
    items: [
      {
        id: 'call-history',
        label: 'Call History & Logs',
        href: '/dashboard/call-history',
        icon: PhoneCall,
        match: (p) => p.startsWith('/dashboard/call-history') || p === '/dashboard/calls',
      },
      {
        id: 'campaigns',
        label: 'Campaigns',
        href: '/dashboard/campaigns',
        icon: Megaphone,
        match: (p) =>
          p.startsWith('/dashboard/campaigns') && !p.startsWith('/dashboard/campaigns/queue'),
      },
      {
        id: 'campaigns-queue',
        label: 'Queue & Execution',
        href: '/dashboard/campaigns/queue',
        icon: ListChecks,
        match: (p) => p.startsWith('/dashboard/campaigns/queue'),
      },
      {
        id: 'leads',
        label: 'Leads & Contacts',
        href: '/dashboard/leads',
        icon: Users2,
        match: (p) =>
          p.startsWith('/dashboard/leads') && !p.startsWith('/dashboard/leads/analysis'),
      },
      {
        id: 'appointments',
        label: 'Appointments',
        href: '/dashboard/appointments',
        icon: CalendarCheck,
        match: (p) => p.startsWith('/dashboard/appointments'),
      },
    ],
  },
  {
    title: 'AI WORKSPACE',
    items: [
      {
        id: 'agents',
        label: 'AI Agents',
        href: '/dashboard/agents',
        icon: Bot,
        match: (p) =>
          p.startsWith('/dashboard/agents') && !p.startsWith('/dashboard/agents/create'),
      },
      {
        id: 'agents-create',
        label: 'Agent Builder',
        href: '/dashboard/agents/create',
        icon: PlusCircle,
        match: (p) => p.startsWith('/dashboard/agents/create'),
      },
      {
        id: 'knowledge',
        label: 'Knowledge Base',
        href: '/dashboard/knowledge',
        icon: Database,
        match: (p) => p.startsWith('/dashboard/knowledge'),
      },
    ],
  },
  {
    title: 'ANALYTICS & MEDIA',
    items: [
      {
        id: 'reports',
        label: 'Analytics & Reports',
        href: '/dashboard/reports',
        icon: BarChart3,
        match: (p) => p.startsWith('/dashboard/reports'),
      },
      {
        id: 'leads-analysis',
        label: 'AI Lead Analysis',
        href: '/dashboard/leads/analysis',
        icon: Sparkles,
        match: (p) => p.startsWith('/dashboard/leads/analysis'),
      },
      {
        id: 'recordings',
        label: 'Audio Recordings',
        href: '/dashboard/calls/recordings',
        icon: Mic,
        match: (p) => p.startsWith('/dashboard/calls/recordings'),
      },
      {
        id: 'transcripts',
        label: 'Call Transcripts',
        href: '/dashboard/calls/transcripts',
        icon: FileText,
        match: (p) => p.startsWith('/dashboard/calls/transcripts'),
      },
    ],
  },
  {
    title: 'WORKSPACE',
    items: [
      {
        id: 'team',
        label: 'Team Members',
        href: '/dashboard/team',
        icon: Users,
        match: (p) => p.startsWith('/dashboard/team'),
      },
      {
        id: 'billing',
        label: 'Billing & Credits',
        href: '/dashboard/billing',
        icon: CreditCard,
        match: (p) => p.startsWith('/dashboard/billing'),
      },
      {
        id: 'integrations',
        label: 'Integrations',
        href: '/dashboard/settings/integrations',
        icon: Plug,
        match: (p) => p.startsWith('/dashboard/settings/integrations'),
      },
      {
        id: 'compliance',
        label: 'Compliance',
        href: '/dashboard/settings/compliance',
        icon: ShieldCheck,
        match: (p) => p.startsWith('/dashboard/settings/compliance'),
      },
      {
        id: 'settings',
        label: 'Settings',
        href: '/dashboard/settings',
        icon: Settings,
        match: (p) =>
          p.startsWith('/dashboard/settings') &&
          !p.startsWith('/dashboard/settings/integrations') &&
          !p.startsWith('/dashboard/settings/compliance'),
      },
    ],
  },
];

const STORAGE_KEY = 'ic_sidebar_collapsed';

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
  isMobile?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  user,
  role,
  onCloseMobile,
  isMobile = false,
  collapsed: controlledCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname() || '/dashboard';
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (controlledCollapsed !== undefined || isMobile) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'true') setInternalCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, [controlledCollapsed, isMobile]);

  const isCollapsed = isMobile ? false : (controlledCollapsed ?? internalCollapsed);

  const handleToggleCollapse = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
      return;
    }
    setInternalCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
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
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'IC';

  const formattedRole = role
    ? role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Member';

  return (
    <aside
      aria-label="Primary Navigation"
      className={`h-full bg-[#18181B] text-white flex flex-col border-r border-[#27272A] select-none transition-[width] duration-200 ease-out ${
        isMobile ? 'w-72' : isCollapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Top Brand Header + Collapse / Close Control */}
      <div
        className={`h-16 px-3.5 border-b border-[#27272A] flex items-center shrink-0 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {isCollapsed ? (
          <Link
            href="/dashboard"
            aria-label="IndiaCalling.ai Dashboard"
            className="flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <div className="w-8 h-8 rounded-[10px] bg-[#27272A] border border-white/10 flex items-center justify-center p-1.5">
              <svg viewBox="0 0 100 100" fill="none" className="w-full h-full" aria-hidden="true">
                <path
                  d="M26 48 L50 26 L74 48"
                  stroke="#FFFFFF"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="34.5" y="55" width="7" height="19" rx="3.5" fill="#EA580C" />
                <rect x="46.5" y="51" width="7" height="23" rx="3.5" fill="#FFFFFF" />
                <rect x="58.5" y="55" width="7" height="19" rx="3.5" fill="#A1A1AA" />
              </svg>
            </div>
          </Link>
        ) : (
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center min-w-0"
          >
            <IndiaCallingLogo size="sm" variant="dark" showBadge={false} />
          </Link>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#27272A] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {/* Expand Toggle Button when collapsed */}
      {!isMobile && isCollapsed && (
        <div className="px-3 pt-3 pb-1 flex justify-center shrink-0">
          <Tooltip content="Expand sidebar" placement="right">
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label="Expand sidebar"
              className="w-10 h-8 rounded-lg bg-[#27272A]/70 hover:bg-[#27272A] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-white/5"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      )}

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-4 space-y-5">
        {SIDEBAR_SECTIONS.map((section, sectionIdx) => (
          <div key={section.title} className="space-y-1">
            {isCollapsed ? (
              sectionIdx > 0 && <div className="mx-3 my-2 border-t border-[#27272A]" />
            ) : (
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {section.title}
              </div>
            )}

            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = item.match(pathname);
                const Icon = item.icon;

                const linkElement = (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      if (onCloseMobile) onCloseMobile();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`relative group flex items-center rounded-xl transition-colors duration-150 ${
                      isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-3 px-3 py-2'
                    } ${
                      active
                        ? 'bg-[#27272A] text-white font-medium'
                        : 'text-zinc-400 hover:text-white hover:bg-[#27272A]/60 font-medium'
                    }`}
                  >
                    {/* Active #EA580C Left Indicator Bar */}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#EA580C]"
                      />
                    )}

                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                        active ? 'text-[#EA580C]' : 'text-zinc-400 group-hover:text-zinc-200'
                      }`}
                    />

                    {!isCollapsed && (
                      <span className="text-[13px] truncate leading-snug">{item.label}</span>
                    )}
                  </Link>
                );

                if (isCollapsed) {
                  return (
                    <div key={item.id} className="flex justify-center">
                      <Tooltip content={item.label} placement="right">
                        {linkElement}
                      </Tooltip>
                    </div>
                  );
                }

                return linkElement;
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Profile Footer */}
      <div className="p-3 border-t border-[#27272A] bg-[#18181B] shrink-0">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip content={`${user.fullName || 'Settings'} (${formattedRole})`} placement="right">
              <Link
                href="/dashboard/settings"
                className="w-9 h-9 rounded-xl bg-[#27272A] hover:bg-[#3F3F46] border border-white/10 text-white flex items-center justify-center text-xs font-semibold transition-colors"
                aria-label="Account Settings"
              >
                {initials}
              </Link>
            </Tooltip>
            <Tooltip content="Sign Out" placement="right">
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign Out"
                className="w-9 h-9 rounded-xl text-zinc-400 hover:text-[#DC2626] hover:bg-[#27272A] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#27272A]/70 border border-white/5">
            <Link
              href="/dashboard/settings"
              onClick={onCloseMobile}
              className="w-8 h-8 rounded-lg bg-[#EA580C]/15 border border-[#EA580C]/30 text-[#FED7AA] flex items-center justify-center text-xs font-semibold shrink-0 hover:bg-[#EA580C]/25 transition-colors"
              title="Open Settings"
            >
              {initials}
            </Link>
            <Link
              href="/dashboard/settings"
              onClick={onCloseMobile}
              className="min-w-0 flex-1 group"
            >
              <div className="text-xs font-semibold text-white truncate group-hover:text-[#FED7AA] transition-colors">
                {user.fullName || user.email}
              </div>
              <div className="text-[11px] text-zinc-400 truncate">{formattedRole}</div>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#3F3F46] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
